// Calcula o preço teto de cada papel acompanhado no último pregão e grava em `tetos`.
import { fileURLToPath } from 'node:url';
import { abrirBanco } from '../banco/conexao.js';
import { migrar } from '../banco/migrar.js';
import { calcularTetoBazin, PADRAO_BAZIN } from './bazin.js';
import { classificar, PADRAO_MARGEM_SEGURANCA } from './sinal.js';

export async function calcularTetos(banco, { dyAlvo = PADRAO_BAZIN.dyAlvo, anos = PADRAO_BAZIN.anos, margemSeguranca = PADRAO_MARGEM_SEGURANCA } = {}) {
  const ativos = await banco.consulta(`
    SELECT a.id, a.ticker, a.setor,
           u.fechamento::float AS preco,
           to_char(u.data, 'YYYY-MM-DD') AS data,
           to_char(i.inicio, 'YYYY-MM-DD') AS inicio
      FROM ativos a
      JOIN LATERAL (SELECT data, fechamento FROM precos_diarios p WHERE p.ativo_id = a.id ORDER BY data DESC LIMIT 1) u ON TRUE
      JOIN LATERAL (SELECT min(data) AS inicio FROM precos_diarios p WHERE p.ativo_id = a.id) i ON TRUE
     WHERE a.acompanhar
     ORDER BY a.setor, a.ticker`);

  const resultados = [];
  for (const ativo of ativos) {
    const proventos = await banco.consulta(
      `SELECT to_char(data_com, 'YYYY-MM-DD') AS "dataCom", valor::float AS valor FROM proventos WHERE ativo_id = $1`,
      [ativo.id],
    );
    const bazin = calcularTetoBazin({ proventos, dataReferencia: ativo.data, inicioHistorico: ativo.inicio, anos, dyAlvo });
    const { sinal, margem } = classificar(ativo.preco, bazin.teto, margemSeguranca);
    const detalhes = { dyAlvo, anos, margemSeguranca, ressalva: bazin.ressalva, tetos: bazin.tetos, mediaAnual: bazin.mediaAnual, proventos: bazin.quantidade, anosConsiderados: bazin.anosConsiderados };

    await banco.consulta(
      `INSERT INTO tetos (ativo_id, data_referencia, metodo, preco, teto, margem, sinal, detalhes)
       VALUES ($1, $2, 'bazin', $3, $4, $5, $6, $7)
       ON CONFLICT (ativo_id, data_referencia, metodo) DO UPDATE SET
         preco = EXCLUDED.preco, teto = EXCLUDED.teto, margem = EXCLUDED.margem,
         sinal = EXCLUDED.sinal, detalhes = EXCLUDED.detalhes, calculado_em = now()`,
      [ativo.id, ativo.data, ativo.preco, bazin.teto, margem, sinal, JSON.stringify(detalhes)],
    );
    resultados.push({ ticker: ativo.ticker, setor: ativo.setor, data: ativo.data, preco: ativo.preco, teto: bazin.teto, margem, sinal, ressalva: bazin.ressalva, tetos: bazin.tetos });
  }
  return resultados;
}

const ROTULO = { bom_preco: 'bom preço', perto_do_teto: 'perto do teto', acima_do_teto: 'acima do teto', sem_teto: 'sem teto' };
const real = (v) => (v == null ? '—' : v.toFixed(2).replace('.', ','));

export function imprimirTetos(resultados) {
  if (!resultados.length) return;
  console.log(`Preço teto Bazin — fechamento de ${resultados[0].data}`);
  for (const r of resultados) {
    const margem = r.margem == null ? '' : `${r.margem >= 0 ? '+' : ''}${Math.round(r.margem * 100)}%`;
    console.log(`  ${r.ticker.padEnd(6)} ${r.setor.padEnd(12)} preço ${real(r.preco).padStart(7)}  teto ${real(r.teto).padStart(7)}  ${margem.padStart(5)}  ${ROTULO[r.sinal]}${r.ressalva && r.teto !== r.tetos.cincoAnos ? `  (ano fora da curva; 5 anos daria ${real(r.tetos.cincoAnos)})` : ''}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const banco = await abrirBanco();
  await migrar(banco);
  imprimirTetos(await calcularTetos(banco));
  await banco.fechar();
}

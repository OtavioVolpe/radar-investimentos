// Calcula o preço teto de cada papel acompanhado no último pregão e grava em `tetos`.
import { fileURLToPath } from 'node:url';
import { abrirBanco } from '../banco/conexao.js';
import { migrar } from '../banco/migrar.js';
import { calcularTetoBazin, PADRAO_BAZIN } from './bazin.js';
import { classificar, PADRAO_MARGEM_SEGURANCA } from './sinal.js';
import { calcularTetoGraham } from './graham.js';

async function gravarTeto(banco, ativo, metodo, teto, margem, sinal, detalhes) {
  await banco.consulta(
    `INSERT INTO tetos (ativo_id, data_referencia, metodo, preco, teto, margem, sinal, detalhes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (ativo_id, data_referencia, metodo) DO UPDATE SET
       preco = EXCLUDED.preco, teto = EXCLUDED.teto, margem = EXCLUDED.margem,
       sinal = EXCLUDED.sinal, detalhes = EXCLUDED.detalhes, calculado_em = now()`,
    [ativo.id, ativo.data, metodo, ativo.preco, teto, margem, sinal, JSON.stringify(detalhes)],
  );
}

export async function calcularTetos(banco, { dyAlvo = PADRAO_BAZIN.dyAlvo, anos = PADRAO_BAZIN.anos, margemSeguranca = PADRAO_MARGEM_SEGURANCA } = {}) {
  const ativos = await banco.consulta(`
    SELECT a.id, a.ticker, a.setor,
           u.fechamento::float AS preco,
           to_char(u.data, 'YYYY-MM-DD') AS data,
           to_char(i.inicio, 'YYYY-MM-DD') AS inicio,
           f.lpa, f.vpa, f.balanco
      FROM ativos a
      JOIN LATERAL (SELECT data, fechamento FROM precos_diarios p WHERE p.ativo_id = a.id ORDER BY data DESC LIMIT 1) u ON TRUE
      JOIN LATERAL (SELECT min(data) AS inicio FROM precos_diarios p WHERE p.ativo_id = a.id) i ON TRUE
      LEFT JOIN LATERAL (SELECT lpa::float, vpa::float, to_char(data_referencia, 'YYYY-MM-DD') AS balanco
                           FROM fundamentos f WHERE f.ativo_id = a.id ORDER BY data_referencia DESC LIMIT 1) f ON TRUE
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
    await gravarTeto(banco, ativo, 'bazin', bazin.teto, margem, sinal, detalhes);

    const graham = calcularTetoGraham({ lpa: ativo.lpa, vpa: ativo.vpa });
    const g = classificar(ativo.preco, graham.teto, margemSeguranca);
    await gravarTeto(banco, ativo, 'graham', graham.teto, g.margem, g.sinal, { lpa: ativo.lpa, vpa: ativo.vpa, balanco: ativo.balanco, margemSeguranca });

    resultados.push({
      ticker: ativo.ticker, setor: ativo.setor, data: ativo.data, preco: ativo.preco,
      teto: bazin.teto, margem, sinal, ressalva: bazin.ressalva, tetos: bazin.tetos,
      graham: { teto: graham.teto, margem: g.margem, sinal: g.sinal },
    });
  }
  return resultados;
}

const ROTULO = { bom_preco: 'bom preço', perto_do_teto: 'perto do teto', acima_do_teto: 'acima do teto', sem_teto: 'sem teto' };
const real = (v) => (v == null ? '—' : v.toFixed(2).replace('.', ','));

export function imprimirTetos(resultados) {
  if (!resultados.length) return;
  const pct = (m) => (m == null ? '' : `${m >= 0 ? '+' : ''}${Math.round(m * 100)}%`);
  console.log(`Preço teto — fechamento de ${resultados[0].data}`);
  console.log(`  ${'papel'.padEnd(6)} ${'preço'.padStart(7)}   ${'Bazin'.padStart(7)} ${''.padStart(5)} ${'sinal'.padEnd(13)}   ${'Graham'.padStart(7)} ${''.padStart(5)} sinal`);
  for (const r of resultados) {
    const extra = r.ressalva && r.teto !== r.tetos.cincoAnos ? `  (Bazin 5 anos daria ${real(r.tetos.cincoAnos)})` : '';
    console.log(`  ${r.ticker.padEnd(6)} ${real(r.preco).padStart(7)}   ${real(r.teto).padStart(7)} ${pct(r.margem).padStart(5)} ${ROTULO[r.sinal].padEnd(13)}   ${real(r.graham.teto).padStart(7)} ${pct(r.graham.margem).padStart(5)} ${ROTULO[r.graham.sinal]}${extra}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const banco = await abrirBanco();
  await migrar(banco);
  imprimirTetos(await calcularTetos(banco));
  await banco.fechar();
}

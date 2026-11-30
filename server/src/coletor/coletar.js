// Coletor: busca preços e proventos de cada papel acompanhado e grava no banco.
// Pode rodar várias vezes no mesmo dia sem duplicar nada.
import { fileURLToPath } from 'node:url';
import { abrirBanco } from '../banco/conexao.js';
import { migrar } from '../banco/migrar.js';
import { buscarHistorico } from '../fontes/yahoo.js';
import { lerCarteira, sincronizarCarteira } from '../carteira/sincronizar.js';
import { calcularTetos, imprimirTetos } from '../calculo/calcular.js';

async function gravarPrecos(banco, ativoId, precos) {
  for (const p of precos) {
    await banco.consulta(
      `INSERT INTO precos_diarios (ativo_id, data, abertura, maxima, minima, fechamento, volume)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (ativo_id, data) DO UPDATE SET
         abertura = EXCLUDED.abertura, maxima = EXCLUDED.maxima, minima = EXCLUDED.minima,
         fechamento = EXCLUDED.fechamento, volume = EXCLUDED.volume`,
      [ativoId, p.data, p.abertura, p.maxima, p.minima, p.fechamento, p.volume],
    );
  }
}

async function gravarProventos(banco, ativoId, proventos, fonte) {
  let novos = 0;
  for (const p of proventos) {
    const linhas = await banco.consulta(
      `INSERT INTO proventos (ativo_id, data_com, valor, fonte) VALUES ($1, $2, $3, $4)
       ON CONFLICT (ativo_id, data_com, valor) DO NOTHING RETURNING id`,
      [ativoId, p.dataCom, p.valor, fonte],
    );
    novos += linhas.length;
  }
  return novos;
}

export async function coletar(banco, { buscar = buscarHistorico, log = console.log } = {}) {
  const [{ id: coletaId }] = await banco.consulta(`INSERT INTO coletas DEFAULT VALUES RETURNING id`);
  const ativos = await banco.consulta(
    `SELECT a.id, a.ticker,
            EXISTS (SELECT 1 FROM precos_diarios p WHERE p.ativo_id = a.id) AS tem_historico
       FROM ativos a WHERE a.acompanhar ORDER BY a.ticker`,
  );

  const resultado = { ok: [], falhas: [] };
  for (const ativo of ativos) {
    // Primeira vez: 5 anos (base do Bazin). Depois: só os últimos dias.
    const periodo = ativo.tem_historico ? '5d' : '5y';
    try {
      const { precos, proventos } = await buscar(ativo.ticker, { periodo });
      await gravarPrecos(banco, ativo.id, precos);
      const novos = await gravarProventos(banco, ativo.id, proventos, 'yahoo');
      const ultimo = precos.at(-1);
      resultado.ok.push({ ticker: ativo.ticker, dias: precos.length, proventosNovos: novos, ultimo });
      log(`✓ ${ativo.ticker.padEnd(6)} ${String(precos.length).padStart(4)} dias · ${novos} proventos novos · fechamento ${ultimo?.data} R$ ${ultimo?.fechamento}`);
    } catch (erro) {
      resultado.falhas.push({ ticker: ativo.ticker, erro: erro.message });
      log(`✗ ${ativo.ticker.padEnd(6)} ${erro.message}`);
    }
  }

  const status = resultado.falhas.length === 0 ? 'ok' : resultado.ok.length ? 'parcial' : 'falhou';
  await banco.consulta(
    `UPDATE coletas SET finalizada_em = now(), status = $2, detalhes = $3 WHERE id = $1`,
    [coletaId, status, JSON.stringify(resultado)],
  );
  return { status, ...resultado };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const banco = await abrirBanco();
  await migrar(banco);
  const { arquivo, ativos } = await lerCarteira();
  await sincronizarCarteira(banco, ativos);
  console.log(`Carteira: ${ativos.length} papéis (${arquivo.endsWith('exemplo.json') ? 'exemplo' : 'carteira.json'})\n`);
  const { status, ok, falhas } = await coletar(banco);
  console.log(`\nColeta ${status}: ${ok.length} papéis ok, ${falhas.length} com falha.\n`);
  imprimirTetos(await calcularTetos(banco));
  await banco.fechar();
  if (status === 'falhou') process.exitCode = 1;
}

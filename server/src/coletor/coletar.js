// Coletor: busca preços e proventos de cada papel acompanhado e grava no banco.
// Pode rodar várias vezes no mesmo dia sem duplicar nada.
import { fileURLToPath } from 'node:url';
import { buscarHistorico } from '../fontes/yahoo.js';
import { prepararBanco } from '../carteira/sincronizar.js';
import { calcularTetos, imprimirTetos } from '../calculo/calcular.js';

// Grava em lotes: uma ida ao banco por bloco de linhas, e não uma por linha.
const TAMANHO_LOTE = 500;

function emLotes(lista) {
  const lotes = [];
  for (let i = 0; i < lista.length; i += TAMANHO_LOTE) lotes.push(lista.slice(i, i + TAMANHO_LOTE));
  return lotes;
}

// Monta "($1, $2, ...), ($8, $9, ...)" e a lista de parâmetros correspondente.
function montarValores(linhas) {
  const parametros = [];
  const grupos = linhas.map((linha) => {
    const marcadores = linha.map((valor) => {
      parametros.push(valor);
      return `$${parametros.length}`;
    });
    return `(${marcadores.join(', ')})`;
  });
  return { valores: grupos.join(', '), parametros };
}

async function gravarPrecos(banco, ativoId, precos) {
  for (const lote of emLotes(precos)) {
    const { valores, parametros } = montarValores(
      lote.map((p) => [ativoId, p.data, p.abertura, p.maxima, p.minima, p.fechamento, p.volume]),
    );
    await banco.consulta(
      `INSERT INTO precos_diarios (ativo_id, data, abertura, maxima, minima, fechamento, volume)
       VALUES ${valores}
       ON CONFLICT (ativo_id, data) DO UPDATE SET
         abertura = EXCLUDED.abertura, maxima = EXCLUDED.maxima, minima = EXCLUDED.minima,
         fechamento = EXCLUDED.fechamento, volume = EXCLUDED.volume`,
      parametros,
    );
  }
}

async function gravarProventos(banco, ativoId, proventos, fonte) {
  // Um único INSERT não aceita duas linhas iguais no ON CONFLICT, então tira as repetidas antes.
  const unicos = [...new Map(proventos.map((p) => [`${p.dataCom}|${p.valor}`, p])).values()];
  let novos = 0;
  for (const lote of emLotes(unicos)) {
    const { valores, parametros } = montarValores(lote.map((p) => [ativoId, p.dataCom, p.valor, fonte]));
    const linhas = await banco.consulta(
      `INSERT INTO proventos (ativo_id, data_com, valor, fonte) VALUES ${valores}
       ON CONFLICT (ativo_id, data_com, valor) DO NOTHING RETURNING id`,
      parametros,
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
  const banco = await prepararBanco();
  const { status, ok, falhas } = await coletar(banco);
  console.log(`
Coleta ${status}: ${ok.length} papéis ok, ${falhas.length} com falha.
`);
  imprimirTetos(await calcularTetos(banco));
  await banco.fechar();
  if (status === 'falhou') process.exitCode = 1;
}

// Fonte de dados: Portal de Dados Abertos da CVM (oficial e gratuito).
// Baixa os pacotes de ITR (trimestral) e DFP (anual), guarda em cache local
// e devolve só as linhas das empresas que interessam.
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { unzipSync } from 'fflate';
import { lerCsv, lucrosPorPeriodo, patrimonioControlador, acoesEmCirculacao } from '../fundamentos/interpretar.js';

const BASE = 'https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC';
const pastaCache = fileURLToPath(new URL('../../.dados/cvm/', import.meta.url));
const decodificador = new TextDecoder('latin1');

async function baixarComCache(url, log) {
  await mkdir(pastaCache, { recursive: true });
  const arquivo = path.join(pastaCache, path.basename(url));
  const info = await stat(arquivo).catch(() => null);
  const cabecalhos = info ? { 'If-Modified-Since': info.mtime.toUTCString() } : {};
  const resp = await fetch(url, { headers: cabecalhos, signal: AbortSignal.timeout(120_000) });
  if (resp.status === 304) return readFile(arquivo);
  if (resp.status === 404) return null; // ano ainda sem documentos
  if (!resp.ok) throw new Error(`CVM respondeu ${resp.status} para ${url}`);
  const dados = Buffer.from(await resp.arrayBuffer());
  await writeFile(arquivo, dados);
  log(`  baixado ${path.basename(url)} (${(dados.length / 1e6).toFixed(1)} MB)`);
  return dados;
}

// Lê do zip só os CSVs pedidos, filtrando pelas empresas (CNPJ).
function extrair(zip, nomes, cnpjs) {
  const arquivos = unzipSync(new Uint8Array(zip), { filter: (f) => nomes.some((n) => f.name.includes(n)) });
  const resultado = {};
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    const linhas = lerCsv(decodificador.decode(conteudo));
    const coluna = linhas[0] && 'CNPJ_Companhia' in linhas[0] ? 'CNPJ_Companhia' : 'CNPJ_CIA';
    resultado[nomes.find((n) => nome.includes(n))] = linhas.filter((l) => !cnpjs || cnpjs.has(l[coluna]));
  }
  return resultado;
}

// Ticker → CNPJ, pelo cadastro de valores mobiliários do FCA.
export async function mapearTickers(tickers, { ano = new Date().getFullYear(), log = () => {} } = {}) {
  for (const a of [ano, ano - 1]) {
    const zip = await baixarComCache(`${BASE}/FCA/DADOS/fca_cia_aberta_${a}.zip`, log);
    if (!zip) continue;
    const { valor_mobiliario: linhas = [] } = extrair(zip, ['valor_mobiliario'], null);
    const mapa = new Map();
    for (const l of linhas) if (tickers.includes(l.Codigo_Negociacao)) mapa.set(l.Codigo_Negociacao, l.CNPJ_Companhia);
    if (mapa.size) return mapa;
  }
  return new Map();
}

// Documentos (ITR e DFP) do ano atual e do anterior, agrupados por CNPJ.
// Cada documento traz os lucros por período, o PL da controladora e as ações.
export async function buscarDocumentos(cnpjs, { ano = new Date().getFullYear(), log = () => {} } = {}) {
  const pacotes = [
    ['ITR', ano], ['ITR', ano - 1], ['DFP', ano - 1], ['DFP', ano - 2],
  ];
  const porEmpresa = new Map([...cnpjs].map((c) => [c, []]));

  for (const [tipo, a] of pacotes) {
    const nomeBase = `${tipo.toLowerCase()}_cia_aberta`;
    const zip = await baixarComCache(`${BASE}/${tipo}/DADOS/${nomeBase}_${a}.zip`, log);
    if (!zip) continue;
    const t = extrair(zip, [`DRE_con_${a}`, `DRE_ind_${a}`, `BPP_con_${a}`, `BPP_ind_${a}`, `composicao_capital_${a}`], cnpjs);

    for (const cnpj of cnpjs) {
      const daEmpresa = (linhas = []) => linhas.filter((l) => l.CNPJ_CIA === cnpj);
      // Consolidado quando existir; senão, individual.
      const dre = daEmpresa(t[`DRE_con_${a}`]).length ? daEmpresa(t[`DRE_con_${a}`]) : daEmpresa(t[`DRE_ind_${a}`]);
      const bpp = daEmpresa(t[`BPP_con_${a}`]).length ? daEmpresa(t[`BPP_con_${a}`]) : daEmpresa(t[`BPP_ind_${a}`]);
      const capital = daEmpresa(t[`composicao_capital_${a}`]);

      // Uma entrada por data de referência, sempre a versão mais nova.
      const datas = [...new Set(dre.map((l) => l.DT_REFER))];
      for (const data of datas) {
        const versao = Math.max(...dre.filter((l) => l.DT_REFER === data).map((l) => Number(l.VERSAO)));
        const daVersao = (linhas) => linhas.filter((l) => l.DT_REFER === data && Number(l.VERSAO) === versao);
        const capitalDoc = capital.filter((l) => l.DT_REFER === data).sort((x, y) => Number(y.VERSAO) - Number(x.VERSAO))[0];
        porEmpresa.get(cnpj).push({
          tipo,
          dataReferencia: data,
          lucros: lucrosPorPeriodo(daVersao(dre)),
          patrimonio: patrimonioControlador(daVersao(bpp)),
          acoes: acoesEmCirculacao(capitalDoc),
        });
      }
    }
  }
  return porEmpresa;
}

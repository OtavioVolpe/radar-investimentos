// Transforma as demonstrações financeiras da CVM em lucro dos últimos
// 12 meses, patrimônio líquido e quantidade de ações de cada empresa.
// Funções puras: recebem linhas já lidas dos CSVs, não acessam rede nem banco.

// CSV da CVM: separado por ";" e sem aspas nos campos que usamos.
export function lerCsv(texto) {
  const linhas = texto.split(/\r?\n/).filter(Boolean);
  const cabecalho = linhas.shift().split(';');
  return linhas.map((linha) => {
    const valores = linha.split(';');
    return Object.fromEntries(cabecalho.map((c, i) => [c, valores[i]]));
  });
}

const escala = (linha) => (linha.ESCALA_MOEDA === 'MIL' ? 1000 : 1);
const valor = (linha) => Number(linha.VL_CONTA) * escala(linha);
const nivel1 = (conta) => Number(conta.split('.')[1]);
const ehNaoControlador = (texto) => /n[aã]o\s+controlador/i.test(texto);

// Lucro atribuído aos acionistas da controladora, por período (início–fim).
// O código da conta muda conforme o tipo de empresa (3.09.01, 3.11.01, 3.13.01...),
// então procuramos pelo nome e ficamos com a linha mais "abaixo" na DRE.
export function lucrosPorPeriodo(linhasDre) {
  const porPeriodo = new Map();
  const reserva = new Map(); // empresas sem controladas: só existe "Lucro/Prejuízo do Período"
  for (const l of linhasDre) {
    const chave = `${l.DT_INI_EXERC}|${l.DT_FIM_EXERC}`;
    const item = { inicio: l.DT_INI_EXERC, fim: l.DT_FIM_EXERC, valor: valor(l), nivel: nivel1(l.CD_CONTA) };
    if (/atribu[ií]do.*controlador/i.test(l.DS_CONTA) && !ehNaoControlador(l.DS_CONTA)) {
      const atual = porPeriodo.get(chave);
      if (!atual || item.nivel > atual.nivel) porPeriodo.set(chave, item);
    } else if (l.CD_CONTA.split('.').length === 2 && /lucro.*per[ií]odo/i.test(l.DS_CONTA)) {
      const atual = reserva.get(chave);
      if (!atual || item.nivel > atual.nivel) reserva.set(chave, item);
    }
  }
  for (const [chave, item] of reserva) if (!porPeriodo.has(chave)) porPeriodo.set(chave, item);
  return [...porPeriodo.values()].map(({ nivel, ...resto }) => resto);
}

// Patrimônio líquido da controladora = PL consolidado − participação dos não controladores.
export function patrimonioControlador(linhasBpp) {
  const ultimo = linhasBpp.filter((l) => l.ORDEM_EXERC === 'ÚLTIMO');
  const total = ultimo.find((l) => l.CD_CONTA.split('.').length === 2 && /patrim[oô]nio\s+l[ií]quido/i.test(l.DS_CONTA));
  if (!total) return null;
  const naoControladores = ultimo
    .filter((l) => l.CD_CONTA.startsWith(`${total.CD_CONTA}.`) && l.CD_CONTA.split('.').length === 3 && ehNaoControlador(l.DS_CONTA))
    .reduce((t, l) => t + valor(l), 0);
  return valor(total) - naoControladores;
}

// Ações em circulação = total do capital − ações em tesouraria.
export function acoesEmCirculacao(linhaCapital) {
  if (!linhaCapital) return null;
  const total = Number(linhaCapital.QT_ACAO_TOTAL_CAP_INTEGR) - Number(linhaCapital.QT_ACAO_TOTAL_TESOURO || 0);
  return total > 0 ? total : null;
}

const menosUmAno = (data) => `${Number(data.slice(0, 4)) - 1}${data.slice(4)}`;

// Lucro dos últimos 12 meses a partir dos documentos de uma empresa
// (cada documento: { tipo: 'DFP'|'ITR', dataReferencia, lucros: [{inicio, fim, valor}] }).
// DFP: o próprio ano. ITR: acumulado do ano + ano anterior − acumulado do ano anterior.
export function lucroDozeMeses(documentos) {
  const ordenados = [...documentos].sort((a, b) => b.dataReferencia.localeCompare(a.dataReferencia));
  const ultimo = ordenados[0];
  if (!ultimo) return null;
  const ano = ultimo.dataReferencia.slice(0, 4);
  const achar = (inicio, fim) => {
    for (const doc of ordenados) {
      const l = doc.lucros.find((x) => x.inicio === inicio && x.fim === fim);
      if (l) return l.valor;
    }
    return null;
  };

  if (ultimo.tipo === 'DFP') return achar(`${ano}-01-01`, `${ano}-12-31`);

  const acumulado = achar(`${ano}-01-01`, ultimo.dataReferencia);
  const acumuladoAnterior = achar(`${ano - 1}-01-01`, menosUmAno(ultimo.dataReferencia));
  const anoAnterior = achar(`${ano - 1}-01-01`, `${ano - 1}-12-31`);
  if ([acumulado, acumuladoAnterior, anoAnterior].some((v) => v == null)) return null;
  return acumulado + anoAnterior - acumuladoAnterior;
}

// Junta tudo: lucro 12 meses, PL e ações do documento mais recente → LPA e VPA.
export function calcularFundamentos(documentos) {
  const ultimo = [...documentos].sort((a, b) => b.dataReferencia.localeCompare(a.dataReferencia))[0];
  if (!ultimo) return null;
  const lucro = lucroDozeMeses(documentos);
  const { patrimonio } = ultimo;
  let { acoes } = ultimo;
  // Algumas empresas informam a quantidade de ações em milhares (ex.: Vale, Itaú).
  // Não existe ação na B3 com patrimônio de mais de R$ 1.000 por ação, então
  // um VPA acima disso indica que a quantidade veio em milhares.
  if (patrimonio && acoes && patrimonio / acoes > 1000) acoes *= 1000;
  return {
    dataReferencia: ultimo.dataReferencia,
    tipoDocumento: ultimo.tipo,
    lucro12m: lucro,
    patrimonio,
    acoes,
    lpa: lucro != null && acoes ? lucro / acoes : null,
    vpa: patrimonio != null && acoes ? patrimonio / acoes : null,
  };
}

// Método Bazin: o preço teto é o quanto eu pagaria para receber o rendimento
// alvo (6% ao ano, por padrão) com base na média de proventos dos últimos anos.
//   teto = média anual de proventos ÷ rendimento alvo
//
// Padrão do mercado (Investidor10, Aportado): média dos últimos 5 anos.
// Problema conhecido: um ano com dividendo extraordinário infla o teto.
// Regra de ressalva (mesma ideia do Trademap): se algum dos 5 períodos de
// 12 meses pagou mais que o dobro da média dos outros, o teto de 5 anos não
// é confiável e passamos a usar o menor entre 5 anos, 3 anos e 12 meses.

const DIA_MS = 24 * 60 * 60 * 1000;

export const PADRAO_BAZIN = { anos: 5, dyAlvo: 0.06, limiteExtraordinario: 2 };

function subtrairMeses(dataIso, meses) {
  const d = new Date(`${dataIso}T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - meses);
  return d.toISOString().slice(0, 10);
}

const somar = (proventos, inicio, fim) =>
  proventos.filter((p) => p.dataCom > inicio && p.dataCom <= fim).reduce((t, p) => t + Number(p.valor), 0);

const arredondar = (v, casas = 4) => (v == null ? null : Number(v.toFixed(casas)));

// Média anual numa janela de N anos, respeitando papéis mais novos que a janela.
function mediaNaJanela(proventos, dataReferencia, inicioHistorico, anos) {
  const inicioJanela = subtrairMeses(dataReferencia, anos * 12);
  const inicio = inicioHistorico && inicioHistorico > inicioJanela ? inicioHistorico : inicioJanela;
  const anosConsiderados = (new Date(dataReferencia) - new Date(inicio)) / DIA_MS / 365.25;
  const quantidade = proventos.filter((p) => p.dataCom > inicio && p.dataCom <= dataReferencia).length;
  if (quantidade === 0 || anosConsiderados < 1) return { media: null, quantidade, anosConsiderados };
  return { media: somar(proventos, inicio, dataReferencia) / anosConsiderados, quantidade, anosConsiderados };
}

// Soma de cada período de 12 meses, do mais recente para o mais antigo.
export function somasPorPeriodo(proventos, dataReferencia, anos = PADRAO_BAZIN.anos) {
  return Array.from({ length: anos }, (_, i) =>
    somar(proventos, subtrairMeses(dataReferencia, (i + 1) * 12), subtrairMeses(dataReferencia, i * 12)));
}

export function temAnoExtraordinario(somas, limite = PADRAO_BAZIN.limiteExtraordinario) {
  return somas.some((valor, i) => {
    const outros = somas.filter((_, j) => j !== i);
    const mediaOutros = outros.reduce((t, v) => t + v, 0) / outros.length;
    return mediaOutros > 0 && valor > limite * mediaOutros;
  });
}

// proventos: [{ dataCom: 'AAAA-MM-DD', valor }]
export function calcularTetoBazin({ proventos, dataReferencia, inicioHistorico, anos = PADRAO_BAZIN.anos, dyAlvo = PADRAO_BAZIN.dyAlvo }) {
  const cinco = mediaNaJanela(proventos, dataReferencia, inicioHistorico, anos);
  const tres = mediaNaJanela(proventos, dataReferencia, inicioHistorico, 3);
  const doze = mediaNaJanela(proventos, dataReferencia, inicioHistorico, 1);
  const teto = (m) => (m == null ? null : m / dyAlvo);

  const tetos = { cincoAnos: arredondar(teto(cinco.media)), tresAnos: arredondar(teto(tres.media)), dozeMeses: arredondar(teto(doze.media)) };
  const extraordinario = cinco.anosConsiderados >= anos - 0.01 && temAnoExtraordinario(somasPorPeriodo(proventos, dataReferencia, anos));

  let tetoUsado = tetos.cincoAnos;
  if (extraordinario) {
    const validos = Object.values(tetos).filter((t) => t != null);
    tetoUsado = validos.length ? Math.min(...validos) : null;
  }

  return {
    teto: tetoUsado,
    ressalva: extraordinario ? 'ano_extraordinario' : null,
    tetos,
    mediaAnual: arredondar(cinco.media ?? 0, 6),
    quantidade: cinco.quantidade,
    anosConsiderados: arredondar(cinco.anosConsiderados, 2),
  };
}

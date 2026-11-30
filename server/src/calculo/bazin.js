// Método Bazin: o preço teto é o quanto eu pagaria para receber o rendimento
// alvo (6% ao ano, por padrão) com base na média de proventos dos últimos anos.
//   teto = média anual de proventos ÷ rendimento alvo

const DIA_MS = 24 * 60 * 60 * 1000;

export const PADRAO_BAZIN = { anos: 5, dyAlvo: 0.06 };

function subtrairAnos(dataIso, anos) {
  const d = new Date(`${dataIso}T12:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() - anos);
  return d.toISOString().slice(0, 10);
}

// proventos: [{ dataCom: 'AAAA-MM-DD', valor }]
// inicioHistorico: primeiro dia com preço; se o papel é mais novo que a janela,
// divide pelo tempo que ele realmente tem (para não puxar a média para baixo).
export function calcularTetoBazin({ proventos, dataReferencia, inicioHistorico, anos = PADRAO_BAZIN.anos, dyAlvo = PADRAO_BAZIN.dyAlvo }) {
  const inicioJanela = subtrairAnos(dataReferencia, anos);
  const inicio = inicioHistorico && inicioHistorico > inicioJanela ? inicioHistorico : inicioJanela;
  const anosConsiderados = (new Date(dataReferencia) - new Date(inicio)) / DIA_MS / 365.25;

  const naJanela = proventos.filter((p) => p.dataCom > inicio && p.dataCom <= dataReferencia);
  const soma = naJanela.reduce((total, p) => total + Number(p.valor), 0);

  if (naJanela.length === 0 || anosConsiderados < 1) {
    return { teto: null, mediaAnual: 0, quantidade: naJanela.length, anosConsiderados };
  }
  const mediaAnual = soma / anosConsiderados;
  return {
    teto: Number((mediaAnual / dyAlvo).toFixed(4)),
    mediaAnual: Number(mediaAnual.toFixed(6)),
    quantidade: naJanela.length,
    anosConsiderados: Number(anosConsiderados.toFixed(2)),
  };
}

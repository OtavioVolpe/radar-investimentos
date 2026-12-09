// Fonte de dados: Yahoo Finance (gratuita, não oficial, ~15 min de atraso na B3).
// Para o radar usamos só o fechamento diário, então o atraso não importa.
const BASE = 'https://query1.finance.yahoo.com/v8/finance/chart/';

// Converte o "timestamp" do Yahoo para a data do pregão em São Paulo (AAAA-MM-DD).
function dataSaoPaulo(segundos) {
  return new Date(segundos * 1000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
}

const arredondar = (v, casas) => (v == null || Number.isNaN(v) ? null : Number(v.toFixed(casas)));

// Transforma a resposta bruta do Yahoo em { precos, proventos }.
export function interpretarResposta(json) {
  const erro = json?.chart?.error;
  if (erro) throw new Error(`Yahoo: ${erro.description || erro.code}`);
  const r = json?.chart?.result?.[0];
  if (!r) throw new Error('Yahoo: resposta sem dados');

  const q = r.indicators?.quote?.[0] ?? {};
  const precos = [];
  (r.timestamp ?? []).forEach((ts, i) => {
    if (q.close?.[i] == null) return; // dia sem negociação
    precos.push({
      data: dataSaoPaulo(ts),
      abertura: arredondar(q.open?.[i], 4),
      maxima: arredondar(q.high?.[i], 4),
      minima: arredondar(q.low?.[i], 4),
      fechamento: arredondar(q.close[i], 4),
      volume: q.volume?.[i] ?? null,
    });
  });

  const proventos = Object.values(r.events?.dividends ?? {})
    .map((d) => ({ dataCom: dataSaoPaulo(d.date), valor: arredondar(d.amount, 8) }))
    .sort((a, b) => a.dataCom.localeCompare(b.dataCom));

  return { precos, proventos };
}

// periodo: '5d' no dia a dia, '5y' na primeira carga.
export async function buscarHistorico(ticker, { periodo = '5d', fetch = globalThis.fetch } = {}) {
  const url = `${BASE}${encodeURIComponent(ticker)}.SA?range=${periodo}&interval=1d&events=div`;
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (radar-investimentos)' },
    signal: AbortSignal.timeout(30_000),
  });
  if (!resp.ok) throw new Error(`Yahoo respondeu ${resp.status} para ${ticker}`);
  return interpretarResposta(await resp.json());
}

// Monta os dados do painel: último cálculo de cada papel, com Bazin e Graham lado a lado.
const ORDEM_SETOR = (a, b) => a.setor.localeCompare(b.setor, 'pt-BR') || a.ticker.localeCompare(b.ticker);

// Resume os dois métodos num sinal só, para o selo do cartão.
export function sinalGeral(bazin, graham) {
  const sinais = [bazin?.sinal, graham?.sinal].filter((s) => s && s !== 'sem_teto');
  if (!sinais.length) return 'sem_teto';
  if (sinais.every((s) => s === 'bom_preco')) return 'bom_preco';
  if (sinais.every((s) => s === 'acima_do_teto')) return 'acima_do_teto';
  if (sinais.length === 1) return sinais[0];
  return 'divergem';
}

export async function montarPainel(banco) {
  const linhas = await banco.consulta(`
    SELECT a.ticker, a.setor, t.metodo,
           to_char(t.data_referencia, 'YYYY-MM-DD') AS data,
           t.preco::float AS preco, t.teto::float AS teto, t.margem::float AS margem,
           t.sinal, t.detalhes
      FROM tetos t
      JOIN ativos a ON a.id = t.ativo_id
     WHERE a.acompanhar
       AND t.data_referencia = (SELECT max(data_referencia) FROM tetos x WHERE x.ativo_id = t.ativo_id)`);

  const porTicker = new Map();
  for (const l of linhas) {
    const item = porTicker.get(l.ticker) ?? { ticker: l.ticker, setor: l.setor, data: l.data, preco: l.preco };
    item[l.metodo] = { teto: l.teto, margem: l.margem, sinal: l.sinal, detalhes: l.detalhes };
    porTicker.set(l.ticker, item);
  }
  const papeis = [...porTicker.values()]
    .map((p) => ({ ...p, sinal: sinalGeral(p.bazin, p.graham) }))
    .sort(ORDEM_SETOR);

  const [ultimaColeta] = await banco.consulta(
    `SELECT finalizada_em, status FROM coletas WHERE finalizada_em IS NOT NULL ORDER BY id DESC LIMIT 1`);
  const parametros = papeis[0]?.bazin?.detalhes ?? {};

  return {
    fechamento: papeis.reduce((d, p) => (p.data > d ? p.data : d), ''),
    atualizadoEm: ultimaColeta?.finalizada_em ?? null,
    parametros: { dyAlvo: parametros.dyAlvo ?? 0.06, margemSeguranca: parametros.margemSeguranca ?? 0.1 },
    papeis,
  };
}

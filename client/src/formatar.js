export const real = (v) =>
  v == null ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const porcentagem = (v) => (v == null ? '—' : `${Math.round(v * 100)}%`);

export const dataCurta = (iso) => {
  if (!iso) return '—';
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });
};

export const ROTULOS = {
  bom_preco: 'Bom preço',
  perto_do_teto: 'Perto do teto',
  acima_do_teto: 'Acima do teto',
  divergem: 'Métodos divergem',
  sem_teto: 'Sem teto',
};

export function textoMargem(margem) {
  if (margem == null) return 'sem teto pelo método';
  const p = Math.abs(Math.round(margem * 100));
  return margem >= 0 ? `${p}% abaixo do teto` : `${p}% acima do teto`;
}

// Classifica o preço em relação ao teto.
//   margem = quanto o preço está abaixo do teto (0,15 = 15% abaixo)
export const PADRAO_MARGEM_SEGURANCA = 0.10;

export function classificar(preco, teto, margemSeguranca = PADRAO_MARGEM_SEGURANCA) {
  if (teto == null || teto <= 0) return { sinal: 'sem_teto', margem: null };
  const margem = Number(((teto - preco) / teto).toFixed(6));
  if (margem >= margemSeguranca) return { sinal: 'bom_preco', margem };
  if (margem >= 0) return { sinal: 'perto_do_teto', margem };
  return { sinal: 'acima_do_teto', margem };
}

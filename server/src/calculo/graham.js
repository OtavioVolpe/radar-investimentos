// Método Graham: preço justo pelo lucro e pelo patrimônio da empresa.
//   teto = √(22,5 × LPA × VPA)
// O 22,5 vem de Benjamin Graham: P/L máximo de 15 × P/VP máximo de 1,5.
// Empresa com prejuízo ou patrimônio negativo não tem teto pelo método.
export function calcularTetoGraham({ lpa, vpa, fator = 22.5 }) {
  if (lpa == null || vpa == null || lpa <= 0 || vpa <= 0) return { teto: null };
  return { teto: Number(Math.sqrt(fator * lpa * vpa).toFixed(4)) };
}

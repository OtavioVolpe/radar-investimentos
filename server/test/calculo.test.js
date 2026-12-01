import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularTetoBazin } from '../src/calculo/bazin.js';
import { classificar } from '../src/calculo/sinal.js';

const anual = (anoInicial, anoFinal, valor) =>
  Array.from({ length: anoFinal - anoInicial + 1 }, (_, i) => ({ dataCom: `${anoInicial + i}-06-01`, valor }));

test('Bazin: média de 5 anos dividida por 6%', () => {
  // R$ 1,20 por ano de 2022 a 2026 → média 1,20 → teto 20,00
  const r = calcularTetoBazin({ proventos: anual(2022, 2026, 1.2), dataReferencia: '2026-11-27', inicioHistorico: '2015-01-02' });
  assert.equal(r.quantidade, 5);
  assert.ok(Math.abs(r.teto - 20) < 0.05, `teto ${r.teto}`);
});

test('Bazin: ignora proventos fora da janela', () => {
  const r = calcularTetoBazin({ proventos: [...anual(2015, 2020, 50), ...anual(2022, 2026, 1.2)], dataReferencia: '2026-11-27', inicioHistorico: '2015-01-02' });
  assert.equal(r.quantidade, 5);
});

test('Bazin: rendimento alvo configurável', () => {
  const r = calcularTetoBazin({ proventos: anual(2022, 2026, 1.2), dataReferencia: '2026-11-27', inicioHistorico: '2015-01-02', dyAlvo: 0.08 });
  assert.ok(Math.abs(r.teto - 15) < 0.05);
});

test('Bazin: papel com 2 anos de bolsa divide por 2, não por 5', () => {
  const r = calcularTetoBazin({ proventos: anual(2025, 2026, 1), dataReferencia: '2026-11-27', inicioHistorico: '2024-11-27' });
  assert.ok(Math.abs(r.mediaAnual - 1) < 0.01, `média ${r.mediaAnual}`);
});

test('Bazin: sem proventos não tem teto', () => {
  assert.equal(calcularTetoBazin({ proventos: [], dataReferencia: '2026-11-27', inicioHistorico: '2015-01-02' }).teto, null);
});

test('sinal: faixas de bom preço, perto e acima do teto', () => {
  assert.equal(classificar(17, 20).sinal, 'bom_preco');      // 15% abaixo
  assert.equal(classificar(19, 20).sinal, 'perto_do_teto');  // 5% abaixo
  assert.equal(classificar(22, 20).sinal, 'acima_do_teto');
  assert.equal(classificar(10, null).sinal, 'sem_teto');
  assert.equal(classificar(18, 20).margem, 0.1);
});

test('Bazin: ano com dividendo extraordinário usa o menor teto', () => {
  // 4 anos pagando 1,00 e um ano pagando 10,00 → 5 anos daria 46,67; usa o menor
  const proventos = [...anual(2022, 2022, 10), ...anual(2023, 2026, 1)];
  const r = calcularTetoBazin({ proventos, dataReferencia: '2026-11-27', inicioHistorico: '2015-01-02' });
  assert.equal(r.ressalva, 'ano_extraordinario');
  assert.ok(r.tetos.cincoAnos > 40);
  assert.ok(Math.abs(r.teto - 16.67) < 0.1, `teto ${r.teto}`);
});

test('Bazin: pagamentos regulares não geram ressalva', () => {
  const r = calcularTetoBazin({ proventos: anual(2022, 2026, 1.2), dataReferencia: '2026-11-27', inicioHistorico: '2015-01-02' });
  assert.equal(r.ressalva, null);
  assert.equal(r.teto, r.tetos.cincoAnos);
});

import { calcularTetoGraham } from '../src/calculo/graham.js';

test('Graham: raiz de 22,5 × LPA × VPA', () => {
  // LPA 2 e VPA 10 → √450 = 21,21
  assert.equal(calcularTetoGraham({ lpa: 2, vpa: 10 }).teto, 21.2132);
});

test('Graham: prejuízo ou patrimônio negativo não tem teto', () => {
  assert.equal(calcularTetoGraham({ lpa: -0.5, vpa: 10 }).teto, null);
  assert.equal(calcularTetoGraham({ lpa: 1, vpa: -3 }).teto, null);
  assert.equal(calcularTetoGraham({ lpa: null, vpa: 3 }).teto, null);
});

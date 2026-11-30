import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { interpretarResposta } from '../src/fontes/yahoo.js';

const exemplo = JSON.parse(await readFile(new URL('./dados/yahoo-petr4.json', import.meta.url), 'utf8'));

test('converte preços diários com data de São Paulo', () => {
  const { precos } = interpretarResposta(exemplo);
  assert.equal(precos.length, 5);
  assert.match(precos[0].data, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(typeof precos[0].fechamento, 'number');
});

test('converte proventos em ordem de data-com', () => {
  const { proventos } = interpretarResposta(exemplo);
  assert.deepEqual(proventos.map((p) => p.dataCom), ['2025-06-02', '2025-08-24']);
  assert.equal(proventos[1].valor, 1.348143);
});

test('ignora dias sem fechamento', () => {
  const copia = structuredClone(exemplo);
  copia.chart.result[0].indicators.quote[0].close[2] = null;
  assert.equal(interpretarResposta(copia).precos.length, 4);
});

test('erro do Yahoo vira exceção legível', () => {
  assert.throws(
    () => interpretarResposta({ chart: { result: null, error: { code: 'Not Found', description: 'No data found' } } }),
    /No data found/,
  );
});

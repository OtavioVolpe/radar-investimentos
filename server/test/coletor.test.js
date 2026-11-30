import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirBanco } from '../src/banco/conexao.js';
import { migrar } from '../src/banco/migrar.js';
import { coletar } from '../src/coletor/coletar.js';
import { sincronizarCarteira } from '../src/carteira/sincronizar.js';

const carteiraTeste = Array.from({ length: 14 }, (_, i) => ({ ticker: i === 13 ? 'FALHA3' : `TEST${i}`, setor: 'Teste' }));

const silencioso = () => {};

function buscaFalsa(ticker, { periodo }) {
  if (ticker === 'FALHA3') throw new Error('fora do ar');
  return {
    precos: [
      { data: '2026-11-26', abertura: 10, maxima: 11, minima: 9, fechamento: 10.5, volume: 100 },
      { data: '2026-11-27', abertura: 10.5, maxima: 12, minima: 10, fechamento: 11, volume: 200 },
    ],
    proventos: periodo === '5y' ? [{ dataCom: '2026-06-02', valor: 0.7 }] : [],
  };
}

test('coleta grava preços e proventos, registra falhas e não duplica', async () => {
  const banco = await abrirBanco({ url: '', emMemoria: true });
  await migrar(banco);
  await sincronizarCarteira(banco, carteiraTeste);

  const r1 = await coletar(banco, { buscar: buscaFalsa, log: silencioso });
  assert.equal(r1.status, 'parcial');
  assert.equal(r1.falhas.length, 1);
  assert.equal(r1.ok.length, 13);

  const r2 = await coletar(banco, { buscar: buscaFalsa, log: silencioso });
  assert.equal(r2.ok.length, 13);

  const [{ n: precos }] = await banco.consulta('SELECT count(*)::int AS n FROM precos_diarios');
  const [{ n: proventos }] = await banco.consulta('SELECT count(*)::int AS n FROM proventos');
  const [{ n: coletas }] = await banco.consulta(`SELECT count(*)::int AS n FROM coletas WHERE status = 'parcial'`);
  assert.equal(precos, 13 * 2);
  assert.equal(proventos, 13);
  assert.equal(coletas, 2);
  await banco.fechar();
});

test('migração roda duas vezes sem erro', async () => {
  const banco = await abrirBanco({ url: '', emMemoria: true });
  assert.equal((await migrar(banco)).length, 1);
  assert.equal((await migrar(banco)).length, 0);
  await banco.fechar();
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirBanco } from '../src/banco/conexao.js';
import { migrar } from '../src/banco/migrar.js';
import { lerCarteira, sincronizarCarteira } from '../src/carteira/sincronizar.js';

test('lê o arquivo de exemplo e padroniza os tickers', async () => {
  const { ativos } = await lerCarteira(new URL('../carteira.exemplo.json', import.meta.url));
  assert.ok(ativos.length > 0);
  assert.ok(ativos.every((a) => a.ticker === a.ticker.toUpperCase() && a.setor));
});

test('papel que sai da lista para de ser acompanhado, mas continua no banco', async () => {
  const banco = await abrirBanco({ url: '', emMemoria: true });
  await migrar(banco);
  await sincronizarCarteira(banco, [{ ticker: 'AAAA3', setor: 'X' }, { ticker: 'BBBB4', setor: 'Y' }]);
  await sincronizarCarteira(banco, [{ ticker: 'BBBB4', setor: 'Z' }]);
  const linhas = await banco.consulta('SELECT ticker, setor, acompanhar FROM ativos ORDER BY ticker');
  assert.deepEqual(linhas, [
    { ticker: 'AAAA3', setor: 'X', acompanhar: false },
    { ticker: 'BBBB4', setor: 'Z', acompanhar: true },
  ]);
  await banco.fechar();
});

test('a carteira pode vir da variável CARTEIRA_JSON', async () => {
  const ambiente = { CARTEIRA_JSON: JSON.stringify({ ativos: [{ ticker: 'xpto3', setor: 'Teste' }] }) };
  const { arquivo, ativos } = await lerCarteira(undefined, { ambiente });
  assert.equal(arquivo, 'variável CARTEIRA_JSON');
  assert.deepEqual(ativos, [{ ticker: 'XPTO3', setor: 'Teste' }]);
});

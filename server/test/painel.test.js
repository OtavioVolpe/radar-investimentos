import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirBanco } from '../src/banco/conexao.js';
import { migrar } from '../src/banco/migrar.js';
import { sincronizarCarteira } from '../src/carteira/sincronizar.js';
import { montarPainel, sinalGeral } from '../src/api/painel.js';
import { criarApp } from '../src/api/servidor.js';

test('sinal geral: concorda quando os dois métodos concordam', () => {
  assert.equal(sinalGeral({ sinal: 'bom_preco' }, { sinal: 'bom_preco' }), 'bom_preco');
  assert.equal(sinalGeral({ sinal: 'acima_do_teto' }, { sinal: 'acima_do_teto' }), 'acima_do_teto');
  assert.equal(sinalGeral({ sinal: 'bom_preco' }, { sinal: 'acima_do_teto' }), 'divergem');
  assert.equal(sinalGeral({ sinal: 'perto_do_teto' }, { sinal: 'sem_teto' }), 'perto_do_teto');
  assert.equal(sinalGeral({ sinal: 'sem_teto' }, { sinal: 'sem_teto' }), 'sem_teto');
});

async function bancoComDados() {
  const banco = await abrirBanco({ url: '', emMemoria: true });
  await migrar(banco);
  await sincronizarCarteira(banco, [{ ticker: 'AAAA3', setor: 'Bancos' }, { ticker: 'BBBB4', setor: 'Elétricas' }]);
  for (const [ticker, metodo, teto, margem, sinal] of [
    ['AAAA3', 'bazin', 20, 0.25, 'bom_preco'], ['AAAA3', 'graham', 30, 0.5, 'bom_preco'],
    ['BBBB4', 'bazin', 10, -0.5, 'acima_do_teto'], ['BBBB4', 'graham', 18, 0.17, 'bom_preco'],
  ]) {
    await banco.consulta(
      `INSERT INTO tetos (ativo_id, data_referencia, metodo, preco, teto, margem, sinal, detalhes)
       SELECT id, '2026-11-30', $2, 15, $3, $4, $5, '{"dyAlvo":0.06,"margemSeguranca":0.1}' FROM ativos WHERE ticker = $1`,
      [ticker, metodo, teto, margem, sinal]);
  }
  return banco;
}

test('painel junta Bazin e Graham por papel', async () => {
  const banco = await bancoComDados();
  const painel = await montarPainel(banco);
  assert.equal(painel.fechamento, '2026-11-30');
  assert.deepEqual(painel.papeis.map((p) => [p.ticker, p.sinal]), [['AAAA3', 'bom_preco'], ['BBBB4', 'divergem']]);
  assert.equal(painel.papeis[0].graham.teto, 30);
  assert.equal(painel.parametros.dyAlvo, 0.06);
  await banco.fechar();
});

test('GET /api/painel responde JSON', async () => {
  const banco = await bancoComDados();
  const servidor = criarApp(banco).listen(0);
  const { port } = servidor.address();
  const resp = await fetch(`http://localhost:${port}/api/painel`);
  assert.equal(resp.status, 200);
  assert.equal((await resp.json()).papeis.length, 2);
  servidor.close();
  await banco.fechar();
});

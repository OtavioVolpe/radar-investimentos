// Servidor do painel: entrega a API e, em produção, o front já compilado.
import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { abrirBanco } from '../banco/conexao.js';
import { migrar } from '../banco/migrar.js';
import { montarPainel } from './painel.js';

export function criarApp(banco) {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/painel', async (_req, res, next) => {
    try {
      res.json(await montarPainel(banco));
    } catch (erro) {
      next(erro);
    }
  });

  const pastaFront = fileURLToPath(new URL('../../../client/dist/', import.meta.url));
  if (existsSync(pastaFront)) {
    app.use(express.static(pastaFront));
    app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile('index.html', { root: pastaFront }));
  }

  app.use((erro, _req, res, _next) => {
    console.error(erro);
    res.status(500).json({ erro: 'Não foi possível montar o painel.' });
  });
  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const banco = await abrirBanco();
  await migrar(banco);
  const porta = Number(process.env.PORT) || 3001;
  criarApp(banco).listen(porta, () => console.log(`API do painel em http://localhost:${porta}`));
}

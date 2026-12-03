// Servidor do painel: entrega a API e, em produção, o front já compilado.
import express from 'express';
import { timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { abrirBanco } from '../banco/conexao.js';
import { migrar } from '../banco/migrar.js';
import { montarPainel } from './painel.js';

// Senha simples (HTTP Basic) para o painel no ar não ficar aberto a qualquer um.
// Só liga quando PAINEL_SENHA existe; no PC, sem a variável, fica aberto.
export function exigirSenha({ usuario = 'radar', senha }) {
  const esperado = Buffer.from(`${usuario}:${senha}`);
  return (req, res, next) => {
    const [tipo, valor] = (req.headers.authorization ?? '').split(' ');
    const recebido = Buffer.from(tipo === 'Basic' && valor ? Buffer.from(valor, 'base64').toString() : '');
    if (recebido.length === esperado.length && timingSafeEqual(recebido, esperado)) return next();
    res.set('WWW-Authenticate', 'Basic realm="Radar Investimentos", charset="UTF-8"').status(401).send('Acesso restrito.');
  };
}

export function criarApp(banco, { senha = process.env.PAINEL_SENHA, usuario = process.env.PAINEL_USUARIO } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.get('/saude', (_req, res) => res.send('ok'));
  if (senha) app.use(exigirSenha({ usuario: usuario || 'radar', senha }));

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

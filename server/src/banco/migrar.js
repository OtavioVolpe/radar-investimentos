// Aplica, em ordem, os arquivos .sql de migracoes/ que ainda não rodaram.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { abrirBanco } from './conexao.js';

const pasta = fileURLToPath(new URL('./migracoes/', import.meta.url));

export async function migrar(banco) {
  await banco.executarScript(`
    CREATE TABLE IF NOT EXISTS migracoes (
      nome TEXT PRIMARY KEY,
      aplicada_em TIMESTAMPTZ NOT NULL DEFAULT now()
    );`);
  const feitas = new Set((await banco.consulta('SELECT nome FROM migracoes')).map((l) => l.nome));
  const arquivos = (await readdir(pasta)).filter((a) => a.endsWith('.sql')).sort();
  const aplicadas = [];
  for (const arquivo of arquivos) {
    if (feitas.has(arquivo)) continue;
    const sql = await readFile(pasta + arquivo, 'utf8');
    await banco.executarScript(`BEGIN;\n${sql}\nCOMMIT;`);
    await banco.consulta('INSERT INTO migracoes (nome) VALUES ($1)', [arquivo]);
    aplicadas.push(arquivo);
  }
  return aplicadas;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const banco = await abrirBanco();
  const aplicadas = await migrar(banco);
  console.log(aplicadas.length ? `Migrações aplicadas: ${aplicadas.join(', ')}` : 'Banco já atualizado.');
  await banco.fechar();
}

// Lê a lista de papéis e deixa a tabela `ativos` igual a ela.
// Ordem de leitura: variável CARTEIRA_JSON (usada no servidor e no GitHub Actions,
// guardada como segredo) → server/carteira.json (local, fora do Git) → exemplo.
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const arquivoPessoal = fileURLToPath(new URL('../../carteira.json', import.meta.url));
const arquivoExemplo = fileURLToPath(new URL('../../carteira.exemplo.json', import.meta.url));

export async function lerCarteira(caminho, { ambiente = process.env } = {}) {
  let arquivo;
  let conteudo;
  if (!caminho && ambiente.CARTEIRA_JSON) {
    arquivo = 'variável CARTEIRA_JSON';
    conteudo = ambiente.CARTEIRA_JSON;
  } else {
    arquivo = caminho ?? (existsSync(arquivoPessoal) ? arquivoPessoal : arquivoExemplo);
    conteudo = await readFile(arquivo, 'utf8');
  }
  const { ativos } = JSON.parse(conteudo);
  if (!Array.isArray(ativos) || ativos.length === 0) throw new Error(`Nenhum papel em ${arquivo}`);
  return {
    arquivo,
    ativos: ativos.map(({ ticker, setor }) => {
      if (!ticker || !setor) throw new Error(`Papel sem ticker ou setor em ${arquivo}`);
      return { ticker: ticker.trim().toUpperCase(), setor: setor.trim() };
    }),
  };
}

// Papéis da lista ficam acompanhados; os que saíram da lista param de ser
// acompanhados, mas o histórico deles continua no banco.
export async function sincronizarCarteira(banco, ativos) {
  for (const { ticker, setor } of ativos) {
    await banco.consulta(
      `INSERT INTO ativos (ticker, setor, acompanhar) VALUES ($1, $2, TRUE)
       ON CONFLICT (ticker) DO UPDATE SET setor = EXCLUDED.setor, acompanhar = TRUE`,
      [ticker, setor],
    );
  }
  await banco.consulta(
    `UPDATE ativos SET acompanhar = FALSE WHERE NOT (ticker = ANY($1::text[]))`,
    [ativos.map((a) => a.ticker)],
  );
}

// Abre o banco, aplica as migrações e deixa a lista de papéis em dia.
export async function prepararBanco() {
  const { abrirBanco } = await import('../banco/conexao.js');
  const { migrar } = await import('../banco/migrar.js');
  const banco = await abrirBanco();
  await migrar(banco);
  const { arquivo, ativos } = await lerCarteira();
  await sincronizarCarteira(banco, ativos);
  const origem = arquivo.endsWith('exemplo.json') ? 'exemplo' : arquivo.startsWith('variável') ? 'variável de ambiente' : 'carteira.json';
  console.log(`Carteira: ${ativos.length} papéis (${origem})
`);
  return banco;
}

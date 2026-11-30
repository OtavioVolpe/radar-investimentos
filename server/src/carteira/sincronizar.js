// Lê a lista de papéis e deixa a tabela `ativos` igual a ela.
// server/carteira.json é pessoal e fica fora do Git; sem ele, usa o exemplo.
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const arquivoPessoal = fileURLToPath(new URL('../../carteira.json', import.meta.url));
const arquivoExemplo = fileURLToPath(new URL('../../carteira.exemplo.json', import.meta.url));

export async function lerCarteira(caminho) {
  const arquivo = caminho ?? (existsSync(arquivoPessoal) ? arquivoPessoal : arquivoExemplo);
  const { ativos } = JSON.parse(await readFile(arquivo, 'utf8'));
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

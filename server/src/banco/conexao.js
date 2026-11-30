// Conexão com o banco.
// Com DATABASE_URL: PostgreSQL de verdade (Neon, Aiven...) pelo driver `pg`.
// Sem DATABASE_URL: PGlite, um Postgres embutido que roda no próprio Node,
// salvo em server/.dados/ — assim dá pra desenvolver sem instalar nada.
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { mkdirSync } from 'node:fs';

const pastaDados = fileURLToPath(new URL('../../.dados/pglite', import.meta.url));

export async function abrirBanco({ url = process.env.DATABASE_URL, emMemoria = false } = {}) {
  if (url) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: url, ssl: { rejectUnauthorized: false } });
    return {
      tipo: 'postgres',
      consulta: async (sql, params = []) => (await pool.query(sql, params)).rows,
      executarScript: async (sql) => { await pool.query(sql); },
      fechar: () => pool.end(),
    };
  }

  const { PGlite } = await import('@electric-sql/pglite');
  if (!emMemoria) mkdirSync(path.dirname(pastaDados), { recursive: true });
  const db = emMemoria ? new PGlite() : new PGlite(path.resolve(pastaDados));
  await db.waitReady;
  return {
    tipo: emMemoria ? 'pglite-memoria' : 'pglite',
    consulta: async (sql, params = []) => (await db.query(sql, params)).rows,
    executarScript: async (sql) => { await db.exec(sql); },
    fechar: () => db.close(),
  };
}

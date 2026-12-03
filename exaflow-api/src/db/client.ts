import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { createEnv } from '../env';

const env = createEnv();

let sql: ReturnType<typeof postgres> | null = null;
let db: ReturnType<typeof drizzle> | null = null;

if (env.DATABASE_URL) {
  sql = postgres(env.DATABASE_URL, {
    prepare: undefined,
    max: 10,
    connect_timeout: 10,
  });
  db = drizzle(sql);
} else {
  console.warn('⚠️  Melewati pembuatan koneksi database karena DATABASE_URL kosong.');
}

export { sql, db };

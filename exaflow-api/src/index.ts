import 'dotenv/config';
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { createEnv } from './env';
import { db, sql } from './db/client';

const app = new Hono();

// Health check
app.get('/health', (c) => {
  return c.json({
    status: 'ok',
    service: 'exaflow-api',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

// Cek konfigurasi env
app.get('/env-check', (c) => {
  const env = createEnv();
  return c.json({
    environment: env.ENVIRONMENT,
    databaseConfigured: !!env.DATABASE_URL,
    jwtConfigured: !!env.JWT_SECRET,
    firebaseProjectId: env.FIREBASE_PROJECT_ID,
  });
});

// Cek koneksi database (butuh DATABASE_URL & Supabase aktif)
app.get('/db-test', async (c) => {
  if (!sql) {
    return c.json(
      {
        database: 'not_configured',
        message: 'DATABASE_URL belum diatur. Silakan isi di .env.',
      },
      503
    );
  }

  try {
    const result = await sql`SELECT 1 AS ok`;
    return c.json({ database: 'connected', result });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('❌ DB test error:', message);
    return c.json(
      {
        database: 'error',
        message,
      },
      500
    );
  }
});

const port = Number(process.env.PORT) || 8787;

serve({
  fetch: app.fetch,
  port,
});

console.log(`🚀 ExaFlow API berjalan di http://localhost:${port}`);
console.log(`   Health : http://localhost:${port}/health`);
console.log(`   Env    : http://localhost:${port}/env-check`);

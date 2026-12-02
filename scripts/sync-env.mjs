#!/usr/bin/env node
/**
 * Sinkronisasi .env terpusat → file env per aplikasi.
 *
 * Sumber : <root>/.env
 * Output :
 *   - exaflow-web/.env.local   (NEXT_PUBLIC_* + SESSION_COOKIE_NAME)
 *   - exaflow-api/.dev.vars    (semua variabel backend)
 *
 * Jalankan: npm run env:sync
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const envPath = join(root, '.env');

if (!existsSync(envPath)) {
  console.error('❌ File .env tidak ditemukan di root.');
  console.error('   Salin dulu: Copy-Item .env.example .env');
  process.exit(1);
}

const raw = readFileSync(envPath, 'utf8');

/** @type {Array<[string, string]>} */
const entries = [];

for (const line of raw.split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;

  const eq = trimmed.indexOf('=');
  if (eq === -1) continue;

  const key = trimmed.slice(0, eq).trim();
  let value = trimmed.slice(eq + 1).trim();

  // buang kutip pembungkus jika ada
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1);
  }

  entries.push([key, value]);
}

const WEB_KEYS = (key) => key.startsWith('NEXT_PUBLIC_') || key === 'SESSION_COOKIE_NAME';

const API_KEYS = new Set([
  'ENVIRONMENT',
  'DATABASE_URL',
  'JWT_SECRET',
  'JWT_ISSUER',
  'JWT_AUDIENCE',
  'FIREBASE_PROJECT_ID',
  'SEKOLAH_API_URL',
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
  'CORS_ORIGINS',
  'PUBLIC_API_AUTH_ENABLED',
]);

const webEntries = entries.filter(([key]) => WEB_KEYS(key));
const apiEntries = entries.filter(([key]) => API_KEYS.has(key));

const header = (target) =>
  [
    '# ============================================================',
    `# AUTO-GENERATED oleh scripts/sync-env.mjs → ${target}`,
    '# JANGAN edit manual. Ubah file .env di root lalu jalankan ulang.',
    '# ============================================================',
    '',
  ].join('\n');

const toLines = (list) => list.map(([key, value]) => `${key}=${value}`).join('\n');

function writeEnv(dir, filename, list, target) {
  const fullDir = join(root, dir);
  mkdirSync(fullDir, { recursive: true });
  const fullPath = join(fullDir, filename);
  writeFileSync(fullPath, `${header(target)}\n${toLines(list)}\n`, 'utf8');
  console.log(`✅ ${dir}/${filename}  (${list.length} variabel)`);
}

writeEnv('exaflow-web', '.env.local', webEntries, 'exaflow-web');
writeEnv('exaflow-api', '.dev.vars', apiEntries, 'exaflow-api');

const empty = entries.filter(([, value]) => value === '').map(([key]) => key);
if (empty.length > 0) {
  console.warn('\n⚠️  Variabel berikut masih kosong:');
  for (const key of empty) console.warn(`   - ${key}`);
}

console.log('\nSelesai. File hasil generate sudah masuk .gitignore.');

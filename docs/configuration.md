# Konfigurasi Layanan — ExaFlow

Dokumen ini menjelaskan **nama variabel**, **cara memperoleh**, dan **di mana
menyimpannya** untuk Firebase, Supabase, dan Cloudinary.

> ⚠️ **Jangan pernah menulis nilai asli (API key, password, secret) di dokumen
> ini atau di repo.** Nilai asli hanya disimpan di:
> - `.env.local` (frontend, lokal)
> - `.dev.vars` (backend, lokal)
> - Vercel Environment Variables (frontend)
> - Cloudflare Secrets (backend)

---

## 0. Mulai cepat: `.env` terpusat

Semua variabel lokal disimpan di **satu file** `exaflow/.env` (gitignored).
File `.env.example` di-commit sebagai template.

```
exaflow/
├── .env                    # nilai asli — JANGAN commit
├── .env.example            # template — commit
├── .gitignore
├── package.json
├── scripts/
│   └── sync-env.mjs        # memecah .env ke tiap app
├── exaflow-web/
│   └── .env.local          # hasil generate — gitignored
└── exaflow-api/
    └── .dev.vars           # hasil generate — gitignored
```

Alur:

```powershell
Set-Location E:\project\exaflow
Copy-Item .env.example .env    # sekali saja
# isi nilai asli di .env
npm run env:sync
```

Script memecah otomatis:

| Sumber | Tujuan |
|---|---|
| `NEXT_PUBLIC_*` + `SESSION_COOKIE_NAME` | `exaflow-web/.env.local` |
| `DATABASE_URL`, `JWT_*`, `FIREBASE_PROJECT_ID`, `CLOUDINARY_*`, `CORS_ORIGINS`, `ENVIRONMENT`, `PUBLIC_API_AUTH_ENABLED` | `exaflow-api/.dev.vars` |

Produksi **tidak** memakai file ini:

- Frontend → Vercel Environment Variables
- Backend → Cloudflare Secrets (`wrangler secret put`)

> Jalankan `npm run env:sync` **setelah** folder `exaflow-web` dan `exaflow-api`
> dibuat, agar `create-next-app` tidak menganggap foldernya tidak kosong.

---

## 1. Peta layanan

| Layanan | Dipakai oleh | Jenis kredensial |
|---|---|---|
| **Firebase Auth** | Web (login Google), API (verifikasi token) | Web config (publik) + Project ID |
| **Supabase Postgres** | API (database) | Connection string (rahasia) |
| **Cloudinary** | API (upload gambar) | Cloud name + API key + API secret |

---

## 2. Firebase

### 2.1 Yang dibutuhkan

| Variabel | Rahasia? | Dipakai di |
|---|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Tidak (publik) | Web |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Tidak | Web |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Tidak | Web |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Tidak | Web |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Tidak | Web (opsional) |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Tidak | Web (opsional) |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | Tidak | Web (opsional) |
| `FIREBASE_PROJECT_ID` | Tidak | API (issuer/audience verifikasi) |

> **Service account JSON tidak diperlukan** di arsitektur baru.
> Backend memverifikasi ID token memakai **JWKS publik** Firebase:
> `https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com`

### 2.2 Dari mana

1. Buka [Firebase Console](https://console.firebase.google.com).
2. Pilih project ExaFlow.
3. **Project settings** (gear) → **General** → bagian **Your apps**.
4. Pilih app Web → **SDK setup and configuration** → **Config**.
5. Salin objek `firebaseConfig`:
   ```js
   {
     apiKey: "...",
     authDomain: "exaflow.firebaseapp.com",
     projectId: "exaflow",
     storageBucket: "exaflow.appspot.com",
     messagingSenderId: "...",
     appId: "...",
     measurementId: "..."
   }
   ```
6. Aktifkan login Google: **Authentication** → **Sign-in method** → **Google** → Enable.
7. Tambahkan domain yang diizinkan: **Authentication** → **Settings** → **Authorized domains**:
   - `localhost`
   - `exaflow.app`
   - `www.exaflow.app`
   - `*.vercel.app` (untuk preview, opsional)

### 2.3 Disimpan di mana

**Frontend (`exaflow-web`)**

- Lokal: `exaflow-web/.env.local`
- Produksi: Vercel → Project → Settings → Environment Variables

```env
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=exaflow.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=exaflow
NEXT_PUBLIC_FIREBASE_APP_ID=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=...
```

**Backend (`exaflow-api`)**

- Lokal: `exaflow-api/.dev.vars`
- Produksi: Cloudflare secret

```env
FIREBASE_PROJECT_ID=exaflow
```

### 2.4 Mapping dari Laravel lama

| Variabel lama (`.env` Laravel) | Frontend baru | Backend baru |
|---|---|---|
| `FIREBASE_API_KEY` | `NEXT_PUBLIC_FIREBASE_API_KEY` | — |
| `FIREBASE_AUTH_DOMAIN` | `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | — |
| `FIREBASE_PROJECT_ID` / `FIREBASE_FE_PROJECT_ID` | `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `FIREBASE_PROJECT_ID` |
| `FIREBASE_APP_ID` | `NEXT_PUBLIC_FIREBASE_APP_ID` | — |
| `FIREBASE_MESSAGING_SENDER_ID` | `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | — |
| `FIREBASE_STORAGE_BUCKET` | `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | — |
| `FIREBASE_MEASUREMENT_ID` | `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | — |
| `FIREBASE_DATABASE_URL` | — | — (tidak dipakai; aplikasi tidak memakai Realtime Database) |
| `FIREBASE_CREDENTIALS` (service account) | — | **opsional**, lihat §2.5 |

Nilai lama saat ini ada di:
`E:\project\roomroom\.env` dan `E:\project\roomroom\storage\firebase_credentials.json`
(file JSON **tidak** perlu dibawa ke arsitektur baru).

### 2.5 Service account `FIREBASE_CREDENTIALS` (opsional)

File `storage/firebase_credentials.json` dari Laravel lama **tidak diperlukan**
di arsitektur baru. Alasannya:

| Kebutuhan | Laravel lama | ExaFlow |
|---|---|---|
| Verifikasi ID token dari client | Firebase Admin SDK (service account) | `jose` + **JWKS publik** — tanpa service account |
| Buat/ubah user | Admin SDK | Tidak dilakukan (user dibuat saat login pertama) |
| Custom claims / role | Admin SDK | Disimpan di tabel `users.role` |
| Revoke refresh token | Admin SDK | Tabel `refresh_tokens` milik sendiri |

JWKS yang dipakai:

```
https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com
```

Kapan service account **masih dibutuhkan**?

- Ingin memanggil `auth().setCustomUserClaims()` (mis. menaruh `sekolah_id` di
  custom claim Firebase).
- Ingin memanggil `auth().revokeRefreshTokens(uid)` untuk memaksa logout semua
  device.
- Ingin menghapus user Firebase saat user dihapus dari aplikasi.
- Ingin memakai Firestore / Cloud Storage Firebase.

Kalau salah satu dibutuhkan, simpan sebagai **satu baris** di `.env` root:

```env
FIREBASE_CREDENTIALS={"type":"service_account","project_id":"...","private_key":"-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n","client_email":"..."}
```

Aturan:

1. Newline di dalam `private_key` ditulis sebagai `\n` (escape), bukan baris baru asli.
2. Bungkus dengan kutip tunggal di `.env` agar shell/parsing tidak merusak isi:
   `FIREBASE_CREDENTIALS='{"type":...}'`.
3. Variabel ini **tidak** masuk `API_KEYS` di `scripts/sync-env.mjs`, jadi tidak
   otomatis ikut ke `.dev.vars`. Kalau mau dipakai, tambahkan manual ke
   `exaflow-api/.dev.vars` atau `wrangler secret put FIREBASE_CREDENTIALS`.
4. **Jangan** pernah menaruhnya di variabel `NEXT_PUBLIC_*` — itu akan ter-bundle
   ke browser.
5. Kalau private key pernah terekspos (chat, screenshot, commit), **rotasi** di
   Google Cloud Console → IAM → Service Accounts → Keys → hapus key lama →
   buat key baru.

---

## 3. Supabase (Postgres)

### 3.1 Yang dibutuhkan

| Variabel | Rahasia? | Dipakai di |
|---|---|---|
| `DATABASE_URL` | Ya | API |

Format:

```
postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?sslmode=require
```

- **Port 6543** → connection pooling, dipakai Worker saat runtime.
- **Port 5432** → direct connection, dipakai untuk migrasi (`drizzle-kit`).

### 3.2 Dari mana

1. Buka [Supabase Dashboard](https://supabase.com/dashboard).
2. Pilih project.
3. **Project Settings** → **Database**.
4. Bagian **Connection string** → pilih **URI**.
5. Pilih mode **Connection pooling** (port `6543`) untuk `DATABASE_URL`.
6. Ganti `<password>` dengan password database project.
7. Untuk migrasi, salin juga **Direct connection** (port `5432`).

### 3.3 Disimpan di mana

**Backend (`exaflow-api`)**

- Lokal: `exaflow-api/.dev.vars`
- Produksi: Cloudflare secret **atau** Hyperdrive binding

```env
DATABASE_URL=postgresql://postgres.xxxx:password@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?sslmode=require
```

Jika memakai **Hyperdrive** (disarankan):

```powershell
npx wrangler hyperdrive create exaflow-db --connection-string="postgresql://..."
```

Lalu binding `HYPERDRIVE` di `wrangler.jsonc`. Worker membaca
`c.env.HYPERDRIVE.connectionString`.

### 3.4 Mapping dari Laravel lama

| Variabel lama | Baru |
|---|---|
| `DB_CONNECTION=pgsql` | implisit (driver `postgres`) |
| `DB_HOST` | bagian host `DATABASE_URL` |
| `DB_PORT` | `6543` (pooler) / `5432` (migrasi) |
| `DB_DATABASE` | path `/postgres` |
| `DB_USERNAME` | `postgres.<project-ref>` |
| `DB_PASSWORD` | password di `DATABASE_URL` |
| `DB_SSLMODE=require` | `?sslmode=require` |

### 3.5 Catatan

- Jangan memakai **service role key** Supabase di frontend.
- Frontend **tidak** terhubung langsung ke Supabase; semua lewat API.
- Simpan password di password manager; rotasi jika bocor.

---

## 4. Cloudinary

### 4.1 Yang dibutuhkan

| Variabel | Rahasia? | Dipakai di |
|---|---|---|
| `CLOUDINARY_CLOUD_NAME` | Tidak | API |
| `CLOUDINARY_API_KEY` | Ya | API |
| `CLOUDINARY_API_SECRET` | Ya | API |
| `CLOUDINARY_URL` | Ya | Lama saja (tidak dipakai API baru) |

### 4.2 Dari mana

1. Buka [Cloudinary Console](https://console.cloudinary.com).
2. Pilih **Product Environment**.
3. **Dashboard** → **Product Environment Credentials**.
4. Salin:
   - Cloud name
   - API key
   - API secret

### 4.3 Disimpan di mana

**Backend (`exaflow-api`)**

- Lokal: `exaflow-api/.dev.vars`
- Produksi: Cloudflare secrets

```env
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
```

### 4.4 Mapping dari Laravel lama

| Variabel lama | Baru |
|---|---|
| `CLOUDINARY_CLOUD_NAME` | `CLOUDINARY_CLOUD_NAME` |
| `CLOUDINARY_API_KEY` | `CLOUDINARY_API_KEY` |
| `CLOUDINARY_API_SECRET` | `CLOUDINARY_API_SECRET` |
| `CLOUDINARY_URL` | tidak dipakai (simpan sebagai referensi) |

---

## 4A. API Sekolah Indonesia (lookup NPSN)

Dipakai backend untuk `GET /schools/lookup?npsn=...` — mengisi nama sekolah,
provinsi, kabupaten, kecamatan saat user melengkapi profil.

| Variabel | Rahasia? | Dipakai di |
|---|---|---|
| `SEKOLAH_API_URL` | Tidak | API |

Nilai default:

```env
SEKOLAH_API_URL=https://api-sekolah-indonesia.vercel.app/sekolah
```

Catatan:

- Ini layanan pihak ketiga tanpa API key. Kalau layanan mati/berubah, cukup
  ganti URL-nya di satu tempat (env), tanpa ubah kode.
- Backend **wajib** punya timeout (5 detik) + cache hasil lookup 24 jam di
  Cloudflare KV, supaya tidak bergantung penuh pada layanan eksternal.
- Mapping dari Laravel lama: `SEKOLAH_API_URL` → `SEKOLAH_API_URL` (nama sama).

---

## 5. Tabel lengkap per environment

### 5.1 `exaflow-web` (Vercel)

| Variable | Wajib | Contoh |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Ya | `https://api.exaflow.app/api/v1` |
| `NEXT_PUBLIC_APP_URL` | Ya | `https://exaflow.app` |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Ya | `AIza...` |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Ya | `exaflow.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Ya | `exaflow` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Ya | `1:123:web:abc` |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Tidak | `123456789` |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Tidak | `exaflow.appspot.com` |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | Tidak | `G-XXXX` |
| `SESSION_COOKIE_NAME` | Tidak | `exaflow_rt` |

### 5.2 `exaflow-api` (Cloudflare Workers)

| Variable | Wajib | Secret? |
|---|---|---|
| `DATABASE_URL` | Ya | Ya |
| `JWT_SECRET` | Ya | Ya |
| `JWT_ISSUER` | Ya | Tidak |
| `JWT_AUDIENCE` | Ya | Tidak |
| `FIREBASE_PROJECT_ID` | Ya | Tidak |
| `SEKOLAH_API_URL` | Ya | Tidak |
| `CLOUDINARY_CLOUD_NAME` | Ya | Tidak |
| `CLOUDINARY_API_KEY` | Ya | Ya |
| `CLOUDINARY_API_SECRET` | Ya | Ya |
| `CORS_ORIGINS` | Ya | Tidak |
| `PUBLIC_API_AUTH_ENABLED` | Tidak | Tidak |
| `ENVIRONMENT` | Ya | Tidak |
| `FIREBASE_CREDENTIALS` | Tidak | Ya (opsional, lihat §2.5) |

---

## 6. Perintah menyimpan secret

### 6.1 Cloudflare (produksi)

```powershell
Set-Location E:\project\exaflow\exaflow-api

npx wrangler secret put DATABASE_URL
npx wrangler secret put JWT_SECRET
npx wrangler secret put FIREBASE_PROJECT_ID
npx wrangler secret put CLOUDINARY_CLOUD_NAME
npx wrangler secret put CLOUDINARY_API_KEY
npx wrangler secret put CLOUDINARY_API_SECRET
```

Cek daftar secret (tanpa nilai):

```powershell
npx wrangler secret list
```

### 6.2 Vercel (produksi)

Lewat dashboard:

1. Vercel → Project `exaflow-web` → **Settings** → **Environment Variables**.
2. Tambahkan variabel `NEXT_PUBLIC_*` untuk Production, Preview, Development.
3. Redeploy.

Atau lewat CLI:

```powershell
Set-Location E:\project\exaflow\exaflow-web
npx vercel env add NEXT_PUBLIC_API_URL
```

---

## 7. File lokal (jangan di-commit)

> File `exaflow-web/.env.local` dan `exaflow-api/.dev.vars` **dihasilkan otomatis**
> oleh `npm run env:sync` dari `.env` di root. Jangan edit manual — ubah `.env`
> lalu jalankan ulang perintah tersebut.

### 7.1 `exaflow-api/.dev.vars`

```env
DATABASE_URL=postgresql://postgres.xxxx:password@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?sslmode=require
JWT_SECRET=...
JWT_ISSUER=exaflow-api
JWT_AUDIENCE=exaflow-clients
FIREBASE_PROJECT_ID=exaflow
SEKOLAH_API_URL=https://api-sekolah-indonesia.vercel.app/sekolah
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
CORS_ORIGINS=http://localhost:3000
ENVIRONMENT=development
# opsional, lihat §2.5
# FIREBASE_CREDENTIALS={"type":"service_account",...}
```

### 7.2 `exaflow-web/.env.local`

```env
NEXT_PUBLIC_API_URL=http://localhost:8787/api/v1
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=exaflow.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=exaflow
NEXT_PUBLIC_FIREBASE_APP_ID=...
```

### 7.3 `.gitignore` wajib berisi

```gitignore
.env
.env.local
.env.*.local
.dev.vars
*.pem
storage/firebase_credentials.json
```

---

## 8. Generate `JWT_SECRET`

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Simpan hasilnya langsung ke Cloudflare secret / `.dev.vars`. Jangan pakai ulang
secret yang sama untuk staging dan produksi.

---

## 9. Checklist keamanan

- [ ] `.env.local` dan `.dev.vars` tidak pernah di-commit.
- [ ] `storage/firebase_credentials.json` tidak dibawa ke repo baru.
- [ ] `CLOUDINARY_API_SECRET` dan `DATABASE_URL` hanya ada di Cloudflare secret.
- [ ] `JWT_SECRET` berbeda antara staging dan produksi.
- [ ] Service role key Supabase tidak dipakai di frontend.
- [ ] Authorized domain Firebase dibatasi (bukan `*`).
- [ ] API key Cloudinary dirotasi jika pernah terekspos.
- [ ] Service account Firebase dirotasi jika private key pernah terekspos.

---

## 10. Mapping lengkap variabel Laravel lama

Seluruh isi `E:\project\roomroom\.env` dipetakan di sini supaya tidak ada yang
"hilang" tanpa penjelasan.

### 10.1 Dipakai (dipindah ke `.env` baru)

| Laravel lama | ExaFlow | Catatan |
|---|---|---|
| `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`, `DB_SSLMODE` | `DATABASE_URL` | digabung jadi satu URL |
| `FIREBASE_API_KEY` | `NEXT_PUBLIC_FIREBASE_API_KEY` | |
| `FIREBASE_AUTH_DOMAIN` | `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | |
| `FIREBASE_PROJECT_ID` / `FIREBASE_FE_PROJECT_ID` | `NEXT_PUBLIC_FIREBASE_PROJECT_ID` + `FIREBASE_PROJECT_ID` | |
| `FIREBASE_APP_ID` | `NEXT_PUBLIC_FIREBASE_APP_ID` | |
| `FIREBASE_MESSAGING_SENDER_ID` | `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | |
| `FIREBASE_STORAGE_BUCKET` | `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | |
| `FIREBASE_MEASUREMENT_ID` | `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | |
| `SEKOLAH_API_URL` | `SEKOLAH_API_URL` | backend, lookup NPSN |
| `API_AUTH_ENABLED` | `PUBLIC_API_AUTH_ENABLED` | |
| `CLOUDINARY_CLOUD_NAME` | `CLOUDINARY_CLOUD_NAME` | |
| `CLOUDINARY_API_KEY` | `CLOUDINARY_API_KEY` | |
| `CLOUDINARY_API_SECRET` | `CLOUDINARY_API_SECRET` | |

### 10.2 Opsional (tidak wajib)

| Laravel lama | ExaFlow | Catatan |
|---|---|---|
| `FIREBASE_CREDENTIALS` (service account JSON) | `FIREBASE_CREDENTIALS` (opsional) | hanya jika pakai Admin SDK — §2.5 |
| `CLOUDINARY_URL` | — | hanya format gabungan; nilai sudah dipecah ke 3 variabel |

### 10.3 Diganti oleh database (bukan env lagi)

| Laravel lama | Pengganti |
|---|---|
| `API_TOKEN` (satu token global) | tabel `school_api_keys` — **satu API key per sekolah**, bisa di-regenerate dari UI |

### 10.4 Tidak dipakai lagi (khusus Laravel / fitur dihapus)

| Variabel | Alasan |
|---|---|
| `APP_NAME`, `APP_ENV`, `APP_KEY`, `APP_DEBUG`, `APP_URL`, `APP_LOCALE`, `APP_FALLBACK_LOCALE`, `APP_FAKER_LOCALE`, `APP_MAINTENANCE_DRIVER` | milik framework Laravel; Next.js/Hono punya mekanismenya sendiri |
| `BCRYPT_ROUNDS` | tidak ada password lokal (auth via Firebase) |
| `LOG_CHANNEL`, `LOG_STACK`, `LOG_DEPRECATIONS_CHANNEL`, `LOG_LEVEL` | diganti structured logging Worker (`ENVIRONMENT`) |
| `SESSION_DRIVER`, `SESSION_LIFETIME`, `SESSION_ENCRYPT`, `SESSION_PATH`, `SESSION_DOMAIN` | diganti JWT + cookie `SESSION_COOKIE_NAME` |
| `BROADCAST_CONNECTION`, `QUEUE_CONNECTION`, `CACHE_STORE`, `MEMCACHED_HOST`, `REDIS_*` | tidak ada worker/queue Redis; cron pakai Cloudflare Cron Triggers |
| `FILESYSTEM_DISK`, `AWS_*` | gambar ke Cloudinary |
| `MAIL_*` | belum ada fitur email (out of scope) |
| `VITE_APP_NAME` | diganti `NEXT_PUBLIC_APP_URL` |
| `FIREBASE_DATABASE_URL` | aplikasi tidak memakai Realtime Database |

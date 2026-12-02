# PRD — ExaFlow Backend (Hono)

| Field | Value |
|---|---|
| Produk | ExaFlow — Bank Soal & CBT Sekolah |
| Dokumen | Product Requirements Document — Backend |
| Versi | 1.0.0 |
| Status | Draft |
| Tanggal | 2 Desember 2026 |
| Pemilik | ExaFlow Engineering |
| Terkait | `docs/prd-frontend.md`, `docs/configuration.md`, `shared/contract/openapi.yaml` |
| Stack | Hono, TypeScript, Cloudflare Workers, Drizzle ORM, Supabase Postgres |

---

## 1. Ringkasan

ExaFlow API adalah backend tunggal yang melayani:

- **Web** (Next.js di Vercel)
- **Mobile** (Flutter, fase berikutnya)
- **Integrasi eksternal** (API siswa dengan API key per sekolah)

Backend berjalan di **Cloudflare Workers** menggunakan **Hono**, terhubung ke
**Supabase Postgres**, memverifikasi login **Firebase**, dan menyimpan gambar di
**Cloudinary**.

Seluruh bentuk request/response didefinisikan di
`shared/contract/openapi.yaml` sebagai **single source of truth**.

---

## 2. Tujuan

1. Menyediakan REST API yang konsisten, tervalidasi, dan aman untuk multi-tenant.
2. Menjaga isolasi data antar sekolah pada lapisan server (bukan hanya UI).
3. Menjadi satu-satunya pintu tulis ke database.
4. Mendukung web dan mobile tanpa duplikasi logika.
5. Menjaga performa di edge (cold start rendah, query terindeks).

---

## 3. Ruang lingkup

### 3.1 In scope

- Auth: verifikasi Firebase ID token, terbitkan access + refresh JWT.
- Profil & lookup sekolah (NPSN).
- Dashboard summary.
- CRUD mata pelajaran, kelas, soal, jadwal ujian, siswa.
- Relasi jadwal ↔ kelas, jadwal ↔ guru, jadwal ↔ soal.
- Token ujian (generate & reset).
- Toggle status jadwal & mapel.
- Import soal & siswa dari baris JSON (hasil parsing client).
- Upload gambar ke Cloudinary.
- API key per sekolah + endpoint publik data siswa.
- Kelola pengguna sekolah (admin).
- Cron: nonaktifkan jadwal kedaluwarsa, bersihkan refresh token.

### 3.2 Out of scope

- Pelaksanaan ujian siswa (sesi ujian, jawaban, timer).
- Penilaian & laporan hasil.
- Pembayaran/langganan.
- Notifikasi email/push.
- Parsing file Excel/Word di server (dilakukan di client).

---

## 4. Arsitektur

```
┌─────────────────────┐      ┌─────────────────────┐
│ Next.js (Vercel)    │      │ Flutter (mobile)    │
└──────────┬──────────┘      └──────────┬──────────┘
           │  HTTPS + Bearer JWT        │
           └─────────────┬──────────────┘
                         ▼
        ┌────────────────────────────────┐
        │ Hono @ Cloudflare Workers      │
        │                                │
        │  Router → Middleware → Handler │
        │  Zod validation                │
        │  JWT auth + RBAC               │
        │  Rate limiting                 │
        └───────┬───────────┬────────────┘
                │           │
      ┌─────────▼───┐   ┌───▼──────────┐   ┌──────────────┐
      │ Supabase    │   │ Cloudinary   │   │ Firebase     │
      │ Postgres    │   │ (gambar)     │   │ (ID token)   │
      │ via         │   └──────────────┘   └──────────────┘
      │ Hyperdrive  │
      └─────────────┘
```

### 4.1 Komponen

| Komponen | Peran |
|---|---|
| Hono | Routing, middleware, handler |
| Zod | Validasi request & parsing tipe |
| Drizzle ORM | Query builder + migration |
| postgres.js | Driver Postgres edge-compatible |
| Cloudflare Hyperdrive | Connection pooling ke Supabase |
| Cloudflare Cron Triggers | Job terjadwal |
| Cloudflare KV / WAF | Rate limiting |
| Cloudinary REST API | Upload & transformasi gambar |
| `jose` | Verifikasi Firebase ID token & tanda tangan JWT |

### 4.2 Struktur folder (usulan)

```
exaflow-api/
├── src/
│   ├── index.ts              # entry + router utama
│   ├── env.ts                # tipe environment
│   ├── db/
│   │   ├── client.ts
│   │   └── schema.ts
│   ├── middleware/
│   │   ├── auth.ts
│   │   ├── role.ts
│   │   ├── tenant.ts
│   │   ├── rate-limit.ts
│   │   └── error.ts
│   ├── modules/
│   │   ├── auth/
│   │   ├── schools/
│   │   ├── dashboard/
│   │   ├── subjects/
│   │   ├── classes/
│   │   ├── questions/
│   │   ├── exams/
│   │   ├── students/
│   │   ├── imports/
│   │   ├── users/
│   │   ├── api-keys/
│   │   └── public/
│   ├── lib/
│   │   ├── jwt.ts
│   │   ├── firebase.ts
│   │   ├── cloudinary.ts
│   │   ├── pagination.ts
│   │   └── errors.ts
│   └── cron.ts
├── drizzle/
│   └── migrations/
├── test/
├── wrangler.jsonc
├── package.json
└── tsconfig.json
```

---

## 5. Shared contract

**File:** `shared/contract/openapi.yaml`
**Types:** `shared/types/api.ts`

Aturan:

1. Setiap endpoint baru/changed **wajib** memperbarui `openapi.yaml`.
2. Handler memvalidasi request dengan Zod yang **selaras** dengan schema.
3. Response harus lolos validasi kontrak (contract test di CI).
4. JSON `snake_case`; path `/api/v1`.
5. Breaking change → naikkan versi (`/api/v2`).

---

## 6. Auth & JWT

### 6.1 Alur login

```
Client (web/mobile)
  │  Firebase signInWithPopup / signInWithCredential
  │  → id_token
  ▼
POST /api/v1/auth/firebase { id_token }
  │
  ├─ Verifikasi tanda tangan & klaim:
  │    issuer  = https://securetoken.google.com/<FIREBASE_PROJECT_ID>
  │    audience= <FIREBASE_PROJECT_ID>
  │    exp     = belum kedaluwarsa
  │    sub     = uid Firebase
  │
  ├─ Upsert user berdasarkan email
  │    (nama awal dari klaim, jangan menimpa nama yang sudah diisi)
  │
  ├─ Terbitkan access token (JWT, 15 menit)
  └─ Terbitkan refresh token (opaque, 30 hari)
  ▼
{ access_token, refresh_token, user, requires_profile_completion }
```

Verifikasi Firebase memakai **JWKS publik**:

```
https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com
```

`jose` → `createRemoteJWKSet` + `jwtVerify`. Tidak memerlukan service account
di Worker.

### 6.2 Access token

- Algoritma: HS256 dengan `JWT_SECRET` (minimal 32 byte acak).
- Masa berlaku: **15 menit**.
- Claims:

| Claim | Isi |
|---|---|
| `sub` | `users.id` (string) |
| `sekolah_id` | `users.sekolah_id` |
| `role` | `admin` / `teacher` |
| `name` | nama tampilan |
| `email` | email |
| `iss` | `exaflow-api` |
| `aud` | `exaflow-clients` |
| `iat`, `exp` | waktu terbit/kedaluwarsa |
| `jti` | id unik token |

### 6.3 Refresh token

- Format: 64 byte acak, base64url.
- Disimpan di tabel `refresh_tokens` sebagai **SHA-256 hash** (bukan plaintext).
- Masa berlaku: **30 hari**, rotasi setiap kali dipakai.
- Rotasi: token lama ditandai `revoked_at`, token baru diterbitkan.
- Deteksi reuse: jika token yang sudah dirotasi dipakai lagi → revoke seluruh
  sesi user tersebut.
- Logout: revoke token yang dikirim (atau semua jika tidak dikirim).

### 6.4 Profil belum lengkap

- Endpoint selain `/auth/me`, `/auth/complete-profile`, `/schools/lookup`
  menolak user dengan `profile_completed = false` → `403 PROFILE_INCOMPLETE`.
- `POST /auth/complete-profile`:
  - Cari/buat sekolah dari NPSN.
  - Jika user pertama di sekolah → `role = admin`.
  - Jika bukan → `role = teacher` (kecuali sudah admin).

### 6.5 Logout & revoke

- `POST /auth/logout` menghapus refresh token aktif.
- Perubahan role/password tidak ada (auth sepenuhnya Firebase).
- Admin dapat menurunkan admin lain; sesi lama tetap berlaku sampai access token
  kedaluwarsa (maks 15 menit).

---

## 7. Multi-tenant & otorisasi

### 7.1 Prinsip

1. `sekolah_id` **selalu** berasal dari JWT, bukan dari body/query/header.
2. Setiap query wajib menyertakan filter `sekolah_id`.
3. Resource dari sekolah lain → `403 FORBIDDEN` (bukan `404`, kecuali ingin
   menyembunyikan keberadaan resource).
4. Admin hanya mengelola sekolahnya sendiri.
5. Guru hanya mengakses data yang ditugaskan.

### 7.2 Matriks akses

| Resource | Admin | Guru |
|---|---|---|
| Dashboard | Semua sekolahnya | Miliknya |
| Mata pelajaran | CRUD | — |
| Kelas | Lihat, tambah, hapus | Lihat |
| Soal | Semua sekolahnya | Miliknya + kolaboratif |
| Jadwal | Semua sekolahnya | Aktif & ditugaskan |
| Soal per jadwal | Semua | Jadwal yang diampu |
| Siswa | CRUD | CRUD (sekolahnya) |
| Import | Semua jadwal | Jadwal aktif yang diampu |
| Pengguna | Lihat & ubah role | — |
| API key | Lihat & regenerate | — |
| API publik siswa | — | — (API key) |

### 7.3 Middleware

```
requestId → cors → logger → rateLimit → auth → profileGuard → tenant → role → handler
```

- `auth`: parse `Authorization: Bearer`, verifikasi JWT, isi `c.set('user', ...)`.
- `profileGuard`: tolak jika profil belum lengkap.
- `tenant`: helper `sekolahId(c)`.
- `role('admin')`: batasi endpoint admin.

---

## 8. Data model

Database: **Postgres (Supabase)**. Semua tabel memakai `id bigserial` (kecuali
disebutkan), `created_at`, `updated_at`.

### 8.1 `sekolah`

| Kolom | Tipe | Catatan |
|---|---|---|
| id | bigserial | PK |
| uuid | uuid | unik |
| npsn | varchar(30) | unik |
| sekolah | varchar | nama sekolah |
| bentuk | varchar(20) | |
| status | varchar(10) | |
| alamat_jalan | text | |
| lintang, bujur | varchar(30) | |
| kode_prop, propinsi | varchar | |
| kode_kab_kota, kabupaten_kota | varchar | |
| kode_kec, kecamatan | varchar | |
| api_id | varchar | |

### 8.2 `users`

| Kolom | Tipe | Catatan |
|---|---|---|
| id | bigserial | PK |
| uuid | uuid | unik |
| name | varchar | |
| email | varchar | unik |
| firebase_uid | varchar | unik, nullable |
| role | varchar(20) | `admin` / `teacher` |
| sekolah_id | bigint | FK `sekolah`, nullable |
| phone | varchar(30) | |
| address | text | |
| date_of_birth | date | |
| gender | varchar(20) | `male`/`female`/`other` |
| profile_photo_url | text | |
| profile_completed | boolean | default false |
| created_at, updated_at | timestamptz | |

Catatan migrasi: kolom `password` lama boleh dipertahankan nullable, tidak dipakai.

### 8.3 `refresh_tokens` (baru)

| Kolom | Tipe | Catatan |
|---|---|---|
| id | bigserial | PK |
| user_id | bigint | FK `users`, cascade |
| token_hash | char(64) | SHA-256 hex, unik |
| user_agent | text | opsional |
| ip_address | varchar(45) | opsional |
| expires_at | timestamptz | |
| revoked_at | timestamptz | nullable |
| replaced_by | bigint | nullable, token pengganti |
| created_at | timestamptz | |

Index: `(user_id)`, `(token_hash)`, `(expires_at)`.

### 8.4 `subjects`

| Kolom | Tipe |
|---|---|
| id, uuid, sekolah_id | |
| name | varchar(255) |
| code | varchar(30) |
| description | text |
| is_active | boolean default true |

Unik: `(sekolah_id, name)`.

### 8.5 `kelas`

| Kolom | Tipe |
|---|---|
| id, sekolah_id | |
| name | varchar(100) |
| code | varchar(30) |

Unik: `(sekolah_id, name)`.

### 8.6 `questions`

| Kolom | Tipe | Catatan |
|---|---|---|
| id, uuid, sekolah_id, user_id | | |
| subject_id | bigint | nullable |
| import_id | bigint | nullable |
| class_level | varchar(30) | |
| topic | varchar | |
| question_text | text | wajib |
| option_a..option_e | text | A–D wajib, E opsional |
| correct_option | char(1) | A–E |
| explanation | text | |
| difficulty | varchar(10) | mudah/sedang/sulit |
| cognitive_level | varchar(5) | C1–C6 |
| is_shared | boolean | default false |
| images | jsonb | array `{url,target,alt}` |
| question_image_url | text | |
| option_a_image_url .. option_e_image_url | text | |
| text_hash | char(64) | sha256 untuk duplikat |
| usage_count | integer | default 0 |
| last_used_at | timestamptz | |

Index: `(sekolah_id)`, `(user_id)`, `(subject_id)`, `(difficulty)`,
`(sekolah_id, text_hash)`.

Catatan: kolom legacy `correct_answer`, `score`, `deleted_at` **dihapus**;
`correct_option` menjadi satu-satunya kunci jawaban.

### 8.7 `question_imports`

| Kolom | Tipe |
|---|---|
| id, uuid, sekolah_id, user_id | |
| exam_id | bigint nullable |
| file_name | varchar |
| status | varchar(20) `preview`/`completed`/`cancelled` |
| total_rows, success_count, failed_count | integer |
| payload | jsonb nullable |

### 8.8 `exam_schedules`

| Kolom | Tipe | Catatan |
|---|---|---|
| id, uuid, sekolah_id, user_id | | |
| subject_name | varchar(255) | free-text |
| title | varchar(255) | |
| description | text | |
| token | varchar(6) | unik per sekolah |
| start_time, end_time | timestamptz | |
| duration | integer | menit |
| total_questions | integer | |
| questions_per_student | integer | |
| is_active | boolean | default false |
| is_collaborative | boolean | default false |

Index: `(sekolah_id, is_active)`, `(sekolah_id, start_time)`, `(end_time)`.

Kolom legacy (`subject_id`, `exam_date`, `exam_time`, `close_date`,
`duration_minutes`, `question_count`, `notes`) dipertahankan sementara untuk
migrasi, tetapi **tidak dipakai** API baru.

### 8.9 Pivot

| Tabel | Kolom | Unik |
|---|---|---|
| `exam_kela` | exam_id, kelas_id | `(exam_id, kelas_id)` |
| `exam_question` | exam_id, question_id | `(exam_id, question_id)` |
| `exam_schedule_user` | exam_id, user_id, question_count | `(exam_id, user_id)` |

### 8.10 `students`

| Kolom | Tipe |
|---|---|
| id, sekolah_id, user_id | |
| nisn | varchar(20) |
| full_name | varchar wajib |
| kelas | varchar(50) |
| phone, nik, religion, gender | |
| birth_place, birth_date, birth_village, birth_district | |
| father_name, mother_name, guardian_name, parent_phone | |

Index: `(sekolah_id)`, `(sekolah_id, nisn)`, `(sekolah_id, kelas)`.

### 8.11 `school_api_keys`

| Kolom | Tipe |
|---|---|
| id, sekolah_id (unik), user_id | |
| api_key | varchar(80) unik |

Catatan keamanan: simpan hash + prefix; tampilkan plaintext hanya sekali saat
generate (rekomendasi fase 2).

### 8.12 `audit_logs` (rekomendasi)

| Kolom | Tipe |
|---|---|
| id, sekolah_id, user_id | |
| action | varchar(100) |
| entity_type, entity_id | |
| before, after | jsonb |
| ip_address, user_agent | |
| created_at | timestamptz |

### 8.13 Relasi

```
sekolah 1─N users
sekolah 1─N subjects, questions, exams, students, kelas, api_keys
users   1─N questions
users   1─N refresh_tokens
users   M─N exams (exam_schedule_user)
exams   M─N kelas (exam_kela)
exams   M─N questions (exam_question)
exams   1─N question_imports
```

---

## 9. Konvensi API

### 9.1 Envelope

Sukses:

```json
{ "data": { ... } }
```

List:

```json
{
  "data": [ ... ],
  "meta": { "page": 1, "per_page": 15, "total": 120, "last_page": 8 }
}
```

Gagal:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Data yang dikirim tidak valid.",
    "details": [{ "field": "title", "message": "Judul wajib diisi." }]
  }
}
```

### 9.2 Pagination

- Query: `page` (default 1), `per_page` (default 15, maks 100).
- Response `meta` selalu ada untuk list.

### 9.3 Tanggal & waktu

- Simpan & kirim **ISO 8601 UTC** (`2026-12-02T09:00:00.000Z`).
- Frontend menampilkan dalam `Asia/Jakarta`.

### 9.4 Idempotensi

- `POST /exams/{id}/toggle-status` dan `/subjects/{id}/toggle` bersifat toggle;
  frontend mengirim aksi eksplisit (bukan sekadar toggle) pada fase 2 jika perlu.

### 9.5 Versi

- Prefix `/api/v1`.
- Perubahan aditif tidak menaikkan versi.
- Perubahan breaking → `/api/v2` + masa transisi 90 hari.

---

## 10. Katalog endpoint

| Method | Path | Role | Ringkasan |
|---|---|---|---|
| GET | `/health` | publik | Health check |
| POST | `/auth/firebase` | publik | Tukar ID token |
| POST | `/auth/refresh` | publik | Rotasi token |
| POST | `/auth/logout` | login | Revoke token |
| GET | `/auth/me` | login | Profil |
| POST | `/auth/complete-profile` | login | Lengkapi profil |
| GET | `/schools/lookup` | login | Lookup NPSN |
| GET | `/dashboard/summary` | login | Statistik |
| GET | `/subjects` | login | List mapel |
| POST | `/subjects` | admin | Tambah mapel |
| PUT | `/subjects/{id}` | admin | Ubah mapel |
| DELETE | `/subjects/{id}` | admin | Hapus mapel |
| POST | `/subjects/{id}/toggle` | admin | Toggle aktif |
| GET | `/classes` | login | List kelas |
| POST | `/classes` | login | Tambah kelas |
| DELETE | `/classes/{id}` | login | Hapus kelas |
| GET | `/questions` | login | List soal |
| POST | `/questions` | login | Buat soal |
| GET | `/questions/{id}` | login | Detail soal |
| PUT | `/questions/{id}` | login | Ubah soal |
| DELETE | `/questions/{id}` | login | Hapus soal |
| POST | `/questions/bulk-delete` | login | Hapus massal |
| POST | `/questions/{id}/toggle-share` | login | Toggle share |
| POST | `/uploads/image` | login | Upload gambar |
| GET | `/exams` | login | List jadwal |
| POST | `/exams` | admin | Buat jadwal |
| GET | `/exams/{id}` | login | Detail jadwal |
| PUT | `/exams/{id}` | admin | Ubah jadwal |
| DELETE | `/exams/{id}` | admin | Hapus jadwal |
| POST | `/exams/{id}/refresh-token` | admin | Reset token |
| POST | `/exams/{id}/toggle-status` | admin | Toggle aktif |
| GET | `/exams/{id}/questions` | login | Soal jadwal |
| POST | `/exams/{id}/questions/bulk-detach` | login | Detach massal |
| DELETE | `/exams/{id}/questions/{qid}` | login | Detach satu |
| GET | `/students` | login | List siswa |
| POST | `/students` | login | Tambah siswa |
| GET | `/students/{id}` | login | Detail siswa |
| PUT | `/students/{id}` | login | Ubah siswa |
| DELETE | `/students/{id}` | login | Hapus siswa |
| POST | `/students/import` | login | Import baris |
| GET | `/students/import/template` | login | Template xlsx |
| POST | `/imports/questions` | login | Import soal |
| GET | `/imports` | login | Riwayat import |
| GET | `/imports/templates/excel` | login | Template xlsx |
| GET | `/imports/templates/word` | login | Template docx |
| GET | `/users` | admin | List pengguna |
| POST | `/users/{id}/make-admin` | admin | Naikkan admin |
| POST | `/users/{id}/demote-admin` | admin | Turunkan admin |
| GET | `/api-keys` | admin | Lihat API key |
| POST | `/api-keys/generate` | admin | Buat API key |
| POST | `/api-keys/regenerate` | admin | Regenerate |
| GET | `/public/students` | API key | Data siswa publik |

Detail request/response: lihat `shared/contract/openapi.yaml`.

---

## 11. Aturan bisnis

1. **Satu soal boleh terhubung ke banyak jadwal** (`exam_question`).
2. **Satu jadwal boleh punya banyak soal**; jumlah soal terkait tidak membatasi
   aktivasi jadwal.
3. **Aktivasi jadwal tidak memerlukan jumlah soal tertentu.** Status aktif hanya
   menentukan apakah guru dapat melihat & mengisi soal.
4. Guru hanya dapat membuat/mengubah soal pada jadwal **aktif** yang
   **ditugaskan** kepadanya.
5. Jika `teacher_ids` kosong saat membuat jadwal → semua admin sekolah
   ditugaskan.
6. Token ujian: 6 karakter uppercase, dibuat otomatis, unik per sekolah.
7. `questions_per_student` **harus lebih kecil** dari `total_questions`.
8. Kelas diturunkan dari `students.kelas` (distinct) dan disinkronkan ke `kelas`.
9. Hapus mapel ditolak jika masih memiliki soal (`409`).
10. Tidak bisa menurunkan admin terakhir sekolah (`409`).
11. User pertama sekolah otomatis admin.
12. Guru melihat soal miliknya + soal `is_shared` pada jadwal kolaboratif.
13. Semua akses lintas sekolah → `403`.
14. Jadwal dengan `end_time < now()` dinonaktifkan otomatis oleh cron.
15. Hapus soal/siswa bersifat **permanen** (tanpa soft delete).

---

## 12. Validasi (Zod)

### 12.1 Auth

| Field | Aturan |
|---|---|
| `id_token` | string wajib |
| `refresh_token` | string wajib |
| `name` | string 1–255 |
| `phone` | regex `^[0-9]{10,12}$` |
| `npsn` | string 1–30 |
| `address` | string 1–500 |
| `date_of_birth` | date, sebelum hari ini |
| `gender` | `male`/`female`/`other` |

### 12.2 Soal

| Field | Aturan |
|---|---|
| `exam_ids` | array int, min 1, semua milik sekolah |
| `question_text` | string wajib |
| `option_a..d` | string wajib |
| `option_e` | string opsional |
| `correct_option` | enum A–E |
| `difficulty` | enum mudah/sedang/sulit (opsional) |
| `cognitive_level` | enum C1–C6 (opsional) |
| `images` | array `{url, target, alt?}` |

### 12.3 Jadwal

| Field | Aturan |
|---|---|
| `subject_name` | string 1–255 |
| `kelas_ids` | array int min 1, milik sekolah |
| `teacher_ids` | array int opsional, milik sekolah |
| `title` | string 1–255 |
| `start_time` | datetime |
| `end_time` | datetime > `start_time` |
| `duration` | int ≥ 1 |
| `total_questions` | int ≥ 1 |
| `questions_per_student` | int ≥ 1 dan `< total_questions` |

### 12.4 Siswa

| Field | Aturan |
|---|---|
| `full_name` | string 1–255 wajib |
| `nisn` | string ≤ 20 |
| `kelas` | string ≤ 50 |
| `gender` | `Laki-laki`/`Perempuan` |
| `birth_date` | date valid |

### 12.5 Import

- `rows` array min 1.
- Soal: teks & opsi A–D & `correct_answer` wajib; `correct_answer` A–E.
- Siswa: `full_name` wajib per baris.
- Baris gagal tidak membatalkan baris lain; dihitung di `failed_count`.

---

## 13. Error codes

| HTTP | Code | Kapan |
|---|---|---|
| 400 | `BAD_REQUEST` | Request tidak bisa diproses |
| 401 | `UNAUTHORIZED` | Token tidak ada/invalid/expired |
| 401 | `INVALID_REFRESH_TOKEN` | Refresh token tidak valid/reuse |
| 403 | `FORBIDDEN` | Lintas sekolah / bukan pemilik |
| 403 | `PROFILE_INCOMPLETE` | Profil belum lengkap |
| 404 | `NOT_FOUND` | Resource tidak ada |
| 409 | `CONFLICT` | Aturan bisnis (mapel masih dipakai, admin terakhir) |
| 422 | `VALIDATION_ERROR` | Zod gagal |
| 429 | `RATE_LIMITED` | Melebihi batas |
| 500 | `INTERNAL_ERROR` | Error tak terduga |
| 502 | `UPSTREAM_ERROR` | Cloudinary/Firebase gagal |

Format `details` untuk 422:

```json
[{ "field": "questions_per_student", "message": "Harus lebih kecil dari total_questions." }]
```

---

## 14. Background jobs

### 14.1 Cron nonaktifkan jadwal kedaluwarsa

- Jadwal: setiap 5 menit (`*/5 * * * *`).
- Query:

```sql
UPDATE exam_schedules
SET is_active = false, updated_at = now()
WHERE is_active = true AND end_time < now();
```

### 14.2 Bersihkan refresh token

- Jadwal: harian (`0 3 * * *`).
- Hapus token `expires_at < now() - interval '7 days'` atau `revoked_at` lama.

### 14.3 Idempotensi

- Cron aman dijalankan berulang (query berbasis kondisi).
- Gunakan advisory lock atau `WHERE` condition agar tidak dobel proses.

---

## 15. Storage & upload

### 15.1 Alur

```
Client (base64 data URL)
  → POST /uploads/image
  → validasi MIME & ukuran (maks 2 MB)
  → tanda tangan Cloudinary (HMAC-SHA1)
  → upload REST API
  → { url }
```

### 15.2 Aturan

- MIME diizinkan: `image/png`, `image/jpeg`, `image/webp`, `image/gif`.
- Ukuran maks 2 MB setelah decode.
- Folder Cloudinary: `exaflow/questions`.
- Nama file: `q_<uuid>`.
- Simpan URL `https` di database.
- Jangan menyimpan binary di Postgres.

### 15.3 Fallback

Jika Cloudinary gagal → `502 UPSTREAM_ERROR`; client menampilkan opsi coba lagi.

---

## 16. Keamanan

1. **Tenant isolation**: setiap query difilter `sekolah_id` dari JWT.
2. **Mass assignment**: hanya field yang diizinkan yang dipetakan ke insert/update.
3. **SQL injection**: Drizzle parameterized query; tidak ada string concat.
4. **XSS**: API mengembalikan JSON; frontend men-sanitasi HTML dari Word.
5. **Rate limiting**:

| Endpoint | Batas |
|---|---|
| `POST /auth/firebase` | 10/menit per IP |
| `POST /auth/refresh` | 30/menit per IP |
| Endpoint login | 120/menit per user |
| `POST /imports/questions` | 10/menit per user |
| `GET /public/students` | 60/menit per API key |

6. **CORS**: allowlist origin, `Authorization` dan `Content-Type` diizinkan.
7. **Secret**: `JWT_SECRET`, `CLOUDINARY_API_SECRET`, `DATABASE_URL` disimpan
   sebagai Cloudflare secret, tidak di repo.
8. **API key publik**: disimpan hashed (fase 2), rotasi langsung mematikan key lama.
9. **Audit log** untuk aksi admin (buat/hapus jadwal, ubah role, regenerate key).
10. **Headers**: `X-Content-Type-Options: nosniff`, `Referrer-Policy`, HSTS.

---

## 17. Performa & caching

- Index wajib pada semua kolom filter (lihat data model).
- Pagination server-side; tidak ada `SELECT *` tanpa limit.
- Dashboard summary di-cache 30 detik di Cloudflare Cache API / KV.
- Daftar mapel aktif di-cache 10 menit per sekolah.
- Query list memakai `select` kolom terbatas (hindari payload besar).
- Target p95:

| Endpoint | Target |
|---|---|
| `GET /exams` | < 250 ms |
| `GET /questions` | < 300 ms |
| `GET /dashboard/summary` | < 400 ms (cache hit < 50 ms) |
| `POST /questions` | < 350 ms |

---

## 18. Observability

- **Request ID** di setiap response (`X-Request-Id`).
- Log terstruktur JSON: method, path, status, durasi, user_id, sekolah_id.
- Error 5xx dikirim ke Sentry (opsional) dengan request ID.
- Metrik Cloudflare: request count, error rate, CPU time.
- Alert: error rate > 2% selama 5 menit.

---

## 19. Environment & deployment

### 19.1 Environment variables

| Variable | Wajib | Catatan |
|---|---|---|
| `DATABASE_URL` | ya | Supabase pooler (port 6543) |
| `JWT_SECRET` | ya | ≥ 32 byte acak |
| `JWT_ISSUER` | ya | `exaflow-api` |
| `JWT_AUDIENCE` | ya | `exaflow-clients` |
| `FIREBASE_PROJECT_ID` | ya | untuk issuer/audience |
| `SEKOLAH_API_URL` | ya | `https://api-sekolah-indonesia.vercel.app/sekolah` (lookup NPSN) |
| `CLOUDINARY_CLOUD_NAME` | ya | |
| `CLOUDINARY_API_KEY` | ya | |
| `CLOUDINARY_API_SECRET` | ya | |
| `CORS_ORIGINS` | ya | dipisah koma |
| `PUBLIC_API_AUTH_ENABLED` | tidak | default `true` |
| `ENVIRONMENT` | ya | `production`/`staging` |
| `FIREBASE_CREDENTIALS` | tidak | **opsional** — hanya jika memakai Firebase Admin SDK (custom claims/revoke). Verifikasi ID token memakai JWKS publik, jadi service account tidak wajib. Lihat `docs/configuration.md` §2.5 |

### 19.2 `wrangler.jsonc` (ringkas)

```jsonc
{
  "name": "exaflow-api",
  "main": "src/index.ts",
  "compatibility_date": "2026-01-01",
  "compatibility_flags": ["nodejs_compat"],
  "hyperdrive": [{ "binding": "HYPERDRIVE", "id": "<id>" }],
  "triggers": { "crons": ["*/5 * * * *", "0 3 * * *"] },
  "observability": { "enabled": true }
}
```

### 19.3 Deploy

```bash
npm run db:migrate     # drizzle-kit migrate
npx wrangler deploy
```

- Custom domain: `api.exaflow.app`.
- Staging: `api-staging.exaflow.app` + Supabase branch.

### 19.4 Sumber kredensial (Supabase, Firebase, Cloudinary)

Nilai kredensial **tidak ditulis di PRD**. Panduan lengkap ada di
**`docs/configuration.md`**. Ringkasan:

| Layanan | Variabel | Diambil dari | Disimpan di |
|---|---|---|---|
| Supabase | `DATABASE_URL` | Supabase → Project Settings → Database → Connection string (pooler, port 6543) | Cloudflare secret / Hyperdrive |
| Firebase | `FIREBASE_PROJECT_ID` | Firebase Console → Project settings → General | Cloudflare secret |
| Cloudinary | `CLOUDINARY_CLOUD_NAME` | Cloudinary Console → Dashboard → Product Environment Credentials | Cloudflare secret |
| Cloudinary | `CLOUDINARY_API_KEY` | idem | Cloudflare secret |
| Cloudinary | `CLOUDINARY_API_SECRET` | idem | Cloudflare secret |
| JWT | `JWT_SECRET` | dibuat sendiri (random 48 byte) | Cloudflare secret |

Perintah menyimpan secret:

```powershell
Set-Location E:\project\exaflow\exaflow-api
npx wrangler secret put DATABASE_URL
npx wrangler secret put JWT_SECRET
npx wrangler secret put FIREBASE_PROJECT_ID
npx wrangler secret put CLOUDINARY_CLOUD_NAME
npx wrangler secret put CLOUDINARY_API_KEY
npx wrangler secret put CLOUDINARY_API_SECRET
```

Catatan penting:

- **Tidak perlu** membawa `storage/firebase_credentials.json` dari Laravel;
  verifikasi ID token memakai JWKS publik.
- `DATABASE_URL` untuk runtime memakai port **6543** (pooler); migrasi Drizzle
  memakai port **5432** (direct).
- Frontend tidak pernah memegang `DATABASE_URL`, `CLOUDINARY_API_SECRET`, atau
  `JWT_SECRET`.

---

## 20. Migrasi dari Laravel

| Langkah | Aksi |
|---|---|
| 1 | Buat tabel `refresh_tokens`, `audit_logs` |
| 2 | Backfill `correct_option` dari `correct_answer`, lalu hapus `correct_answer` |
| 3 | Hapus `score` & `deleted_at` (sudah dilakukan di Laravel) |
| 4 | Pastikan `exam_schedules.subject_name` terisi |
| 5 | Tambah index baru |
| 6 | Deploy Hono ke staging, arahkan ke Supabase staging |
| 7 | Contract test + UAT frontend |
| 8 | Cutover produksi (maintenance 30 menit) |
| 9 | Laravel read-only 1 minggu, lalu arsipkan |

Catatan:

- Jangan menjalankan migrasi destruktif tanpa backup.
- Gunakan Supabase branching untuk uji migrasi.
- Pertahankan kolom legacy sampai cutover selesai.

---

## 21. Testing

| Jenis | Alat | Cakupan |
|---|---|---|
| Unit | Vitest | util JWT, pagination, validasi |
| Integration | Vitest + Workers pool | handler + DB test |
| Contract | Validasi response vs OpenAPI | semua endpoint |
| E2E | Playwright (frontend) | alur login → buat soal → jadwal |
| Load | k6 | 100 req/detik pada list |

Definition of done:

- Coverage unit + integration ≥ 80% untuk modul inti.
- Semua endpoint punya minimal 1 test sukses + 1 test gagal.
- Contract test lulus di CI sebelum deploy.

---

## 22. Milestone

| Fase | Durasi | Deliverable |
|---|---|---|
| M1 — Fondasi | 1 minggu | Hono, Drizzle, env, health, error envelope, auth JWT |
| M2 — Auth & profil | 1 minggu | Firebase verify, refresh rotation, profil, lookup sekolah |
| M3 — Master data | 1 minggu | Subjects, classes, students, dashboard |
| M4 — Bank soal | 1,5 minggu | Questions CRUD, upload, share, bulk |
| M5 — Jadwal | 1 minggu | Exams CRUD, token, toggle, relasi, detach |
| M6 — Import | 1 minggu | Import soal & siswa, template |
| M7 — Admin & publik | 1 minggu | Users, API keys, public students, rate limit |
| M8 — Hardening | 1 minggu | Cron, audit, observability, load test, contract test |

---

## 23. Acceptance criteria

- [ ] Login Firebase berhasil dan user baru tersimpan.
- [ ] Refresh token dirotasi; reuse token lama memicu revoke.
- [ ] Tidak ada endpoint yang bisa membaca data sekolah lain.
- [ ] Guru ditolak (`403`) saat mengakses jadwal nonaktif/tidak ditugaskan.
- [ ] Toggle status jadwal tidak memerlukan jumlah soal.
- [ ] Reset token menghasilkan 6 karakter uppercase unik.
- [ ] `questions_per_student >= total_questions` ditolak `422`.
- [ ] Hapus mapel yang masih dipakai menghasilkan `409`.
- [ ] Admin terakhir tidak bisa diturunkan (`409`).
- [ ] Cron menonaktifkan jadwal kedaluwarsa.
- [ ] Upload gambar > 2 MB ditolak `422`.
- [ ] API publik menolak tanpa API key (`401`).
- [ ] Semua response list memiliki `meta`.
- [ ] Contract test lulus 100%.

---

## 24. Risiko & open questions

| Risiko | Mitigasi |
|---|---|
| Batas CPU Workers untuk import besar | Parsing di client; kirim batch 100–200 baris |
| Koneksi Postgres dari edge | Hyperdrive + pooler Supabase |
| Firebase Admin tidak kompatibel Workers | Verifikasi JWKS dengan `jose` |
| Cloudinary SDK Node tidak kompatibel | Panggil REST API + signature manual |
| Token JWT bocor | Umur pendek 15 menit + rotasi refresh |
| Migrasi kolom legacy | Backup + staging branch + cutover bertahap |
| Rate limit terdistribusi | Cloudflare WAF + KV |

**Open questions:**

1. Apakah API key disimpan hashed sejak MVP atau fase 2?
2. Apakah perlu endpoint `GET /audit-logs` untuk admin?
3. Batas maksimum baris import per request (usulan 200)?
4. Apakah guru boleh menghapus soal miliknya yang sudah dipakai jadwal lain?
5. Perlu dukungan multi-sekolah per user (saat ini 1 user = 1 sekolah)?

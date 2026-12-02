# PRD — ExaFlow Frontend (Next.js)

| Field | Value |
|---|---|
| Produk | ExaFlow — Bank Soal & CBT Sekolah |
| Dokumen | Product Requirements Document — Frontend |
| Versi | 1.0.0 |
| Status | Draft |
| Tanggal | 2 Desember 2026 |
| Pemilik | ExaFlow Engineering |
| Terkait | `docs/prd-backend.md`, `docs/configuration.md`, `shared/contract/openapi.yaml` |
| Stack | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, shadcn/ui |

---

## 1. Ringkasan

ExaFlow adalah aplikasi bank soal dan penjadwalan ujian (CBT) untuk sekolah.
Dokumen ini mendefinisikan kebutuhan **frontend** yang dibangun dengan Next.js
dan di-deploy ke **Vercel**.

Frontend **tidak memiliki database sendiri**. Seluruh data diambil dari
**ExaFlow API** (Hono di Cloudflare Workers) melalui kontrak `openapi.yaml`.

Tujuan utama frontend:

1. Menyediakan UI cepat, responsif, dan mudah dipakai guru serta admin sekolah.
2. Menjaga isolasi data per sekolah (multi-tenant) di sisi tampilan.
3. Menjadi klien pertama dari kontrak API yang juga dipakai mobile (Flutter).

---

## 2. Latar belakang & masalah

Versi saat ini (Laravel + Blade) memiliki keterbatasan:

- UI server-rendered sehingga interaksi terasa lambat (reload halaman).
- Import soal/siswa masih menunggu proses server.
- Sulit dipakai ulang oleh aplikasi mobile.
- Logika bisnis dan tampilan tercampur di controller + Blade.

Frontend baru memisahkan tanggung jawab:

- **Next.js** → tampilan, interaksi, parsing file di browser.
- **Hono** → otorisasi, validasi akhir, persistensi, integrasi Cloudinary.

---

## 3. Tujuan & metrik keberhasilan

| Tujuan | Metrik |
|---|---|
| UI responsif | LCP < 2,5 detik pada 4G; Lighthouse Performance ≥ 90 |
| Interaksi tanpa reload | Aksi utama (toggle status, reset token, hapus) selesai < 1 detik |
| Import besar | 500 soal ter-parse & terkirim < 60 detik di browser modern |
| Konsistensi kontrak | 0 field mismatch antara frontend dan `openapi.yaml` |
| Aksesibilitas | WCAG 2.1 AA untuk alur utama (kontras, keyboard, label) |

---

## 4. Ruang lingkup

### 4.1 In scope

- Login Google via Firebase + pertukaran token ke API.
- Lengkapi profil & lookup sekolah berdasarkan NPSN.
- Dashboard ringkasan.
- Bank soal: list, filter, detail, tambah, edit, hapus, hapus massal, share.
- Jadwal ujian: card list, tambah, edit, hapus, reset token, toggle aktif.
- Soal per jadwal: lihat, hapus satu, hapus massal.
- Import soal: Excel, Word teks, Word + gambar (parsing di browser).
- Data siswa: CRUD, import Excel, unduh template.
- Mata pelajaran (admin): CRUD + toggle.
- Kelola pengguna (admin): daftar, jadikan admin, turunkan admin.
- Kelola API (admin): lihat, generate, regenerate API key.
- Landing page publik.
- Dark mode opsional (fase lanjutan).

### 4.2 Out of scope

- Pelaksanaan ujian oleh siswa (timer, autosave, submit jawaban).
- Penilaian otomatis dan laporan hasil.
- Manajemen langganan/pembayaran.
- Notifikasi push/email.
- Aplikasi mobile (dokumen terpisah, memakai API yang sama).

---

## 5. Pengguna & role

| Role | Deskripsi | Akses utama |
|---|---|---|
| **Admin** | Pendaftar pertama sekolah / dinaikkan admin | Semua data sekolahnya, kelola pengguna & API key |
| **Guru** | Pengguna yang melengkapi profil setelah admin | Hanya jadwal aktif yang ditugaskan; soal miliknya + soal kolaboratif |
| **Publik** | Tanpa login | Landing page; API siswa memakai API key (bukan UI) |

Aturan tampilan:

- Guru **tidak melihat** menu Mata Pelajaran, Kelola Pengguna, Kelola API.
- Guru **tidak melihat** jadwal nonaktif atau jadwal yang tidak ditugaskan.
- Semua halaman kecuali landing & login memerlukan sesi.

---

## 6. Arsitektur

```
┌──────────────────────────────┐
│ Browser (Next.js di Vercel)  │
│                              │
│  App Router (RSC + Client)   │
│  TanStack Query              │
│  Zustand (access token)      │
│  Firebase JS SDK (login)     │
│  SheetJS (Excel)             │
│  Mammoth (Word)              │
└──────────────┬───────────────┘
               │ HTTPS + Bearer JWT
               ▼
┌──────────────────────────────┐
│ ExaFlow API (Hono)           │
│ Cloudflare Workers           │
└──────────────┬───────────────┘
               │
     ┌─────────┼──────────┐
     ▼         ▼          ▼
 Supabase   Cloudinary  Firebase
 Postgres   (gambar)    (verifikasi
                        ID token)
```

Prinsip:

- Frontend **tidak pernah** menyimpan service account Firebase.
- Frontend **tidak pernah** mengirim `sekolah_id`; server mengambil dari JWT.
- Parsing file berat (Excel/Word) dilakukan di browser, bukan di server.

---

## 7. Shared contract

**Sumber kebenaran:** `shared/contract/openapi.yaml`

**Types:** `shared/types/api.ts` (sudah disediakan; dapat diregenerasi).

```bash
npx openapi-typescript ../shared/contract/openapi.yaml -o ../shared/types/api.ts
```

Aturan:

1. Perubahan bentuk request/response **wajib** mengubah `openapi.yaml` lebih dulu.
2. Frontend hanya memakai tipe dari `shared/types/api.ts`.
3. JSON memakai `snake_case`.
4. Semua endpoint di bawah `/api/v1`.
5. Error envelope: `{ "error": { "code", "message", "details?" } }`.
6. List envelope: `{ "data": [...], "meta": { page, per_page, total, last_page } }`.

---

## 8. Auth flow

### 8.1 Login

```
User klik "Masuk dengan Google"
        │
        ▼
Firebase signInWithPopup(Google)
        │  id_token
        ▼
POST /api/auth/login   (Next.js Route Handler)
        │  { id_token }
        ▼
POST {API}/auth/firebase
        │  verify Firebase ID token
        │  upsert user
        ▼
{ access_token, refresh_token, user, requires_profile_completion }
        │
        ├─ refresh_token → httpOnly cookie (exaflow_rt)
        └─ access_token  → response ke browser → Zustand (memory)
```

### 8.2 Penyimpanan token

| Token | Lokasi | Masa berlaku |
|---|---|---|
| Access token | Memory (Zustand) | 15 menit |
| Refresh token | Cookie `exaflow_rt` (httpOnly, Secure, SameSite=Lax, Path=/) | 30 hari |

- Access token **tidak** disimpan di `localStorage`/`sessionStorage`.
- Refresh token tidak dapat dibaca JavaScript.
- Cookie diset oleh Route Handler Next.js di domain Vercel (bukan cross-site).

### 8.3 Refresh & logout

- Saat API mengembalikan `401`, client memanggil `POST /api/auth/refresh`.
- Route Handler membaca cookie → memanggil `POST {API}/auth/refresh` → rotasi token
  → set cookie baru → mengembalikan access token baru.
- Jika refresh gagal → hapus cookie → redirect `/login`.
- Logout: `POST /api/auth/logout` → hapus cookie → panggil `POST {API}/auth/logout`.

### 8.4 Bootstrap sesi

Saat aplikasi dimuat:

1. `middleware.ts` mengecek keberadaan cookie `exaflow_rt` (optimistic).
2. Jika tidak ada → redirect `/login` untuk route terproteksi.
3. Jika ada → client memanggil `/api/auth/refresh` sekali untuk mendapatkan access token.
4. Ambil `GET /auth/me`.
5. Jika `profile_completed === false` → redirect `/lengkapi-profil`.

### 8.5 Route handler yang dibutuhkan

| Route | Fungsi |
|---|---|
| `POST /api/auth/login` | Terima `id_token`, panggil API, set cookie |
| `POST /api/auth/refresh` | Rotasi token dari cookie |
| `POST /api/auth/logout` | Hapus cookie + revoke |
| `GET /api/auth/session` | Kembalikan user + access token (opsional) |

---

## 9. Routing & halaman

| Route | Halaman | Role | Endpoint utama |
|---|---|---|---|
| `/` | Landing | Publik | — |
| `/login` | Login Google | Publik | `/auth/firebase` |
| `/lengkapi-profil` | Lengkapi profil | Login | `/auth/complete-profile`, `/schools/lookup` |
| `/dashboard` | Dashboard | Semua | `/dashboard/summary` |
| `/bank-soal` | Daftar soal | Semua | `/questions` |
| `/bank-soal/tambah` | Tambah soal | Semua | `/questions`, `/exams` |
| `/bank-soal/[id]` | Detail soal | Semua | `/questions/{id}` |
| `/bank-soal/[id]/edit` | Edit soal | Pemilik/admin | `/questions/{id}` |
| `/jadwal-ujian` | Card jadwal | Semua | `/exams` |
| `/jadwal-ujian/tambah` | Tambah jadwal | Admin | `/exams`, `/classes`, `/users` |
| `/jadwal-ujian/[id]/edit` | Edit jadwal | Admin | `/exams/{id}` |
| `/jadwal-ujian/[id]/soal` | Soal pada jadwal | Admin/guru terkait | `/exams/{id}/questions` |
| `/import-soal` | Import Excel | Semua | `/imports/questions` |
| `/import-soal/word` | Import Word | Semua | `/imports/questions` |
| `/import-soal/word-image` | Import Word + gambar | Semua | `/imports/questions`, `/uploads/image` |
| `/import-soal/riwayat` | Riwayat import | Semua | `/imports` |
| `/data-siswa` | Daftar siswa | Semua | `/students` |
| `/data-siswa/tambah` | Tambah siswa | Semua | `/students` |
| `/data-siswa/[id]/edit` | Edit siswa | Semua | `/students/{id}` |
| `/data-siswa/import` | Import siswa | Semua | `/students/import` |
| `/mata-pelajaran` | Mata pelajaran | Admin | `/subjects` |
| `/kelola-pengguna` | Pengguna sekolah | Admin | `/users` |
| `/kelola-api` | API key sekolah | Admin | `/api-keys` |

Semua route terproteksi berada dalam route group `(app)` dengan `AppShell`.

---

## 10. State management

### 10.1 Server state — TanStack Query

| Query key | Data |
|---|---|
| `['dashboard']` | Ringkasan dashboard |
| `['questions', filters]` | List soal |
| `['question', id]` | Detail soal |
| `['exams', filters]` | List jadwal |
| `['exam', id]` | Detail jadwal |
| `['exam', id, 'questions', page]` | Soal pada jadwal |
| `['students', filters]` | List siswa |
| `['subjects']` | Mata pelajaran |
| `['classes']` | Kelas |
| `['users', filters]` | Pengguna sekolah |
| `['api-key']` | API key sekolah |
| `['imports']` | Riwayat import |

Konfigurasi default:

- `staleTime`: 30 detik.
- `retry`: 1 kali untuk error jaringan, 0 untuk 4xx.
- Invalidasi setelah mutasi (`invalidateQueries`).

### 10.2 Client state — Zustand

| Store | Isi |
|---|---|
| `useAuthStore` | `accessToken`, `user`, `status`, `setSession`, `clear` |
| `useUiStore` | sidebar terbuka, dialog konfirmasi, toast |

### 10.3 Form

- `react-hook-form` + `zod` (`@hookform/resolvers/zod`).
- Pesan error berbahasa Indonesia.
- Validasi client mengikuti aturan `openapi.yaml`; server tetap sumber akhir.

---

## 11. Design system & komponen

- **Tailwind CSS** + **shadcn/ui** (Radix primitives).
- Ikon: `lucide-react`.
- Toast: `sonner`.
- Warna brand: indigo/emerald (mengikuti identitas ExaFlow).
- Mode terang default; dark mode fase 2.

### 11.1 Komponen inti

| Komponen | Fungsi |
|---|---|
| `AppShell` | Sidebar + topbar + konten |
| `Sidebar` | Navigasi berbasis role |
| `PageHeader` | Judul + aksi utama |
| `StatCard` | Kartu statistik dashboard |
| `DataTable` | Tabel dengan sorting/pagination |
| `Pagination` | Navigasi halaman |
| `EmptyState` | Tampilan data kosong |
| `ConfirmDialog` | Konfirmasi aksi destruktif |
| `QuestionCard` | Ringkasan soal + badge jadwal |
| `ExamCard` | Kartu jadwal (token, waktu, kelas, guru, status) |
| `StatusBadge` | Aktif / nonaktif |
| `TokenBadge` | Token 6 karakter + tombol salin |
| `ClassCheckboxGroup` | Pilih kelas target |
| `TeacherMultiSelect` | Pilih guru pengisi |
| `FileDropzone` | Upload Excel/Word |
| `ImportPreviewTable` | Preview hasil parsing |
| `ImportProgress` | Progress bar upload/parse |
| `ImageField` | Upload/preview gambar soal & opsi |

---

## 12. Detail fitur

### 12.1 Login & profil

- Tombol "Masuk dengan Google" → Firebase popup.
- Jika popup diblokir → tampilkan petunjuk.
- Setelah login:
  - `profile_completed = true` → `/dashboard`.
  - `false` → `/lengkapi-profil`.
- Form profil: nama, telepon (10–12 digit), NPSN (dengan tombol "Cari"),
  alamat, tanggal lahir (opsional), gender (opsional).
- Lookup NPSN menampilkan nama sekolah, provinsi, kabupaten, kecamatan.
- Jika NPSN tidak ditemukan → error inline, form tidak terkirim.

### 12.2 Dashboard

- Kartu: total soal, total jadwal, total siswa, total kelas.
- Distribusi kesulitan (mudah/sedang/sulit) dalam bar/donut.
- Daftar mapel dari jadwal beserta jumlah ujian & soal.
- Aksi cepat: Tambah Soal, Buat Jadwal, Import Soal.

### 12.3 Bank soal

List:

- Filter: jadwal, kelas, kata kunci, kesulitan.
- Kolom: soal (potong), mapel, kelas, jadwal, pembuat, kesulitan, aksi.
- Aksi: lihat, edit, hapus, share.
- Bulk select + hapus massal (konfirmasi).
- Pagination server-side.

Form:

- Wajib pilih minimal satu jadwal (checkbox; guru hanya jadwal aktif yang ditugaskan).
- Teks soal + opsi A–D wajib; opsi E opsional.
- Kunci jawaban A–E.
- Opsional: pembahasan, topik, kesulitan, level kognitif.
- Gambar per soal/opsi: upload → `POST /uploads/image` → simpan URL.
- Preview soal sebelum simpan.

### 12.4 Jadwal ujian

Card list (bukan tabel):

- Judul, mapel, badge status, token + salin, waktu mulai/selesai, durasi,
  `total_questions`, `questions_per_student`, jumlah soal terkait, kelas, guru.
- Aksi admin: edit, hapus, reset token, aktif/nonaktif.
- Aksi semua: lihat soal.
- Toggle status dan reset token memakai AJAX (tanpa reload), optimistic update.

Form (admin):

- Mapel (free-text).
- Kelas target (checkbox; daftar kelas disinkronkan dari data siswa).
- Guru pengisi (multi-select; kosong = semua admin).
- Judul, deskripsi, waktu mulai/selesai, durasi, total soal, soal per siswa.
- Validasi: `questions_per_student < total_questions`; `end_time > start_time`.

### 12.5 Soal per jadwal

- Header jadwal + token + jumlah soal.
- List soal dengan pagination.
- Hapus satu soal dari jadwal (detach, bukan hapus soal).
- Bulk select + "Hapus dari jadwal".
- Konfirmasi sebelum detach.

### 12.6 Import

**Excel (client-side):**

1. Pilih jadwal.
2. Upload `.xlsx/.xls/.csv`.
3. Parse dengan SheetJS di browser.
4. Tampilkan preview + jumlah valid/gagal.
5. Kirim `POST /imports/questions` (JSON rows).
6. Tampilkan hasil.

**Word teks:**

1. Pilih jadwal.
2. Upload `.docx`.
3. Parse dengan Mammoth → ekstrak teks → pecah per blok soal.
4. Preview → kirim JSON.

**Word + gambar:**

1. Pilih jadwal.
2. Upload `.docx`.
3. Parse teks + gambar (Mammoth `convertToHtml` + ekstrak `data:` image).
4. Upload setiap gambar ke `POST /uploads/image`.
5. Susun rows dengan `images` / `*_image_url`.
6. Preview → kirim JSON.
7. Progress bar per tahap: parsing → upload gambar → simpan.

**Riwayat import:** daftar import dengan status, jumlah baris, sukses, gagal.

### 12.7 Data siswa

- List + pencarian (nama, NISN, NIK, telepon) + filter kelas.
- CRUD siswa.
- Import Excel (client-side parse → `POST /students/import`).
- Unduh template (`GET /students/import/template`).
- Setelah import, kelas baru otomatis muncul di pilihan kelas jadwal.

### 12.8 Mata pelajaran (admin)

- List + pencarian + pagination.
- Tambah/edit: nama, kode, deskripsi, aktif.
- Toggle aktif/nonaktif.
- Hapus ditolak jika masih punya soal (tampilkan pesan 409).

### 12.9 Kelola pengguna (admin)

- List guru & admin sekolah.
- Filter nama/email/telepon + role.
- Statistik: total, admin, guru.
- Jadikan admin / turunkan admin.
- Tidak bisa menurunkan admin terakhir (pesan 409).

### 12.10 Kelola API (admin)

- Tampilkan API key (masked + tombol tampil/salin).
- Generate jika belum ada.
- Regenerate dengan konfirmasi (key lama langsung mati).
- Contoh pemakaian `curl` dan dokumentasi query.

### 12.11 Landing

- Hero, fitur utama, alur kerja, CTA masuk.
- Tidak memerlukan API.

---

## 13. UX states

Setiap halaman wajib menangani:

| State | Perilaku |
|---|---|
| Loading | Skeleton, bukan spinner penuh halaman |
| Empty | Ilustrasi + CTA relevan |
| Error | Pesan ramah + tombol "Coba lagi" |
| Validation | Error inline per field |
| Success | Toast singkat |
| Unauthorized | Redirect `/login` |
| Forbidden | Halaman 403 dengan tombol kembali |
| Not found | Halaman 404 |

---

## 14. Validasi form (mapping)

| Form | Aturan |
|---|---|
| Profil | `name` wajib; `phone` 10–12 digit; `npsn` wajib; `address` wajib |
| Soal | `exam_ids` min 1; teks & opsi A–D wajib; `correct_option` A–E |
| Jadwal | `kelas_ids` min 1; `end_time > start_time`; `duration ≥ 1`; `total_questions ≥ 1`; `questions_per_student ≥ 1` dan `< total_questions` |
| Siswa | `full_name` wajib; `birth_date` tanggal valid; `gender` Laki-laki/Perempuan |
| Mapel | `name` wajib, maks 255; `code` maks 30 |
| Kelas | `name` wajib, maks 100 |

---

## 15. Aksesibilitas & responsif

- Semua input memiliki `<label>`.
- Navigasi keyboard penuh; focus ring terlihat.
- Kontras teks ≥ 4.5:1.
- Dialog memakai Radix (focus trap + Esc).
- Mobile: sidebar drawer; tabel berubah menjadi card list.
- Target sentuh minimal 44×44 px.

---

## 16. Performa

- Route-based code splitting (App Router default).
- Dynamic import untuk `xlsx` dan `mammoth` (hanya di halaman import).
- Gambar memakai `next/image` + ukuran eksplisit.
- Query di-cache 30 detik; hindari refetch saat window focus untuk data statis.
- Bundle budget: first load JS ≤ 200 KB gzip per route utama.

---

## 17. Keamanan frontend

- Access token hanya di memory.
- Refresh token httpOnly + Secure + SameSite=Lax.
- Tidak ada secret server di bundle (`NEXT_PUBLIC_*` hanya konfigurasi publik).
- Sanitasi HTML dari Word sebelum render (`DOMPurify`) untuk mencegah XSS.
- Semua aksi destruktif memakai konfirmasi.
- Tidak menampilkan data sekolah lain; server tetap penentu akhir (403).

---

## 18. Environment & deployment

### 18.1 Environment variables

| Variable | Contoh | Catatan |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `https://api.exaflow.app/api/v1` | URL API publik |
| `NEXT_PUBLIC_APP_URL` | `https://exaflow.app` | Untuk redirect |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | `...` | Firebase web config |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `exaflow.firebaseapp.com` | |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `exaflow` | |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | `...` | |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | `...` | Opsional |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | `exaflow.appspot.com` | Opsional |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | `G-XXXX` | Opsional |
| `SESSION_COOKIE_NAME` | `exaflow_rt` | Opsional |

### 18.2 Deploy Vercel

- Root directory: `exaflow-web`.
- Build: `next build`.
- Region: Singapore (`sin1`) agar dekat Supabase.
- Preview deployment memakai API staging.

### 18.3 CORS

Backend mengizinkan origin:

- `https://exaflow.app`
- `https://www.exaflow.app`
- `http://localhost:3000`
- Preview Vercel (opsional, via pola env)

### 18.4 Sumber kredensial Firebase

Nilai kredensial **tidak ditulis di PRD**. Panduan lengkap (cara mengambil dari
Firebase Console, mapping variabel lama → baru, dan tempat menyimpannya) ada di:

**`docs/configuration.md` → bagian 2 (Firebase)**

Ringkasnya:

| Kebutuhan | Lokasi penyimpanan |
|---|---|
| Firebase Web Config | `exaflow-web/.env.local` (lokal) dan Vercel Environment Variables (produksi) |
| Firebase Project ID (backend) | Cloudflare secret `FIREBASE_PROJECT_ID` |
| Service account JSON | **tidak diperlukan** (verifikasi memakai JWKS) |

Langkah singkat:

1. Firebase Console → Project settings → General → Your apps (Web) → Config.
2. Salin `apiKey`, `authDomain`, `projectId`, `appId` ke variabel `NEXT_PUBLIC_FIREBASE_*`.
3. Aktifkan provider Google di Authentication → Sign-in method.
4. Tambahkan domain `localhost`, `exaflow.app`, dan domain preview Vercel ke Authorized domains.

---

## 19. Feature matrix

| Fitur | Endpoint | Halaman |
|---|---|---|
| Login | `POST /auth/firebase` | `/login` |
| Refresh | `POST /auth/refresh` | global |
| Profil | `POST /auth/complete-profile` | `/lengkapi-profil` |
| Lookup sekolah | `GET /schools/lookup` | `/lengkapi-profil` |
| Dashboard | `GET /dashboard/summary` | `/dashboard` |
| List soal | `GET /questions` | `/bank-soal` |
| Buat soal | `POST /questions` | `/bank-soal/tambah` |
| Detail soal | `GET /questions/{id}` | `/bank-soal/[id]` |
| Edit soal | `PUT /questions/{id}` | `/bank-soal/[id]/edit` |
| Hapus soal | `DELETE /questions/{id}` | `/bank-soal` |
| Hapus massal | `POST /questions/bulk-delete` | `/bank-soal` |
| Share soal | `POST /questions/{id}/toggle-share` | `/bank-soal` |
| Upload gambar | `POST /uploads/image` | form soal / import |
| List jadwal | `GET /exams` | `/jadwal-ujian` |
| Buat jadwal | `POST /exams` | `/jadwal-ujian/tambah` |
| Edit jadwal | `PUT /exams/{id}` | `/jadwal-ujian/[id]/edit` |
| Toggle status | `POST /exams/{id}/toggle-status` | `/jadwal-ujian` |
| Reset token | `POST /exams/{id}/refresh-token` | `/jadwal-ujian` |
| Soal jadwal | `GET /exams/{id}/questions` | `/jadwal-ujian/[id]/soal` |
| Detach soal | `DELETE /exams/{id}/questions/{qid}` | `/jadwal-ujian/[id]/soal` |
| Import soal | `POST /imports/questions` | `/import-soal/*` |
| Riwayat import | `GET /imports` | `/import-soal/riwayat` |
| List siswa | `GET /students` | `/data-siswa` |
| Import siswa | `POST /students/import` | `/data-siswa/import` |
| Mata pelajaran | `/subjects` | `/mata-pelajaran` |
| Kelas | `/classes` | form jadwal |
| Pengguna | `/users` | `/kelola-pengguna` |
| API key | `/api-keys` | `/kelola-api` |

---

## 20. Milestone

| Fase | Durasi | Deliverable |
|---|---|---|
| M1 — Fondasi | 1 minggu | Setup Next.js, Tailwind, shadcn, AppShell, auth flow, api client |
| M2 — Master data | 1 minggu | Dashboard, siswa, mapel, kelas |
| M3 — Bank soal | 1,5 minggu | CRUD soal, gambar, share, bulk delete |
| M4 — Jadwal | 1 minggu | CRUD jadwal, token, toggle, soal per jadwal |
| M5 — Import | 1,5 minggu | Excel, Word, Word+gambar, riwayat |
| M6 — Admin & polish | 1 minggu | Pengguna, API key, aksesibilitas, QA |
| M7 — Rilis | 0,5 minggu | UAT, perbaikan, deploy produksi |

---

## 21. Acceptance criteria

- [ ] Login Google berhasil dan sesi bertahan setelah reload.
- [ ] Access token tidak pernah tersimpan di storage browser.
- [ ] Guru hanya melihat jadwal aktif yang ditugaskan.
- [ ] Admin hanya melihat data sekolahnya (uji dengan 2 sekolah).
- [ ] Toggle status & reset token berjalan tanpa reload.
- [ ] `questions_per_student` tampil di card jadwal.
- [ ] Import Excel 100 baris berhasil dengan hitungan valid/gagal benar.
- [ ] Import Word + gambar mengunggah gambar dan menyimpan URL.
- [ ] Semua form menampilkan error inline berbahasa Indonesia.
- [ ] Tidak ada `any` yang tidak terdokumentasi di kode TypeScript.
- [ ] Lighthouse Performance ≥ 90 pada halaman utama.

---

## 22. Risiko & open questions

| Risiko | Mitigasi |
|---|---|
| CORS/cookie cross-domain | Cookie diset di domain Vercel oleh Route Handler |
| Firebase popup diblokir | Fallback redirect login |
| File Word kompleks | Batasi format template; tampilkan preview & error jelas |
| Payload import besar | Kirim per batch 100–200 baris |
| Perbedaan timezone | Simpan ISO UTC; tampilkan `Asia/Jakarta` |
| Preview Vercel vs produksi | API staging + allowlist origin |

**Open questions:**

1. Apakah dark mode masuk MVP atau fase 2?
2. Apakah guru boleh membuat soal tanpa jadwal (bank soal mandiri)?
3. Batas maksimum baris import per request?
4. Perlu audit log yang ditampilkan di UI?

# ExaFlow API — Panduan Penggunaan

Backend API untuk aplikasi Bank Soal & CBT Sekolah.

Base URL (development): `http://localhost:8787`

---

## Endpoint yang Tersedia

| Method | Endpoint | Keterangan |
|--------|----------|------------|
| GET | `/health` | Cek status layanan |
| GET | `/env-check` | Cek konfigurasi environment |
| GET | `/db-test` | Cek koneksi ke database |
| POST | `/auth/firebase` | Login dengan Firebase ID token |

---

## Contoh Penggunaan (cURL)

### 1. Cek Status Layanan
```powershell
curl http://localhost:8787/health
```

Hasil:
```json
{"status":"ok","service":"exaflow-api","version":"1.0.0","timestamp":"..."}
```

### 2. Cek Konfigurasi
```powershell
curl http://localhost:8787/env-check
```

### 3. Cek Koneksi Database
```powershell
curl http://localhost:8787/db-test
```

### 4. Login dengan Firebase
```powershell
curl -X POST http://localhost:8787/auth/firebase ^
  -H "Content-Type: application/json" ^
  -d "{\"id_token\": \"FIREBASE_ID_TOKEN_DISINI\"}"
```

Hasil sukses:
```json
{
  "data": {
    "access_token": "...",
    "refresh_token": "...",
    "token_type": "Bearer",
    "expires_in": 900,
    "requires_profile_completion": false,
    "user": {
      "id": 1,
      "name": "Nama Pengguna",
      "email": "email@contoh.com",
      "role": "teacher",
      "sekolah_id": null,
      "profile_completed": true
    }
  }
}
```

---

## Testing di Bruno

1. Buat Collection baru di Bruno, nama: `ExaFlow API`
2. Tambahkan Variable collection: `base_url` = `http://localhost:8787`
3. Buat request berikut:

| Method | URL | Body |
|--------|-----|------|
| GET | `{{base_url}}/health` | — |
| GET | `{{base_url}}/env-check` | — |
| GET | `{{base_url}}/db-test` | — |
| POST | `{{base_url}}/auth/firebase` | JSON: `{ "id_token": "..." }` |

4. Klik **Send** untuk mencoba masing-masing endpoint.

---

## Format Response

Sukses:
```json
{ "data": { ... } }
```

Gagal:
```json
{ "error": { "code": "...", "message": "..." } }
```

---

## Kontrak API Lengkap

Detail semua endpoint ada di: `shared/contract/openapi.yaml`
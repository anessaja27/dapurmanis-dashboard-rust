# Dapur Manis — Admin Dashboard

Rebuild dashboard admin toko kue **Dapur Manis** dengan arsitektur terpisah:

- **Backend**: Rust (Axum 0.8 + sqlx 0.9 + MySQL/MariaDB) di `backend/`, bind default `127.0.0.1:3000`.
- **Frontend**: Vite + React 19 + TypeScript + React Router di `frontend/`, dev server `http://127.0.0.1:5173`.
- **Database**: `db_dapurmanis` (MariaDB/MySQL XAMPP) — skema, view, trigger, dan grant lama **tidak diubah**.

Tampilan mempertahankan identitas merek lama (burgundy `#742835`, krem `#f8f5f1`, aksen amber `#b25e24`, font tunggal Plus Jakarta Sans, dan logo cupcake dari dashboard lama) dengan 7 panel: Ringkasan, Katalog, Produk, Dapur, Voucher, Analitik, dan Multi-Table JOIN.

---

## Struktur Proyek

```
dapurmanis-dashboard/
├─ backend/
│  ├─ .env.example          # contoh konfigurasi (salin ke .env)
│  ├─ Cargo.toml
│  └─ src/
│     ├─ main.rs            # router, /api, /images, serve frontend dist + SPA fallback
│     ├─ config.rs          # pembacaan environment
│     ├─ db.rs              # pool per role + ping health check
│     ├─ auth.rs            # login/logout/me, session in-memory, middleware
│     ├─ error.rs           # format error JSON { "error": "..." }
│     ├─ models.rs          # struktur request/response
│     ├─ state.rs           # AppState (config, sessions)
│     └─ routes/            # dashboard, katalog, produk, pesanan, voucher, analitik, join
└─ frontend/
   ├─ .env.example          # VITE_STOREFRONT_URL, VITE_API_TARGET (opsional)
   ├─ index.html            # font, meta, favicon
   ├─ vite.config.ts        # proxy dev /api & /images
   ├─ public/favicon.svg
   └─ src/
      ├─ App.tsx            # router + guard role
      ├─ main.tsx
      ├─ lib/               # api, types, format (Rupiah/tanggal Indonesia), nav, useFetch
      ├─ context/           # AuthContext, ToastContext
      ├─ components/        # AdminLayout, DataTable, Modal, ConfirmDialog, Charts, dll.
      ├─ pages/             # Login, Ringkasan, Katalog, Produk, Dapur, Voucher, Analitik, Join, StatusPages
      └─ styles/app.css     # design system (plain CSS)
```

---

## Prasyarat

- Rust & Cargo (edisi 2024, rustc ≥ 1.85)
- Node.js ≥ 20 dan npm
- MySQL/MariaDB berjalan di `127.0.0.1:3306` dengan database `db_dapurmanis` (XAMPP)
- Tiga akun MySQL role tersedia dengan grant masing-masing: `admin_dapur`, `kasir_dapur`, `baker_dapur` (lihat bagian [Akun & RBAC](#akun--rbac))

---

## Konfigurasi

### Backend — `backend/.env`

Salin dari `backend/.env.example`:

```env
BIND_ADDR=127.0.0.1:3000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=db_dapurmanis
UPLOAD_DIR=C:/xampp/htdocs/dapurmanis_test/images
UPLOAD_URL_PREFIX=images
SESSION_TTL_HOURS=12
FRONTEND_DIST=../frontend/dist
COOKIE_SECURE=false
```

| Variabel | Keterangan |
| --- | --- |
| `BIND_ADDR` | Alamat bind server Axum. Default `127.0.0.1:3000`. |
| `DB_HOST`, `DB_PORT`, `DB_NAME` | Lokasi database. Kredensial **tidak** disimpan di env. |
| `UPLOAD_DIR` | Folder fisik gambar produk. Arahkan ke folder `images` yang dibaca storefront agar produk baru ikut tampil di web toko. Backend juga menyajikan folder ini di URL `/images/...`. |
| `UPLOAD_URL_PREFIX` | Prefix URL gambar yang disimpan di kolom `produk.gambar` (default `images`). |
| `SESSION_TTL_HOURS` | Umur session server-side (jam). |
| `FRONTEND_DIST` | Folder hasil build frontend yang disajikan backend (relatif terhadap `backend/` atau absolut). |
| `COOKIE_SECURE` | Set `true` bila diakses lewat HTTPS. |

> `.env` berisi konfigurasi lokal dan sudah masuk `.gitignore` — jangan di-commit. Jangan pernah menulis password MySQL asli ke file repo mana pun.

### Frontend — `frontend/.env` (opsional)

Salin dari `frontend/.env.example` bila perlu:

```env
VITE_STOREFRONT_URL=http://localhost/dapurmanis_test/index.html
# VITE_API_TARGET=http://127.0.0.1:3000
```

| Variabel | Keterangan |
| --- | --- |
| `VITE_STOREFRONT_URL` | URL tautan "Buka Web Storefront" di sidebar & halaman login. |
| `VITE_API_TARGET` | Khusus dev: target proxy Vite untuk `/api` dan `/images`. Default `http://127.0.0.1:3000`. |

---

## Menjalankan

### 1. Mode development (2 terminal)

```powershell
# Terminal 1 — backend
cd backend
cargo run
# -> http://127.0.0.1:3000  (cek: http://127.0.0.1:3000/api/health)
```

```powershell
# Terminal 2 — frontend
cd frontend
npm install
npm run dev
# -> http://127.0.0.1:5173  (proxy /api dan /images ke backend)
```

**Catatan port 3000:** bila port `3000` sudah dipakai aplikasi lain (mis. `hello-api`), jangan hentikan aplikasi tersebut tanpa perlu. Jalankan backend di port lain dan arahkan proxy Vite ke sana:

```powershell
# Terminal 1
cd backend
$env:BIND_ADDR = '127.0.0.1:3010'
cargo run
```

```powershell
# Terminal 2
cd frontend
$env:VITE_API_TARGET = 'http://127.0.0.1:3010'
npm run dev
```

### 2. Mode produksi (satu origin)

```powershell
cd frontend
npm run build          # menghasilkan frontend/dist

cd ..\backend
cargo build --release
.\target\release\dapurmanis-backend.exe
```

Buka `http://127.0.0.1:3000` — backend menyajikan `frontend/dist`, aset statis, `/images`, dan melakukan **SPA fallback** ke `index.html` untuk rute seperti `/produk`, `/dapur`, `/login`, dsb. (refresh halaman di rute mana pun tetap berfungsi).

Health check: `GET /api/health` → `{"status":"ok","service":"dapurmanis-backend","database":"reachable"}`.

---

## Akun & RBAC

Login memakai **username + password akun MySQL** role masing-masing. Backend membuka pool MySQL baru dengan kredensial yang diinput dan menyimpannya di session server-side; seluruh query role memakai pool tersebut sehingga grant MySQL asli tetap menjadi lapisan otorisasi. Session disimpan di memori server dan dikirim lewat cookie `HttpOnly` `dm_session` (`SameSite=Lax`).

| Role | Username MySQL | `role_name` | Capabilities |
| --- | --- | --- | --- |
| Administrator | `admin_dapur` | Administrator | `view_all`, `manage_produk`, `manage_voucher`, `update_varian`, `update_status` |
| Kasir Toko | `kasir_dapur` | Kasir Toko | `view_all` |
| Baker / Staf Dapur | `baker_dapur` | Baker / Staf Dapur | `view_antrean`, `update_stok`, `update_status_antrean` |

Password ketiga akun tidak dicantumkan di repo — gunakan password MySQL yang diberikan administrator database. Password salah ditolak MySQL (HTTP 401).

### Matriks akses panel & aksi

| Panel (rute) | Admin | Kasir | Baker |
| --- | --- | --- | --- |
| Ringkasan (`/ringkasan`) | lihat | lihat | — (Akses Ditolak) |
| Katalog & Harga (`/katalog`) | lihat + edit harga modal/jual/stok | lihat (read-only) | lihat + edit **stok saja** (nama produk, kategori, kode porsi, harga, & margin `null`) |
| Kelola Produk (`/produk`) | tambah/edit/hapus produk | — (tanpa menu) | — |
| Antrean Dapur (`/dapur`) | antrean + semua pesanan, ubah status keduanya | antrean + semua pesanan (read-only) | hanya antrean, ubah status antrean |
| Voucher (`/voucher`) | lihat + buat/edit/hapus | lihat (read-only) | — |
| Analitik (`/analitik`) | lihat | lihat | — |
| Multi-Table JOIN (`/join`) | lihat | lihat | — |

- Halaman awal setelah login: baker → `/dapur`; admin & kasir → `/ringkasan`.
- Menu samping hanya menampilkan panel yang diizinkan untuk role yang login; tombol aksi yang tidak diizinkan disembunyikan.
- Upaya mengakses API di luar capability menghasilkan `403 { "error": "..." }` (ditegakkan di backend, bukan hanya UI).

---

## Ringkasan API

Semua endpoint mengembalikan JSON. Error selalu berbentuk `{ "error": "pesan" }` dengan status `400`, `401`, `403`, `404`, `409`, `413`, atau `500`.

| Method & Path | Akses | Keterangan |
| --- | --- | --- |
| `GET /api/health` | publik | Cek konektivitas TCP ke MySQL. |
| `POST /api/auth/login` | publik | Body `{ username, password }`; membuat session + cookie `dm_session`. |
| `POST /api/auth/logout` | publik | Menghapus session & cookie. |
| `GET /api/auth/me` | login | Profil + capabilities role. |
| `GET /api/dashboard/summary` | `view_all` | KPI + omzet kategori + metode bayar + status pesanan + stok menipis. |
| `GET /api/katalog` | `view_all` / `update_stok` | Admin & kasir: `v_katalog_lengkap`; baker: `varian_porsi` (hanya `id_varian, id_produk, nama_porsi, stok`). |
| `PATCH /api/varian/{id}` | `update_varian` / `update_stok` | Admin: `harga_modal`, `harga_jual`, `stok`. Baker: hanya `stok` (field harga → 403). |
| `GET /api/produk`, `GET /api/kategori` | `view_all` | Daftar produk (+ `nama_kategori`) & kategori. |
| `POST /api/produk` | `manage_produk` | Multipart: `id_kategori`, `nama_produk`, `deskripsi`, `porsi` (JSON array minimal 1 varian), `gambar_file`. Transaksi. |
| `PUT /api/produk/{id}` | `manage_produk` | JSON `{ nama_produk, deskripsi, status_aktif }`. |
| `DELETE /api/produk/{id}` | `manage_produk` | Bila masih direferensikan riwayat pesanan (FK 1451) → `409` dengan saran mengubah status menjadi `Nonaktif`. |
| `GET /api/antrean` | `view_all` / `view_antrean` | Antrean aktif dari `v_antrean_dapur`. |
| `GET /api/pesanan` | `view_all` | Semua pesanan + `nama_pembeli`. |
| `PATCH /api/pesanan/{id}/status` | `update_status` / `update_status_antrean` | Admin memperbarui `pesanan`; baker memperbarui lewat `v_antrean_dapur`. Trigger `trg_log_perubahan_status` mencatat perubahan. |
| `GET /api/voucher` | `view_all` | Daftar voucher + `status_otomatis` (dihitung SQL CASE: Nonaktif Manual > Kuota Habis > Belum Mulai > Kedaluwarsa (Expired) > Aktif Berjalan). |
| `POST /api/voucher`, `PUT /api/voucher/{id}`, `DELETE /api/voucher/{id}` | `manage_voucher` | CRUD voucher; kode unik (duplikat → 409); hapus voucher men-`NULL`-kan `pesanan.id_voucher`. |
| `GET /api/analitik/omzet-kategori` | `view_all` | Agregat `v_omzet_kategori`. |
| `GET /api/analitik/metode-bayar` | `view_all` | Agregat pesanan aktif per metode bayar. |
| `GET /api/join/detail-addon` | `view_all` | JOIN pesanan kue custom + `GROUP_CONCAT(DISTINCT nama_addon)`. |
| `GET /api/join/voucher` | `view_all` | JOIN penggunaan voucher pelanggan. |

### Upload gambar produk

- Maksimal **5 MB**; ekstensi & isi file (magic bytes) harus salah satu dari `jpg`, `jpeg`, `png`, `webp`, `gif`.
- Nama file: slug nama produk + timestamp Unix + ekstensi; path traversal ditolak.
- Field `gambar` yang disimpan: `images/<slug>-<timestamp>.<ext>`; file ditulis ke `UPLOAD_DIR` sehingga langsung terbaca storefront dan disajikan backend di `/images/...`.
- Backend membuat folder `UPLOAD_DIR` bila belum ada.

### Keamanan query

- Semua query memakai **parameterized query** sqlx (`?` / `QueryAs` / `FromRow`), tanpa makro `query!` yang butuh koneksi compile-time.
- Path parameter yang tidak valid (mis. `/api/varian/abc`) dikembalikan sebagai `400` JSON, bukan error plain-text Axum.
- Body JSON tidak valid → `400 { "error": ... }`; body melebihi batas → `413`.

---

## Verifikasi yang Sudah Dilakukan

- **Backend (Phase A & B)**: 56 + 76 pengujian HTTP lulus — autentikasi 3 role, RBAC per endpoint, paritas angka KPI/agregat terhadap SQL langsung, CRUD varian/produk/voucher, validasi multipart, FK 409, trigger stok & log status, status otomatis voucher.
- **Integrasi HTTP produksi**: 87 pengujian lulus — login 3 role dengan kredensial asli, cookie `HttpOnly`, matriks akses GET, SPA fallback untuk semua rute, aset build, `/images`, error JSON.
- **Browser end-to-end (Chrome headless via CDP)**: 150 pengujian lulus — render semua panel untuk 3 role, landing per role, menu & aksi sesuai capability, pencarian/filter/pagination/ellipsis, modal tambah/edit produk & voucher (validasi, pratinjau, ikon), dialog konfirmasi hapus, toast/error, sidebar collapse + persistensi `localStorage`, drawer mobile, responsif 390/768/1440 px, tanpa error runtime.
- Data uji tulis selalu dibersihkan; baseline database (21 produk, 62 varian/SKU, 8 voucher, 70 pesanan, total stok 1.527, 34 file gambar) terverifikasi identik dengan backup sebelum pengujian.

---

## Troubleshooting

| Gejala | Penyebab & solusi |
| --- | --- |
| `Gagal bind 127.0.0.1:3000` | Port dipakai proses lain (mis. `hello-api`). Jalankan dengan `BIND_ADDR=127.0.0.1:3010` dan set `VITE_API_TARGET` saat dev, atau hentikan proses pemakai port bila memang milik Anda. |
| Login gagal "Password salah atau hak akses ditolak oleh MySQL" | Password akun MySQL role salah, atau akun tidak punya grant ke `db_dapurmanis`. |
| `database: "unreachable"` di `/api/health` | MySQL/MariaDB belum berjalan atau `DB_HOST`/`DB_PORT` salah. |
| Gambar produk tidak muncul di storefront | Pastikan `UPLOAD_DIR` menunjuk folder `images` yang sama dengan yang dibaca storefront (mis. `C:/xampp/htdocs/dapurmanis_test/images`). |
| Refresh di rute `/produk` menghasilkan 404 | Frontend harus diakses lewat backend (mode produksi) atau Vite dev server — keduanya punya fallback SPA. |
| Font tampil berbeda | Seluruh dashboard memakai Plus Jakarta Sans yang dimuat dari Google Fonts; tanpa internet akan memakai fallback sistem. |

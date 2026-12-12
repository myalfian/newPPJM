# Platform Web & Sistem Manajemen Terpadu PPJM

**Pondok Pesantren Jauharul Maknuun & SMP Plus Jauharul Maknuun**  
Lasem, Sidayu, Kabupaten Gresik, Jawa Timur  
Domain resmi: `https://ppjauharulmaknuun.sch.id/`

---

## Daftar Isi

1. [Ringkasan Sistem & Identitas Lembaga](#1-ringkasan-sistem--identitas-lembaga)
2. [Fitur Utama](#2-fitur-utama)
3. [Stack Teknologi & Dependensi Inti](#3-stack-teknologi--dependensi-inti)
4. [Struktur Direktori](#4-struktur-direktori)
5. [Peta Rute Aplikasi](#5-peta-rute-aplikasi)
6. [Sistem Hak Akses 10 Role (RBAC Tiga Lapis) & Standardisasi Kelas](#6-sistem-hak-akses-10-role-rbac-tiga-lapis--standardisasi-kelas)
7. [Struktur Navigasi Admin & Mode Mobile](#7-struktur-navigasi-admin--mode-mobile)
8. [Alur Konten, Media, Slider Global & Pipeline WebP](#8-alur-konten-media-slider-global--pipeline-webp)
9. [Arsitektur Keamanan & Hardening](#9-arsitektur-keamanan--hardening)
10. [Instalasi & Menjalankan Lokal](#10-instalasi--menjalankan-lokal)
11. [Variabel Lingkungan](#11-variabel-lingkungan)
12. [Migrasi Database](#12-migrasi-database)
13. [Deployment](#13-deployment)
14. [Panduan Kontribusi & Lisensi](#14-panduan-kontribusi--lisensi)

---

## 1. Ringkasan Sistem & Identitas Lembaga

Aplikasi ini merupakan portal web resmi sekaligus sistem informasi akademik dan CMS berbasis peran (*Role-Based Access Control*) untuk Yayasan Pondok Pesantren Jauharul Maknuun dan SMP Plus Jauharul Maknuun. Seluruh konten publik, data akademik, tugas, portofolio proyek santri, dan profil pengguna dikelola secara terpusat melalui basis data PostgreSQL di Supabase.

| Parameter | Spesifikasi Aktual |
|---|---|
| **Lembaga** | Yayasan Pondok Pesantren Jauharul Maknuun / SMP Plus Jauharul Maknuun |
| **Lokasi** | Lasem, Sidayu, Kabupaten Gresik, Jawa Timur |
| **Frontend** | React 19 + TypeScript (~6.0) + Vite 8 |
| **Styling** | Tailwind CSS 3.4 + CSS Custom Properties (`#115E59`, `#D4AF37`, `#FAF7F0`) |
| **Backend & Database** | Supabase (PostgreSQL, GoTrue Auth, Row Level Security, Storage) |
| **Responsivitas** | Mobile-first (320px–1920px), target sentuh ≥ 44px, `prefers-reduced-motion` |
| **Aksesibilitas** | WCAG 2.1 AA, navigasi keyboard, ARIA attributes (`aria-describedby`, `aria-expanded`, `role="dialog"`) |

---

## 2. Fitur Utama

### A. Web Publik (`https://ppjauharulmaknuun.sch.id/`)
- **Beranda & Info Terkini**: Hero slider dinamis, ticker **Info Terkini** di header dengan kecepatan yang dapat diatur dari admin, ringkasan program, berita, prestasi, dan karya santri.
- **JM Center**: Profil lembaga, sambutan pimpinan, sejarah, visi-misi, struktur lembaga, serta sarana dan fasilitas.
- **Program Unggulan & Smart JM**: Amaliyah pondok, program sekolah, madrasah diniyah (Madin), modul Tahfidz (baca Al-Qur'an & murojaah), materi & portofolio STEM, serta materi & kuis Bahasa Mandarin.
- **Kesiswaan, Galeri & SPMB**: Katalog prestasi, ekstrakurikuler, portal OSIS, showroom karya siswa, kalender agenda, galeri foto/video dengan slider otomatis, serta halaman informasi pendaftaran murid baru (SPMB/PPDB).

### B. Panel Admin CMS v2 (`/admin/*`)
- **CRUD Visual & Pratinjau Langsung**: Editor generik (`CrudEditor`) untuk 30+ tabel konten dengan pratinjau desktop/tablet/mobile yang memakai komponen render yang sama dengan web publik (`CardImageSlider`), drag-and-drop urutan (`@dnd-kit`), dan bulk upload media (`/admin/bulk`).
- **Panduan Pengisian Terpadu**: Setiap field input dan tombol dilengkapi label jelas, petunjuk pengisian, dan `aria-describedby` dari konfigurasi terpusat (`src/admin/adminFieldGuides.ts`).
- **Pengaturan Slider Global & Info Terkini (`/admin/slider-settings`)**: Khusus `super_admin`; mengatur kecepatan autoplay, jenis/durasi transisi, status animasi semua slider gambar (termasuk galeri foto) dan kecepatan gulir ticker **Info Terkini** di header, lengkap dengan pratinjau langsung dan pencatatan audit log.
- **Manajemen Akun & Matriks Izin (`/admin/users`, `/admin/roles`)**: Pengelolaan akun 10 role, reset kredensial ter-audit, override izin per pengguna, dan dokumentasi sistem internal (`/admin/readme`).
- **Profil Saya Inline (`/admin/profile`)**: Menampilkan dan memperbarui profil pengguna yang sedang masuk langsung di dalam layout admin tanpa meninggalkan sidebar.

### C. Portal Guru & Musyrif (`/guru/*`)
- Dashboard ringkasan kelas ampu, manajemen tugas (`buat`, `edit`, `nilai submission`), pemantauan performa akademik dan tahfidz santri per kelas (`/guru/performance/:kelas`), serta pengelolaan konten pembelajaran.

### D. Portal Santri & Suite Presentasi Project (`/santri/*`)
- **Dashboard Santri Modern**: Ringkasan progres belajar, capaian hafalan juz, tugas aktif, pengingat penggantian kata sandi awal (`must_change_password`), dan grafik performa (`recharts`).
- **Project & Presentasi Project (`/santri/project`)**:
  - **Mode Presentasi Fullscreen (`/santri/project/:id/presentasi`)**: Render slide WYSIWYG sesuai layout, warna/background, font, blok konten, dan animasi buatan santri (16:9 letterbox, auto-hide kontrol, overview thumbnail, autoplay, timer, speaker notes, navigasi keyboard & touch swipe).
  - **Mode Presenter 2 Layar**: Sinkronisasi real-time antara *Window Audience* (layar proyektor bersih) dan *Window Presenter* (slide saat ini, slide berikutnya, catatan pembicara, thumbnail, timer, blank screen `B`/`W`) menggunakan `BroadcastChannel` dengan fallback `localStorage event` dan fallback 1 layar (*split view*).
  - **Export PDF (`/santri/project/:id/print` & `ExportPdfModal`)**: Pilihan semua slide / slide aktif / rentang slide, ukuran 16:9 atau A4 Landscape, opsi nomor halaman & catatan pembicara, kualitas Standar/HD (`html2canvas` + `jsPDF` serta mode cetak `window.print` dengan `print-color-adjust: exact`).
- **Profil & Keamanan Akun (`/santri/profile`)**: Tampilan data resmi akademik (`NISN` dan `Kelas` bersifat *read-only* dikelola Tata Usaha), edit biodata/foto profil, serta formulir **Ubah Kata Sandi Login** (`#keamanan-akun`).

### E. Autentikasi & Profil Dinamis
- **Login Fleksibel**: Mendukung masuk menggunakan **Email**, **Username**, atau **NISN** (`AuthModal.tsx`).
- **Avatar Default Otomatis**: Aset lokal SVG khusus santri putra (`/images/avatars/santri-putra.svg`) dan santri putri (`/images/avatars/santri-putri.svg`) bila foto belum diunggah atau gagal dimuat.
- **User Menu Terpadu (`UserMenu.tsx`)**: Satu komponen bersama di navbar publik, admin, portal guru, dan portal santri dengan navigasi berbasis role, dukungan keyboard penuh (`Tab`, `Arrow`, `Enter`, `Esc`), dan kontras adaptif.

---

## 3. Stack Teknologi & Dependensi Inti

Versi berikut diverifikasi langsung dari [package.json](package.json):

| Kategori | Paket & Versi | Kegunaan |
|---|---|---|
| **Core UI** | `react` `^19.3.1`, `react-dom` `^19.3.1`, `react-router-dom` `^7.18.4` | SPA, routing bersarang, lazy-loaded chunks |
| **Bahasa & Build** | `typescript` `~6.0.3`, `vite` `^8.3.4`, `@vitejs/plugin-react` `^6.1.2` | Type checking ketat (`tsc -b`) dan bundler produksi |
| **Styling & Animasi** | `tailwindcss` `^3.4.19`, `framer-motion` `^14.6.0`, `lucide-react` `^1.61.0` | Utilitas CSS, transisi UI, dan ikon garis |
| **Backend Client** | `@supabase/supabase-js` `^2.118.0`, `@supabase/ssr` `^0.12.7` | Auth, query PostgreSQL, RPC, dan Storage |
| **Rich Text & Sanitasi** | `@tiptap/react` + ekstensi `^3.32.2`, `dompurify` `^3.4.17` | Editor teks kaya dan perlindungan XSS |
| **Interaksi & Grafik** | `@dnd-kit/core` `^6.3.1`, `@dnd-kit/sortable` `^10.0.0`, `recharts` `^3.10.1` | Drag-and-drop urutan dan grafik performa |
| **Export Presentasi** | `html2canvas` `^1.4.1`, `jspdf` `^4.2.1`, `canvas-confetti` `^1.9.4` | Export PDF slide presentasi santri |
| **Linting** | `oxlint` `^1.88.0` | Pemeriksaan statis kode sumber |

---

## 4. Struktur Direktori

```text
NewPPPJM/
├── public/
│   └── images/avatars/          # Avatar default SVG (santri-putra.svg, santri-putri.svg) & aset statis
├── src/
│   ├── admin/                   # Panel Admin CMS v2 (AdminLayout, CrudEditor, UsersPage, RolesPage,
│   │                            # SliderSettingsPage, BulkContentPage, AdminReadmePage, sections.tsx,
│   │                            # permissions.ts, adminFieldGuides.ts)
│   ├── assets/                  # Aset gambar/media yang diimpor modul
│   ├── components/              # Komponen bersama (auth/, common/Navbar, UserMenu, CardImageSlider,
│   │                            # UniversalLightboxModal, dll.)
│   ├── config/                  # Konfigurasi aplikasi
│   ├── constants/               # Konstanta & hook sinkronisasi kelas (kelas.ts: useMasterKelas, isSafeAvatarUrl)
│   ├── context/                 # AuthContext (sesi, profil, role)
│   ├── data/                    # Data statis/referensi fallback
│   ├── guru/                    # Portal Guru & Musyrif (dashboard, tugas, submissions, performance, konten)
│   ├── hooks/                   # Custom hooks (useAuth, useSliderSettings, dll.)
│   ├── layouts/                 # RootLayout web publik
│   ├── lib/                     # Client Supabase, webpConverter.ts, queryCache.ts
│   ├── pages/                   # Halaman publik (Home, jm-center/, program/, smart-jm/, galeri/,
│   │                            # Prestasi, Ekskul, Osis, Berita, KaryaSiswa, Spmb, auth/, profile/)
│   ├── santri/                  # Portal Santri (dashboard, profil, tugas, performance, project,
│   │                            # SantriProjectPresentationPage, PrintSlidesPage, usePresentationSync,
│   │                            # components/SlideRenderer, ExportPdfModal, PresenterDashboardView)
│   ├── services/                # Layanan akses data terstruktur
│   ├── types/                   # Definisi tipe TypeScript
│   └── utils/                   # Utilitas bantu (clearOldCache, dll.)
├── supabase/
│   └── migrations/              # Migrasi SQL PostgreSQL (skema, RLS, RPC, trigger, indeks)
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 5. Peta Rute Aplikasi

| Kelompok | Rute | Keterangan |
|---|---|---|
| **Web Publik** | `/`, `/jm-center/*`, `/program`, `/program-unggulan/*`, `/smart-jm/*`, `/prestasi`, `/ekstrakurikuler`, `/osis`, `/karya-siswa`, `/agenda`, `/jm-news`, `/berita/:slug`, `/galeri/foto`, `/galeri/video`, `/spmb` | Dapat diakses publik tanpa login; konten bersumber dari Supabase |
| **Auth & Profil** | `/login`, `/profile`, `/profile/:role/:id` | Login email/username/NISN; profil dinamis sesuai kepemilikan & izin |
| **Portal Santri** | `/santri`, `/santri/profile`, `/santri/tugas`, `/santri/tugas/:id`, `/santri/project`, `/santri/performance` | Terproteksi `RouteGuard`; santri hanya mengakses datanya sendiri |
| **Presentasi & PDF** | `/santri/project/:id/presentasi`, `/santri/project/:id/print` | Mode layar penuh (tanpa sidebar/navbar), Mode Presenter 2 layar, dan cetak PDF |
| **Portal Guru** | `/guru`, `/guru/profile`, `/guru/tugas`, `/guru/tugas/create`, `/guru/tugas/:id/edit`, `/guru/tugas/:id/submissions`, `/guru/performance/:kelas`, `/guru/content` | Portal guru pengampu, musyrif, dan supervisi kepala sekolah |
| **Admin CMS v2** | `/admin`, `/admin/bulk`, `/admin/visi-misi`, `/admin/sejarah`, `/admin/fasilitas`, `/admin/s/:key`, `/admin/users`, `/admin/roles`, `/admin/slider-settings`, `/admin/readme`, `/admin/profile` | Panel CMS berbasis matriks izin 10 role |

---

## 6. Sistem Hak Akses 10 Role (RBAC Tiga Lapis) & Standardisasi Kelas

Otorisasi ditegakkan di **3 lapis**: (1) penyaringan menu & aksi pada UI, (2) `RouteGuard`/`RoleGuard` pada router aplikasi, dan (3) **Row Level Security (RLS)** + fungsi/trigger `SECURITY DEFINER` di PostgreSQL.

### 10 Role Resmi (`src/admin/permissions.ts`)

| Role | Label | Rute Default | Ringkasan Wewenang |
|---|---|---|---|
| `super_admin` | Super Admin | `/admin` | Akses penuh seluruh CMS, manajemen user (`/admin/users`), matriks izin (`/admin/roles`), pengaturan slider global (`/admin/slider-settings`), serta portal guru & santri |
| `yayasan` | Pengurus Yayasan | `/admin` | Pemantauan profil sivitas, laporan performa & tahfidz, pengelolaan kelembagaan, sejarah, dan visi-misi |
| `kepsek` | Kepala Sekolah | `/guru` | Supervisi portal guru, evaluasi nilai seluruh kelas, pengelolaan profil akademik santri, dan pengumuman akademik |
| `guru` | Guru Pengampu | `/guru` | Kelola tugas milik sendiri, menilai submission santri, dan melihat profil akademik kelas ampu |
| `musyrif` | Musyrif / Pembina Asrama | `/guru` | Input setoran hafalan Al-Qur'an, catatan pembinaan asrama, dan pemantauan santri binaan |
| `santri` | Santri SMP Plus | `/santri` | Akses portal santri, kerjakan tugas, buat & presentasikan project, ubah biodata/kata sandi milik sendiri |
| `ppdb` | Panitia SPMB / PPDB | `/admin/s/spmb_info` | Kelola informasi pendaftaran SPMB, jadwal gelombang, dan verifikasi calon santri |
| `keuangan` | Bendahara & Keuangan | `/admin` | Kelola informasi biaya pendidikan/syahriyah dan pemantauan data administrasi santri |
| `humas` | Humas & Publikasi | `/admin/s/berita` | Kelola & publikasikan berita, agenda, galeri foto/video, dan prestasi pada website utama |
| `osis_pengurus` | Pengurus OSIS | `/admin/s/osis_events` | Kelola kegiatan, program kerja, struktur pengurus, dokumen, foto, video, dan naskah OSIS |

### Standardisasi 7 Kelas Resmi (`public.master_kelas`)
Seluruh modul admin, portal guru, portal santri, dan profil menggunakan 7 kelas baku yang disinkronkan secara otomatis lewat hook `useMasterKelas()` (cache TTL 60 detik + invalidasi instan saat `master_kelas` diubah melalui `CrudEditor`):
- `Kelas 7 A`, `Kelas 7 B`
- `Kelas 8 A`, `Kelas 8 B`
- `Kelas 9 A`, `Kelas 9 B`
- `Kelas Temporary`

---

## 7. Struktur Navigasi Admin & Mode Mobile

- **Desktop (≥ 1024px)**: Sidebar terkelompok dalam 6 grup yang dapat dilipat (*collapsible*), dibangun dari registry modul/izin sehingga grup tanpa akses tidak ditampilkan:
  1. **Pusat Kendali & Beranda**: Ringkasan Dashboard, Bulk Upload, Slider Beranda, Menu Cepat, Kontak Medsos, Sambutan Pimpinan, Profil Saya.
  2. **Profil & Kelembagaan**: Lembaga, Visi Misi & Tujuan, Sejarah & Biografi, Pilar Keunggulan, Sarana & Fasilitas.
  3. **Akademik, Diniyah & STEM**: Program Pondok, Program Sekolah, Foto Kegiatan, Flyer Madin, Ekstrakurikuler, Materi/Kosakata/Kuis Mandarin, LKPD & Proyek STEM.
  4. **Kesiswaan, Prestasi & OSIS**: Prestasi Santri, Kegiatan/Program/Struktur/Foto/Video/Dokumen/Naskah OSIS.
  5. **Publikasi & Media Santri**: Warta Berita, Info Terkini (Ticker Bar), Kalender Agenda, Karya Siswa, Galeri Foto, Galeri Video.
  6. **Pengaturan & Hak Akses**: Pengaturan Slider Global (termasuk Kecepatan Info Terkini), SPMB/PPDB, Master Data (Kelas, Jabatan, Mapel, Kategori, Sasaran, Lokasi), Manajemen User, Matriks Hak Akses, Dokumentasi README.
- **Mobile (< 768px)**: Tampilan bergaya aplikasi Android dengan top bar ringkas, bottom navigation (maksimal 5 tujuan utama per role + sheet **Lainnya**), tombol aksi mengambang (FAB) untuk tambah data, serta tata letak kartu responsif tanpa overflow horizontal.

---

## 8. Alur Konten, Media, Slider Global & Pipeline WebP

1. **Alur Konten**: Admin/staf berwenang mengisi atau mengubah item di `/admin/s/:key` → validasi & penyimpanan ke Supabase (ditegakkan oleh RLS) → invalidasi cache terkait → konten yang berstatus aktif langsung tampil di web publik tanpa deploy ulang.
2. **Gambar Penuh Tanpa Terpotong (*Zero Crop*)**: Komponen gambar bersama memakai rasio kontainer tetap dengan `object-fit: contain` dan latar netral agar foto potret maupun lanskap tampil utuh tanpa *layout shift* (pengecualian khusus avatar bulat).
3. **Multi-Foto Slider & Lightbox Modal**:
   - Card dengan > 1 foto otomatis dirender oleh `CardImageSlider` (autoplay, tombol prev/next, indikator posisi, swipe sentuh, jeda saat hover/fokus, menghormati `prefers-reduced-motion`). Card dengan 1 foto tampil statis.
   - Klik foto membuka `UniversalLightboxModal` (zoom, navigasi multi-foto, focus trap, `Esc` & klik luar menutup, fokus kembali ke pemicu).
4. **Konversi Otomatis WebP & Cleanup Storage**:
   - Foto yang diunggah (maksimal 20 MB file mentah) otomatis dikonversi ke `.webp` (dimensi maks 1600px, target ≤ 320 KB, metadata EXIF dibersihkan) sebelum diunggah ke bucket `cms-images`.
   - Menghapus item di `CrudEditor` otomatis membersihkan berkas terkait dari Supabase Storage untuk mencegah file yatim (*orphan*).

---

## 9. Arsitektur Keamanan & Hardening

- **Isolasi PII & Anti-Eskalasi Role di `public.profiles`**:
  - Policy RLS terkonsolidasi: santri hanya dapat membaca/memperbarui baris miliknya sendiri (`id = auth.uid()`), bukan data santri lain.
  - Trigger `trg_protect_profile_sensitive_columns` (`BEFORE UPDATE`) mencegah perubahan `role`/`status_aktif` oleh non-admin dan mengunci kolom akademik resmi santri (`nis`, `nisn`, `kelas`, `username`, `email`) di sisi server.
- **Pengamanan RPC & Fungsi Database**:
  - `EXECUTE` pada `admin_upsert_user_account` dan `admin_reset_user_password` dicabut dari `PUBLIC`/`anon` (hanya `authenticated` dengan validasi role internal).
  - Seluruh fungsi trigger dicabut hak `EXECUTE`-nya dari `PUBLIC`/`anon`/`authenticated` dan dikunci `SET search_path = 'public', 'pg_temp'`.
  - Pembuatan akun baru tanpa password eksplisit menghasilkan kata sandi awal acak kriptografis (`gen_random_bytes(16)`), dan reset password oleh admin mewajibkan minimal 8 karakter, menyetel `must_change_password = true`, serta mencatat log ke `public.audit_logs`.
- **Pertahanan Frontend**:
  - Zero password plaintext di source code dan bundle produksi.
  - Sanitasi HTML/rich text dengan `DOMPurify` + skema `TipTap`.
  - Validasi URL foto dengan `isSafeAvatarUrl()` (memblokir `javascript:`, `//`, dan `data:text/html`).
  - Pembatasan tampilan data sensitif di `PublicProfileViewPage` mengikuti sesi autentikasi aktual (`useAuth()`), bukan state klien.
- **Proteksi Privasi Repositori**: Skrip impor data pribadi siswa (`supabase/migrations/*_import_siswa_*.sql`) dan file `.env` dikecualikan di [.gitignore](.gitignore).

> [!TIP]
> **Rekomendasi Dashboard Supabase**: Aktifkan fitur **Leaked Password Protection (HaveIBeenPwned)** di Supabase Dashboard → *Authentication* → *Attack Protection / Security* untuk melengkapi perlindungan kata sandi.

---

## 10. Instalasi & Menjalankan Lokal

Pastikan **Node.js (v20+)** dan **npm** sudah terpasang.

```bash
# 1. Clone repositori
git clone https://github.com/myalfian/newPPJM.git
cd newPPJM

# 2. Instal dependensi
npm install

# 3. Salin/buat file .env (lihat Bagian 11)
# Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY

# 4. Jalankan server pengembangan (http://localhost:5173)
npm run dev
```

### Skrip NPM Tersedia (`package.json`)

| Perintah | Deskripsi |
|---|---|
| `npm run dev` | Menjalankan Vite dev server lokal dengan HMR |
| `npm run lint` | Menjalankan pemeriksaan statis kode dengan `oxlint` |
| `npm run build` | Menjalankan `tsc -b` (strict type check) dilanjutkan `vite build` ke folder `dist/` |
| `npm run preview` | Menjalankan pratinjau lokal dari hasil build produksi `dist/` |

---

## 11. Variabel Lingkungan

Buat file `.env` pada direktori root proyek (jangan pernah commit file `.env` ke Git):

| Nama Variabel | Wajib | Fungsi |
|---|---|---|
| `VITE_SUPABASE_URL` | Ya | URL endpoint proyek Supabase (`https://<project-ref>.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Ya | Kunci publik (*anon / publishable key*) Supabase untuk klien browser |

> [!CAUTION]
> Jangan pernah menempatkan `SUPABASE_SERVICE_ROLE_KEY`, kata sandi akun, atau string koneksi database dengan hak admin di file `.env` frontend maupun di kode sumber.

---

## 12. Migrasi Database

Seluruh perubahan skema, RLS, indeks, dan RPC tersimpan secara inkremental di folder `supabase/migrations/`. Beberapa migrasi kunci terbaru meliputi:
- `20261108_module_registry_and_overrides.sql` — Registry modul sidebar dan override izin per pengguna.
- `20261109_content_visibility_and_audit.sql` — Kontrol status tayang publik dan pencatatan audit.
- `20261109_slider_settings_and_audit.sql` — Tabel pengaturan slider global & ticker Info Terkini dengan validasi server + audit log.
- `20261212_standardize_master_kelas_names.sql` — Standardisasi 7 kelas resmi di `master_kelas` dan sinkronisasi data terkait.
- `20261212_complete_santri_profiles_and_credentials.sql` — Kolom biodata santri (`nisn`, `tempat_lahir`, `tanggal_lahir`, `ttl`), default avatar SVG, dan RPC `admin_upsert_user_account`.
- `20261212_harden_profiles_rls_rpcs_and_identities.sql` — Hardening RLS `public.profiles`, trigger proteksi kolom sensitif, penguncian `search_path`, pencabutan akses RPC `anon`, backfill `auth.identities`, dan indeks performa.

Jalankan migrasi melalui Supabase CLI (`supabase db push`) atau Supabase SQL Editor/MCP sesuai lingkungan target setelah melakukan backup database.

---

## 13. Deployment

### Cloudflare Pages / Vercel
1. Hubungkan repositori GitHub (`myalfian/newPPJM`, branch `main`).
2. Gunakan konfigurasi build:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Tambahkan variabel lingkungan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` pada pengaturan proyek hosting.
4. Untuk SPA routing (React Router), pastikan fallback mengarahkan rute non-aset ke `index.html`.
5. Hubungkan domain kustom `ppjauharulmaknuun.sch.id` melalui pengaturan DNS/Custom Domains.

---

## 14. Panduan Kontribusi & Lisensi

- Pastikan menjalankan `npm run lint` dan `npm run build` tanpa error sebelum membuat commit atau Pull Request.
- Hindari memasukkan data pribadi santri (PII), kata sandi, atau token ke dalam kode, migrasi SQL publik, maupun dokumentasi.
- **Lisensi**: Hak cipta © 2026 Yayasan Pondok Pesantren Jauharul Maknuun. Seluruh hak dilindungi.

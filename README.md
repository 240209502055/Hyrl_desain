# Hyrl Desain · Katalog Desain & Wizard Pra-Konsultasi

Website B2C ringan untuk **Hyrl Desain** (Makassar, Indonesia) dengan tagar *"Visual Terarah, Diskusi Lebih Cepat."* Proyek ini menggabungkan katalog portofolio interaktif, sistem penandaan referensi visual, wizard pra-konsultasi 4 langkah dengan kalkulasi estimasi pengerjaan otomatis, serta panel Admin Demo berbasis `localStorage`.

---

## Struktur Proyek

```text
hyrl-desain/
├── index.html          # Halaman publik (Hero, Alur Kerja, Katalog, Wizard Brief, Demo Testimoni, Catatan, Footer)
├── admin-login.html    # Halaman login Admin Demo (terpisah dari dashboard)
├── admin.html          # Dashboard Admin Demo (CRUD Katalog + upload foto, CRUD Microblog, Template & Slot, Brief Masuk)
├── css/
│   └── style.css       # Desain sistem responsif (360px–1440px+), kontras WCAG AA, dan stylesheet cetak PDF (@media print)
├── js/
│   ├── data.js         # Data awal (6 portofolio SVG inline, 3 artikel, opsi wizard) & helper localStorage
│   ├── motion.js       # Latar gerak 3D Three.js via CDN (WebGPURenderer -> WebGLRenderer -> fallback CSS statis)
│   ├── app.js          # Logika halaman publik: filter katalog, modal detail, sinkronisasi referensi, generator brief
│   ├── admin-login.js  # Logika autentikasi demo dan redirect ke dashboard
│   └── admin.js        # Logika Dashboard Admin: proteksi sesi, CRUD, upload foto, pengelola chip, daftar brief masuk
├── vercel.json         # Konfigurasi deploy statis Vercel (cleanUrls)
├── netlify.toml        # Konfigurasi deploy Netlify & header keamanan dasar
└── .nojekyll           # Menonaktifkan pemrosesan Jekyll di GitHub Pages
```

---

## Menjalankan Secara Lokal

Proyek ini dibuat murni dengan HTML5, CSS3, dan Vanilla JavaScript (ES6+) tanpa langkah build dan tanpa package manager (`npm install` tidak diperlukan).

1. **Buka langsung di peramban:**
   - Klik dua kali `index.html` (mode `file://` tetap berjalan penuh tanpa galat CORS karena data awal tertanam di `js/data.js` dan ilustrasi portofolio memakai SVG inline).
2. **Atau gunakan server statis lokal (disarankan untuk menguji `WebGPURenderer` / `WebGLRenderer` dengan optimal):**
   ```bash
   python3 -m http.server 8080
   ```
   Lalu buka `http://localhost:8080` di peramban.

### Kredensial Admin Demo
Buka `./admin-login.html` (atau klik tautan **Admin Demo** di footer) untuk masuk menuju `./admin.html`:
- **Email:** `admin@hyrldesain.demo`
- **Kata Sandi:** `hyrl2026`

> **Catatan Keamanan:** Login pada `admin.html` hanyalah simulasi demonstrasi di sisi peramban menggunakan `localStorage` dan **bukan** autentikasi aman untuk lingkungan produksi.

---

## Panduan Deployment (Siap Pakai)

### 1. Vercel
1. Unggah seluruh isi folder proyek ke repositori GitHub atau jalankan Vercel CLI dari folder proyek.
2. Pada pengaturan proyek Vercel, biarkan **Framework Preset** di *Other*, **Build Command** kosong, dan **Output Directory** kosong (atau `.`).
3. File `vercel.json` sudah mengaktifkan `"cleanUrls": true`.

### 2. Netlify
1. Tarik & lepas (*drag & drop*) folder proyek ke Netlify Drop, atau hubungkan repositori GitHub Anda.
2. Netlify otomatis membaca `netlify.toml` (`publish = "."`, tanpa perintah build) serta menerapkan header keamanan (`X-Frame-Options`, `X-Content-Type-Options`, dan `Referrer-Policy`).

### 3. GitHub Pages
1. Pastikan file `.nojekyll` ikut terunggah di root repositori dan seluruh aset memakai jalur relatif (`./css/style.css`, `./js/app.js`).
2. Buka repositori di GitHub, masuk ke **Settings** > **Pages**.
3. Pada bagian **Build and deployment**, pilih Source: **Deploy from a branch**.
4. Pilih branch utama (misalnya `main`) dan folder `/ (root)`, lalu klik **Save**.
5. Tunggu beberapa saat hingga situs aktif di `https://<username>.github.io/<nama-repo>/`.

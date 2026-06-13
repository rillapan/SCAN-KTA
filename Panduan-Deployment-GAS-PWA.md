# Panduan Deployment Gratis dan Aman untuk Publikasi Web App GAS dengan Metode PWA

## 1. Pengertian

**Google Apps Script (GAS)** adalah platform *serverless* gratis dari Google yang sangat handal digunakan sebagai "Backend" atau Database/API. Dengan mengeksekusi kode langsung di atas infrastruktur Google Server (biasanya berdampingan dengan Google Sheets sebagai databasenya).

**Progressive Web App (PWA)** adalah metodologi atau standar pengembangan web masa kini yang memungkinkan suatu website biasa (Frontend) memiliki tingkat kecepatan, fungsionalitas, dan *feel* layaknya aplikasi *Native* (seperti aplikasi Android/iOS yang ada di Play Store / App Store) tanpa perlu proses publikasi toko aplikasi yang ketat. PWA mendukung instalasi langsung ("Add to Home Screen"), berjalan dalam keadaan *Offline* (lewat mekanisme Service Worker), dan antarmuka layar penuh (*standalone*).

Kedua teknologi ini sangat serasi jika digabungkan: **GAS sebagai penampung Database/Logika** dan **PWA yang di-deploy gratis di tempat terpisah sebagai Antarmuka (Aplikasi)-nya**.

---

## 2. Masalah pada Pendekatan Konvensional (Native GAS Web App)

Bila Anda membuat web dan mendeploy semuanya langsung 100% berjalan dan dihosting di dalam GAS (via `HtmlService.createHtmlOutput`), akan timbul beberapa cacat bawaan:

1. **Link yang Buruk (Ugly URL):** Link aplikasi selamanya berformat sangat panjang dan tidak profesional (berawalan `script.google.com/macros/s/AKfy.../exec`).
2. **Kinerja / Kecepatan Lambat:** Google secara ketat memasukkan web app ke dalam sandbox terisolasi (`<iframe>` khusus), yang merintangi loading cepat (sering memakan waktu hingga >5 detik baru UI termuat).
3. **Keterbatasan API/Service Worker:** Karena UI dikunci spesifik pada domain Google, Anda tidak bisa mendaftarkan *"Service Worker"* secara independen, artinya Anda gagal membuat aplikasi itu menjadi PWA.
4. **Keamanan URL Redirect:** Kadang-kadang Safari/iOS memblokir sesi Google karena dianggap *cross site tracking*, membuat user terjebak pada layar blank putih.

---

## 3. Solusi: Arsitektur Frontend-Backend Terpisah (Decoupled)

Untuk mengeliminasi masalah performa serta mendukung PWA agar dapat dipasang di smartphone layaknya aplikasi asli, digunakanlah pendekatan **Pemisahan (Decoupled)**:

1. **Jadikan GAS 100% sebagai API Backend:** Jangan tulis HTML/CSS di dalam script editor Google. Set GAS Anda hanya fokus mengembalikan nilai *JSON* (`ContentService.createTextOutput`) menggunakan function `doPost(e)` atau `doGet(e)`.
2. **Bangun Custom Frontend:** Tulis sistem UI (Kodingan `index.html`, `style.css`, dan `app.js`) secara lokal di VSCode.
3. **Jembatani Keduanya dengan PWA & Static Hosting:** Integrasikan sistem Service Worker (`sw.js`). Barulah setelah kodingan lengkap di-hosting di penyedia *Static Hosting* gratis seperti **Vercel** atau **GitHub Pages**.

Hasilnya: Loading aplikasi instan, Link domain terlihat profesional, dan bisa langsung di "Install / Tambahkan ke Layar Utama" di HP klien.

---

## 4. Langkah-Langkah Deploy Project (Dari Nol Sampai Siap Digunakan)

### Tahap 1: Setup Backend Google Apps Script (GAS)
1. Buat Spreadsheet Google, lalu pilih **Ekstensi > Apps Script**.
2. Tulis fungsi API (*endpoint*) di sana, pastikan menggunakan `ContentService` untuk me-return HTTP Request berwujud JSON.
3. Klik **Terapkan (Deploy) > Deployment Baru**.
4. Pilih "Aplikasi Web", Setel izin Akses ke **"Siapa saja" (Anyone)**.
5. Salin link URL *Web App / Exec* (Ini adalah API Rahasia aplikasi Anda). Bawa URL ini dan paste di file `api.js` pada project frontend VSCode.

### Tahap 2: Siapkan Standar PWA pada Frontend
1. Buka File Frontend (VSCode).
2. Buat file **`manifest.json`**: Berisikan identitas aplikasi (Nama panjang, nama pendek, mode layar "standalone", kode warna background, serta daftar logo/icon resolusi 192px / 512px).
3. Buat file **`sw.js` (Service Worker)**: Ini adalah agen latar belakang yang men-*download* otomatis HTML/CSS Anda agar tetap bisa diakses tanpa sinyal/internet (Offline).
4. Tambahkan tag penghubung wajib di bagian `<head>` pada file `index.html`:
   ```html
   <link rel="manifest" href="manifest.json">
   <link rel="apple-touch-icon" href="icon.png">
   <meta name="theme-color" content="#0d6efd">
   ```
5. Registrasikan **Service Worker** pada baris `app.js` Anda:
   ```javascript
   if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
   ```

### Tahap 3: Publikasi dengan GitHub + Vercel
1. Pada terminal VSCode, ketik `git init`, `git add .`, lalu `git commit -m "versi 1"`.
2. Daftarkan dan kirim kodingan Anda memakai perintah `git push` ke akun GitHub pribadi.
3. Masuk ke **Web Vercel (vercel.com)** lalu buat halaman baru (*New Project*).
4. **Import** *repository* GitHub tempat Anda menaruh file tadi. Dan tekan **Deploy**.
5. Kunjungi link produksi Vercel (contoh: `my-kta-app.vercel.app`) baik melalui komputer atau _smartphone_, cobalah "Add to Home Screen". Web Anda secara ajaib akan menetap sebagai "Aplikasi utuh".

---

## 5. Pertimbangan & Keamanan yang Harus Diperhatikan (Best Practices)

- **Rotasi Deployment (GAS):** Setiap kali merubah fungsi di Backend GAS, selalu wajib menggunakan instruksi: **Deployment > Kelola Deployment > Edit (Icon Pensil) > Ubah Versi menjadi "Versi Baru" > Simpan**. Dilarang membuat URL deploy baru berulang kali.
- **Batasan Kuota Google Execution (GAS Limits):** URL Exec gratis Google mentolerir cukup banyak *request* ringan, tetapi hindari perputaran *looping array* raksasa di backend. Usahakan proses pencarian data (`filter / find`) dilakukan di area JavaScript statis di VSCode *(Cache lokal)* sehingga request menuju URL GAS dapat dikurangi frekuensinya (seperti algoritma pre-cache Scanner KTA ini).
- **Keamanan CORS (Cross-Origin Resource Sharing):** Fetch ke peladen Google berpotensi memicu CORS Preflight (*block error red screen* di console browser). Hindari ini dengan memakai metode POST request yang mentransformasikan body menjadi `text/plain` atau mengirim argumen ke `doGet` url parameter ketimbang `application/json` murni.
- **Mekanisme Cache-Busting Service Worker:** Apabila terjadi pembaruan visual pada file CSS atau JS, pastikan nama variable di bagian atas file `sw.js` (contoh: *CACHE_NAME = 'app-v2'*) **diganti nominal angkanya**, agar Chrome otomatis memaksa client di seluruh benua men-download layout versi terbaru Anda dan mencegah kasus user "mengklaim aplikasi stuck versi lama".
- **Enkripsi Sederhana (Password & Token):** Usahakan *plain password* seperti "12345" pada fitur admin, paling tidak sudah di-*hash* / diverifikasi ketat di area backend GAS, bukan di periksa menggunakan statemen `if` pada FE karena Javascript Frontend itu open-source (bisa diinspeksi elemen).

# Panduan Pengguna – Prima KTA Scanner
**PT Primatexco Indonesia**

---

## Deskripsi Singkat Sistem

**Prima KTA Scanner** adalah aplikasi berbasis web (PWA) untuk mengelola dan memverifikasi Kartu Tanda Anggota (KTA) karyawan PT Primatexco Indonesia. Aplikasi ini dapat diakses melalui browser di komputer maupun smartphone, dan bisa diinstall langsung di layar utama HP seperti aplikasi biasa.

Sistem ini memiliki dua peran pengguna:

| Peran | Akses |
|---|---|
| **Admin** | Hanya bisa scan QR Code karyawan untuk verifikasi |
| **Superadmin** | Akses penuh: kelola data karyawan, generate QR, generate & download KTA |

---

## Cara Login

1. Buka web https://scankta.vercel.app melalui browser atau ikon di layar utama HP.
2. Pada halaman **Selamat Datang**, masukkan **Username** dan **Password** sesuai akun yang diberikan.
3. Klik tombol **Masuk ke Sistem**.
4. Sistem akan otomatis mengarahkan ke halaman sesuai peran akun Anda.

> **Akun Default (ubah setelah pertama kali digunakan):**
> - Superadmin → `superadmin` / `superadmin123`
> - Admin → `admin` / `admin123`

**Jika login gagal**, periksa:
- Pastikan username dan password tidak ada spasi berlebih.
- Pastikan koneksi internet aktif saat login.

---

## Cara Logout

Klik ikon **panah keluar** (→) di pojok kanan atas halaman. Anda akan kembali ke halaman login.

---
---

# BAGIAN 1 — Panduan Admin

Admin bertugas sebagai **petugas verifikasi** di lapangan. Setelah login, Admin langsung diarahkan ke halaman Scanner.

---

## 1.1 Halaman Scanner

Setelah login, kamera smartphone/komputer akan aktif otomatis. Anda akan melihat:

- **Bingkai pemindai** di tengah layar — posisikan QR Code karyawan di dalam bingkai ini.
- **Indikator status** di bagian atas yang menunjukkan kondisi kamera:
  - `Kamera aktif – Arahkan ke QR Code` → Siap digunakan.
  - `Menginisialisasi kamera...` → Tunggu sebentar.
  - `Gagal akses kamera. Periksa izin browser.` → Lihat bagian Troubleshooting.

---

## 1.2 Cara Scan QR Code Karyawan

1. Minta karyawan menunjukkan **QR Code** yang ada di KTA mereka.
2. Arahkan kamera ke QR Code hingga masuk ke dalam bingkai pemindai.
3. Tahan posisi hingga terdengar notifikasi dan layar berkedip — tanda QR berhasil terbaca.
4. Sistem akan menampilkan **popup hijau "Terverifikasi!"** dan menampilkan kartu profil karyawan.

**Kartu profil karyawan** menampilkan:
- Nama lengkap
- NIK (Nomor Induk Karyawan)
- Kode Departemen
- Bagian/Divisi
- QR Code milik karyawan tersebut

5. Setelah verifikasi selesai, klik tombol **"Scan Karyawan Lain"** untuk kembali ke mode scan.

> **Catatan:** Saat pertama kali dibuka, aplikasi mengunduh data karyawan ke memori lokal. Proses ini membuat scan berikutnya jauh lebih cepat (hampir instan) meski koneksi internet lemah.

---

## 1.3 Cara Cari NIK Secara Manual

Jika kamera tidak bisa membaca QR Code (misalnya kartu rusak atau cahaya kurang), gunakan pencarian manual:

1. Gulir ke bawah layar scanner hingga menemukan kotak bertuliskan **"Atau masukkan NIK secara manual"**.
2. Ketik NIK karyawan di kolom input.
3. Tekan **Enter** atau klik tombol **"Cari Karyawan"**.
4. Sistem akan mencari dan menampilkan kartu profil karyawan seperti hasil scan biasa.

---

## 1.4 Membaca Hasil Scan

| Hasil | Artinya |
|---|---|
| Popup hijau "Terverifikasi!" + kartu profil muncul | Karyawan terdaftar dan valid |
| Popup merah "Data Tidak Ditemukan" | NIK tidak ada di database — karyawan belum terdaftar atau QR bukan milik sistem ini |

Jika data tidak ditemukan, klik **"Coba Lagi"** untuk kembali ke mode scan.

---

## 1.5 Tips & Troubleshooting Admin

| Masalah | Solusi |
|---|---|
| Kamera tidak mau aktif | Buka pengaturan browser → izinkan akses kamera untuk situs ini, lalu muat ulang halaman |
| QR susah terbaca | Pastikan pencahayaan cukup, jangan terlalu dekat/jauh (jarak ideal ±15–25 cm) |
| Scan lambat / loading lama | Tunggu hingga muncul "Data tersinkronasi" di status bar — setelah itu scan akan instan |
| Layar putih atau aplikasi tidak muat | Periksa koneksi internet, lalu refresh halaman (atau buka ulang aplikasi) |
| Lupa password | Hubungi Superadmin untuk reset akun |

---
---

# BAGIAN 2 — Panduan Superadmin

Superadmin memiliki akses penuh ke semua fitur pengelolaan data. Setelah login, Superadmin diarahkan ke **Dashboard Manajemen Karyawan**.

---

## 2.1 Dashboard & Kartu Statistik

Di bagian atas halaman terdapat 4 kartu statistik yang memberikan ringkasan data:

| Kartu | Informasi |
|---|---|
| **Total Karyawan** | Jumlah seluruh karyawan yang terdaftar di sistem |
| **Departemen** | Jumlah departemen unik yang ada |
| **QR Generated** | Jumlah karyawan yang sudah memiliki QR Code |
| **Scan Hari Ini** | Penghitung scan (fitur ini masih dalam pengembangan) |

---

## 2.2 Melihat & Mencari Data Karyawan

Tabel di bawah kartu statistik menampilkan seluruh data karyawan dengan kolom:
**No | NIK | Nama Karyawan | Kode Dept | Bagian | QR Code | Aksi**

### Mencari Karyawan
1. Klik kotak pencarian bertuliskan **"Cari nama atau NIK karyawan..."**
2. Ketik nama, NIK, kode departemen, atau nama bagian.
3. Tabel akan otomatis memfilter tanpa perlu klik tombol apapun.
4. Klik tombol **×** di sisi kanan kotak pencarian untuk menghapus filter dan kembali ke tampilan semua data.

### Memperbarui Data (Refresh)
Klik ikon **panah melingkar** (🔄) di pojok kanan atas tabel untuk mengambil data terbaru dari database.

---

## 2.3 Menambah Karyawan Baru

1. Klik tombol **"+ Tambah Karyawan"** (biru) di pojok kanan atas tabel.
2. Sebuah form akan muncul. Isi semua kolom yang bertanda bintang merah (**wajib diisi**):

| Kolom | Keterangan | Contoh |
|---|---|---|
| **NIK** *(wajib)* | Nomor Induk Karyawan (angka) | `1234567890` |
| **Nama Lengkap** *(wajib)* | Nama sesuai KTP | `BUDI SANTOSO` |
| **Kode Departemen** *(wajib)* | Kode singkat departemen (akan otomatis jadi huruf kapital) | `PROD`, `ADM`, `QC` |
| **Bagian** *(wajib)* | Nama divisi atau bagian | `Weaving`, `HRD` |

3. Klik tombol **"Simpan & Generate QR"**.
4. Sistem akan menyimpan data dan **otomatis membuat QR Code** untuk karyawan tersebut.
5. Notifikasi hijau akan muncul di pojok kanan atas jika berhasil, dan tabel akan diperbarui otomatis.

> **Perhatian:** Pastikan NIK belum pernah digunakan sebelumnya. Cek terlebih dahulu di tabel atau gunakan fitur pencarian.

---

## 2.4 Generate QR Code untuk Semua Karyawan

Gunakan fitur ini jika ada karyawan lama yang datanya sudah ada tapi belum memiliki QR Code.

1. Klik tombol **"Generate Semua QR"** (ikon QR, warna ungu) di area atas tabel.
2. Akan muncul konfirmasi — klik **OK** untuk melanjutkan.
3. Sistem akan otomatis membuat QR Code untuk setiap karyawan yang belum memilikinya.
4. Setelah selesai, notifikasi akan muncul dengan jumlah karyawan yang diperbarui.

> **Catatan:** Karyawan yang sudah memiliki QR Code **tidak akan diubah** — fitur ini hanya mengisi yang kosong.

---

## 2.5 Melihat QR Code Karyawan

Untuk melihat atau mengunduh QR Code satu karyawan:

1. Temukan karyawan di tabel (gunakan pencarian jika perlu).
2. Klik tombol **"Lihat QR"** (ikon QR biru) di kolom QR Code pada baris karyawan tersebut.
3. Modal popup akan menampilkan gambar QR Code beserta nama dan NIK.
4. Klik tombol **"Download QR"** untuk mengunduh gambar QR Code ke perangkat Anda.

---

## 2.6 Preview & Download KTA Per Karyawan

KTA (Kartu Tanda Anggota) adalah kartu identitas digital yang berisi nama dan QR Code karyawan.

### Cara Preview dan Download KTA Satu Karyawan
1. Temukan karyawan di tabel.
2. Klik ikon **kartu biru** (🪪) di kolom **Aksi** pada baris karyawan.
3. Modal preview KTA akan terbuka menampilkan desain kartu dengan nama dan QR Code karyawan.
4. Klik tombol **"Download PDF"** untuk menyimpan KTA sebagai file PDF (format A5 landscape).
5. File akan terunduh dengan nama: `KTA_[NIK]_[Nama].pdf`

> **Catatan:** Karyawan yang belum memiliki QR Code tidak akan menampilkan ikon kartu — generate QR terlebih dahulu (lihat bagian 2.4).

---

## 2.7 Download Semua KTA Sekaligus (Bulk PDF)

Untuk mengunduh KTA seluruh karyawan dalam satu file PDF:

### Cara 1 — Tombol Header (Paling Cepat)
1. Klik tombol **"Download Semua KTA"** (ikon PDF merah) di pojok kanan atas tabel.
2. Sistem langsung memproses semua KTA tanpa konfirmasi.
3. Progress bar akan muncul menunjukkan proses pembuatan PDF per karyawan.
4. Setelah selesai, file PDF akan otomatis terunduh dengan nama: `KTA_Bulk_Primatexco_[Jumlah]_Anggota.pdf`

### Cara 2 — Melalui Modal Generate KTA
1. Klik tombol **"Generate KTA"** (ikon kartu, warna hijau tua) di area atas tabel.
2. Modal daftar karyawan akan muncul dengan semua karyawan ber-QR.
3. Gunakan kolom **Filter** untuk mencari karyawan tertentu jika diperlukan.
4. Untuk setiap karyawan, tersedia dua tombol:
   - **Ikon mata (👁)** → Preview KTA sebelum diunduh
   - **Ikon unduh (⬇)** → Langsung download PDF karyawan tersebut
5. Untuk download semua, klik tombol **"Download Semua KTA (PDF)"** di bagian bawah modal.

> **Perhatian:** Proses bulk download bisa memakan waktu beberapa menit tergantung jumlah karyawan. **Jangan tutup halaman** selama proses berlangsung. Browser akan menampilkan progress bar.

---

## 2.8 Tips & Catatan Penting untuk Superadmin

| Situasi | Yang Harus Dilakukan |
|---|---|
| Pertama kali setup sistem | Jalankan `setupUsersSheet()` di Google Apps Script Editor **sekali saja** untuk membuat database akun |
| Setelah mengubah kode backend (GAS) | Selalu deploy ulang dengan versi baru — jangan buat deployment baru |
| Download bulk gagal di tengah jalan | Refresh halaman, pastikan koneksi stabil, lalu coba lagi |
| Karyawan tidak bisa login (akun dinonaktifkan) | Buka Google Sheets → sheet `users` → ubah kolom `AKTIF` menjadi `TRUE` |
| Ingin menambah/mengubah akun admin | Buka Google Sheets → sheet `users` → tambah/edit baris secara langsung |
| Fitur hapus karyawan belum tersedia | Hapus baris data secara langsung di Google Sheets → sheet `employe` |
| Ingin reset password | Buka Google Sheets → sheet `users` → ubah kolom `PASSWORD` langsung di spreadsheet |

---

## 2.9 Struktur Database (Referensi)

Data aplikasi disimpan di **Google Sheets** dengan dua sheet:

**Sheet `employe` (Data Karyawan)**

| Kolom | Isi |
|---|---|
| NO | Nomor urut otomatis |
| KODE_DEPT | Kode departemen |
| NIK | Nomor Induk Karyawan |
| NAMA | Nama lengkap karyawan |
| BAGIAN | Nama bagian/divisi |
| QR_URL | Link gambar QR Code (otomatis diisi sistem) |

**Sheet `users` (Akun Login)**

| Kolom | Isi |
|---|---|
| NO | Nomor urut |
| USERNAME | Username untuk login |
| PASSWORD | Password (teks biasa) |
| ROLE | `admin` atau `superadmin` |
| NAMA_LENGKAP | Nama tampilan di aplikasi |
| AKTIF | `TRUE` = akun aktif, `FALSE` = akun dinonaktifkan |

---

*Panduan ini dibuat untuk PT Primatexco Indonesia — Prima KTA Scanner v1.0*
*Dibuat: Juni 2026*

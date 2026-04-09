/* ================================================
   APP.JS – Prima KTA Scanner
   PT Primatexco Indonesia
================================================ */

// ---- STATE GLOBAL ----
let currentUser   = null;   // { role, nama }
let allEmployees  = [];     // Cache data tabel
let qrScanner     = null;   // Instance html5-qrcode
let isProcessingScan = false; // Flag mencegah dobel scan


// ================================================
// INIT
// ================================================
document.addEventListener('DOMContentLoaded', () => {
  // PWA Service Worker Registration
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js')
      .then((reg) => console.log('[Service Worker] Terdaftar', reg.scope))
      .catch((err) => console.warn('[Service Worker] Gagal', err));
  }

  // Cek apakah sudah login sebelumnya (simpan di sessionStorage)
  const saved = sessionStorage.getItem('kta_user');
  if (saved) {
    currentUser = JSON.parse(saved);
    routeUser(currentUser.role);
  } else {
    showPage('login');
  }
});


// ================================================
// ROUTING: SHOW / HIDE HALAMAN
// ================================================
function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + pageId).classList.add('active');
}

/** Arahkan user ke halaman yang sesuai dengan role-nya */
function routeUser(role) {
  if (role === 'superadmin') {
    showPage('superadmin');
    loadTableData();
  } else if (role === 'admin') {
    showPage('admin');
    startScanner();
    syncDataAdmin(); // Lakukan background caching agar respon instan
  } else {
    handleLogout();
  }
}

/** Pre-cache data ke lokal agar saat Scanner men-scan sesuatu tidak butuh koneksi internet untuk 99% kasus. */
async function syncDataAdmin() {
  const statusEl = document.getElementById('scannerStatus');
  if (statusEl) updateScannerStatus('idle', 'Memuat data lokal (Background Sync)...');
  
  const res = await API.getEmployees();
  if (res && res.status === 'success') {
    allEmployees = res.data;
    if (statusEl) updateScannerStatus('scanning', `Data tersinkronasi (${allEmployees.length} karyawan). Scan super cepat aktif!`);
    
    // Kembalikan teks status standard setelah 4 detik
    setTimeout(() => {
      if (!isProcessingScan && statusEl) {
        updateScannerStatus('scanning', 'Kamera aktif – Arahkan ke QR Code');
      }
    }, 4000);
  }
}


// ================================================
// AUTH: LOGIN
// ================================================
async function handleLogin(event) {
  event.preventDefault();

  const btn      = document.getElementById('btnLogin');
  const errorBox = document.getElementById('loginError');
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value.trim();

  // UX – loading state
  btn.disabled   = true;
  btn.innerHTML  = '<span class="spinner-border spinner-border-sm me-2"></span>Memeriksa...';
  errorBox.classList.add('d-none');

  const res = await API.login({ username, password });

  btn.disabled  = false;
  btn.innerHTML = '<i class="bi bi-arrow-right-circle me-2"></i>Masuk';

  if (res && res.status === 'success') {
    currentUser = { role: res.role, nama: res.nama };
    sessionStorage.setItem('kta_user', JSON.stringify(currentUser));
    routeUser(currentUser.role);
  } else {
    errorBox.classList.remove('d-none');
    errorBox.innerHTML = `<i class="bi bi-exclamation-triangle me-1"></i>${res ? res.message : 'Koneksi gagal, coba lagi.'}`;
  }
}

/** Toggle teks password */
function togglePassword() {
  const input = document.getElementById('loginPassword');
  const icon  = document.getElementById('eyeIcon');
  if (input.type === 'password') {
    input.type    = 'text';
    icon.className = 'bi bi-eye-slash';
  } else {
    input.type    = 'password';
    icon.className = 'bi bi-eye';
  }
}

/** Logout & balik ke halaman login */
function handleLogout() {
  sessionStorage.removeItem('kta_user');
  currentUser  = null;
  allEmployees = [];
  stopScanner();
  showPage('login');
  document.getElementById('loginForm').reset();
}


// ================================================
// SUPERADMIN – TABEL KARYAWAN
// ================================================
async function loadTableData() {
  const tbody = document.getElementById('tableBody');
  tbody.innerHTML = `
    <tr><td colspan="7" class="text-center py-5">
      <div class="spinner-border text-primary mb-2"></div>
      <p class="mb-0 text-muted small">Memuat data dari Google Sheets...</p>
    </td></tr>`;

  const res = await API.getEmployees();

  if (res && res.status === 'success') {
    allEmployees = res.data;
    renderTable(allEmployees);
    updateStatCards(allEmployees);
  } else {
    const msg = res ? res.message : 'Gagal terhubung ke server';
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-danger py-4">
      <i class="bi bi-exclamation-triangle fs-4 d-block mb-2"></i>${msg}
    </td></tr>`;
    showToast(msg, 'danger');
  }
}

function renderTable(data) {
  const tbody = document.getElementById('tableBody');
  tbody.innerHTML = '';

  if (!data || data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center py-5 text-muted">
      <i class="bi bi-inbox fs-2 d-block mb-2 opacity-50"></i>
      Belum ada data karyawan. Klik "Tambah Karyawan" untuk memulai.
    </td></tr>`;
    return;
  }

  data.forEach((emp, i) => {
    tbody.innerHTML += `
      <tr class="anim" style="animation-delay:${i * 0.03}s">
        <td class="ps-4 text-muted small">${emp.no}</td>
        <td><span class="nik-badge">${emp.nik}</span></td>
        <td class="fw-semibold">${emp.nama}</td>
        <td><span class="dept-badge">${emp.kode_dept}</span></td>
        <td class="text-muted small">${emp.bagian}</td>
        <td class="text-center">
          ${emp.qr_url
            ? `<button class="btn-qr btn" onclick="showQRModal('${emp.qr_url}','${emp.nama}','${emp.nik}')">
                <i class="bi bi-qr-code me-1"></i>Lihat QR
               </button>`
            : `<span class="text-muted small">-</span>`}
        </td>
        <td class="text-center pe-4">
          <button class="btn btn-sm btn-icon-only" title="Hapus" onclick="showToast('Fitur hapus sedang dikembangkan','warning')">
            <i class="bi bi-trash text-danger"></i>
          </button>
        </td>
      </tr>`;
  });
}

/** Update angka di kartu statistik */
function updateStatCards(data) {
  document.getElementById('statTotal').textContent = data.length;
  const depts = new Set(data.map(e => e.kode_dept).filter(Boolean));
  document.getElementById('statDept').textContent  = depts.size;
  const withQR = data.filter(e => e.qr_url).length;
  document.getElementById('statQR').textContent    = withQR;
}

/** Filter tabel secara lokal (instant, tanpa request ulang) */
function filterTable() {
  const input   = document.getElementById('searchInput');
  const clearBtn = document.getElementById('btnClearSearch');
  const q       = input ? input.value.toLowerCase().trim() : '';

  // Tampilkan / sembunyikan tombol X
  if (clearBtn) clearBtn.style.display = q.length > 0 ? 'inline-flex' : 'none';

  // Jika kosong → tampilkan semua
  if (!q) {
    renderTable(allEmployees);
    return;
  }

  // Filter berdasarkan nama, NIK, kode_dept, atau bagian
  const filtered = allEmployees.filter(emp => {
    const nama     = String(emp.nama      || '').toLowerCase();
    const nik      = String(emp.nik       || '').toLowerCase();
    const dept     = String(emp.kode_dept || '').toLowerCase();
    const bagian   = String(emp.bagian    || '').toLowerCase();
    return nama.includes(q) || nik.includes(q) || dept.includes(q) || bagian.includes(q);
  });

  renderTable(filtered);
}

/** Reset pencarian dan tampilkan semua data */
function clearSearch() {
  const input    = document.getElementById('searchInput');
  const clearBtn = document.getElementById('btnClearSearch');
  if (input)    { input.value = ''; input.focus(); }
  if (clearBtn) clearBtn.style.display = 'none';
  renderTable(allEmployees);
}


// ================================================
// SUPERADMIN – FORM TAMBAH KARYAWAN
// ================================================
async function submitForm(e) {
  e.preventDefault();

  const btn   = document.getElementById('btnSubmit');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Menyimpan...';

  const payload = {
    nik:       document.getElementById('inpNIK').value.trim(),
    nama:      document.getElementById('inpNama').value.trim(),
    kode_dept: document.getElementById('inpDept').value.trim().toUpperCase(),
    bagian:    document.getElementById('inpBagian').value.trim()
  };

  const res = await API.addEmployee(payload);

  btn.disabled  = false;
  btn.innerHTML = '<i class="bi bi-qr-code me-2"></i>Simpan & Generate QR';

  if (res && res.status === 'success') {
    showToast(res.message, 'success');
    document.getElementById('addForm').reset();
    bootstrap.Modal.getInstance(document.getElementById('addModal')).hide();
    loadTableData(); // Refresh tabel
  } else {
    showToast(res ? res.message : 'Gagal menyimpan data', 'danger');
  }
}


// ================================================
// SUPERADMIN – GENERATE SEMUA QR CODE
// ================================================
async function generateAllQR() {
  const btn = document.getElementById('btnGenerateAllQR');
  const oriHTML = btn.innerHTML;

  // Konfirmasi sebelum proses (karena akan menulis ke Google Sheets)
  if (!confirm('Generate QR Code untuk semua karyawan yang belum memilikinya?\n\nProses ini akan memperbarui data di Google Sheets.')) return;

  // Loading state
  btn.disabled  = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span><span class="d-none d-sm-inline">Memproses...</span>';
  showToast('Sedang generate QR Code...', 'primary');

  const res = await API.generateAllQR();

  btn.disabled  = false;
  btn.innerHTML = oriHTML;

  if (res && res.status === 'success') {
    showToast(res.message, res.updated > 0 ? 'success' : 'primary');
    if (res.updated > 0) {
      // Refresh tabel agar kolom QR Code langsung terisi
      await loadTableData();
    }
  } else {
    showToast(res ? res.message : 'Gagal terhubung ke server', 'danger');
  }
}


// ================================================
// SUPERADMIN – MODAL QR CODE
// ================================================
function showQRModal(qrUrl, nama, nik) {
  document.getElementById('qrModalImg').src     = qrUrl;
  document.getElementById('qrModalNama').textContent = nama;
  document.getElementById('qrModalNIK').textContent  = 'NIK: ' + nik;

  // Siapkan tombol download
  const dl   = document.getElementById('qrDownloadLink');
  dl.href    = qrUrl;
  dl.download = `QR_${nik}_${nama}.png`;

  new bootstrap.Modal(document.getElementById('qrModal')).show();
}


// ================================================
// ADMIN – QR SCANNER (Direct Camera Mode)
// ================================================
async function startScanner() {
  if (qrScanner) return; // Sudah berjalan

  updateScannerStatus('scanning', 'Menginisialisasi kamera...');

  const config = {
    fps: 20, // Lebih smooth
    qrbox: (viewfinderWidth, viewfinderHeight) => {
        return {
            width: viewfinderWidth * 0.7, // 70% dari lebar layar
            height: viewfinderWidth * 0.7
        };
    },
    aspectRatio: 1.0
  };

  try {
    qrScanner = new Html5Qrcode('reader');
    await qrScanner.start(
      { facingMode: 'environment' },
      config,
      onScanSuccess,
      () => {} // Abaikan error per-frame
    );
    updateScannerStatus('scanning', 'Kamera aktif – Arahkan ke QR Code');
  } catch (err) {
    console.warn("Gagal akses kamera belakang, mencoba kamera depan...", err);
    try {
      // Re-instantiate
      qrScanner = new Html5Qrcode('reader');
      await qrScanner.start(
        { facingMode: 'user' },
        config,
        onScanSuccess,
        () => {}
      );
      updateScannerStatus('scanning', 'Kamera aktif – Arahkan ke QR Code');
    } catch (err2) {
      updateScannerStatus('idle', 'Gagal akses kamera. Periksa izin browser.');
      showToast('Kamera tidak dapat diakses', 'danger');
    }
  }

}

async function stopScanner() {
  if (qrScanner) {
    try {
      await qrScanner.stop();
      qrScanner.clear();
    } catch (err) {
      // Abaikan jika stop gagal
    }
    qrScanner = null;
  }
  isProcessingScan = false;
}

/** Helper menampilkan kartu profil */
function showProfileCard(d) {
  // Update UI Result
  document.getElementById('resNama').textContent   = d.nama;
  document.getElementById('resNIK').textContent    = 'NIK: ' + d.nik;
  document.getElementById('resDept').textContent   = d.kode_dept;
  document.getElementById('resBagian').textContent = d.bagian;
  document.getElementById('resFotoQR').src         = d.qr_url;

  // Sembunyikan scanner, tampilkan hasil
  document.getElementById('scannerBox').classList.add('d-none');
  document.getElementById('profileResult').classList.remove('d-none');
  
  // Jika ada notif sweetalert yang terbuka, tutup.
  if (Swal.isVisible()) Swal.close();
  
  // Tampilkan Popup Sukses Instan!
  Swal.fire({
    icon: 'success',
    title: 'Terverifikasi!',
    text: `${d.nama} (${d.bagian})`,
    timer: 2000,
    showConfirmButton: false,
    backdrop: `rgba(0,0,0,0.6)`
  });
}

/** Dipanggil otomatis setiap kali QR berhasil terbaca */
async function onScanSuccess(decodedText) {
  // 1. Guard Clause
  if (isProcessingScan || !decodedText) return;
  isProcessingScan = true;

  // 2. Feedback Visual Instan (Kamera Pause)
  try { if (qrScanner) qrScanner.pause(true); } catch(e){}
  
  const readerEl = document.getElementById('reader');
  if (readerEl) readerEl.classList.add('scan-flash');

  // 3. Cek di Cache Lokal Terlebih Dahulu (INSTAN 0 Detik)
  const cleanNik = String(decodedText).trim();
  const localData = allEmployees.find(e => String(e.nik).trim() === cleanNik);

  if (localData) {
    // Data Ditemukan di Cache! Menampilkan tanpa delay server.
    if (readerEl) readerEl.classList.remove('scan-flash');
    showProfileCard(localData);
    return; // Selesai!
  }

  // 4. Jika Tidak Ada di Cache Lokal, Lakukan Request Network (dengan Fallback Timer)
  Swal.fire({
    title: 'Mencari ke Server...',
    html: `Memverifikasi NIK terbaru: <b>${cleanNik}</b><br><br><span id="swalTimeout" class="text-primary fw-bold" style="font-size:1.1rem;">0 detik</span>`,
    allowOutsideClick: false,
    didOpen: () => { 
      Swal.showLoading();
      let sec = 1;
      window.swalTimer = setInterval(() => {
        const el = document.getElementById('swalTimeout');
        if(el) el.innerHTML = `${sec} detik memproses...`;
        sec++;
      }, 1000);
    },
    willClose: () => {
      clearInterval(window.swalTimer);
    }
  });

  // 5. Request ke Backend
  const res = await API.getProfileByNIK(cleanNik);

  if (readerEl) readerEl.classList.remove('scan-flash');

  if (res && res.status === 'success') {
    // Tambahkan data baru dari server ke cache lokal agar ke depannya instan!
    if (!allEmployees.some(e => String(e.nik) === String(res.data.nik))) {
       allEmployees.push(res.data);
    }
    showProfileCard(res.data);
  } else {
    // Jika benar-benar gagal
    Swal.fire({
      icon: 'error',
      title: 'Data Tidak Ditemukan',
      text: res.message || 'NIK tidak terdaftar dalam database lokal maupun server.',
      confirmButtonText: 'Coba Lagi',
      confirmButtonColor: '#2563EB'
    }).then(() => {
      resetScanner(); // Kembalikan ke mode scan
    });
  }
}

/** Reset scanner: sembunyikan profile card, aktifkan kamera lagi */
function resetScanner() {
  document.getElementById('profileResult').classList.add('d-none');
  document.getElementById('scannerBox').classList.remove('d-none');
  updateScannerStatus('scanning', 'Kamera aktif – Arahkan ke QR Code');
  
  // Kosongkan form manual jika ada
  const manualInput = document.getElementById('manualNikInput');
  if (manualInput) manualInput.value = '';
  
  // Resume scanner
  try { if (qrScanner) qrScanner.resume(); } catch(e){}
  isProcessingScan = false;
}

/** Fungsi Pencarian Manual jika kamera bermasalah */
function searchManualNIK() {
  const input = document.getElementById('manualNikInput');
  const nik = input ? input.value.trim() : '';

  if (!nik) {
    Swal.fire('Oops!', 'Silakan ketik NIK terlebih dahulu!', 'warning');
    return;
  }

  // Gunakan alur yang sama seperti hasil scan kamera
  onScanSuccess(nik);
}

function updateScannerStatus(dotClass, text) {
  const el = document.getElementById('scannerStatus');
  if (!el) return;
  el.innerHTML = `<span class="status-dot ${dotClass}"></span><span>${text}</span>`;
}


// ================================================
// UTILS – TOAST NOTIFICATION
// ================================================
function showToast(message, type = 'success') {
  const toastEl  = document.getElementById('appToast');
  const msgEl    = document.getElementById('toastMessage');

  const icons = {
    success: 'bi-check-circle-fill',
    danger:  'bi-x-circle-fill',
    warning: 'bi-exclamation-triangle-fill',
    primary: 'bi-info-circle-fill'
  };

  msgEl.innerHTML = `<i class="bi ${icons[type] || icons.primary} me-2"></i>${message}`;
  toastEl.className = `toast align-items-center text-white border-0 shadow-lg bg-${type}`;

  new bootstrap.Toast(toastEl, { delay: 3500 }).show();
}

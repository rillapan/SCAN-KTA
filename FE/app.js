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

  // Register Event Listeners for KTA Downloads (fixes ReferenceErrors)
  const headerBtn = document.getElementById('btnDownloadAllKTAHeader');
  if (headerBtn) headerBtn.addEventListener('click', () => downloadAllKTAOneClick());

  const modalBulkBtn = document.getElementById('btnDownloadAllKTA');
  if (modalBulkBtn) modalBulkBtn.addEventListener('click', () => downloadAllKTAasPDF());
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
          <div class="d-flex gap-1 justify-content-center">
            ${emp.qr_url
              ? `<button class="btn btn-sm btn-kta-icon" title="Lihat KTA" onclick="showKTAModal('${emp.qr_url}','${emp.nama}','${emp.nik}','${emp.kode_dept}','${emp.bagian}')">
                  <i class="bi bi-credit-card-2-front-fill text-primary"></i>
                </button>`
              : ''}
            <button class="btn btn-sm btn-icon-only" title="Hapus" onclick="showToast('Fitur hapus sedang dikembangkan','warning')">
              <i class="bi bi-trash text-danger"></i>
            </button>
          </div>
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


// ================================================
// KTA – KARTU TANDA ANGGOTA GENERATOR
// ================================================

/** Data karyawan yang sedang aktif di preview KTA */
let currentKTAEmployee = null;

/**
 * Tampilkan preview KTA untuk satu karyawan
 * @param {string} qrUrl   - URL gambar QR Code
 * @param {string} nama    - Nama karyawan (pastikan cocok dengan QR)
 * @param {string} nik     - NIK karyawan
 * @param {string} dept    - Kode departemen
 * @param {string} bagian  - Bagian
 */
function showKTAModal(qrUrl, nama, nik, dept, bagian) {
  // Simpan data employee aktif – nama & QR HARUS dari sumber yang sama (row yang sama)
  currentKTAEmployee = { qr_url: qrUrl, nama, nik, kode_dept: dept, bagian };

  // Isi elemen KTA card
  document.getElementById('ktaModalNamaPeserta').textContent = nama;
  document.getElementById('ktaNamaDisplay').textContent      = nama;

  // Set QR Image – pastikan src sesuai pemilik KTA ini (bukan karyawan lain)
  document.getElementById('ktaQrImg').src = qrUrl;

  new bootstrap.Modal(document.getElementById('ktaModal')).show();
}

/** Helper: tunggu image sampai loaded sebelum di-capture html2canvas */
function waitForImage(imgEl) {
  return new Promise((resolve) => {
    if (imgEl.complete && imgEl.naturalWidth > 0) { resolve(); return; }
    imgEl.onload  = () => resolve();
    imgEl.onerror = () => resolve();
  });
}

/** 
 * Helper: render KTA card untuk 1 employee, return canvas 
 * @param {Object} emp - Data karyawan
 * @param {boolean} isBulk - Jika true, gunakan area render tersembunyi
 */
async function renderKTAForEmployee(emp, isBulk = false) {
  // Tentukan target elemen berdasarkan mode
  const nameEl  = document.getElementById(isBulk ? 'bulk-ktaNamaDisplay' : 'ktaNamaDisplay');
  const qrImg   = document.getElementById(isBulk ? 'bulk-ktaQrImg' : 'ktaQrImg');
  const bgImg   = document.getElementById(isBulk ? 'bulk-ktaBgImg' : 'ktaBgImg');
  const cardEl  = document.getElementById(isBulk ? 'bulk-ktaCard' : 'ktaCard');

  if (!nameEl || !qrImg || !bgImg || !cardEl) {
    console.error('[KTA] Missing render elements:', { nameEl, qrImg, bgImg, cardEl });
    throw new Error('Elemen preview KTA tidak ditemukan. Pastikan DOM sudah siap.');
  }

  // Isi data
  nameEl.textContent = emp.nama || '-';
  qrImg.src          = emp.qr_url || ''; 

  // Tunggu gambar selesai load
  await Promise.all([waitForImage(qrImg), waitForImage(bgImg)]);

  // Jeda kecil agar browser sempat render ulang DOM (penting untuk html2canvas)
  await new Promise(r => setTimeout(r, isBulk ? 200 : 150));

  const canvas = await html2canvas(cardEl, {
    scale:           2,
    useCORS:         true,
    allowTaint:      true,
    backgroundColor: null,
    logging:         false,
  });

  return canvas;
}

/** Download KTA yang sedang di-preview sebagai PDF */
async function downloadKTAasPDF() {
  if (!currentKTAEmployee) {
    showToast('Tidak ada KTA yang aktif untuk di-download.', 'warning');
    return;
  }

  const btn = document.getElementById('btnDownloadKTA');
  btn.disabled  = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Membuat PDF...';

  try {
    const canvas = await renderKTAForEmployee(currentKTAEmployee);
    const imgData = canvas.toDataURL('image/jpeg', 0.95);

    // Ukuran A5 landscape (proporsi bg-kta.png: 210mm x ~148.5mm ≈ 1.41)
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a5' });
    pdf.addImage(imgData, 'JPEG', 0, 0, 210, 148);
    pdf.save(`KTA_${currentKTAEmployee.nik}_${currentKTAEmployee.nama}.pdf`);

    showToast(`KTA ${currentKTAEmployee.nama} berhasil di-download!`, 'success');
  } catch (err) {
    console.error('[KTA] Download error:', err);
    showToast('Gagal membuat PDF. Coba lagi.', 'danger');
  } finally {
    btn.disabled  = false;
    btn.innerHTML = '<i class="bi bi-file-earmark-pdf me-1"></i>Download PDF';
  }
}


// ---- KTA BULK MODAL ----

/** Buka modal daftar karyawan untuk bulk KTA */
function openKTABulkModal() {
  renderKTAEmployeeList(allEmployees);
  new bootstrap.Modal(document.getElementById('ktaBulkModal')).show();
}

/** Render daftar karyawan di modal bulk */
function renderKTAEmployeeList(data) {
  const listEl = document.getElementById('ktaEmployeeList');
  const withQR = data.filter(e => e.qr_url);

  if (withQR.length === 0) {
    listEl.innerHTML = `<div class="text-center py-5 text-muted">
      <i class="bi bi-exclamation-circle fs-3 d-block mb-2"></i>
      Belum ada karyawan dengan QR Code. Silakan generate QR terlebih dahulu.
    </div>`;
    return;
  }

  listEl.innerHTML = withQR.map((emp, i) => `
    <div class="kta-list-item d-flex align-items-center gap-3 px-3 py-2"
         style="border-bottom:1px solid var(--border); ${i === withQR.length - 1 ? 'border-bottom:none;' : ''}">
      <div class="flex-shrink-0">
        <img src="${emp.qr_url}" alt="QR" style="width:40px; height:40px; border-radius:6px; object-fit:cover; border:1px solid var(--border);">
      </div>
      <div class="flex-grow-1 min-width-0">
        <div class="fw-bold small text-truncate" style="color:var(--text-heading);">${emp.nama}</div>
        <div class="text-muted" style="font-size:.72rem; font-family:monospace;">NIK: ${emp.nik} &nbsp;|&nbsp; ${emp.kode_dept}</div>
      </div>
      <div class="flex-shrink-0 d-flex gap-1">
        <button class="btn btn-sm btn-kta-icon" title="Preview KTA"
          onclick="previewKTAfromBulk('${emp.qr_url}','${emp.nama}','${emp.nik}','${emp.kode_dept}','${emp.bagian}')">
          <i class="bi bi-eye text-primary"></i>
        </button>
        <button class="btn btn-sm btn-kta-icon" title="Download PDF"
          onclick="downloadSingleKTAfromBulk('${emp.qr_url}','${emp.nama}','${emp.nik}','${emp.kode_dept}','${emp.bagian}')">
          <i class="bi bi-download text-success"></i>
        </button>
      </div>
    </div>
  `).join('');
}

/** Filter daftar di modal bulk */
function filterKTAList() {
  const q = (document.getElementById('ktaBulkSearch')?.value || '').toLowerCase().trim();
  const filtered = q
    ? allEmployees.filter(e => e.qr_url && (
        String(e.nama).toLowerCase().includes(q) ||
        String(e.nik).toLowerCase().includes(q)
      ))
    : allEmployees.filter(e => e.qr_url);
  renderKTAEmployeeList(filtered);
}

/** Preview KTA dari modal bulk (buka modal preview) */
function previewKTAfromBulk(qrUrl, nama, nik, dept, bagian) {
  bootstrap.Modal.getInstance(document.getElementById('ktaBulkModal'))?.hide();
  setTimeout(() => showKTAModal(qrUrl, nama, nik, dept, bagian), 350);
}

/** Download PDF untuk 1 karyawan dari bulk list */
async function downloadSingleKTAfromBulk(qrUrl, nama, nik, dept, bagian) {
  const emp = { qr_url: qrUrl, nama, nik, kode_dept: dept, bagian };

  // Pastikan KTA card tidak tampil di layar saat background render
  const ktaCard = document.getElementById('ktaCard');
  const ktaModal = document.getElementById('ktaModal');

  // Isi data terlebih dahulu ke card hidden
  const modalTitleEl = document.getElementById('ktaModalNamaPeserta');
  if (modalTitleEl) modalTitleEl.textContent = nama;
  currentKTAEmployee = emp;

  showToast(`Membuat PDF untuk ${nama}...`, 'primary');

  try {
    const canvas   = await renderKTAForEmployee(emp);
    const imgData  = canvas.toDataURL('image/jpeg', 0.95);
    const { jsPDF } = window.jspdf;
    const pdf      = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a5' });
    pdf.addImage(imgData, 'JPEG', 0, 0, 210, 148);
    pdf.save(`KTA_${nik}_${nama}.pdf`);
    showToast(`KTA ${nama} berhasil di-download!`, 'success');
  } catch (err) {
    console.error('[KTA] Single download error:', err);
    showToast('Gagal membuat PDF. Coba lagi.', 'danger');
  }
}

/** Download SEMUA KTA karyawan yang ada QR-nya menjadi satu PDF multi-halaman */
/** Download SEMUA KTA karyawan yang ada QR-nya menjadi satu PDF multi-halaman */
async function downloadAllKTAasPDF() {
  const employees = allEmployees.filter(e => e.qr_url);
  if (employees.length === 0) {
    showToast('Tidak ada karyawan dengan QR Code!', 'warning');
    return;
  }

  // Tutup modal list bulk agar tidak menumpuk dengan progress/rendering
  const bulkModalEl = document.getElementById('ktaBulkModal');
  const bulkModalInst = bootstrap.Modal.getInstance(bulkModalEl);
  if (bulkModalInst) bulkModalInst.hide();

  // Jalankan proses download bulk yang terpadu
  processBulkKTADownload(employees, 'btnDownloadAllKTA');
}

async function processBulkKTADownload(employees, btnId = null) {
  if (!employees || employees.length === 0) return;

  const btn = btnId ? document.getElementById(btnId) : null;
  const headerBtn = document.getElementById('btnDownloadAllKTAHeader');
  
  // 1. Loading State (Tombol)
  if (btn) {
    btn.disabled = true;
    btn.dataset.oriHtml = btn.innerHTML;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Memproses...';
  }
  if (headerBtn) {
    headerBtn.disabled = true;
    headerBtn.dataset.oriHtml = headerBtn.innerHTML;
    headerBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>...';
  }

  // 2. Progress Overlay (SweetAlert2)
  Swal.fire({
    title: 'Membuat PDF...',
    html: `
      <div id="bulkStatusText" class="mb-2">Mempersiapkan render...</div>
      <div class="progress" style="height:12px; border-radius:99px;">
        <div id="bulkProgressBar" class="progress-bar progress-bar-striped progress-bar-animated bg-primary" 
             style="width: 0%; transition: width 0.3s ease;"></div>
      </div>
      <div class="mt-2 small text-muted">Proses ini berjalan di latar belakang.<br>Mohon jangan tutup halaman ini.</div>
    `,
    allowOutsideClick: false,
    allowEscapeKey: false,
    showConfirmButton: false,
    didOpen: () => Swal.showLoading()
  });

  // 3. Persiapkan Hidden Render Stage (Background Rendering)
  const stage = document.getElementById('ktaBulkRenderStage');
  const template = document.getElementById('ktaCard');
  if (!stage || !template) {
    console.error('[KTA Bulk] Render stage/template missing');
    Swal.fire('Error', 'Sistem render tidak siap. Silakan refresh halaman.', 'error');
    return;
  }

  // Bersihkan stage dan kloning card template ke dalamnya dengan ID unik untuk bulk
  stage.innerHTML = '';
  const clonedCard = template.cloneNode(true);
  clonedCard.id = 'bulk-ktaCard';
  
  // Beri ID unik untuk elemen di dalam card kloning
  clonedCard.querySelector('#ktaNamaDisplay').id = 'bulk-ktaNamaDisplay';
  clonedCard.querySelector('#ktaQrImg').id        = 'bulk-ktaQrImg';
  clonedCard.querySelector('#ktaBgImg').id        = 'bulk-ktaBgImg';
  
  stage.appendChild(clonedCard);

  try {
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a5' });

    for (let i = 0; i < employees.length; i++) {
      const emp = employees[i];
      const pct = Math.round(((i + 1) / employees.length) * 100);

      // Update UI Progress
      const statusText = document.getElementById('bulkStatusText');
      const progressBar = document.getElementById('bulkProgressBar');
      if (statusText) statusText.innerHTML = `Memproses <b>${i + 1}/${employees.length}</b>:<br>${emp.nama}`;
      if (progressBar) progressBar.style.width = pct + '%';

      // Capture KTA menggunakan mode bulk (render di background stage)
      const canvas  = await renderKTAForEmployee(emp, true);
      const imgData = canvas.toDataURL('image/jpeg', 0.90); // Kompresi tipis untuk performa file pdf

      if (i > 0) pdf.addPage([210, 148], 'landscape');
      pdf.addImage(imgData, 'JPEG', 0, 0, 210, 148);
      
      // Jeda memori: memberikan waktu bagi browser untuk garbage collection & UI update
      // Menghindari browser "freeze" terutama pada ratusan data
      if ((i + 1) % 5 === 0) await new Promise(r => setTimeout(r, 100));
    }

    const filename = `KTA_Bulk_Primatexco_${employees.length}_Anggota.pdf`;
    pdf.save(filename);

    Swal.fire({
      icon: 'success',
      title: 'Berhasil!',
      text: `${employees.length} KTA telah berhasil diunduh.`,
      timer: 3500,
      showConfirmButton: false
    });

  } catch (err) {
    console.error('[KTA Bulk] Error:', err);
    Swal.fire({
      icon: 'error',
      title: 'Gagal Membuat PDF',
      text: 'Terjadi kesalahan sistem saat render. Silakan coba lagi.',
      confirmButtonColor: '#2563EB'
    });
  } finally {
    // Bersihkan render stage
    stage.innerHTML = '';
    
    // Kembalikan state tombol
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = btn.dataset.oriHtml || btn.innerHTML;
    }
    if (headerBtn) {
      headerBtn.disabled = false;
      headerBtn.innerHTML = headerBtn.dataset.oriHtml || headerBtn.innerHTML;
    }
  }
}


// ================================================
// KTA – DOWNLOAD SEMUA DALAM SEKALI KLIK (1-Click)
// ================================================

/**
 * Download semua KTA karyawan ber-QR menjadi 1 PDF
 * Dipanggil langsung dari tombol di header.
 * Jika data > 200, tawarkan opsi batch agar browser tidak crash.
 */
async function downloadAllKTAOneClick() {
  const employees = allEmployees.filter(e => e.qr_url);

  if (employees.length === 0) {
    Swal.fire({
      icon: 'warning',
      title: 'Belum Ada QR Code',
      text: 'Semua karyawan belum memiliki QR Code. Silakan generate QR terlebih dahulu.',
      confirmButtonColor: '#4F7CFF'
    });
    return;
  }

  if (employees.length > 200) {
    const result = await Swal.fire({
      title: 'Download KTA – Jumlah Besar',
      html: `Terdapat <b>${employees.length}</b> KTA yang akan diunduh.<br><br>
        <b>Rekomendasi:</b> Download per batch agar browser tidak lambat atau crash.<br><br>
        Pilih metode download:`,
      icon: 'info',
      showDenyButton: true,
      showCancelButton: true,
      confirmButtonText: '<i class="bi bi-layers-half me-1"></i>Download Per Batch (Disarankan)',
      denyButtonText: '<i class="bi bi-file-earmark-pdf me-1"></i>1 File PDF (Risiko Lambat)',
      cancelButtonText: 'Batal',
      confirmButtonColor: '#2563EB',
      denyButtonColor: '#6c757d',
    });
    if (result.isConfirmed) {
      downloadAllKTABatched();
    } else if (result.isDenied) {
      processBulkKTADownload(employees);
    }
    return;
  }

  processBulkKTADownload(employees);
}


// ================================================
// KTA – DOWNLOAD BATCH (Untuk Jumlah Besar)
// ================================================

/**
 * Download semua KTA ber-QR dalam beberapa file PDF.
 * @param {number} [batchSize] - Jumlah KTA per file. Jika tidak diisi, ambil dari selector modal.
 */
async function downloadAllKTABatched(batchSize) {
  const employees = allEmployees.filter(e => e.qr_url);
  if (employees.length === 0) {
    showToast('Tidak ada karyawan dengan QR Code!', 'warning');
    return;
  }

  // Ambil batch size dari selector di modal jika tidak dikirim
  if (!batchSize) {
    const selectorEl = document.getElementById('ktaBatchSizeSelect');
    batchSize = selectorEl ? parseInt(selectorEl.value, 10) : 100;
  }
  batchSize = Math.max(10, Math.min(500, batchSize)); // Clamp 10–500

  const totalBatches = Math.ceil(employees.length / batchSize);

  const confirm = await Swal.fire({
    title: 'Download Batch KTA',
    html: `Total <b>${employees.length}</b> KTA dibagi menjadi <b>${totalBatches}</b> file PDF<br>
           (maks. <b>${batchSize}</b> KTA per file).<br><br>
           Browser akan otomatis mengunduh setiap file saat selesai.`,
    icon: 'info',
    showCancelButton: true,
    confirmButtonText: 'Mulai Download',
    cancelButtonText: 'Batal',
    confirmButtonColor: '#2563EB'
  });
  if (!confirm.isConfirmed) return;

  // Tutup modal bulk jika terbuka
  const bulkModalInst = bootstrap.Modal.getInstance(document.getElementById('ktaBulkModal'));
  if (bulkModalInst) bulkModalInst.hide();
  await new Promise(r => setTimeout(r, 400));

  // Persiapkan hidden render stage
  const stage    = document.getElementById('ktaBulkRenderStage');
  const template = document.getElementById('ktaCard');
  if (!stage || !template) {
    Swal.fire('Error', 'Sistem render tidak siap. Silakan refresh halaman.', 'error');
    return;
  }
  stage.innerHTML = '';
  const clonedCard = template.cloneNode(true);
  clonedCard.id = 'bulk-ktaCard';
  clonedCard.querySelector('#ktaNamaDisplay').id = 'bulk-ktaNamaDisplay';
  clonedCard.querySelector('#ktaQrImg').id       = 'bulk-ktaQrImg';
  clonedCard.querySelector('#ktaBgImg').id       = 'bulk-ktaBgImg';
  stage.appendChild(clonedCard);

  // Nonaktifkan tombol header
  const headerBtn  = document.getElementById('btnDownloadAllKTAHeader');
  const batchBtn   = document.getElementById('btnDownloadBatchKTA');
  if (headerBtn) {
    headerBtn.disabled = true;
    headerBtn.dataset.oriHtml = headerBtn.innerHTML;
    headerBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>...';
  }
  if (batchBtn) {
    batchBtn.disabled = true;
    batchBtn.dataset.oriHtml = batchBtn.innerHTML;
    batchBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>...';
  }

  // Tampilkan overlay progres utama
  Swal.fire({
    title: 'Download Batch KTA...',
    html: `
      <div id="batchInfo" class="mb-1 fw-bold text-primary" style="font-size:1rem;">Batch 1 / ${totalBatches}</div>
      <div id="bulkStatusText" class="mb-2 small text-muted">Mempersiapkan...</div>
      <div class="progress mb-1" style="height:12px; border-radius:99px;">
        <div id="bulkProgressBar" class="progress-bar progress-bar-striped progress-bar-animated bg-primary"
             style="width:0%; transition:width 0.3s ease;"></div>
      </div>
      <div class="d-flex justify-content-between small text-muted mt-1">
        <span id="batchKTALabel">0 / ${employees.length} KTA</span>
        <span id="batchFileLabel">File 0 / ${totalBatches}</span>
      </div>
      <div class="mt-2 small text-muted">Jangan tutup halaman ini.</div>
    `,
    allowOutsideClick: false,
    allowEscapeKey: false,
    showConfirmButton: false,
    didOpen: () => Swal.showLoading()
  });

  let totalProcessed = 0;

  try {
    for (let batch = 0; batch < totalBatches; batch++) {
      const start          = batch * batchSize;
      const end            = Math.min(start + batchSize, employees.length);
      const batchEmployees = employees.slice(start, end);

      // Update info batch
      const batchInfoEl  = document.getElementById('batchInfo');
      const batchFileEl  = document.getElementById('batchFileLabel');
      if (batchInfoEl) batchInfoEl.innerHTML = `Batch <b>${batch + 1}</b> / ${totalBatches}`;
      if (batchFileEl) batchFileEl.textContent = `File ${batch + 1} / ${totalBatches}`;

      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a5' });

      for (let i = 0; i < batchEmployees.length; i++) {
        const emp = batchEmployees[i];
        totalProcessed++;
        const pct = Math.round((i + 1) / batchEmployees.length * 100);

        const statusText  = document.getElementById('bulkStatusText');
        const progressBar = document.getElementById('bulkProgressBar');
        const ktaLabel    = document.getElementById('batchKTALabel');
        if (statusText)  statusText.innerHTML  = `<b>${emp.nama}</b>`;
        if (progressBar) progressBar.style.width = pct + '%';
        if (ktaLabel)    ktaLabel.textContent   = `${totalProcessed} / ${employees.length} KTA`;

        const canvas  = await renderKTAForEmployee(emp, true);
        const imgData = canvas.toDataURL('image/jpeg', 0.85);
        if (i > 0) pdf.addPage([210, 148], 'landscape');
        pdf.addImage(imgData, 'JPEG', 0, 0, 210, 148);

        if ((i + 1) % 5 === 0) await new Promise(r => setTimeout(r, 80));
      }

      const batchNum   = String(batch + 1).padStart(2, '0');
      const filename   = `KTA_Batch${batchNum}_No${start + 1}-${end}.pdf`;
      pdf.save(filename);

      // Jeda antar batch agar GC berjalan
      await new Promise(r => setTimeout(r, 400));
    }

    stage.innerHTML = '';
    Swal.fire({
      icon: 'success',
      title: 'Semua Batch Selesai!',
      html: `<b>${totalBatches}</b> file PDF berhasil diunduh<br>(total <b>${employees.length}</b> KTA).`,
      confirmButtonColor: '#2563EB'
    });
  } catch (err) {
    console.error('[KTA Batch] Error:', err);
    stage.innerHTML = '';
    Swal.fire({
      icon: 'error',
      title: 'Gagal',
      text: 'Terjadi kesalahan saat proses batch. Silakan coba lagi.',
      confirmButtonColor: '#2563EB'
    });
  } finally {
    if (headerBtn) {
      headerBtn.disabled = false;
      headerBtn.innerHTML = headerBtn.dataset.oriHtml || headerBtn.innerHTML;
    }
    if (batchBtn) {
      batchBtn.disabled = false;
      batchBtn.innerHTML = batchBtn.dataset.oriHtml || batchBtn.innerHTML;
    }
  }
}

// Ensure functions are globally accessible (fixes ReferenceError in some environments)
window.downloadAllKTAOneClick  = downloadAllKTAOneClick;
window.downloadAllKTABatched   = downloadAllKTABatched;
window.renderKTAForEmployee    = renderKTAForEmployee;
window.downloadAllKTAasPDF     = downloadAllKTAasPDF;
window.processBulkKTADownload  = processBulkKTADownload;
window.showKTAModal            = showKTAModal;

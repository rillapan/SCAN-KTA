const SPREADSHEET_ID = '1xxDlg9EXruVRCYBLVvbfl9XoKacWpCO9IVvrpeHA3z8';
const SHEET_NAME     = 'employe';  // Sheet data karyawan
const USERS_SHEET    = 'users';    // Sheet database login

// ===========================================
// MIDDLEWARE & ROUTER UNTUK REST API
// ===========================================
function doPost(e) {
  try {
    const action     = e.parameter.action;
    const payloadRaw = e.parameter.payload;
    const payload    = payloadRaw ? JSON.parse(payloadRaw) : null;

    let result = {};

    if      (action === 'loginUser')       result = loginUser(payload);
    else if (action === 'getEmployees')    result = getEmployees();
    else if (action === 'addEmployee')     result = addEmployee(payload);
    else if (action === 'generateAllQR')   result = generateAllQR();
    else if (action === 'getProfileByNIK') result = getProfileByNIK(payload);
    else result = { status: 'error', message: 'Action tidak dikenali.' };

    return respondJSON(result);
  } catch (error) {
    return respondJSON({ status: 'error', message: error.message });
  }
}

function doGet(e) {
  return respondJSON({ status: 'success', message: 'Prima KTA Backend is Active & Running.' });
}

// ===========================================
// HELPER
// ===========================================
function respondJSON(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// ===========================================
// SETUP OTOMATIS – Jalankan 1x di GAS Editor!
// Buat sheet "users" beserta data akun awal.
// ===========================================
function setupUsersSheet() {
  const ss    = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet   = ss.getSheetByName(USERS_SHEET);

  // Buat sheet jika belum ada
  if (!sheet) {
    sheet = ss.insertSheet(USERS_SHEET);
  } else {
    sheet.clearContents(); // Reset isi lama
  }

  // Header kolom
  sheet.appendRow(['NO', 'USERNAME', 'PASSWORD', 'ROLE', 'NAMA_LENGKAP', 'AKTIF']);

  // Data akun bawaan
  const users = [
    [1, 'superadmin', 'superadmin123', 'superadmin', 'Super Administrator', true],
    [2, 'admin',      'admin123',      'admin',      'Admin Scanner',       true],
  ];
  users.forEach(row => sheet.appendRow(row));

  // Rapikan lebar kolom
  sheet.setColumnWidth(1, 40);
  sheet.setColumnWidth(2, 120);
  sheet.setColumnWidth(3, 130);
  sheet.setColumnWidth(4, 100);
  sheet.setColumnWidth(5, 180);
  sheet.setColumnWidth(6, 60);

  // Format header
  sheet.getRange(1, 1, 1, 6)
    .setBackground('#1E3A8A')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold');

  Logger.log('✅ Sheet "users" berhasil dibuat dengan 2 akun default.');
}

// ===========================================
// AUTH CONTROLLER
// ===========================================

/**
 * Verifikasi login.
 * Menerima payload: { username, password }
 * Mengembalikan: { status, role, nama }
 */
function loginUser(payload) {
  if (!payload || !payload.username || !payload.password) {
    return { status: 'error', message: 'Username dan password wajib diisi.' };
  }

  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(USERS_SHEET);
  if (!sheet) {
    return { status: 'error', message: 'Database users belum di-setup. Jalankan setupUsersSheet() dulu!' };
  }

  const data = sheet.getDataRange().getValues();
  // Mulai dari baris ke-2 (index 1) untuk skip header
  for (let i = 1; i < data.length; i++) {
    const username = String(data[i][1]).trim();
    const password = String(data[i][2]).trim();
    const role     = String(data[i][3]).trim();
    const nama     = String(data[i][4]).trim();
    const aktif    = data[i][5];

    if (username === payload.username.trim() && password === payload.password.trim()) {
      if (!aktif) {
        return { status: 'error', message: 'Akun Anda dinonaktifkan. Hubungi Superadmin.' };
      }
      // Login berhasil → kirim role & nama
      return { status: 'success', role: role, nama: nama };
    }
  }

  return { status: 'error', message: 'Username atau password salah.' };
}

// ===========================================
// EMPLOYEE CRUD CONTROLLER
// ===========================================

// 1. Ambil semua data karyawan
function getEmployees() {
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  if (!sheet) return { status: 'error', message: 'Sheet "employe" tidak ditemukan.' };

  const data = sheet.getDataRange().getValues();
  if (data.length <= 1) return { status: 'success', data: [] };

  const rows = data.slice(1);
  const jsonArray = rows.map(row => ({
    no:        row[0],
    kode_dept: row[1],
    nik:       row[2],
    nama:      row[3],
    bagian:    row[4],
    qr_url:    row[5]
  })).reverse();

  return { status: 'success', data: jsonArray };
}

// 2. Tambah karyawan baru + auto-generate QR URL
function addEmployee(payload) {
  if (!payload || !payload.nik || !payload.nama) {
    return { status: 'error', message: 'NIK dan Nama wajib diisi.' };
  }

  const sheet  = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  const data   = sheet.getDataRange().getValues();
  const lastNo = data.length > 1 ? data[data.length - 1][0] : 0;
  const newNo  = Number(lastNo) + 1;

  // QR Code berisi NIK — dibaca scanner nanti
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${payload.nik}`;

  sheet.appendRow([newNo, payload.kode_dept, payload.nik, payload.nama, payload.bagian, qrUrl]);

  return { status: 'success', message: `Karyawan "${payload.nama}" berhasil didaftarkan!` };
}

// 3. Generate / Update QR URL untuk SEMUA karyawan (batch)
function generateAllQR() {
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  if (!sheet) return { status: 'error', message: 'Sheet "employe" tidak ditemukan.' };

  const data = sheet.getDataRange().getValues();
  if (data.length <= 1) return { status: 'success', message: 'Tidak ada data karyawan.', updated: 0 };

  let updatedCount = 0;

  for (let i = 1; i < data.length; i++) {
    const nik     = String(data[i][2]).trim();
    const existQR = String(data[i][5]).trim();

    // Isi jika kolom QR kosong atau bukan URL QRServer yang valid
    if (nik && !existQR.startsWith('https://api.qrserver.com')) {
      const newQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${nik}`;
      sheet.getRange(i + 1, 6).setValue(newQrUrl);
      updatedCount++;
    }
  }

  return {
    status: 'success',
    message: updatedCount > 0
      ? `Berhasil generate QR untuk ${updatedCount} karyawan!`
      : 'Semua karyawan sudah memiliki QR Code.',
    updated: updatedCount
  };
}

// 4. Cari profil berdasarkan NIK hasil scan
function getProfileByNIK(nik) {
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  if (!sheet) return { status: 'error', message: 'Database tidak ditemukan.' };

  const data = sheet.getDataRange().getValues();
  
  // Pastikan input NIK adalah string dan bersih dari spasi
  const searchNik = String(nik).trim();

  for (let i = 1; i < data.length; i++) {
    // Ambil NIK dari kolom index 2, konversi ke String untuk perbandingan akurat
    const rowNik = String(data[i][2]).trim();

    if (rowNik === searchNik) {
      return {
        status: 'success',
        data: {
          no:        data[i][0],
          kode_dept: data[i][1],
          nik:       data[i][2],
          nama:      data[i][3],
          bagian:    data[i][4],
          qr_url:    data[i][5]
        }
      };
    }
  }
  return { status: 'error', message: `NIK "${searchNik}" tidak ditemukan.` };
}

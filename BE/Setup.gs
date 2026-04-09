// ================================================
// SETUP.GS – Jalankan fungsi ini SEKALI SAJA
// dari Google Apps Script Editor untuk membuat
// sheet "users" beserta data akun default.
//
// Caranya:
// 1. Buka GAS Editor
// 2. Pilih fungsi "setupUsersSheet" di dropdown atas
// 3. Klik tombol ▶ Run
// 4. Cek Spreadsheet → Sheet "users" akan muncul otomatis
// ================================================

const SPREADSHEET_ID_SETUP = '1xxDlg9EXruVRCYBLVvbfl9XoKacWpCO9IVvrpeHA3z8';

function setupUsersSheet() {
  const ss    = SpreadsheetApp.openById(SPREADSHEET_ID_SETUP);
  let sheet   = ss.getSheetByName('users');

  // Buat sheet baru jika belum ada, atau reset isinya
  if (!sheet) {
    sheet = ss.insertSheet('users');
    Logger.log('📄 Sheet "users" baru dibuat.');
  } else {
    sheet.clearContents();
    Logger.log('🔄 Sheet "users" direset.');
  }

  // ---- HEADER ----
  const headers = ['NO', 'USERNAME', 'PASSWORD', 'ROLE', 'NAMA_LENGKAP', 'AKTIF'];
  sheet.appendRow(headers);

  // ---- DATA AKUN DEFAULT ----
  //  Kolom: NO | USERNAME | PASSWORD | ROLE | NAMA_LENGKAP | AKTIF
  const users = [
    [1, 'superadmin', 'superadmin123', 'superadmin', 'Super Administrator', true ],
    [2, 'admin',      'admin123',      'admin',      'Admin Scanner',       true ],
  ];

  users.forEach(row => sheet.appendRow(row));

  // ---- STYLING & LEBAR KOLOM ----
  // Header
  const headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange
    .setBackground('#1E3A8A')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setHorizontalAlignment('center');

  // Lebar kolom
  sheet.setColumnWidth(1, 45);   // NO
  sheet.setColumnWidth(2, 130);  // USERNAME
  sheet.setColumnWidth(3, 140);  // PASSWORD
  sheet.setColumnWidth(4, 110);  // ROLE
  sheet.setColumnWidth(5, 200);  // NAMA_LENGKAP
  sheet.setColumnWidth(6, 70);   // AKTIF

  // Freeze baris header
  sheet.setFrozenRows(1);

  // Warna baris data agar mudah dibaca
  sheet.getRange(2, 1, users.length, headers.length)
    .setBackground('#EFF6FF');

  // ---- PROTEKSI (Opsional) ----
  // Lindungi sheet agar tidak sembarang diedit manual
  const protection = sheet.protect().setDescription('Database Users – Edit via system only');
  protection.setWarningOnly(true); // Hanya beri peringatan, tidak kunci total

  Logger.log('✅ Setup selesai! Sheet "users" siap dengan ' + users.length + ' akun:');
  users.forEach(u => Logger.log(`   → [${u[3]}] ${u[1]} / ${u[2]}`));
  Logger.log('💡 Pastikan sudah Deploy ulang ke New Version setelah setup ini!');
}

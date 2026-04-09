/* 
   API BRIDGE – Prima KTA Scanner
   Hubungkan Frontend (Vercel) ke Backend (Google Apps Script)
*/
const GAS_URL = 'https://script.google.com/macros/s/AKfycbyX-6NIskgcSXdL7dvpYUrwaplCzQr-YQN1pMiPqEB2fzfbdgfdbzF-lRj8ouLtlolN/exec';

const API = {
  /**
   * Helper utama: kirim POST request ke GAS endpoint
   * Menggunakan URLSearchParams agar tidak di-blokir CORS browser
   */
  request: async (action, payload = null) => {
    try {
      const formData = new URLSearchParams();
      formData.append('action', action);
      if (payload !== null) {
        formData.append('payload', JSON.stringify(payload));
      }

      const response = await fetch(GAS_URL, {
        method:   'POST',
        redirect: 'follow',
        body:     formData
      });

      if (!response.ok) throw new Error('Server error: ' + response.status);

      return await response.json();
    } catch (error) {
      console.error(`[API] ${action} →`, error.message);
      return { status: 'error', message: error.message };
    }
  },

  // ---- Kumpulan Endpoint ----

  /** Login user → payload: { username, password } */
  login: (credentials) => API.request('loginUser', credentials),

  /** Ambil seluruh data karyawan */
  getEmployees: () => API.request('getEmployees'),

  /** Tambah karyawan baru → payload: { nik, nama, kode_dept, bagian } */
  addEmployee: (data) => API.request('addEmployee', data),

  /** Generate QR Code untuk semua karyawan yang belum punya */
  generateAllQR: () => API.request('generateAllQR'),

  /** Cari profil by NIK (hasil scan QR) → payload: string NIK */
  getProfileByNIK: (nik) => API.request('getProfileByNIK', nik),
};

/**
 * SIMBA BK (versi lengkap) — Akses satu pengguna: guru BK pemilik.
 * Web app di-deploy "Jalankan sebagai: pengguna yang mengakses" + "Akses: hanya saya", jadi Google sendiri
 * menolak akun lain. Sebagai lapisan kedua, setiap panggilan api() memastikan email aktif = email pemilik
 * yang tercatat saat penyiapan.
 */

function emailAktif_() {
  try { return String(Session.getActiveUser().getEmail() || '').toLowerCase(); } catch (e) { return ''; }
}

function emailPemilik_() {
  return String(PropertiesService.getScriptProperties().getProperty('EMAIL_PEMILIK') || '').toLowerCase();
}

/** Wajib dipanggil di awal setiap aksi. Gagal = galat, data tidak dikirim. */
function pastikanPemilikApp_() {
  var pemilik = emailPemilik_();
  if (!pemilik) throw galat_('SIMBA BK belum disiapkan. Buka spreadsheet lalu jalankan menu SIMBA BK › Siapkan struktur data.', 'SIAP');
  var aktif = emailAktif_();
  if (!aktif || aktif !== pemilik) {
    log_('akses_ditolak', '', '', 'Akun: ' + (aktif || 'tidak dikenal'));
    throw galat_('Akun Google ini tidak berhak membuka SIMBA BK.', 'DITOLAK');
  }
  return { email: aktif };
}

/* ---------- Log aksi penting (tanpa isi catatan konseling) ---------- */

function log_(aksi, tab, dataId, ket) {
  try {
    dgnKunci_(function () {
      var lama = REQ_.contoh;
      REQ_.contoh = false;
      tambah_('Log', {
        waktu: sekarangIso_(), aksi: aksi, tab: tab || '', data_id: dataId || '',
        keterangan: String(ket || '').substring(0, 300)
      });
      REQ_.contoh = lama;
    });
  } catch (e) {
    console.error('Gagal menulis log: ' + e);
  }
}

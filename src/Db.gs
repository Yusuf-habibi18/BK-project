/**
 * SIMBA BK — Lapisan data (Google Spreadsheet sebagai basis data).
 * Satu tab per tabel. Baris 1 = nama kolom. Semua nilai disimpan sebagai teks.
 * Fungsi berakhiran garis bawah (_) bersifat privat: tidak bisa dipanggil dari browser.
 */

var TZ = 'Asia/Jakarta';

var SKEMA = {
  Pengguna:       ['email', 'username', 'nama', 'nip', 'peran', 'aktif', 'hash_sandi', 'garam'],
  Kelas:          ['nama', 'tingkat', 'jurusan', 'wali_kelas_id', 'tahun_ajaran_id'],
  TahunAjaran:    ['nama', 'semester', 'mulai', 'selesai', 'aktif'],
  Pengaturan:     ['kunci', 'nilai'],
  Siswa:          ['nis', 'nisn', 'nama', 'jenis_kelamin', 'kelas_id', 'alamat', 'telepon', 'nama_ortu',
                   'telepon_ortu', 'guru_bk_id', 'status'],
  Rujukan:        ['siswa_id', 'pengaju_id', 'tanggal', 'bidang', 'alasan', 'urgensi', 'status', 'guru_bk_id',
                   'sesi_id', 'tanggapan'],
  Sesi:           ['kode', 'siswa_id', 'konselor_id', 'rujukan_id', 'tanggal', 'jam_mulai', 'jam_selesai', 'jenis',
                   'bidang', 'status', 'jadwal_berikutnya'],
  CatatanRahasia: ['sesi_id', 'latar_belakang', 'identifikasi_masalah', 'keluhan_siswa', 'proses', 'hasil',
                   'kesepakatan', 'rencana_tindak_lanjut'],
  IzinAkses:      ['sesi_id', 'pengguna_id', 'pemberi_id', 'alasan'],
  TindakLanjut:   ['sesi_id', 'siswa_id', 'penanggung_jawab_id', 'judul', 'tenggat', 'status', 'selesai_pada',
                   'catatan_selesai'],
  Jurnal:         ['guru_id', 'tanggal', 'jam_mulai', 'jam_selesai', 'kategori', 'judul', 'uraian', 'siswa_id',
                   'sesi_id', 'hasil', 'tindak_lanjut'],
  Laporan:        ['nomor', 'jenis', 'periode_mulai', 'periode_selesai', 'filter', 'pembuat_id', 'file_pdf_id'],
  Log:            ['waktu', 'pengguna_id', 'aksi', 'tab', 'data_id', 'keterangan']
};

function kolom_(tab) {
  return ['id'].concat(SKEMA[tab], ['dibuat_pada', 'diubah_pada', 'dihapus']);
}

/* ---------- Spreadsheet & cache per eksekusi ---------- */

var REQ_ = { ss: null, data: {}, kepala: {}, peta: {} };

function resetCacheReq_() { REQ_ = { ss: null, data: {}, kepala: {}, peta: {} }; }

function ss_() {
  if (REQ_.ss) return REQ_.ss;
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  REQ_.ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!REQ_.ss) throw galat_('Spreadsheet SIMBA BK belum terhubung. Jalankan menu SIMBA BK › Siapkan struktur data.');
  return REQ_.ss;
}

function lembar_(tab) {
  var sh = ss_().getSheetByName(tab);
  if (!sh) throw galat_('Tab "' + tab + '" belum ada. Jalankan menu SIMBA BK › Siapkan struktur data.');
  return sh;
}

function kepala_(tab) {
  if (REQ_.kepala[tab]) return REQ_.kepala[tab];
  var sh = lembar_(tab);
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  REQ_.kepala[tab] = head;
  return head;
}

/* ---------- Normalisasi nilai ---------- */

function normal_(kol, v) {
  if (v === null || v === undefined) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') {
    if (isNaN(v.getTime())) return '';
    if (kol.indexOf('jam') === 0) return Utilities.formatDate(v, TZ, 'HH:mm');
    if (/_pada$/.test(kol) || kol === 'waktu') return Utilities.formatDate(v, TZ, "yyyy-MM-dd'T'HH:mm:ss");
    return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  }
  if (v === true) return 'TRUE';
  if (v === false) return 'FALSE';
  var s = String(v);
  if (s.charAt(0) === "'") s = s.substring(1);
  return s;
}

/** Cegah teks ditafsirkan sebagai rumus spreadsheet. */
function aman_(v) {
  if (v === null || v === undefined) return '';
  if (v === true) return 'TRUE';
  if (v === false) return 'FALSE';
  var s = String(v);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

/* ---------- Baca ---------- */

/** Semua baris tab (termasuk yang dihapus), dibaca sekali per eksekusi. */
function bacaSemua_(tab) {
  if (REQ_.data[tab]) return REQ_.data[tab];
  var sh = lembar_(tab);
  var nilai = sh.getDataRange().getValues();
  var head = nilai[0].map(String);
  REQ_.kepala[tab] = head;
  var hasil = [];
  for (var i = 1; i < nilai.length; i++) {
    var o = {};
    for (var j = 0; j < head.length; j++) o[head[j]] = normal_(head[j], nilai[i][j]);
    if (!o.id) continue;
    o.dihapus = String(o.dihapus).toUpperCase() === 'TRUE' ? 'TRUE' : 'FALSE';
    hasil.push(o);
  }
  REQ_.data[tab] = hasil;
  return hasil;
}

/** Baris yang belum dihapus. */
function aktif_(tab) {
  return bacaSemua_(tab).filter(function (r) { return r.dihapus !== 'TRUE'; });
}

function cariId_(tab, id) {
  if (!id) return null;
  var rows = aktif_(tab);
  for (var i = 0; i < rows.length; i++) if (rows[i].id === id) return rows[i];
  return null;
}

/** Wajib ada — menolak ID yang tidak ada (relasi lewat ID). */
function wajibAda_(tab, id, label) {
  var r = cariId_(tab, id);
  if (!r) throw galat_((label || 'Data') + ' tidak ditemukan.');
  return r;
}

/** Peta id → baris (termasuk yang dihapus, agar nama tetap tampil di riwayat). Di-cache per eksekusi. */
function petaId_(tab) {
  if (REQ_.peta[tab]) return REQ_.peta[tab];
  var m = {};
  bacaSemua_(tab).forEach(function (r) { m[r.id] = r; });
  REQ_.peta[tab] = m;
  return m;
}

/* ---------- Kunci (LockService, reentrant) ---------- */

var KUNCI_ = { dalam: 0, lock: null };

function dgnKunci_(fn) {
  if (KUNCI_.dalam > 0) {
    KUNCI_.dalam++;
    try { return fn(); } finally { KUNCI_.dalam--; }
  }
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (e) {
    throw galat_('Server sedang sibuk menyimpan data lain. Coba lagi beberapa detik lagi.');
  }
  KUNCI_.dalam = 1;
  KUNCI_.lock = lock;
  try {
    return fn();
  } finally {
    KUNCI_.dalam = 0;
    KUNCI_.lock = null;
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
}

/* ---------- Tulis ---------- */

function sekarangIso_() { return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd'T'HH:mm:ss"); }
function hariIni_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }

function tambah_(tab, data) {
  return dgnKunci_(function () {
    var sh = lembar_(tab);
    var head = kepala_(tab);
    var now = sekarangIso_();
    var o = {};
    SKEMA[tab].forEach(function (k) { o[k] = data[k] === undefined ? '' : data[k]; });
    o.id = Utilities.getUuid();
    o.dibuat_pada = now;
    o.diubah_pada = now;
    o.dihapus = 'FALSE';
    var baris = head.map(function (h) { return aman_(o[h]); });
    var r = sh.getLastRow() + 1;
    sh.getRange(r, 1, 1, head.length).setNumberFormat('@').setValues([baris]);
    var simpan = {};
    head.forEach(function (h) { simpan[h] = o[h] === undefined ? '' : String(o[h]); });
    if (REQ_.data[tab]) REQ_.data[tab].push(simpan);
    delete REQ_.peta[tab];
    return simpan;
  });
}

/** Tambah banyak baris sekaligus (satu kali tulis) — dipakai impor. */
function tambahBanyak_(tab, daftar) {
  if (!daftar.length) return [];
  return dgnKunci_(function () {
    var sh = lembar_(tab);
    var head = kepala_(tab);
    var now = sekarangIso_();
    var hasil = daftar.map(function (data) {
      var o = {};
      SKEMA[tab].forEach(function (k) { o[k] = data[k] === undefined ? '' : data[k]; });
      o.id = Utilities.getUuid();
      o.dibuat_pada = now;
      o.diubah_pada = now;
      o.dihapus = 'FALSE';
      return o;
    });
    var r = sh.getLastRow() + 1;
    sh.getRange(r, 1, hasil.length, head.length).setNumberFormat('@')
      .setValues(hasil.map(function (o) { return head.map(function (h) { return aman_(o[h]); }); }));
    delete REQ_.data[tab];
    delete REQ_.peta[tab];
    return hasil;
  });
}

/** Ubah satu baris berdasarkan id. Hanya kolom di SKEMA (dan 'dihapus') yang boleh diubah. */
function ubah_(tab, id, perubahan) {
  return dgnKunci_(function () {
    var sh = lembar_(tab);
    var head = kepala_(tab);
    var last = sh.getLastRow();
    if (last < 2) throw galat_('Data tidak ditemukan.');
    var ids = sh.getRange(2, 1, last - 1, 1).getValues();
    var baris = -1;
    for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) { baris = i + 2; break; }
    if (baris < 0) throw galat_('Data tidak ditemukan.');
    var rng = sh.getRange(baris, 1, 1, head.length);
    var lama = rng.getValues()[0];
    var o = {};
    head.forEach(function (h, j) { o[h] = normal_(h, lama[j]); });
    Object.keys(perubahan).forEach(function (k) {
      if (SKEMA[tab].indexOf(k) >= 0 || k === 'dihapus') o[k] = perubahan[k];
    });
    o.diubah_pada = sekarangIso_();
    rng.setNumberFormat('@').setValues([head.map(function (h) { return aman_(o[h]); })]);
    delete REQ_.data[tab];
    delete REQ_.peta[tab];
    return o;
  });
}

/** Hapus lunak: kolom dihapus = TRUE, baris tidak dihapus. */
function hapusLunak_(tab, id) {
  return ubah_(tab, id, { dihapus: 'TRUE' });
}

/* ---------- Pengaturan (kunci-nilai) ---------- */

function ambilSetelan_(kunci, bawaan) {
  var rows = aktif_('Pengaturan');
  for (var i = 0; i < rows.length; i++) if (rows[i].kunci === kunci) return rows[i].nilai;
  return bawaan === undefined ? '' : bawaan;
}

function simpanSetelan_(kunci, nilai) {
  return dgnKunci_(function () {
    delete REQ_.data.Pengaturan;
    var rows = aktif_('Pengaturan');
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].kunci === kunci) return ubah_('Pengaturan', rows[i].id, { nilai: String(nilai) });
    }
    return tambah_('Pengaturan', { kunci: kunci, nilai: String(nilai) });
  });
}

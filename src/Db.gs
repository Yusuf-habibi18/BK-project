/**
 * SIMBA BK (versi lengkap) — Lapisan data: satu Google Spreadsheet, 23 tab.
 * Baris 1 = nama kolom. Semua nilai disimpan sebagai teks.
 * Setiap baris punya id, dibuat_pada, diubah_pada, dihapus (hapus lunak), dan contoh (TRUE = data contoh).
 * Fungsi berakhiran garis bawah (_) bersifat privat: tidak bisa dipanggil dari browser.
 */

var TZ = 'Asia/Jakarta';

var SKEMA = {
  // Data master & kehadiran
  Sekolah:          ['kunci', 'nilai'],
  Kelas:            ['nama', 'tingkat', 'jurusan', 'wali_kelas_id', 'tahun_ajaran'],
  Siswa:            ['nis', 'nisn', 'nama', 'jenis_kelamin', 'tempat_lahir', 'tanggal_lahir', 'kelas_id', 'alamat', 'telepon',
                     'nama_ayah', 'nama_ibu', 'telepon_ortu', 'pekerjaan_ortu', 'status'],
  Absensi:          ['tanggal', 'kelas_id', 'siswa_id', 'status', 'keterangan'],
  Guru:             ['nama', 'nip', 'mapel', 'jabatan', 'telepon'],
  Kasus:            ['kode', 'siswa_id', 'tanggal', 'sumber', 'pelapor', 'bidang', 'judul', 'uraian_singkat', 'tingkat', 'status',
                     'selesai_pada'],
  Jadwal:           ['tanggal', 'jam_mulai', 'jam_selesai', 'jenis', 'agenda', 'siswa_id', 'kelompok_id', 'kelas_id', 'kasus_id',
                     'tempat', 'status'],
  // Asesmen & layanan BK
  TemplateAsesmen:  ['nama', 'bidang', 'keterangan'],
  ButirAsesmen:     ['template_id', 'nomor', 'pertanyaan', 'bidang', 'tipe'],
  HasilAsesmen:     ['template_id', 'siswa_id', 'tanggal', 'jawaban', 'skor_pribadi', 'skor_sosial', 'skor_belajar', 'skor_karier'],
  Jurnal:           ['tanggal', 'jam_mulai', 'jam_selesai', 'kategori', 'judul', 'uraian', 'siswa_id', 'kelas_id', 'terkait_id', 'hasil'],
  Progres:          ['siswa_id', 'periode', 'bidang', 'kondisi', 'catatan', 'kasus_id'],
  ModulKlasikal:    ['kelas_sasaran', 'bidang', 'topik', 'tujuan', 'metode', 'langkah', 'evaluasi', 'tanggal_pelaksanaan',
                     'lampiran_id', 'lampiran_nama'],
  Kelompok:         ['nama', 'topik', 'bidang', 'tanggal', 'jam', 'tujuan', 'proses', 'hasil', 'evaluasi'],
  AnggotaKelompok:  ['kelompok_id', 'siswa_id', 'kehadiran'],
  Konseling:        ['kode', 'kasus_id', 'siswa_id', 'jadwal_id', 'tanggal', 'jam_mulai', 'jam_selesai', 'jenis', 'bidang', 'status'],
  CatatanKonseling: ['konseling_id', 'latar_belakang', 'identifikasi_masalah', 'proses', 'hasil', 'kesepakatan', 'rencana'],
  // Program, aksi & laporan
  ActionPlan:       ['kelas_id', 'kebutuhan', 'tujuan', 'kegiatan', 'waktu', 'penanggung_jawab', 'status', 'hasil'],
  ProgramSemester:  ['tahun_ajaran', 'semester', 'bidang', 'jenis_layanan', 'kegiatan', 'sasaran', 'bulan', 'status_realisasi'],
  TindakLanjut:     ['sumber', 'sumber_id', 'siswa_id', 'judul', 'tenggat', 'status', 'selesai_pada'],
  Evaluasi:         ['program_id', 'periode', 'indikator', 'hasil', 'kendala', 'rekomendasi'],
  Laporan:          ['nomor', 'jenis', 'periode_mulai', 'periode_selesai', 'file_pdf_id'],
  Log:              ['waktu', 'aksi', 'tab', 'data_id', 'keterangan']
};

function kolom_(tab) {
  return ['id'].concat(SKEMA[tab], ['dibuat_pada', 'diubah_pada', 'dihapus', 'contoh']);
}

/* ---------- Spreadsheet & cache per eksekusi ---------- */

var REQ_ = { ss: null, data: {}, kepala: {}, peta: {}, contoh: false };

function resetCacheReq_() { REQ_ = { ss: null, data: {}, kepala: {}, peta: {}, contoh: false }; }

function ss_() {
  if (REQ_.ss) return REQ_.ss;
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  REQ_.ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!REQ_.ss) throw galat_('Spreadsheet SIMBA BK belum terhubung. Buka spreadsheet lalu jalankan menu SIMBA BK › Siapkan struktur data.');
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
    o.contoh = String(o.contoh).toUpperCase() === 'TRUE' ? 'TRUE' : 'FALSE';
    hasil.push(o);
  }
  REQ_.data[tab] = hasil;
  return hasil;
}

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

/** Peta id → baris (termasuk yang dihapus, agar nama tetap tampil di riwayat). */
function petaId_(tab) {
  if (REQ_.peta[tab]) return REQ_.peta[tab];
  var m = {};
  bacaSemua_(tab).forEach(function (r) { m[r.id] = r; });
  REQ_.peta[tab] = m;
  return m;
}

/* ---------- Kunci (LockService, reentrant) ---------- */

var KUNCI_ = { dalam: 0 };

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
  try {
    return fn();
  } finally {
    KUNCI_.dalam = 0;
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
}

/* ---------- Tulis ---------- */

function sekarangIso_() { return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd'T'HH:mm:ss"); }
function hariIni_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }

function barisBaru_(tab, data, now) {
  var o = {};
  SKEMA[tab].forEach(function (k) { o[k] = data[k] === undefined ? '' : data[k]; });
  o.id = Utilities.getUuid();
  o.dibuat_pada = now;
  o.diubah_pada = now;
  o.dihapus = 'FALSE';
  o.contoh = REQ_.contoh ? 'TRUE' : 'FALSE';
  return o;
}

function tambah_(tab, data) {
  return tambahBanyak_(tab, [data])[0];
}

/** Tambah banyak baris sekaligus (satu kali tulis). */
function tambahBanyak_(tab, daftar) {
  if (!daftar.length) return [];
  return dgnKunci_(function () {
    var sh = lembar_(tab);
    var head = kepala_(tab);
    var now = sekarangIso_();
    var hasil = daftar.map(function (d) { return barisBaru_(tab, d, now); });
    var r = sh.getLastRow() + 1;
    sh.getRange(r, 1, hasil.length, head.length).setNumberFormat('@')
      .setValues(hasil.map(function (o) { return head.map(function (h) { return aman_(o[h]); }); }));
    var simpan = hasil.map(function (o) {
      var x = {};
      head.forEach(function (h) { x[h] = o[h] === undefined ? '' : String(o[h]); });
      return x;
    });
    if (REQ_.data[tab]) simpan.forEach(function (x) { REQ_.data[tab].push(x); });
    delete REQ_.peta[tab];
    return simpan;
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

/**
 * Buang baris dari tab menurut penyaring (dipakai untuk menghapus data contoh dan mengarsipkan absensi).
 * Mengembalikan baris yang dibuang.
 */
function buangBaris_(tab, saring) {
  return dgnKunci_(function () {
    var sh = lembar_(tab);
    var head = kepala_(tab);
    var last = sh.getLastRow();
    if (last < 2) return [];
    var rng = sh.getRange(2, 1, last - 1, head.length);
    var nilai = rng.getValues();
    var tetap = [], buang = [];
    nilai.forEach(function (baris) {
      var o = {};
      head.forEach(function (h, j) { o[h] = normal_(h, baris[j]); });
      if (o.id && saring(o)) buang.push(o); else tetap.push(baris);
    });
    if (!buang.length) return [];
    rng.clearContent();
    if (tetap.length) sh.getRange(2, 1, tetap.length, head.length).setNumberFormat('@').setValues(tetap);
    delete REQ_.data[tab];
    delete REQ_.peta[tab];
    return buang;
  });
}

/* ---------- Pengaturan sekolah (kunci-nilai di tab Sekolah) ---------- */

function ambilSetelan_(kunci, bawaan) {
  var rows = aktif_('Sekolah');
  for (var i = 0; i < rows.length; i++) if (rows[i].kunci === kunci) return rows[i].nilai;
  return bawaan === undefined ? '' : bawaan;
}

function simpanSetelan_(kunci, nilai) {
  return dgnKunci_(function () {
    var rows = aktif_('Sekolah');
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].kunci === kunci) return ubah_('Sekolah', rows[i].id, { nilai: String(nilai) });
    }
    return tambah_('Sekolah', { kunci: kunci, nilai: String(nilai) });
  });
}

/**
 * RuangBK — Sistem Informasi Bimbingan dan Konseling (versi lengkap)
 * SMK SMTI Padang
 *
 * Satu pengguna: guru BK pemilik. Deploy aplikasi web dengan
 * "Jalankan sebagai: pengguna yang mengakses" dan "Akses: hanya saya".
 * Browser hanya memanggil api(aksi, data); semua aksi melewati pastikanPemilikApp_().
 */

var BERKAS_JS = ['JsInti', 'JsKomponen', 'JsHalamanUtama', 'JsHalamanMaster', 'JsHalamanLayanan', 'JsHalamanProgram'];

function doGet() {
  var t = HtmlService.createTemplateFromFile('Index');
  t.css = HtmlService.createHtmlOutputFromFile('Css').getContent();
  t.js = BERKAS_JS.map(function (f) { return HtmlService.createHtmlOutputFromFile(f).getContent(); }).join('\n');
  return t.evaluate()
    .setTitle('RuangBK — Bimbingan dan Konseling')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

/* ---------- Router ---------- */

function daftarAksi_() {
  return {
    'awal':               { fn: awal_ },
    'dashboard':          { fn: dashboard_ },
    'notifikasi':         { fn: notifikasi_ },
    'profil.simpan':      { tulis: true, fn: profilGuruSimpan_ },

    'data.daftar':        { fn: dataDaftar_ },
    'data.simpan':        { tulis: true, fn: dataSimpan_ },
    'data.hapus':         { tulis: true, fn: dataHapus_ },

    'sekolah.data':       { fn: sekolahData_ },
    'sekolah.simpan':     { tulis: true, fn: sekolahSimpan_ },
    'jurusan.simpan':     { tulis: true, fn: jurusanSimpan_ },
    'contoh.muat':        { tulis: true, fn: contohMuat_ },
    'contoh.hapus':       { tulis: true, fn: contohHapus_ },
    'log.daftar':         { fn: logDaftar_ },
    'cadangan.jalankan':  { tulis: true, fn: cadanganJalankan_ },
    'cadangan.jadwal':    { tulis: true, fn: cadanganJadwal_ },

    'siswa.daftar':       { fn: siswaDaftar_ },
    'siswa.profil':       { fn: siswaProfil_ },
    'siswa.simpan':       { tulis: true, fn: siswaSimpan_ },
    'siswa.hapus':        { tulis: true, fn: siswaHapus_ },
    'siswa.impor':        { tulis: true, fn: siswaImpor_ },

    'absensi.kelas':      { fn: absensiKelas_ },
    'absensi.simpan':     { tulis: true, fn: absensiSimpan_ },
    'absensi.rekap':      { fn: absensiRekap_ },
    'absensi.arsip':      { tulis: true, fn: absensiArsip_ },

    'kasus.daftar':       { fn: kasusDaftar_ },
    'kasus.detail':       { fn: kasusDetail_ },

    'konseling.daftar':   { fn: konselingDaftar_ },
    'konseling.detail':   { fn: konselingDetail_ },
    'konseling.simpan':   { tulis: true, fn: konselingSimpan_ },
    'konseling.hapus':    { tulis: true, fn: konselingHapus_ },
    'catatan.baca':       { tulis: true, fn: catatanBaca_ },

    'kelompok.daftar':    { fn: kelompokDaftar_ },
    'kelompok.detail':    { fn: kelompokDetail_ },
    'kelompok.simpan':    { tulis: true, fn: kelompokSimpan_ },
    'kelompok.hapus':     { tulis: true, fn: kelompokHapus_ },

    'asesmen.templates':  { fn: asesmenTemplateDaftar_ },
    'asesmen.template':   { fn: asesmenTemplate_ },
    'asesmen.simpanHasil':{ tulis: true, fn: asesmenSimpanHasil_ },
    'asesmen.hasil':      { fn: asesmenHasilDaftar_ },
    'asesmen.hapusHasil': { tulis: true, fn: asesmenHapusHasil_ },
    'asesmen.analisis':   { fn: asesmenAnalisis_ },

    'jurnal.daftar':      { fn: jurnalDaftar_ },
    'tl.daftar':          { fn: tlDaftar_ },
    'tl.status':          { tulis: true, fn: tlStatus_ },
    'lampiran.unggah':    { tulis: true, fn: lampiranUnggah_ },
    'lampiran.unduh':     { fn: lampiranUnduh_ },

    'laporan.pratinjau':  { fn: laporanPratinjau_ },
    'laporan.simpanPdf':  { tulis: true, fn: laporanSimpanPdf_ },
    'laporan.excel':      { tulis: true, fn: laporanExcel_ },
    'laporan.cetak':      { tulis: true, fn: laporanCatatCetak_ },
    'laporan.arsip':      { fn: laporanArsip_ },
    'laporan.unduh':      { tulis: true, fn: laporanUnduh_ }
  };
}

/**
 * Satu-satunya fungsi yang dipanggil dari browser.
 * @param {string} aksi nama aksi, mis. 'siswa.daftar'
 * @param {Object} data parameter aksi
 */
function api(aksi, data) {
  resetCacheReq_();
  try {
    if (typeof aksi !== 'string') throw galat_('Aksi tidak valid.');
    var daftar = daftarAksi_();
    if (!Object.prototype.hasOwnProperty.call(daftar, aksi)) throw galat_('Aksi tidak dikenal.');
    var def = daftar[aksi];
    data = (data && typeof data === 'object') ? data : {};
    var jalan = function () {
      var ctx = pastikanPemilikApp_();
      return def.fn(ctx, data);
    };
    var hasil = def.tulis ? dgnKunci_(jalan) : jalan();
    return { ok: true, data: JSON.parse(JSON.stringify(hasil === undefined ? null : hasil)) };
  } catch (e) {
    if (e && e.pengguna) return { ok: false, pesan: e.message, kode: e.kode || '' };
    console.error('api ' + aksi + ': ' + (e && e.stack ? e.stack : e));
    return { ok: false, pesan: 'Terjadi kesalahan di server. Coba lagi.', kode: 'SERVER' };
  }
}

/** Data awal untuk tampilan: profil sekolah, pilihan, dan daftar ringkas untuk formulir. */
function awal_(ctx) {
  var ringkas = function (tab, kolom) {
    return aktif_(tab).map(function (r) { var o = { id: r.id }; kolom.forEach(function (k) { o[k] = r[k]; }); return o; });
  };
  return {
    email: ctx.email,
    sekolah: profilLengkap_(),
    jurusan: daftarJurusan_(),
    pilihan: PILIHAN,
    hariIni: hariIni_(),
    semester: semesterAktif_(),
    kelas: ringkas('Kelas', ['nama', 'tingkat', 'jurusan', 'wali_kelas_id']).sort(function (a, b) { return a.nama.localeCompare(b.nama); }),
    guru: ringkas('Guru', ['nama', 'jabatan']).sort(function (a, b) { return a.nama.localeCompare(b.nama); }),
    siswa: ringkas('Siswa', ['nama', 'nis', 'kelas_id', 'status']).sort(function (a, b) { return a.nama.localeCompare(b.nama); }),
    kasus: ringkas('Kasus', ['kode', 'judul', 'siswa_id', 'status']),
    kelompok: ringkas('Kelompok', ['nama', 'tanggal']),
    program: ringkas('ProgramSemester', ['kegiatan', 'tahun_ajaran', 'semester']),
    template: ringkas('TemplateAsesmen', ['nama'])
  };
}

/* ---------- Penyiapan & menu spreadsheet ---------- */

function pastikanPemilik_() {
  var aktif = '', efektif = '';
  try { aktif = Session.getActiveUser().getEmail(); } catch (e) { /* kosong */ }
  try { efektif = Session.getEffectiveUser().getEmail(); } catch (e) { /* kosong */ }
  if (!aktif || aktif !== efektif) throw new Error('Hanya pemilik spreadsheet yang dapat menjalankan fungsi ini.');
  var pemilik = emailPemilik_();
  if (pemilik && aktif.toLowerCase() !== pemilik) throw new Error('Hanya guru BK pemilik yang dapat menjalankan fungsi ini.');
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('RuangBK')
    .addItem('Siapkan / perbarui struktur data', 'siapkanSimba')
    .addSeparator()
    .addItem('Buat cadangan sekarang', 'menuCadangan')
    .addItem('Aktifkan cadangan mingguan', 'menuJadwalCadangan')
    .addToUi();
}

/** Membuat 23 tab, pengaturan awal, dan folder Drive. Aman dijalankan ulang. */
function siapkanSimba() {
  pastikanPemilik_();
  resetCacheReq_();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var props = PropertiesService.getScriptProperties();
  if (ss) props.setProperty('SPREADSHEET_ID', ss.getId());
  if (!props.getProperty('EMAIL_PEMILIK')) props.setProperty('EMAIL_PEMILIK', Session.getEffectiveUser().getEmail().toLowerCase());
  ss = ss_();
  var pesan = [];
  Object.keys(SKEMA).forEach(function (tab) {
    var kol = kolom_(tab);
    var sh = ss.getSheetByName(tab);
    if (!sh) { sh = ss.insertSheet(tab); pesan.push('Tab ' + tab + ' dibuat.'); }
    var lastCol = Math.max(sh.getLastColumn(), 1);
    var head = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String).filter(function (h) { return h; });
    var kurang = kol.filter(function (k) { return head.indexOf(k) < 0; });
    if (kurang.length) sh.getRange(1, head.length + 1, 1, kurang.length).setValues([kurang]);
    var n = head.length + kurang.length;
    sh.getRange(1, 1, 1, n).setFontWeight('bold').setBackground('#E8F2FA');
    sh.setFrozenRows(1);
    sh.getRange(1, 1, sh.getMaxRows(), n).setNumberFormat('@');
  });
  ['Sheet1', 'Lembar1', 'Lembar 1'].forEach(function (nm) {
    var s = ss.getSheetByName(nm);
    if (s && s.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s);
  });
  resetCacheReq_();
  var h = hariIni_(), ganjil = Number(h.substring(5, 7)) >= 7, th = Number(h.substring(0, 4));
  var bawaan = {
    nama_sekolah: 'SMK SMTI Padang', npsn: '', alamat_sekolah: '', kota: 'Padang', kepala_sekolah: '', nip_kepala_sekolah: '',
    nama_guru_bk: '', nip_guru_bk: '', tahun_ajaran: ganjil ? th + '/' + (th + 1) : (th - 1) + '/' + th,
    semester: ganjil ? 'Ganjil' : 'Genap', semester_mulai: ganjil ? th + '-07-14' : th + '-01-06',
    semester_selesai: ganjil ? th + '-12-19' : th + '-06-20', batas_alpa: '3', daftar_jurusan: '[]', nomor_laporan_terakhir: '',
    kunci_contoh: '[]'
  };
  var ada = aktif_('Sekolah').map(function (r) { return r.kunci; });
  Object.keys(bawaan).forEach(function (k) { if (ada.indexOf(k) < 0) simpanSetelan_(k, bawaan[k]); });
  folder_('FOLDER_LAPORAN', 'RuangBK - Laporan (rahasia)');
  folder_('FOLDER_CADANGAN', 'RuangBK - Cadangan (rahasia)');
  folder_('FOLDER_LAMPIRAN', 'RuangBK - Lampiran Modul (rahasia)');
  var hasil = pesan.length ? pesan.join('\n') : 'Struktur data sudah lengkap.';
  try { SpreadsheetApp.getUi().alert('RuangBK', hasil, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) { Logger.log(hasil); }
  return hasil;
}

function folder_(prop, nama) {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty(prop);
  if (id) {
    try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { /* buat baru */ }
  }
  var baru = DriveApp.createFolder(nama);
  props.setProperty(prop, baru.getId());
  return baru;
}

/* ---------- Cadangan ---------- */

function buatCadangan_() {
  var folder = folder_('FOLDER_CADANGAN', 'RuangBK - Cadangan (rahasia)');
  var nama = 'RuangBK Cadangan ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HHmm');
  var file = DriveApp.getFileById(ss_().getId()).makeCopy(nama, folder);
  PropertiesService.getScriptProperties().setProperty('CADANGAN_TERAKHIR', sekarangIso_());
  var semua = [];
  var it = folder.getFiles();
  while (it.hasNext()) { var f = it.next(); if (f.getName().indexOf('RuangBK Cadangan') === 0) semua.push(f); }
  semua.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  semua.slice(12).forEach(function (f) { f.setTrashed(true); });
  return { nama: nama, id: file.getId() };
}

/** Dipanggil trigger mingguan. Dibatasi agar tidak berulang. */
function jalankanCadangan() {
  resetCacheReq_();
  var terakhir = PropertiesService.getScriptProperties().getProperty('CADANGAN_TERAKHIR') || '';
  if (terakhir && terakhir > Utilities.formatDate(new Date(Date.now() - 6 * 86400000), TZ, "yyyy-MM-dd'T'HH:mm:ss")) {
    return 'Cadangan terakhir masih baru (' + terakhir + ').';
  }
  var c = buatCadangan_();
  log_('cadangan', '', c.id, 'Otomatis mingguan');
  return c.nama;
}

function pasangTriggerCadangan_() {
  var ada = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'jalankanCadangan'; });
  if (!ada) ScriptApp.newTrigger('jalankanCadangan').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(1).everyWeeks(1).create();
  return !ada;
}

function menuCadangan() {
  pastikanPemilik_();
  resetCacheReq_();
  var c = buatCadangan_();
  log_('cadangan', '', c.id, 'Manual dari menu');
  SpreadsheetApp.getUi().alert('Cadangan dibuat: ' + c.nama);
}

function menuJadwalCadangan() {
  pastikanPemilik_();
  var baru = pasangTriggerCadangan_();
  SpreadsheetApp.getUi().alert(baru ? 'Cadangan mingguan aktif (setiap Minggu pukul 01.00).' : 'Cadangan mingguan sudah aktif.');
}

function cadanganJalankan_() {
  var terakhir = PropertiesService.getScriptProperties().getProperty('CADANGAN_TERAKHIR') || '';
  if (terakhir && terakhir > Utilities.formatDate(new Date(Date.now() - 10 * 60000), TZ, "yyyy-MM-dd'T'HH:mm:ss")) {
    throw galat_('Cadangan baru saja dibuat. Tunggu 10 menit sebelum membuat lagi.');
  }
  var c = buatCadangan_();
  log_('cadangan', '', c.id, 'Manual dari aplikasi');
  return { nama: c.nama, terakhir: sekarangIso_() };
}

function cadanganJadwal_() {
  var baru = pasangTriggerCadangan_();
  log_('cadangan_jadwal', '', '', baru ? 'Trigger dipasang' : 'Sudah aktif');
  return { aktif: true, baru: baru };
}

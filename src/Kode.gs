/**
 * SIMBA BK — Sistem Informasi Manajemen Bimbingan dan Konseling
 * SMK SMTI Padang
 *
 * Titik masuk aplikasi web. Fungsi global TANPA garis bawah dapat dipanggil siapa pun
 * yang membuka aplikasi lewat google.script.run, karena itu hanya `api` yang terbuka
 * untuk browser dan semua aksi melewati pemeriksaan di dalamnya.
 */

var BERKAS_JS = ['JsInti', 'JsKomponen', 'JsHalamanUtama', 'JsHalamanKonseling', 'JsHalamanLaporan',
  'JsHalamanPengaturan'];

function doGet() {
  var t = HtmlService.createTemplateFromFile('Index');
  t.css = HtmlService.createHtmlOutputFromFile('Css').getContent();
  t.js = BERKAS_JS.map(function (f) { return HtmlService.createHtmlOutputFromFile(f).getContent(); }).join('\n');
  return t.evaluate()
    .setTitle('SIMBA BK — Bimbingan dan Konseling')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

/* ---------- Router: satu-satunya pintu data ---------- */

function daftarAksi_() {
  return {
    'auth.mulai':        { publik: true, fn: function (token) { return authMulai_(token); } },
    'auth.masuk':        { publik: true, fn: function (token, d) { return authMasuk_(d); } },
    'auth.keluar':       { fn: authKeluar_ },
    'auth.gantiSandi':   { tulis: true, fn: authGantiSandi_ },

    'referensi':         { fn: referensi_ },
    'dashboard':         { fn: dashboard_ },
    'notifikasi':        { fn: notifikasi_ },

    'siswa.daftar':      { fn: siswaDaftar_ },
    'siswa.profil':      { fn: siswaProfil_ },
    'siswa.simpan':      { tulis: true, fn: siswaSimpan_ },
    'siswa.hapus':       { tulis: true, fn: siswaHapus_ },
    'siswa.impor':       { tulis: true, fn: siswaImpor_ },

    'rujukan.daftar':    { fn: rujukanDaftar_ },
    'rujukan.ajukan':    { tulis: true, fn: rujukanAjukan_ },
    'rujukan.tanggapi':  { tulis: true, fn: rujukanTanggapi_ },
    'rujukan.tarik':     { tulis: true, fn: rujukanTarik_ },

    'sesi.daftar':       { fn: sesiDaftar_ },
    'sesi.detail':       { fn: sesiDetail_ },
    'sesi.simpan':       { tulis: true, fn: sesiSimpan_ },
    'sesi.hapus':        { tulis: true, fn: sesiHapus_ },
    'catatan.baca':      { tulis: true, fn: catatanBaca_ },
    'izin.beri':         { tulis: true, fn: izinBeri_ },
    'izin.cabut':        { tulis: true, fn: izinCabut_ },

    'tl.daftar':         { fn: tlDaftar_ },
    'tl.simpan':         { tulis: true, fn: tlSimpan_ },
    'tl.status':         { tulis: true, fn: tlStatus_ },

    'jurnal.daftar':     { fn: jurnalDaftar_ },
    'jurnal.simpan':     { tulis: true, fn: jurnalSimpan_ },
    'jurnal.hapus':      { tulis: true, fn: jurnalHapus_ },

    'laporan.pratinjau': { fn: laporanPratinjau_ },
    'laporan.simpanPdf': { tulis: true, fn: laporanSimpanPdf_ },
    'laporan.excel':     { tulis: true, fn: laporanExcel_ },
    'laporan.cetak':     { tulis: true, fn: laporanCatatCetak_ },
    'laporan.arsip':     { fn: laporanArsip_ },
    'laporan.unduh':     { tulis: true, fn: laporanUnduh_ },

    'pengaturan.data':   { fn: pengaturanData_ },
    'profil.simpan':     { tulis: true, fn: profilSimpan_ },
    'pengguna.simpan':   { tulis: true, fn: penggunaSimpan_ },
    'kelas.simpan':      { tulis: true, fn: kelasSimpan_ },
    'kelas.hapus':       { tulis: true, fn: kelasHapus_ },
    'ta.simpan':         { tulis: true, fn: taSimpan_ },
    'ta.hapus':          { tulis: true, fn: taHapus_ },
    'jurusan.simpan':    { tulis: true, fn: jurusanSimpan_ },
    'log.daftar':        { fn: logDaftar_ },
    'cadangan.jalankan': { tulis: true, fn: cadanganJalankanAdmin_ },
    'cadangan.jadwal':   { tulis: true, fn: cadanganJadwalAdmin_ }
  };
}

/**
 * Satu-satunya fungsi yang dipanggil dari browser.
 * @param {string} token token sesi dari auth.mulai / auth.masuk
 * @param {string} aksi nama aksi, mis. 'siswa.daftar'
 * @param {Object} data parameter aksi
 */
function api(token, aksi, data) {
  resetCacheReq_();
  try {
    if (typeof aksi !== 'string') throw galat_('Aksi tidak valid.');
    var daftar = daftarAksi_();
    if (!Object.prototype.hasOwnProperty.call(daftar, aksi)) throw galat_('Aksi tidak dikenal.');
    var def = daftar[aksi];
    data = (data && typeof data === 'object') ? data : {};
    var jalan = function () {
      if (def.publik) return def.fn(token, data);
      var ctx = autentikasi_(token);
      return def.fn(ctx, data);
    };
    var hasil = def.tulis ? dgnKunci_(jalan) : jalan();
    return { ok: true, data: JSON.parse(JSON.stringify(hasil === undefined ? null : hasil)) };
  } catch (e) {
    if (e && e.pengguna) return { ok: false, pesan: e.message, kode: e.kode || '' };
    console.error('api ' + aksi + ': ' + (e && e.stack ? e.stack : e));
    return { ok: false, pesan: 'Terjadi kesalahan di server. Coba lagi atau hubungi admin.', kode: 'SERVER' };
  }
}

/* ---------- Data referensi (pilihan formulir) ---------- */

function referensi_(ctx) {
  var ta = aktif_('TahunAjaran').filter(function (t) { return t.aktif === 'TRUE'; })[0] || null;
  var staf = [];
  if (ctx.peran !== 'wali_kelas') {
    staf = aktif_('Pengguna').filter(penggunaAktif_).map(function (u) {
      return { id: u.id, nama: u.nama, peran: u.peran };
    });
  }
  return {
    pengguna: publikPengguna_(wajibAda_('Pengguna', ctx.id, 'Pengguna')),
    izin: IZIN[ctx.peran] || [],
    kelas: aktif_('Kelas').map(function (k) {
      return { id: k.id, nama: k.nama, tingkat: k.tingkat, jurusan: k.jurusan, wali_kelas_id: k.wali_kelas_id };
    }).sort(function (a, b) { return a.nama.localeCompare(b.nama); }),
    jurusan: daftarJurusan_(),
    staf: staf,
    tahunAjaran: ta ? { id: ta.id, nama: ta.nama, semester: ta.semester, mulai: ta.mulai, selesai: ta.selesai } : null,
    sekolah: ambilSetelan_('nama_sekolah', 'SMK SMTI Padang'),
    hariIni: hariIni_(),
    pilihan: PILIHAN
  };
}

function daftarJurusan_() {
  try { return JSON.parse(ambilSetelan_('daftar_jurusan', '[]')) || []; } catch (e) { return []; }
}

/* ---------- Penyiapan & menu spreadsheet (khusus pemilik) ---------- */

function pastikanPemilik_() {
  var aktif = '', efektif = '';
  try { aktif = Session.getActiveUser().getEmail(); } catch (e) { /* kosong */ }
  try { efektif = Session.getEffectiveUser().getEmail(); } catch (e) { /* kosong */ }
  if (!aktif || aktif !== efektif) throw new Error('Hanya pemilik spreadsheet yang dapat menjalankan fungsi ini.');
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('SIMBA BK')
    .addItem('Siapkan / perbarui struktur data', 'siapkanSimba')
    .addItem('Atur ulang kata sandi pengguna…', 'menuResetSandi')
    .addSeparator()
    .addItem('Buat cadangan sekarang', 'menuCadangan')
    .addItem('Aktifkan cadangan mingguan', 'menuJadwalCadangan')
    .addToUi();
}

/** Membuat 13 tab, pengaturan awal, folder Drive, dan akun admin pertama. Aman dijalankan ulang. */
function siapkanSimba() {
  pastikanPemilik_();
  resetCacheReq_();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var props = PropertiesService.getScriptProperties();
  if (ss) props.setProperty('SPREADSHEET_ID', ss.getId());
  ss = ss_();
  var pesan = [];

  Object.keys(SKEMA).forEach(function (tab) {
    var kol = kolom_(tab);
    var sh = ss.getSheetByName(tab);
    if (!sh) {
      sh = ss.insertSheet(tab);
      pesan.push('Tab ' + tab + ' dibuat.');
    }
    var lastCol = Math.max(sh.getLastColumn(), 1);
    var head = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String).filter(function (h) { return h; });
    var kurang = kol.filter(function (k) { return head.indexOf(k) < 0; });
    if (kurang.length) {
      sh.getRange(1, head.length + 1, 1, kurang.length).setValues([kurang]);
      if (head.length) pesan.push('Kolom baru di ' + tab + ': ' + kurang.join(', '));
    }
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

  var bawaan = {
    nama_sekolah: 'SMK SMTI Padang', alamat_sekolah: '', kota: 'Padang', kepala_sekolah: '',
    nip_kepala_sekolah: '', koordinator_bk: '', nip_koordinator_bk: '',
    daftar_jurusan: '[]', izinkan_login_sandi: 'FALSE', nomor_laporan_terakhir: ''
  };
  var ada = aktif_('Pengaturan').map(function (r) { return r.kunci; });
  Object.keys(bawaan).forEach(function (k) { if (ada.indexOf(k) < 0) simpanSetelan_(k, bawaan[k]); });

  folder_('FOLDER_LAPORAN', 'SIMBA BK - Laporan (rahasia)');
  folder_('FOLDER_CADANGAN', 'SIMBA BK - Cadangan (rahasia)');
  lada_();

  var sandiAwal = '';
  if (aktif_('Pengguna').length === 0) {
    sandiAwal = sandiAcak_();
    var s = setelSandi_(sandiAwal);
    tambah_('Pengguna', {
      email: Session.getEffectiveUser().getEmail().toLowerCase(), username: 'admin', nama: 'Administrator',
      nip: '', peran: 'admin', aktif: 'TRUE', hash_sandi: s.hash_sandi, garam: s.garam
    });
    pesan.push('Akun admin pertama dibuat untuk ' + Session.getEffectiveUser().getEmail() +
      ' (username: admin, kata sandi: ' + sandiAwal + '). Simpan kata sandi ini, lalu ganti di menu Akun Saya.');
  }
  var hasil = pesan.length ? pesan.join('\n') : 'Struktur data sudah lengkap.';
  try { SpreadsheetApp.getUi().alert('SIMBA BK', hasil, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {
    Logger.log(hasil);
  }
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

function sandiAcak_() {
  var huruf = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  var hex = Utilities.getUuid().replace(/-/g, '');
  var s = '';
  for (var i = 0; i < 12; i++) s += huruf.charAt(parseInt(hex.substr(i * 2, 2), 16) % huruf.length);
  return s;
}

/** Pengaturan ulang sandi hanya oleh pemilik spreadsheet, supaya admin tidak bisa menyamar sebagai guru BK. */
function menuResetSandi() {
  pastikanPemilik_();
  resetCacheReq_();
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Atur ulang kata sandi', 'Masukkan username pengguna:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var username = r.getResponseText().trim().toLowerCase();
  var u = aktif_('Pengguna').filter(function (x) { return String(x.username).toLowerCase() === username; })[0];
  if (!u) { ui.alert('Username tidak ditemukan.'); return; }
  var sandi = sandiAcak_();
  ubah_('Pengguna', u.id, setelSandi_(sandi));
  log_({ id: u.id }, 'reset_sandi', 'Pengguna', u.id, 'Oleh pemilik spreadsheet');
  ui.alert('Kata sandi baru untuk ' + u.nama + ': ' + sandi + '\nBerikan secara langsung dan minta pengguna menggantinya.');
}

/* ---------- Cadangan ---------- */

function buatCadangan_() {
  var folder = folder_('FOLDER_CADANGAN', 'SIMBA BK - Cadangan (rahasia)');
  var nama = 'SIMBA BK Cadangan ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HHmm');
  var file = DriveApp.getFileById(ss_().getId()).makeCopy(nama, folder);
  PropertiesService.getScriptProperties().setProperty('CADANGAN_TERAKHIR', sekarangIso_());
  // Simpan 12 cadangan terbaru.
  var semua = [];
  var it = folder.getFiles();
  while (it.hasNext()) semua.push(it.next());
  semua.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  semua.slice(12).forEach(function (f) { f.setTrashed(true); });
  return { nama: nama, id: file.getId() };
}

/** Dipanggil trigger mingguan. Dibatasi agar tidak bisa dipicu berulang. */
function jalankanCadangan() {
  resetCacheReq_();
  var terakhir = PropertiesService.getScriptProperties().getProperty('CADANGAN_TERAKHIR') || '';
  if (terakhir && terakhir > Utilities.formatDate(new Date(Date.now() - 6 * 86400000), TZ, "yyyy-MM-dd'T'HH:mm:ss")) {
    return 'Cadangan terakhir masih baru (' + terakhir + ').';
  }
  var c = buatCadangan_();
  log_({ id: '' }, 'cadangan', '', c.id, 'Otomatis mingguan');
  return c.nama;
}

function pasangTriggerCadangan_() {
  var ada = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'jalankanCadangan'; });
  if (!ada) {
    ScriptApp.newTrigger('jalankanCadangan').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(1)
      .everyWeeks(1).create();
  }
  return !ada;
}

function menuCadangan() {
  pastikanPemilik_();
  resetCacheReq_();
  var c = buatCadangan_();
  log_({ id: '' }, 'cadangan', '', c.id, 'Manual oleh pemilik');
  SpreadsheetApp.getUi().alert('Cadangan dibuat: ' + c.nama);
}

function menuJadwalCadangan() {
  pastikanPemilik_();
  var baru = pasangTriggerCadangan_();
  SpreadsheetApp.getUi().alert(baru ? 'Cadangan mingguan aktif (setiap Minggu pukul 01.00).'
    : 'Cadangan mingguan sudah aktif.');
}

function cadanganJalankanAdmin_(ctx) {
  wajibPeran_(ctx, 'pengaturan');
  var terakhir = PropertiesService.getScriptProperties().getProperty('CADANGAN_TERAKHIR') || '';
  if (terakhir && terakhir > Utilities.formatDate(new Date(Date.now() - 10 * 60000), TZ, "yyyy-MM-dd'T'HH:mm:ss")) {
    throw galat_('Cadangan baru saja dibuat. Tunggu 10 menit sebelum membuat lagi.');
  }
  var c = buatCadangan_();
  log_(ctx, 'cadangan', '', c.id, 'Manual oleh admin');
  return { nama: c.nama, terakhir: sekarangIso_() };
}

function cadanganJadwalAdmin_(ctx) {
  wajibPeran_(ctx, 'pengaturan');
  var baru = pasangTriggerCadangan_();
  log_(ctx, 'cadangan_jadwal', '', '', baru ? 'Trigger dipasang' : 'Sudah aktif');
  return { aktif: true, baru: baru };
}

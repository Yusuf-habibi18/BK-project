/**
 * SIMBA BK — Lapisan pemeriksaan akses.
 * Setiap permintaan: (1) sudah masuk? (2) perannya punya izin? (3) berhak atas data itu?
 * Aplikasi berjalan dengan izin akun pemilik, jadi pemeriksaan ini satu-satunya pagar data.
 */

/** Hak per peran — sesuai Matriks Peran dan Hak Akses (bagian 6 laporan perancangan). */
var IZIN = {
  admin: ['dashboard', 'siswa.lihat', 'siswa.kelola', 'laporan.siswa', 'pengaturan', 'log'],
  kepala_bk: ['dashboard', 'siswa.lihat', 'rujukan.lihat', 'sesi.lihat', 'catatan.baca_izin', 'tl.lihat',
    'jurnal.lihat', 'laporan.bk'],
  guru_bk: ['dashboard', 'siswa.lihat', 'rujukan.lihat', 'rujukan.proses', 'sesi.lihat', 'sesi.kelola',
    'catatan.baca_izin', 'tl.lihat', 'tl.kelola', 'jurnal.lihat', 'jurnal.kelola', 'laporan.bk'],
  wali_kelas: ['dashboard', 'siswa.lihat', 'rujukan.lihat', 'rujukan.ajukan']
};

var LAMA_SESI_DETIK = 21600; // 6 jam (batas CacheService)
var MAKS_GAGAL_LOGIN = 5;
var KUNCI_LOGIN_DETIK = 900; // 15 menit

/* ---------- Identitas pengguna ---------- */

function publikPengguna_(u) {
  return { id: u.id, nama: u.nama, email: u.email, username: u.username, nip: u.nip, peran: u.peran };
}

function penggunaAktif_(u) {
  return u && u.dihapus !== 'TRUE' && String(u.aktif).toUpperCase() === 'TRUE';
}

function cariPenggunaEmail_(email) {
  if (!email) return null;
  email = String(email).toLowerCase();
  var rows = aktif_('Pengguna');
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].email).toLowerCase() === email && penggunaAktif_(rows[i])) return rows[i];
  }
  return null;
}

function emailGoogle_() {
  try { return String(Session.getActiveUser().getEmail() || '').toLowerCase(); } catch (e) { return ''; }
}

function modeSandiAktif_() {
  return ambilSetelan_('izinkan_login_sandi', 'FALSE') === 'TRUE';
}

/* ---------- Token sesi (CacheService) ---------- */

function buatToken_(uid) {
  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  CacheService.getScriptCache().put('sesi:' + token, uid, LAMA_SESI_DETIK);
  return token;
}

function penggunaDariToken_(token) {
  if (!token || typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return null;
  var cache = CacheService.getScriptCache();
  var uid = cache.get('sesi:' + token);
  if (!uid) return null;
  var u = cariId_('Pengguna', uid);
  if (!penggunaAktif_(u)) { cache.remove('sesi:' + token); return null; }
  cache.put('sesi:' + token, uid, LAMA_SESI_DETIK); // perpanjang
  return u;
}

/** Dipanggil router untuk setiap aksi non-publik. */
function autentikasi_(token) {
  var u = penggunaDariToken_(token);
  if (!u) throw galat_('Sesi Anda telah berakhir. Silakan masuk kembali.', 'SESI');
  return { id: u.id, nama: u.nama, peran: u.peran, email: u.email, token: token };
}

/* ---------- Kata sandi ---------- */

function lada_() {
  var p = PropertiesService.getScriptProperties();
  var v = p.getProperty('LADA_SANDI');
  if (!v) { v = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('LADA_SANDI', v); }
  return v;
}

function hashSandi_(sandi, garam) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, lada_() + ':' + garam + ':' + sandi,
    Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function setelSandi_(sandi) {
  if (!sandi || String(sandi).length < 8) throw galat_('Kata sandi minimal 8 karakter.');
  if (String(sandi).length > 128) throw galat_('Kata sandi terlalu panjang.');
  var garam = Utilities.getUuid();
  return { garam: garam, hash_sandi: hashSandi_(String(sandi), garam) };
}

function samaWaktuTetap_(a, b) {
  if (a.length !== b.length) return false;
  var x = 0;
  for (var i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

/* ---------- Aksi autentikasi (publik) ---------- */

/** Saat aplikasi dibuka: cek token lama, lalu akun Google. */
function authMulai_(token) {
  var u = penggunaDariToken_(token);
  if (u) return { status: 'masuk', token: token, pengguna: publikPengguna_(u) };
  var email = emailGoogle_();
  var g = cariPenggunaEmail_(email);
  if (g) {
    var t = buatToken_(g.id);
    log_({ id: g.id }, 'login', 'Pengguna', g.id, 'Akun Google');
    return { status: 'masuk', token: t, pengguna: publikPengguna_(g) };
  }
  if (email) log_({ id: '' }, 'login_ditolak', 'Pengguna', '', 'Email Google tidak terdaftar: ' + email);
  return {
    status: modeSandiAktif_() ? 'perlu_login' : 'ditolak',
    email: email,
    sekolah: ambilSetelan_('nama_sekolah', 'SMK SMTI Padang')
  };
}

function authMasuk_(input) {
  if (!modeSandiAktif_()) throw galat_('Login dengan kata sandi tidak diaktifkan. Gunakan akun Google sekolah.');
  var username = String((input && input.username) || '').trim().toLowerCase();
  var sandi = String((input && input.sandi) || '');
  if (!username || !sandi) throw galat_('Nama pengguna dan kata sandi wajib diisi.');
  var cache = CacheService.getScriptCache();
  var kunciGagal = 'gagal:' + username.substring(0, 100);
  var gagal = Number(cache.get(kunciGagal) || 0);
  if (gagal >= MAKS_GAGAL_LOGIN) {
    throw galat_('Terlalu banyak percobaan gagal. Akun dikunci 15 menit.');
  }
  var u = null;
  aktif_('Pengguna').forEach(function (r) {
    if (String(r.username).toLowerCase() === username && penggunaAktif_(r)) u = r;
  });
  var cocok = !!(u && u.hash_sandi && u.garam && samaWaktuTetap_(hashSandi_(sandi, u.garam), u.hash_sandi));
  if (!cocok) {
    cache.put(kunciGagal, String(gagal + 1), KUNCI_LOGIN_DETIK);
    log_({ id: u ? u.id : '' }, 'login_gagal', 'Pengguna', u ? u.id : '', 'Username: ' + username);
    var sisa = MAKS_GAGAL_LOGIN - gagal - 1;
    throw galat_(sisa > 0 ? 'Nama pengguna atau kata sandi salah. Sisa percobaan: ' + sisa + '.'
      : 'Terlalu banyak percobaan gagal. Akun dikunci 15 menit.');
  }
  cache.remove(kunciGagal);
  var token = buatToken_(u.id);
  log_({ id: u.id }, 'login', 'Pengguna', u.id, 'Kata sandi');
  return { status: 'masuk', token: token, pengguna: publikPengguna_(u) };
}

function authKeluar_(ctx) {
  CacheService.getScriptCache().remove('sesi:' + ctx.token);
  log_(ctx, 'logout', 'Pengguna', ctx.id, '');
  return true;
}

function authGantiSandi_(ctx, input) {
  var u = wajibAda_('Pengguna', ctx.id, 'Pengguna');
  if (u.hash_sandi) {
    var lama = String((input && input.sandi_lama) || '');
    if (!samaWaktuTetap_(hashSandi_(lama, u.garam), u.hash_sandi)) throw galat_('Kata sandi lama salah.');
  }
  var baru = String((input && input.sandi_baru) || '');
  ubah_('Pengguna', u.id, setelSandi_(baru));
  log_(ctx, 'ganti_sandi', 'Pengguna', u.id, '');
  return true;
}

/* ---------- Pemeriksaan peran & kepemilikan ---------- */

function punyaIzin_(ctx, izin) {
  return (IZIN[ctx.peran] || []).indexOf(izin) >= 0;
}

/** Wajib punya salah satu izin peran; gagal = galat, data tidak dikirim. */
function wajibPeran_(ctx /*, izin... */) {
  for (var i = 1; i < arguments.length; i++) if (punyaIzin_(ctx, arguments[i])) return;
  tolak_(ctx, '', '', 'Butuh izin: ' + Array.prototype.slice.call(arguments, 1).join('/'));
}

/** Wajib pemilik/berhak atas data. */
function wajibPemilik_(ctx, syarat, tab, id) {
  if (!syarat) tolak_(ctx, tab, id, 'Bukan pemilik data');
}

function tolak_(ctx, tab, id, ket) {
  log_(ctx, 'akses_ditolak', tab || '', id || '', ket || '');
  throw galat_('Anda tidak berwenang mengakses data ini.', 'DITOLAK');
}

/* ---------- Cakupan data ---------- */

function kelasWali_(ctx) {
  return aktif_('Kelas').filter(function (k) { return k.wali_kelas_id === ctx.id; }).map(function (k) { return k.id; });
}

function bolehLihatSiswa_(ctx, s) {
  if (!s) return false;
  if (ctx.peran === 'admin' || ctx.peran === 'kepala_bk') return true;
  if (ctx.peran === 'guru_bk') return s.guru_bk_id === ctx.id;
  if (ctx.peran === 'wali_kelas') return kelasWali_(ctx).indexOf(s.kelas_id) >= 0;
  return false;
}

function siswaTerlihat_(ctx) {
  var kelasW = ctx.peran === 'wali_kelas' ? kelasWali_(ctx) : null;
  return aktif_('Siswa').filter(function (s) {
    if (ctx.peran === 'admin' || ctx.peran === 'kepala_bk') return true;
    if (ctx.peran === 'guru_bk') return s.guru_bk_id === ctx.id;
    if (ctx.peran === 'wali_kelas') return kelasW.indexOf(s.kelas_id) >= 0;
    return false;
  });
}

function adaIzin_(sesiId, uid) {
  return aktif_('IzinAkses').some(function (z) { return z.sesi_id === sesiId && z.pengguna_id === uid; });
}

/** Data administratif sesi. */
function bolehLihatSesi_(ctx, sesi) {
  if (!sesi) return false;
  if (ctx.peran === 'kepala_bk') return true;
  if (ctx.peran === 'guru_bk') return sesi.konselor_id === ctx.id || adaIzin_(sesi.id, ctx.id);
  return false;
}

/** Catatan rahasia: hanya pemilik sesi atau penerima izin eksplisit (guru BK / kepala BK). Admin tidak pernah. */
function bolehBacaCatatan_(ctx, sesi) {
  if (!sesi || !punyaIzin_(ctx, 'catatan.baca_izin')) return false;
  if (ctx.peran === 'guru_bk' && sesi.konselor_id === ctx.id) return true;
  return adaIzin_(sesi.id, ctx.id);
}

/** Tindak lanjut: pemilik sesi atau penanggung jawab. */
function bolehKelolaTL_(ctx, tl) {
  if (!punyaIzin_(ctx, 'tl.kelola')) return false;
  if (tl.penanggung_jawab_id === ctx.id) return true;
  var sesi = cariId_('Sesi', tl.sesi_id);
  return !!(sesi && sesi.konselor_id === ctx.id);
}

/* ---------- Log (tanpa isi rahasia) ---------- */

function log_(ctx, aksi, tab, dataId, ket) {
  try {
    dgnKunci_(function () {
      tambah_('Log', {
        waktu: sekarangIso_(),
        pengguna_id: (ctx && ctx.id) || '',
        aksi: aksi,
        tab: tab || '',
        data_id: dataId || '',
        keterangan: String(ket || '').substring(0, 300)
      });
    });
  } catch (e) {
    console.error('Gagal menulis log: ' + e);
  }
}

/**
 * SIMBA BK — F-03 Data Siswa.
 */

function aturanSiswa_() { return {
  nis: { label: 'NIS', wajib: true, tipe: 'angka', maks: 20 },
  nisn: { label: 'NISN', tipe: 'angka', maks: 20 },
  nama: { label: 'Nama lengkap', wajib: true, maks: 100 },
  jenis_kelamin: { label: 'Jenis kelamin', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.jenis_kelamin },
  kelas_id: { label: 'Kelas', wajib: true, tipe: 'id' },
  alamat: { label: 'Alamat', maks: 300 },
  telepon: { label: 'Telepon', maks: 20 },
  nama_ortu: { label: 'Nama orang tua/wali', maks: 100 },
  telepon_ortu: { label: 'Telepon orang tua/wali', maks: 20 },
  guru_bk_id: { label: 'Guru BK', tipe: 'id' },
  status: { label: 'Status', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.status_siswa }
}; }

function namaPengguna_(peta, id) { return (id && peta[id]) ? peta[id].nama : ''; }

function ringkasSiswa_(s, kelasPeta, userPeta) {
  var k = kelasPeta[s.kelas_id] || {};
  return {
    id: s.id, nis: s.nis, nisn: s.nisn, nama: s.nama, jenis_kelamin: s.jenis_kelamin,
    kelas_id: s.kelas_id, kelas: k.nama || '', jurusan: k.jurusan || '', tingkat: k.tingkat || '',
    alamat: s.alamat, telepon: s.telepon, nama_ortu: s.nama_ortu, telepon_ortu: s.telepon_ortu,
    guru_bk_id: s.guru_bk_id, guru_bk: namaPengguna_(userPeta, s.guru_bk_id), status: s.status
  };
}

function siswaDaftar_(ctx) {
  wajibPeran_(ctx, 'siswa.lihat');
  var kelasPeta = petaId_('Kelas'), userPeta = petaId_('Pengguna');
  return siswaTerlihat_(ctx).map(function (s) { return ringkasSiswa_(s, kelasPeta, userPeta); })
    .sort(function (a, b) { return (a.kelas + a.nama).localeCompare(b.kelas + b.nama); });
}

function siswaProfil_(ctx, d) {
  wajibPeran_(ctx, 'siswa.lihat');
  var s = cariId_('Siswa', d.id);
  if (!s) throw galat_('Siswa tidak ditemukan.');
  if (!bolehLihatSiswa_(ctx, s)) tolak_(ctx, 'Siswa', s.id, 'Profil siswa di luar cakupan');
  var kelasPeta = petaId_('Kelas'), userPeta = petaId_('Pengguna');
  var umum = ringkasSiswa_(s, kelasPeta, userPeta);
  var k = kelasPeta[s.kelas_id];
  umum.wali_kelas = k ? namaPengguna_(userPeta, k.wali_kelas_id) : '';
  var hasil = { siswa: umum, rujukan: null, sesi: null, tindakLanjut: null };

  if (punyaIzin_(ctx, 'rujukan.lihat')) {
    hasil.rujukan = aktif_('Rujukan').filter(function (r) {
      if (r.siswa_id !== s.id) return false;
      if (ctx.peran === 'kepala_bk') return true;
      if (ctx.peran === 'guru_bk') return r.guru_bk_id === ctx.id;
      return r.pengaju_id === ctx.id;
    }).map(function (r) {
      return { id: r.id, tanggal: r.tanggal, bidang: r.bidang, urgensi: r.urgensi, status: r.status,
        pengaju: namaPengguna_(userPeta, r.pengaju_id) };
    }).sort(urutTanggalTurun_);
  }
  if (punyaIzin_(ctx, 'sesi.lihat')) {
    hasil.sesi = aktif_('Sesi').filter(function (x) {
      return x.siswa_id === s.id && bolehLihatSesi_(ctx, x);
    }).map(function (x) { return ringkasSesi_(x); }).sort(urutTanggalTurun_);
  }
  if (punyaIzin_(ctx, 'tl.lihat')) {
    var sesiPeta = petaId_('Sesi');
    hasil.tindakLanjut = aktif_('TindakLanjut').filter(function (t) {
      if (t.siswa_id !== s.id) return false;
      if (ctx.peran === 'kepala_bk') return true;
      var ss = sesiPeta[t.sesi_id];
      return t.penanggung_jawab_id === ctx.id || (ss && ss.konselor_id === ctx.id);
    }).map(function (t) { return ringkasTL_(t, ctx); });
  }
  return hasil;
}

function urutTanggalTurun_(a, b) { return String(b.tanggal).localeCompare(String(a.tanggal)); }

function validasiRelasiSiswa_(v) {
  wajibAda_('Kelas', v.kelas_id, 'Kelas');
  if (v.guru_bk_id) {
    var g = cariId_('Pengguna', v.guru_bk_id);
    if (!g || g.peran !== 'guru_bk' || !penggunaAktif_(g)) throw galat_('Guru BK yang dipilih tidak valid.');
  }
}

function nisDipakai_(nis, kecualiId) {
  return aktif_('Siswa').some(function (s) { return s.nis === nis && s.id !== kecualiId; });
}

function siswaSimpan_(ctx, d) {
  wajibPeran_(ctx, 'siswa.kelola');
  var v = bersihkan_(d, aturanSiswa_());
  validasiRelasiSiswa_(v);
  if (nisDipakai_(v.nis, d.id || '')) throw galat_('NIS ' + v.nis + ' sudah dipakai siswa lain.');
  var hasil;
  if (d.id) {
    wajibAda_('Siswa', d.id, 'Siswa');
    hasil = ubah_('Siswa', d.id, v);
    log_(ctx, 'ubah', 'Siswa', d.id, 'NIS ' + v.nis);
  } else {
    hasil = tambah_('Siswa', v);
    log_(ctx, 'tambah', 'Siswa', hasil.id, 'NIS ' + v.nis);
  }
  return { id: hasil.id };
}

function siswaHapus_(ctx, d) {
  wajibPeran_(ctx, 'siswa.kelola');
  var s = wajibAda_('Siswa', d.id, 'Siswa');
  hapusLunak_('Siswa', s.id);
  log_(ctx, 'hapus', 'Siswa', s.id, 'NIS ' + s.nis);
  return true;
}

/**
 * Impor dari tempelan Excel. Urutan kolom:
 * NIS, NISN, Nama, JK (L/P), Kelas, Alamat, Telepon, Nama Ortu, Telepon Ortu, Email Guru BK
 * d.periksa = true → hanya validasi, tidak menyimpan.
 */
function siswaImpor_(ctx, d) {
  wajibPeran_(ctx, 'siswa.kelola');
  var teks = String(d.teks || '');
  if (!teks.trim()) throw galat_('Tempelkan data dari Excel terlebih dahulu.');
  var baris = teks.replace(/\r/g, '').split('\n');
  var pemisah = teks.indexOf('\t') >= 0 ? '\t' : (teks.indexOf(';') >= 0 ? ';' : ',');
  var kelasNama = {};
  aktif_('Kelas').forEach(function (k) { kelasNama[k.nama.trim().toLowerCase()] = k.id; });
  var guru = {};
  aktif_('Pengguna').forEach(function (u) {
    if (u.peran === 'guru_bk' && penggunaAktif_(u)) {
      if (u.email) guru[u.email.toLowerCase()] = u.id;
      guru[u.nama.trim().toLowerCase()] = u.id;
    }
  });
  var nisAda = {};
  aktif_('Siswa').forEach(function (s) { nisAda[s.nis] = true; });

  var valid = [], gagal = [], total = 0;
  for (var i = 0; i < baris.length; i++) {
    var no = i + 1;
    var sel = baris[i].split(pemisah).map(function (c) { return c.trim().replace(/^"|"$/g, ''); });
    if (!sel.join('')) continue;
    if (i === 0 && /nis/i.test(sel[0]) && /nama/i.test(sel.join(' '))) continue; // baris judul
    total++;
    if (total > 1500) { gagal.push({ baris: no, pesan: 'Maksimal 1.500 baris per impor.' }); break; }
    try {
      var jk = (sel[3] || '').toUpperCase();
      if (jk.indexOf('LAKI') === 0) jk = 'L';
      if (jk.indexOf('PEREMPUAN') === 0 || jk === 'W') jk = 'P';
      var kelasId = kelasNama[(sel[4] || '').toLowerCase()];
      if (!kelasId) throw galat_('Kelas "' + (sel[4] || '') + '" tidak ditemukan');
      var guruId = '';
      if (sel[9]) {
        guruId = guru[sel[9].toLowerCase()];
        if (!guruId) throw galat_('Guru BK "' + sel[9] + '" tidak ditemukan');
      }
      var v = bersihkan_({
        nis: sel[0], nisn: sel[1], nama: sel[2], jenis_kelamin: jk, kelas_id: kelasId, alamat: sel[5],
        telepon: sel[6], nama_ortu: sel[7], telepon_ortu: sel[8], guru_bk_id: guruId, status: 'aktif'
      }, aturanSiswa_());
      if (nisAda[v.nis]) throw galat_('NIS ' + v.nis + ' sudah terdaftar');
      nisAda[v.nis] = true;
      valid.push(v);
    } catch (e) {
      if (!e.pengguna) throw e;
      gagal.push({ baris: no, pesan: e.message });
    }
  }
  var disimpan = 0;
  if (!d.periksa && valid.length) {
    disimpan = tambahBanyak_('Siswa', valid).length;
    log_(ctx, 'impor', 'Siswa', '', disimpan + ' siswa diimpor, ' + gagal.length + ' baris gagal');
  }
  return { total: total, valid: valid.length, gagal: gagal, disimpan: disimpan };
}

/**
 * SIMBA BK (versi lengkap) — F-04 Siswa & Biodata.
 */

function aturanSiswa_() {
  return {
    nis: { label: 'NIS', wajib: true, tipe: 'angka', maks: 20 },
    nisn: { label: 'NISN', tipe: 'angka', maks: 20 },
    nama: { label: 'Nama lengkap', wajib: true, maks: 100 },
    jenis_kelamin: { label: 'Jenis kelamin', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.jenis_kelamin },
    tempat_lahir: { label: 'Tempat lahir', maks: 60 },
    tanggal_lahir: { label: 'Tanggal lahir', tipe: 'tanggal' },
    kelas_id: { label: 'Kelas', wajib: true, tipe: 'id' },
    alamat: { label: 'Alamat', maks: 300 },
    telepon: { label: 'Telepon siswa', maks: 20 },
    nama_ayah: { label: 'Nama ayah', maks: 100 },
    nama_ibu: { label: 'Nama ibu', maks: 100 },
    telepon_ortu: { label: 'Telepon orang tua', maks: 20 },
    pekerjaan_ortu: { label: 'Pekerjaan orang tua', maks: 100 },
    status: { label: 'Status', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.status_siswa }
  };
}

function namaKolom_(peta, id, kol) { return (id && peta[id]) ? peta[id][kol || 'nama'] : ''; }

/** Periode semester aktif dari Data Sekolah (bawaan: 6 bulan terakhir). */
function semesterAktif_() {
  var m = ambilSetelan_('semester_mulai', ''), s = ambilSetelan_('semester_selesai', '');
  if (tanggalValid_(m) && tanggalValid_(s)) return { mulai: m, selesai: s };
  var h = hariIni_();
  return { mulai: tambahHari_(h, -182), selesai: h };
}

/**
 * Siswa yang perlu pendampingan: punya kasus aktif, alpa berulang di semester aktif,
 * atau catatan progres terakhir "menurun". Mengembalikan peta siswa_id → daftar alasan.
 */
function perluPendampingan_() {
  var hasil = {};
  var tambahAlasan = function (id, a) {
    hasil[id] = hasil[id] || [];
    if (hasil[id].indexOf(a) < 0) hasil[id].push(a);
  };
  aktif_('Kasus').forEach(function (k) {
    if (k.status === 'baru' || k.status === 'ditangani') tambahAlasan(k.siswa_id, 'Kasus aktif');
  });
  var batas = Number(ambilSetelan_('batas_alpa', '3')) || 3;
  var sem = semesterAktif_();
  var alpa = {};
  aktif_('Absensi').forEach(function (a) {
    if (a.status === 'A' && dalamRentang_(a.tanggal, sem.mulai, sem.selesai)) alpa[a.siswa_id] = (alpa[a.siswa_id] || 0) + 1;
  });
  Object.keys(alpa).forEach(function (id) { if (alpa[id] >= batas) tambahAlasan(id, 'Alpa ' + alpa[id] + ' kali'); });
  var terakhir = {};
  aktif_('Progres').forEach(function (p) {
    var k = p.siswa_id + '|' + p.bidang;
    if (!terakhir[k] || p.dibuat_pada >= terakhir[k].dibuat_pada) terakhir[k] = p; // seri: baris yang lebih akhir menang
  });
  Object.keys(terakhir).forEach(function (k) {
    if (terakhir[k].kondisi === 'menurun') tambahAlasan(terakhir[k].siswa_id, 'Progres menurun');
  });
  return hasil;
}

function ringkasSiswa_(s, kelasPeta, perlu) {
  var k = kelasPeta[s.kelas_id] || {};
  var o = bersihBaris_(s);
  o.kelas = k.nama || '';
  o.jurusan = k.jurusan || '';
  o.tingkat = k.tingkat || '';
  o.perlu = perlu ? (perlu[s.id] || []) : [];
  return o;
}

function siswaDaftar_() {
  var kelasPeta = petaId_('Kelas'), perlu = perluPendampingan_();
  return aktif_('Siswa').map(function (s) { return ringkasSiswa_(s, kelasPeta, perlu); })
    .sort(function (a, b) { return (a.kelas + a.nama).localeCompare(b.kelas + b.nama); });
}

function siswaProfil_(ctx, d) {
  var s = wajibAda_('Siswa', d.id, 'Siswa');
  var kelasPeta = petaId_('Kelas'), guru = petaId_('Guru');
  var umum = ringkasSiswa_(s, kelasPeta, perluPendampingan_());
  var k = kelasPeta[s.kelas_id];
  umum.wali_kelas = k ? namaKolom_(guru, k.wali_kelas_id) : '';
  var absen = { H: 0, S: 0, I: 0, A: 0 };
  var sem = semesterAktif_();
  aktif_('Absensi').forEach(function (a) {
    if (a.siswa_id === s.id && dalamRentang_(a.tanggal, sem.mulai, sem.selesai) && absen[a.status] !== undefined) absen[a.status]++;
  });
  var milik = function (tab) { return aktif_(tab).filter(function (r) { return r.siswa_id === s.id; }); };
  var kelompokPeta = petaId_('Kelompok');
  return {
    siswa: umum,
    absensi: { rekap: absen, periode: sem },
    kasus: milik('Kasus').map(bersihBaris_).sort(urutTanggalTurun_),
    konseling: milik('Konseling').map(function (x) { return ringkasKonseling_(x); }).sort(urutTanggalTurun_),
    kelompok: milik('AnggotaKelompok').map(function (a) {
      var g = kelompokPeta[a.kelompok_id] || {};
      return { id: g.id || '', nama: g.nama || '', topik: g.topik || '', tanggal: g.tanggal || '', kehadiran: a.kehadiran,
        dihapus: g.dihapus };
    }).filter(function (x) { return x.id && x.dihapus !== 'TRUE'; }).sort(urutTanggalTurun_),
    asesmen: milik('HasilAsesmen').map(function (h) { return ringkasHasil_(h); }).sort(urutTanggalTurun_),
    progres: milik('Progres').map(bersihBaris_).sort(function (a, b) { return b.dibuat_pada.localeCompare(a.dibuat_pada); }),
    tindakLanjut: milik('TindakLanjut').map(bersihBaris_)
  };
}

function urutTanggalTurun_(a, b) { return String(b.tanggal).localeCompare(String(a.tanggal)); }

function nisDipakai_(nis, kecualiId) {
  return aktif_('Siswa').some(function (s) { return s.nis === nis && s.id !== kecualiId; });
}

function siswaSimpan_(ctx, d) {
  var v = bersihkan_(d, aturanSiswa_());
  wajibAda_('Kelas', v.kelas_id, 'Kelas');
  if (nisDipakai_(v.nis, d.id || '')) throw galat_('NIS ' + v.nis + ' sudah dipakai siswa lain.');
  var hasil;
  if (d.id) {
    wajibAda_('Siswa', d.id, 'Siswa');
    hasil = ubah_('Siswa', d.id, v);
    log_('ubah', 'Siswa', d.id, 'NIS ' + v.nis);
  } else {
    hasil = tambah_('Siswa', v);
    log_('tambah', 'Siswa', hasil.id, 'NIS ' + v.nis);
  }
  return { id: hasil.id };
}

function siswaHapus_(ctx, d) {
  var s = wajibAda_('Siswa', d.id, 'Siswa');
  hapusLunak_('Siswa', s.id);
  log_('hapus', 'Siswa', s.id, 'NIS ' + s.nis);
  return true;
}

/** Terima yyyy-mm-dd, dd/mm/yyyy, atau dd-mm-yyyy. */
function tanggalImpor_(s) {
  s = String(s || '').trim();
  if (!s) return '';
  var m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(s);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return s;
}

/**
 * Impor dari tempelan Excel. Urutan kolom:
 * NIS, NISN, Nama, JK (L/P), Tempat lahir, Tanggal lahir, Kelas, Alamat, Telepon, Nama ayah, Nama ibu,
 * Telepon ortu, Pekerjaan ortu. d.periksa = true → hanya validasi.
 */
function siswaImpor_(ctx, d) {
  var teks = String(d.teks || '');
  if (!teks.trim()) throw galat_('Tempelkan data dari Excel terlebih dahulu.');
  var baris = teks.replace(/\r/g, '').split('\n');
  var pemisah = teks.indexOf('\t') >= 0 ? '\t' : (teks.indexOf(';') >= 0 ? ';' : ',');
  var kelasNama = {};
  aktif_('Kelas').forEach(function (k) { kelasNama[k.nama.trim().toLowerCase()] = k.id; });
  var nisAda = {};
  aktif_('Siswa').forEach(function (s) { nisAda[s.nis] = true; });
  var valid = [], gagal = [], total = 0;
  for (var i = 0; i < baris.length; i++) {
    var no = i + 1;
    var sel = baris[i].split(pemisah).map(function (c) { return c.trim().replace(/^"|"$/g, ''); });
    if (!sel.join('')) continue;
    if (i === 0 && /nis/i.test(sel[0]) && /nama/i.test(sel.join(' '))) continue;
    total++;
    if (total > 1500) { gagal.push({ baris: no, pesan: 'Maksimal 1.500 baris per impor.' }); break; }
    try {
      var jk = (sel[3] || '').toUpperCase();
      if (jk.indexOf('LAKI') === 0) jk = 'L';
      if (jk.indexOf('PEREMPUAN') === 0 || jk === 'W') jk = 'P';
      var kelasId = kelasNama[(sel[6] || '').toLowerCase()];
      if (!kelasId) throw galat_('Kelas "' + (sel[6] || '') + '" tidak ditemukan');
      var v = bersihkan_({
        nis: sel[0], nisn: sel[1], nama: sel[2], jenis_kelamin: jk, tempat_lahir: sel[4], tanggal_lahir: tanggalImpor_(sel[5]),
        kelas_id: kelasId, alamat: sel[7], telepon: sel[8], nama_ayah: sel[9], nama_ibu: sel[10], telepon_ortu: sel[11],
        pekerjaan_ortu: sel[12], status: 'aktif'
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
    log_('impor', 'Siswa', '', disimpan + ' siswa diimpor, ' + gagal.length + ' baris gagal');
  }
  return { total: total, valid: valid.length, gagal: gagal, disimpan: disimpan };
}

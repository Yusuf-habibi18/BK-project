/**
 * SIMBA BK — F-09 Pengaturan (khusus admin).
 */

var KUNCI_PROFIL = ['nama_sekolah', 'alamat_sekolah', 'kota', 'kepala_sekolah', 'nip_kepala_sekolah', 'koordinator_bk',
  'nip_koordinator_bk'];

function pengaturanData_(ctx) {
  wajibPeran_(ctx, 'pengaturan');
  var user = petaId_('Pengguna');
  var siswa = aktif_('Siswa');
  var taPeta = petaId_('TahunAjaran');
  var props = PropertiesService.getScriptProperties();
  var trigger = false;
  try {
    trigger = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'jalankanCadangan'; });
  } catch (e) { /* tidak tersedia */ }
  var profil = {};
  KUNCI_PROFIL.forEach(function (k) { profil[k] = ambilSetelan_(k, ''); });
  return {
    profil: profil,
    izinkanLoginSandi: modeSandiAktif_(),
    pengguna: aktif_('Pengguna').map(function (u) {
      return { id: u.id, email: u.email, username: u.username, nama: u.nama, nip: u.nip, peran: u.peran,
        aktif: u.aktif === 'TRUE', punyaSandi: !!u.hash_sandi, identitasTerkunci: identitasTerkunci_(u, u.peran) };
    }).sort(function (a, b) { return a.nama.localeCompare(b.nama); }),
    kelas: aktif_('Kelas').map(function (k) {
      return { id: k.id, nama: k.nama, tingkat: k.tingkat, jurusan: k.jurusan, wali_kelas_id: k.wali_kelas_id,
        wali_kelas: namaPengguna_(user, k.wali_kelas_id), tahun_ajaran_id: k.tahun_ajaran_id,
        tahun_ajaran: (taPeta[k.tahun_ajaran_id] || {}).nama || '',
        jumlahSiswa: siswa.filter(function (s) { return s.kelas_id === k.id && s.status === 'aktif'; }).length };
    }).sort(function (a, b) { return a.nama.localeCompare(b.nama); }),
    tahunAjaran: aktif_('TahunAjaran').map(function (t) {
      return { id: t.id, nama: t.nama, semester: t.semester, mulai: t.mulai, selesai: t.selesai, aktif: t.aktif === 'TRUE' };
    }).sort(function (a, b) { return (b.nama + b.semester).localeCompare(a.nama + a.semester); }),
    jurusan: daftarJurusan_(),
    cadanganTerakhir: props.getProperty('CADANGAN_TERAKHIR') || '',
    cadanganMingguan: trigger
  };
}

function profilSimpan_(ctx, d) {
  wajibPeran_(ctx, 'pengaturan');
  var v = bersihkan_(d, {
    nama_sekolah: { label: 'Nama sekolah', wajib: true, maks: 120 },
    alamat_sekolah: { label: 'Alamat sekolah', maks: 300 },
    kota: { label: 'Kota', maks: 60 },
    kepala_sekolah: { label: 'Kepala sekolah', maks: 100 },
    nip_kepala_sekolah: { label: 'NIP kepala sekolah', maks: 30 },
    koordinator_bk: { label: 'Koordinator BK', maks: 100 },
    nip_koordinator_bk: { label: 'NIP koordinator BK', maks: 30 }
  });
  KUNCI_PROFIL.forEach(function (k) { simpanSetelan_(k, v[k]); });
  if (d.izinkanLoginSandi !== undefined) simpanSetelan_('izinkan_login_sandi', d.izinkanLoginSandi ? 'TRUE' : 'FALSE');
  log_(ctx, 'ubah', 'Pengaturan', '', 'Profil sekolah / mode login');
  return true;
}

/**
 * Identitas (email, username, kata sandi) akun BK terkunci dari admin. Jika tidak, admin bisa
 * mengganti email akun guru BK menjadi email miliknya lalu membaca catatan rahasia.
 */
function identitasTerkunci_(u, peranBaru) {
  var bk = ['guru_bk', 'kepala_bk'];
  if (bk.indexOf(u.peran) >= 0 || bk.indexOf(peranBaru) >= 0) return true;
  return aktif_('Sesi').some(function (x) { return x.konselor_id === u.id; }) ||
    aktif_('IzinAkses').some(function (z) { return z.pengguna_id === u.id; }) ||
    aktif_('Jurnal').some(function (j) { return j.guru_id === u.id; });
}

function penggunaSimpan_(ctx, d) {
  wajibPeran_(ctx, 'pengaturan');
  var v = bersihkan_(d, {
    email: { label: 'Email', tipe: 'email', maks: 120 },
    username: { label: 'Username', maks: 30 },
    nama: { label: 'Nama', wajib: true, maks: 100 },
    nip: { label: 'NIP', maks: 30 },
    peran: { label: 'Peran', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.peran }
  });
  v.username = v.username.toLowerCase();
  if (v.username && !/^[a-z0-9._]{3,30}$/.test(v.username)) {
    throw galat_('Username 3–30 karakter: huruf kecil, angka, titik, atau garis bawah.');
  }
  if (!v.email && !v.username) throw galat_('Isi email Google sekolah atau username.');
  var aktif = d.aktif === false || d.aktif === 'FALSE' ? 'FALSE' : 'TRUE';
  var semua = aktif_('Pengguna');
  semua.forEach(function (u) {
    if (u.id === d.id) return;
    if (v.email && String(u.email).toLowerCase() === v.email) throw galat_('Email sudah dipakai ' + u.nama + '.');
    if (v.username && String(u.username).toLowerCase() === v.username) throw galat_('Username sudah dipakai ' + u.nama + '.');
  });
  var sandi = d.sandi ? String(d.sandi) : '';

  if (d.id) {
    var lama = wajibAda_('Pengguna', d.id, 'Pengguna');
    if (lama.id === ctx.id && (v.peran !== lama.peran || aktif === 'FALSE')) {
      throw galat_('Anda tidak dapat mengubah peran atau menonaktifkan akun Anda sendiri.');
    }
    var gantiIdentitas = String(lama.email).toLowerCase() !== v.email ||
      String(lama.username).toLowerCase() !== v.username || !!sandi;
    if (gantiIdentitas && identitasTerkunci_(lama, v.peran)) {
      tolak_(ctx, 'Pengguna', lama.id, 'Mengubah identitas akun BK');
    }
    var ubahan = { email: v.email, username: v.username, nama: v.nama, nip: v.nip, peran: v.peran, aktif: aktif };
    if (sandi) { var s = setelSandi_(sandi); ubahan.hash_sandi = s.hash_sandi; ubahan.garam = s.garam; }
    ubah_('Pengguna', lama.id, ubahan);
    log_(ctx, 'ubah', 'Pengguna', lama.id, 'Peran ' + v.peran + (aktif === 'FALSE' ? ', nonaktif' : '') + (sandi ? ', sandi diatur' : ''));
    return { id: lama.id };
  }
  var baru = { email: v.email, username: v.username, nama: v.nama, nip: v.nip, peran: v.peran, aktif: aktif,
    hash_sandi: '', garam: '' };
  if (sandi) { var s2 = setelSandi_(sandi); baru.hash_sandi = s2.hash_sandi; baru.garam = s2.garam; }
  var r = tambah_('Pengguna', baru);
  log_(ctx, 'tambah', 'Pengguna', r.id, 'Peran ' + v.peran);
  return { id: r.id };
}

function kelasSimpan_(ctx, d) {
  wajibPeran_(ctx, 'pengaturan');
  var v = bersihkan_(d, {
    nama: { label: 'Nama kelas', wajib: true, maks: 40 },
    tingkat: { label: 'Tingkat', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.tingkat },
    jurusan: { label: 'Jurusan', wajib: true, maks: 60 },
    wali_kelas_id: { label: 'Wali kelas', tipe: 'id' },
    tahun_ajaran_id: { label: 'Tahun ajaran', tipe: 'id' }
  });
  var jur = daftarJurusan_();
  if (jur.length && jur.indexOf(v.jurusan) < 0) throw galat_('Jurusan belum terdaftar. Tambahkan di tab Jurusan.');
  if (v.wali_kelas_id) {
    var w = cariId_('Pengguna', v.wali_kelas_id);
    if (!penggunaAktif_(w) || w.peran !== 'wali_kelas') throw galat_('Wali kelas harus pengguna aktif berperan wali kelas.');
  }
  if (v.tahun_ajaran_id) wajibAda_('TahunAjaran', v.tahun_ajaran_id, 'Tahun ajaran');
  if (aktif_('Kelas').some(function (k) { return k.nama.toLowerCase() === v.nama.toLowerCase() && k.id !== d.id; })) {
    throw galat_('Nama kelas sudah ada.');
  }
  if (d.id) {
    wajibAda_('Kelas', d.id, 'Kelas');
    ubah_('Kelas', d.id, v);
    log_(ctx, 'ubah', 'Kelas', d.id, v.nama);
    return { id: d.id };
  }
  var r = tambah_('Kelas', v);
  log_(ctx, 'tambah', 'Kelas', r.id, v.nama);
  return { id: r.id };
}

function kelasHapus_(ctx, d) {
  wajibPeran_(ctx, 'pengaturan');
  var k = wajibAda_('Kelas', d.id, 'Kelas');
  if (aktif_('Siswa').some(function (s) { return s.kelas_id === k.id; })) {
    throw galat_('Kelas masih memiliki siswa. Pindahkan siswa terlebih dahulu.');
  }
  hapusLunak_('Kelas', k.id);
  log_(ctx, 'hapus', 'Kelas', k.id, k.nama);
  return true;
}

function taSimpan_(ctx, d) {
  wajibPeran_(ctx, 'pengaturan');
  var v = bersihkan_(d, {
    nama: { label: 'Tahun ajaran', wajib: true, maks: 9 },
    semester: { label: 'Semester', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.semester },
    mulai: { label: 'Tanggal mulai', wajib: true, tipe: 'tanggal' },
    selesai: { label: 'Tanggal selesai', wajib: true, tipe: 'tanggal' }
  });
  if (!/^\d{4}\/\d{4}$/.test(v.nama)) throw galat_('Format tahun ajaran: 2026/2027.');
  if (v.selesai <= v.mulai) throw galat_('Tanggal selesai harus setelah tanggal mulai.');
  v.aktif = d.aktif ? 'TRUE' : 'FALSE';
  var id = d.id;
  if (id) {
    wajibAda_('TahunAjaran', id, 'Tahun ajaran');
    ubah_('TahunAjaran', id, v);
  } else {
    id = tambah_('TahunAjaran', v).id;
  }
  if (v.aktif === 'TRUE') {
    aktif_('TahunAjaran').forEach(function (t) {
      if (t.id !== id && t.aktif === 'TRUE') ubah_('TahunAjaran', t.id, { aktif: 'FALSE' });
    });
  }
  log_(ctx, d.id ? 'ubah' : 'tambah', 'TahunAjaran', id, v.nama + ' ' + v.semester);
  return { id: id };
}

function taHapus_(ctx, d) {
  wajibPeran_(ctx, 'pengaturan');
  var t = wajibAda_('TahunAjaran', d.id, 'Tahun ajaran');
  if (t.aktif === 'TRUE') throw galat_('Tahun ajaran aktif tidak dapat dihapus.');
  if (aktif_('Kelas').some(function (k) { return k.tahun_ajaran_id === t.id; })) {
    throw galat_('Tahun ajaran masih dipakai oleh kelas.');
  }
  hapusLunak_('TahunAjaran', t.id);
  log_(ctx, 'hapus', 'TahunAjaran', t.id, t.nama);
  return true;
}

function jurusanSimpan_(ctx, d) {
  wajibPeran_(ctx, 'pengaturan');
  var daftar = Array.isArray(d.daftar) ? d.daftar : [];
  var bersih = [];
  daftar.forEach(function (j) {
    var s = String(j || '').trim();
    if (!s) return;
    if (s.length > 60) throw galat_('Nama jurusan maksimal 60 karakter.');
    if (bersih.indexOf(s) < 0) bersih.push(s);
  });
  if (bersih.length > 40) throw galat_('Maksimal 40 jurusan.');
  var dipakai = aktif_('Kelas').map(function (k) { return k.jurusan; }).filter(function (j) { return bersih.indexOf(j) < 0; });
  if (dipakai.length) throw galat_('Jurusan "' + dipakai[0] + '" masih dipakai kelas dan tidak dapat dihapus.');
  simpanSetelan_('daftar_jurusan', JSON.stringify(bersih));
  log_(ctx, 'ubah', 'Pengaturan', '', 'Daftar jurusan');
  return bersih;
}

function logDaftar_(ctx, d) {
  wajibPeran_(ctx, 'log');
  var user = petaId_('Pengguna');
  var mulai = d.mulai && tanggalValid_(String(d.mulai)) ? String(d.mulai) : '';
  var selesai = d.selesai && tanggalValid_(String(d.selesai)) ? String(d.selesai) : '';
  var aksi = String(d.aksi || '');
  var rows = bacaSemua_('Log').filter(function (l) {
    return dalamRentang_(l.waktu.substring(0, 10), mulai, selesai) && (!aksi || l.aksi === aksi);
  });
  return rows.slice(-500).reverse().map(function (l) {
    return { waktu: l.waktu, pengguna: namaPengguna_(user, l.pengguna_id) || '—', aksi: l.aksi, tab: l.tab,
      data_id: l.data_id, keterangan: l.keterangan };
  });
}

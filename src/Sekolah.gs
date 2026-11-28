/**
 * RuangBK (versi lengkap) — F-02 Data Sekolah: profil, tahun ajaran & semester aktif, jurusan,
 * data contoh (muat/hapus), log aktivitas.
 */

function aturanSekolah_() {
  return {
    nama_sekolah: { label: 'Nama sekolah', wajib: true, maks: 120 },
    npsn: { label: 'NPSN', tipe: 'angka', maks: 12 },
    alamat_sekolah: { label: 'Alamat sekolah', maks: 300 },
    kota: { label: 'Kota', maks: 60 },
    kepala_sekolah: { label: 'Kepala sekolah', maks: 100 },
    nip_kepala_sekolah: { label: 'NIP kepala sekolah', maks: 30 },
    nama_guru_bk: { label: 'Nama guru BK', maks: 100 },
    nip_guru_bk: { label: 'NIP guru BK', maks: 30 },
    tahun_ajaran: { label: 'Tahun ajaran aktif', wajib: true, maks: 9 },
    semester: { label: 'Semester aktif', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.semester },
    semester_mulai: { label: 'Semester mulai', wajib: true, tipe: 'tanggal' },
    semester_selesai: { label: 'Semester selesai', wajib: true, tipe: 'tanggal' },
    batas_alpa: { label: 'Batas alpa berulang', tipe: 'angka', maks: 2 }
  };
}

function profilLengkap_() {
  var o = {};
  Object.keys(aturanSekolah_()).forEach(function (k) { o[k] = ambilSetelan_(k, ''); });
  if (!o.batas_alpa) o.batas_alpa = '3';
  return o;
}

function daftarJurusan_() {
  try { return JSON.parse(ambilSetelan_('daftar_jurusan', '[]')) || []; } catch (e) { return []; }
}

function sekolahData_() {
  var props = PropertiesService.getScriptProperties();
  var trigger = false;
  try {
    trigger = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'jalankanCadangan'; });
  } catch (e) { /* tidak tersedia */ }
  return {
    profil: profilLengkap_(),
    jurusan: daftarJurusan_(),
    statistik: { siswa: aktif_('Siswa').length, kelas: aktif_('Kelas').length, guru: aktif_('Guru').length },
    adaContoh: adaDataContoh_(),
    cadanganTerakhir: props.getProperty('CADANGAN_TERAKHIR') || '',
    cadanganMingguan: trigger,
    email: emailPemilik_()
  };
}

function sekolahSimpan_(ctx, d) {
  var v = bersihkan_(d, aturanSekolah_());
  if (!/^\d{4}\/\d{4}$/.test(v.tahun_ajaran)) throw galat_('Format tahun ajaran: 2026/2027.');
  if (v.semester_selesai <= v.semester_mulai) throw galat_('Tanggal selesai semester harus setelah tanggal mulai.');
  if (v.batas_alpa && (Number(v.batas_alpa) < 1 || Number(v.batas_alpa) > 30)) throw galat_('Batas alpa 1–30 hari.');
  Object.keys(v).forEach(function (k) { simpanSetelan_(k, v[k]); });
  log_('ubah', 'Sekolah', '', 'Profil sekolah');
  return true;
}

/** Profil guru BK dari halaman Akun Saya. */
function profilGuruSimpan_(ctx, d) {
  var v = bersihkan_(d, {
    nama_guru_bk: { label: 'Nama guru BK', wajib: true, maks: 100 },
    nip_guru_bk: { label: 'NIP guru BK', maks: 30 }
  });
  simpanSetelan_('nama_guru_bk', v.nama_guru_bk);
  simpanSetelan_('nip_guru_bk', v.nip_guru_bk);
  log_('ubah', 'Sekolah', '', 'Profil guru BK');
  return true;
}

function jurusanSimpan_(ctx, d) {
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
  log_('ubah', 'Sekolah', '', 'Daftar jurusan');
  return bersih;
}

function logDaftar_(ctx, d) {
  var mulai = d.mulai && tanggalValid_(String(d.mulai)) ? String(d.mulai) : '';
  var selesai = d.selesai && tanggalValid_(String(d.selesai)) ? String(d.selesai) : '';
  return bacaSemua_('Log').filter(function (l) { return dalamRentang_(l.waktu.substring(0, 10), mulai, selesai); })
    .slice(-500).reverse().map(function (l) {
      return { waktu: l.waktu, aksi: l.aksi, tab: l.tab, data_id: l.data_id, keterangan: l.keterangan };
    });
}

/* ==================== DATA CONTOH ==================== */

/** Hapus seluruh data contoh dari semua tab; kunci profil yang diisi contoh dikosongkan kembali. */
function contohHapus_() {
  var kunci = [];
  try { kunci = JSON.parse(ambilSetelan_('kunci_contoh', '[]')) || []; } catch (e) { kunci = []; }
  var total = 0;
  Object.keys(SKEMA).forEach(function (tab) {
    if (tab === 'Log') return;
    total += buangBaris_(tab, function (r) { return String(r.contoh).toUpperCase() === 'TRUE'; }).length;
  });
  kunci.forEach(function (k) { simpanSetelan_(k, ''); });
  simpanSetelan_('kunci_contoh', '[]');
  log_('hapus_contoh', '', '', total + ' baris data contoh dihapus');
  return { dihapus: total };
}

function acak_(benih) {
  var x = benih || 7;
  return function () { x = (x * 9301 + 49297) % 233280; return x / 233280; };
}

/** Muat Data Contoh Sekolah: semua baris ditandai contoh = TRUE dan bisa dihapus sekaligus. */
function contohMuat_() {
  if (adaDataContoh_()) throw galat_('Data contoh sudah dimuat. Hapus dulu bila ingin memuat ulang.');
  var h = hariIni_();
  var hr = function (n) { return tambahHari_(h, n); };
  var r = acak_(11);

  // Profil sekolah: hanya kunci yang masih kosong.
  var profil = {
    nama_sekolah: 'SMK SMTI Padang', alamat_sekolah: 'Jl. Contoh Raya No. 1, Padang', kota: 'Padang',
    kepala_sekolah: 'Drs. Kepala Sekolah (contoh)', nama_guru_bk: 'Guru BK (contoh)',
    tahun_ajaran: Number(h.substring(5, 7)) >= 7 ? h.substring(0, 4) + '/' + (Number(h.substring(0, 4)) + 1) : (Number(h.substring(0, 4)) - 1) + '/' + h.substring(0, 4),
    semester: Number(h.substring(5, 7)) >= 7 ? 'Ganjil' : 'Genap',
    semester_mulai: Number(h.substring(5, 7)) >= 7 ? h.substring(0, 4) + '-07-14' : h.substring(0, 4) + '-01-06',
    semester_selesai: Number(h.substring(5, 7)) >= 7 ? h.substring(0, 4) + '-12-19' : h.substring(0, 4) + '-06-20',
    batas_alpa: '3', daftar_jurusan: JSON.stringify(['Kimia Industri', 'Kimia Analisis', 'Teknik Mekatronika'])
  };
  var diisi = [];
  Object.keys(profil).forEach(function (k) {
    var lama = ambilSetelan_(k, '');
    if (!lama || lama === '[]') { simpanSetelan_(k, profil[k]); diisi.push(k); }
  });
  simpanSetelan_('kunci_contoh', JSON.stringify(diisi));

  REQ_.contoh = true;
  var guru = tambahBanyak_('Guru', [
    ['Rahmawati, S.Pd.', 'Kimia', 'Wali Kelas'], ['Budi Santoso, S.T.', 'Teknik Mekatronika', 'Wali Kelas'],
    ['Siti Aisyah, M.Pd.', 'Bahasa Indonesia', 'Wali Kelas'], ['Andi Firmansyah, S.Si.', 'Kimia Analisis', 'Wali Kelas'],
    ['Dewi Lestari, S.Pd.', 'Matematika', 'Wali Kelas'], ['Hendra Gunawan, S.Kom.', 'Informatika', 'Wali Kelas'],
    ['Yulia Putri, S.Pd.', 'Bahasa Inggris', 'Guru Mapel'], ['Ahmad Fauzi, M.Pd.', 'PJOK', 'Wakil Kepala Kesiswaan']
  ].map(function (g, i) { return { nama: g[0] + ' (contoh)', nip: '19800' + (101 + i) + '200501100' + i, mapel: g[1], jabatan: g[2], telepon: '08126' + (100000 + i * 731) }; }));
  var ta = profil.tahun_ajaran && ambilSetelan_('tahun_ajaran', profil.tahun_ajaran);
  var kelas = tambahBanyak_('Kelas', [['X KI 1', 'X', 'Kimia Industri'], ['X KA 1', 'X', 'Kimia Analisis'], ['XI KI 1', 'XI', 'Kimia Industri'],
    ['XI KA 1', 'XI', 'Kimia Analisis'], ['XII KI 1', 'XII', 'Kimia Industri'], ['XII TM 1', 'XII', 'Teknik Mekatronika']]
    .map(function (k, i) { return { nama: k[0], tingkat: k[1], jurusan: k[2], wali_kelas_id: guru[i].id, tahun_ajaran: ta }; }));
  var depan = ['Aditya', 'Bunga', 'Citra', 'Dimas', 'Eka', 'Fajar', 'Gita', 'Hafiz', 'Indah', 'Joko', 'Kirana', 'Lutfi', 'Maya', 'Nanda',
    'Oki', 'Putri', 'Rizky', 'Salsa', 'Taufik', 'Umi', 'Vino', 'Wulan', 'Yoga', 'Zahra', 'Arif', 'Bella', 'Cahya', 'Dina', 'Erlangga',
    'Fitri', 'Galih', 'Hana', 'Ilham', 'Jihan', 'Kevin', 'Laras'];
  var belakang = ['Pratama', 'Lestari', 'Ramadhan', 'Saputra', 'Wulandari', 'Hidayat', 'Permata', 'Nugroho', 'Anggraini'];
  var siswa = tambahBanyak_('Siswa', depan.map(function (n, i) {
    var lk = ['Aditya', 'Dimas', 'Fajar', 'Hafiz', 'Joko', 'Lutfi', 'Oki', 'Rizky', 'Taufik', 'Vino', 'Yoga', 'Arif', 'Erlangga', 'Galih',
      'Ilham', 'Kevin', 'Nanda'].indexOf(n) >= 0;
    var tl = new Date(Date.UTC(2008 + (i % 3), (i * 5) % 12, 1 + (i * 7) % 27)).toISOString().substring(0, 10);
    return { nis: String(24100 + i), nisn: String(30800000 + i * 97), nama: n + ' ' + belakang[i % belakang.length], jenis_kelamin: lk ? 'L' : 'P',
      tempat_lahir: ['Padang', 'Bukittinggi', 'Payakumbuh', 'Solok', 'Pariaman'][i % 5], tanggal_lahir: tl, kelas_id: kelas[i % 6].id,
      alamat: 'Jl. Contoh No. ' + (i + 3) + ', Padang', telepon: '0813' + (2000000 + i * 1371), nama_ayah: 'Ayah ' + n, nama_ibu: 'Ibu ' + n,
      telepon_ortu: '0812' + (6000000 + i * 913), pekerjaan_ortu: ['Wiraswasta', 'PNS', 'Petani', 'Karyawan swasta', 'Pedagang'][i % 5], status: 'aktif' };
  }));
  var diKelas = function (k) { return siswa.filter(function (s) { return s.kelas_id === kelas[k].id; }); };

  // Absensi 10 hari sekolah terakhir untuk 2 kelas; satu siswa alpa berulang.
  var absen = [], hariSekolah = [], t = h;
  while (hariSekolah.length < 10) {
    var w = new Date(t + 'T00:00:00Z').getUTCDay();
    if (w !== 0 && w !== 6) hariSekolah.push(t);
    t = tambahHari_(t, -1);
  }
  [0, 2].forEach(function (k) {
    diKelas(k).forEach(function (s, idx) {
      hariSekolah.forEach(function (tg, j) {
        var st = 'H';
        if (k === 0 && idx === 1 && j % 2 === 0) st = 'A';
        else { var x = r(); if (x < 0.05) st = 'S'; else if (x < 0.08) st = 'I'; else if (x < 0.1) st = 'A'; }
        absen.push({ tanggal: tg, kelas_id: kelas[k].id, siswa_id: s.id, status: st, keterangan: st === 'S' ? 'Surat dokter' : '' });
      });
    });
  });
  tambahBanyak_('Absensi', absen);

  var kasus = tambahBanyak_('Kasus', [
    [diKelas(0)[1], -9, 'pengamatan', 'Rekap absensi', 'belajar', 'Alpa berulang dalam dua minggu', 'sedang', 'ditangani'],
    [diKelas(2)[0], -20, 'wali_kelas', 'Wali kelas', 'sosial', 'Konflik dengan teman sekelas', 'ringan', 'selesai'],
    [diKelas(3)[2], -12, 'orang_tua', 'Orang tua siswa', 'pribadi', 'Kurang percaya diri dan sering menyendiri', 'sedang', 'ditangani'],
    [diKelas(4)[3], -5, 'siswa', 'Siswa sendiri', 'karier', 'Bingung memilih rencana setelah lulus', 'ringan', 'baru'],
    [diKelas(1)[4], -35, 'guru', 'Guru mata pelajaran', 'belajar', 'Nilai menurun di beberapa mapel', 'sedang', 'selesai'],
    [diKelas(5)[2], -2, 'wali_kelas', 'Wali kelas', 'pribadi', 'Sering terlambat masuk sekolah', 'berat', 'baru']
  ].map(function (k, i) {
    return { kode: 'KS-' + hr(k[1]).substring(0, 4) + '-' + ('000' + (i + 1)).slice(-4), siswa_id: k[0].id, tanggal: hr(k[1]), sumber: k[2],
      pelapor: k[3], bidang: k[4], judul: k[5], uraian_singkat: 'Ringkasan administratif (contoh).', tingkat: k[6], status: k[7],
      selesai_pada: k[7] === 'selesai' ? hr(k[1] + 14) : '' };
  }));

  var kelompok = tambahBanyak_('Kelompok', [
    { nama: 'Kelompok Belajar Efektif', topik: 'Manajemen waktu belajar', bidang: 'belajar', tanggal: hr(-6), jam: '10:00',
      tujuan: 'Siswa mampu menyusun jadwal belajar mingguan.', proses: 'Diskusi dan simulasi jadwal (contoh).', hasil: 'Setiap peserta membuat jadwal.', evaluasi: 'Peserta aktif.' },
    { nama: 'Kelompok Rencana Karier', topik: 'Mengenal dunia kerja industri kimia', bidang: 'karier', tanggal: hr(-15), jam: '13:00',
      tujuan: 'Siswa mengenal peluang kerja sesuai jurusan.', proses: 'Studi kasus profesi (contoh).', hasil: 'Peserta menulis rencana karier.', evaluasi: 'Perlu sesi lanjutan.' }
  ]);
  var anggota = [];
  diKelas(4).slice(0, 5).forEach(function (s, i) { anggota.push({ kelompok_id: kelompok[1].id, siswa_id: s.id, kehadiran: i === 4 ? 'izin' : 'hadir' }); });
  diKelas(2).slice(0, 5).forEach(function (s) { anggota.push({ kelompok_id: kelompok[0].id, siswa_id: s.id, kehadiran: 'hadir' }); });
  tambahBanyak_('AnggotaKelompok', anggota);

  var jadwal = tambahBanyak_('Jadwal', [
    { tanggal: hr(1), jam_mulai: '09:00', jam_selesai: '09:45', jenis: 'individual', agenda: 'Konseling lanjutan kehadiran', siswa_id: kasus[0].siswa_id, kasus_id: kasus[0].id, tempat: 'Ruang BK', status: 'terjadwal' },
    { tanggal: hr(2), jam_mulai: '10:00', jam_selesai: '10:45', jenis: 'individual', agenda: 'Konseling karier', siswa_id: kasus[3].siswa_id, kasus_id: kasus[3].id, tempat: 'Ruang BK', status: 'terjadwal' },
    { tanggal: hr(3), jam_mulai: '13:00', jam_selesai: '14:00', jenis: 'kelompok', agenda: 'Sesi lanjutan rencana karier', kelompok_id: kelompok[1].id, tempat: 'Ruang BK', status: 'terjadwal' },
    { tanggal: hr(5), jam_mulai: '07:30', jam_selesai: '08:15', jenis: 'klasikal', agenda: 'Bimbingan klasikal anti-perundungan', kelas_id: kelas[1].id, tempat: 'Kelas X KA 1', status: 'terjadwal' },
    { tanggal: hr(-8), jam_mulai: '09:00', jam_selesai: '09:40', jenis: 'individual', agenda: 'Konseling awal kehadiran', siswa_id: kasus[0].siswa_id, kasus_id: kasus[0].id, tempat: 'Ruang BK', status: 'selesai' },
    { tanggal: hr(-11), jam_mulai: '11:00', jam_selesai: '11:45', jenis: 'individual', agenda: 'Konseling kepercayaan diri', siswa_id: kasus[2].siswa_id, kasus_id: kasus[2].id, tempat: 'Ruang BK', status: 'selesai' }
  ].map(function (j) { return Object.assign({ siswa_id: '', kelompok_id: '', kelas_id: '', kasus_id: '' }, j); }));

  var konseling = tambahBanyak_('Konseling', [
    [kasus[0], jadwal[4].id, -8, 'dari_kasus', 'belajar'], [kasus[2], jadwal[5].id, -11, 'dari_kasus', 'pribadi'],
    [kasus[1], '', -18, 'dari_kasus', 'sosial'], [kasus[4], '', -30, 'dari_kasus', 'belajar'], [kasus[4], '', -23, 'lanjutan', 'belajar']
  ].map(function (k, i) {
    return { kode: 'KI-' + hr(k[2]).substring(0, 4) + '-' + ('000' + (i + 1)).slice(-4), kasus_id: k[0].id, siswa_id: k[0].siswa_id, jadwal_id: k[1],
      tanggal: hr(k[2]), jam_mulai: '09:00', jam_selesai: '09:45', jenis: k[3], bidang: k[4], status: 'selesai' };
  }));
  tambahBanyak_('CatatanKonseling', konseling.map(function (x) {
    return { konseling_id: x.id, latar_belakang: 'Contoh latar belakang.', identifikasi_masalah: 'Contoh identifikasi masalah.',
      proses: 'Contoh proses konseling.', hasil: 'Contoh hasil.', kesepakatan: 'Contoh kesepakatan.', rencana: 'Contoh rencana.' };
  }));

  var template = tambah_('TemplateAsesmen', { nama: 'Angket Kebutuhan Peserta Didik', bidang: 'umum',
    keterangan: 'Contoh angket kebutuhan layanan BK. Hasil adalah informasi bimbingan, bukan diagnosis.' });
  var soal = {
    pribadi: ['Saya sering merasa cemas tanpa sebab yang jelas', 'Saya kurang percaya diri saat tampil di depan kelas', 'Saya sulit mengatur emosi ketika kesal'],
    sosial: ['Saya merasa sulit bergaul dengan teman baru', 'Saya pernah mengalami ejekan dari teman', 'Saya ragu meminta bantuan orang lain'],
    belajar: ['Saya sulit berkonsentrasi saat belajar', 'Saya belum punya jadwal belajar yang teratur', 'Saya sering menunda tugas sekolah'],
    karier: ['Saya belum tahu pekerjaan yang sesuai jurusan saya', 'Saya bingung antara bekerja atau kuliah', 'Saya butuh informasi tentang dunia industri']
  };
  var no = 0, butir = [];
  PILIHAN.bidang.forEach(function (b) { soal[b].forEach(function (p) { no++; butir.push({ template_id: template.id, nomor: String(no), pertanyaan: p, bidang: b, tipe: 'ya_tidak' }); }); });
  butir = tambahBanyak_('ButirAsesmen', butir);
  tambahBanyak_('HasilAsesmen', diKelas(0).concat(diKelas(2)).map(function (s, i) {
    var jawab = {};
    butir.forEach(function (b) { jawab[b.id] = r() < (b.bidang === 'belajar' ? 0.6 : b.bidang === 'karier' ? 0.5 : 0.3) ? 'ya' : 'tidak'; });
    var skor = hitungSkor_(butir, jawab);
    return Object.assign({ template_id: template.id, siswa_id: s.id, tanggal: hr(-25 + (i % 5)), jawaban: JSON.stringify(jawab) }, skor);
  }));

  tambahBanyak_('Jurnal', [
    [-1, '07:30', '08:15', 'Bimbingan Klasikal', 'Bimbingan klasikal kelas X KA 1', 'Materi pengenalan lingkungan sekolah.'],
    [-2, '09:00', '09:45', 'Konseling Individual', 'Konseling individual (lihat sesi)', 'Ringkasan kegiatan konseling; catatan di sesi konseling.'],
    [-3, '10:00', '11:00', 'Konsultasi', 'Konsultasi dengan wali kelas XI KI 1', 'Koordinasi pemantauan kehadiran siswa.'],
    [-4, '13:00', '14:00', 'Administrasi BK', 'Merapikan rekap absensi', 'Rekap mingguan absensi kelas binaan.'],
    [-6, '10:00', '11:00', 'Bimbingan Kelompok', 'Bimbingan kelompok belajar efektif', 'Sesi kelompok manajemen waktu.'],
    [-8, '09:00', '09:40', 'Penanganan Kasus', 'Penanganan kasus alpa berulang', 'Pemanggilan siswa dan koordinasi wali kelas.'],
    [-10, '08:00', '09:30', 'Asesmen Siswa', 'Penyebaran angket kebutuhan', 'Angket kebutuhan peserta didik kelas X dan XI.'],
    [-12, '13:00', '14:30', 'Penyusunan Program', 'Penyusunan program semester', 'Menyusun program layanan dasar dan responsif.']
  ].map(function (j) { return { tanggal: hr(j[0]), jam_mulai: j[1], jam_selesai: j[2], kategori: j[3], judul: j[4], uraian: j[5], hasil: 'Terlaksana (contoh).' }; }));

  tambahBanyak_('Progres', [
    [kasus[0], 'Minggu ke-1', 'belajar', 'menurun'], [kasus[0], 'Minggu ke-2', 'belajar', 'tetap'],
    [kasus[2], 'Minggu ke-1', 'pribadi', 'tetap'], [kasus[2], 'Minggu ke-2', 'pribadi', 'meningkat'],
    [kasus[1], 'Bulan ke-1', 'sosial', 'meningkat'], [kasus[4], 'Bulan ke-1', 'belajar', 'meningkat'],
    [kasus[5], 'Minggu ke-1', 'pribadi', 'menurun']
  ].map(function (p) { return { siswa_id: p[0].siswa_id, periode: p[1], bidang: p[2], kondisi: p[3], catatan: 'Catatan perkembangan (contoh).', kasus_id: p[0].id }; }));

  tambahBanyak_('ModulKlasikal', [
    { kelas_sasaran: kelas[1].id, bidang: 'sosial', topik: 'Stop perundungan di sekolah', tujuan: 'Siswa memahami bentuk dan dampak perundungan.', metode: 'Ceramah interaktif, diskusi', langkah: '1. Pembukaan\n2. Pemaparan\n3. Diskusi kelompok\n4. Refleksi', evaluasi: 'Lembar refleksi siswa.', tanggal_pelaksanaan: hr(5) },
    { kelas_sasaran: kelas[0].id, bidang: 'belajar', topik: 'Gaya belajar dan strategi belajar efektif', tujuan: 'Siswa mengenali gaya belajarnya.', metode: 'Tes gaya belajar, diskusi', langkah: '1. Apersepsi\n2. Tes gaya belajar\n3. Pembahasan', evaluasi: 'Rencana belajar pribadi.', tanggal_pelaksanaan: hr(-20) },
    { kelas_sasaran: kelas[4].id, bidang: 'karier', topik: 'Merancang karier setelah lulus SMK', tujuan: 'Siswa menyusun rencana karier.', metode: 'Presentasi, studi kasus', langkah: '1. Pembukaan\n2. Studi kasus\n3. Penyusunan rencana', evaluasi: 'Lembar rencana karier.', tanggal_pelaksanaan: hr(-40) }
  ].map(function (m) { return Object.assign({ lampiran_id: '', lampiran_nama: '' }, m); }));

  tambahBanyak_('ActionPlan', [
    { kelas_id: kelas[0].id, kebutuhan: 'Kehadiran siswa menurun', tujuan: 'Kehadiran di atas 95%', kegiatan: 'Pemantauan harian dan pemanggilan siswa alpa', waktu: 'November–Desember', penanggung_jawab: 'Guru BK & wali kelas', status: 'berjalan', hasil: '' },
    { kelas_id: kelas[2].id, kebutuhan: 'Kebiasaan belajar belum teratur', tujuan: 'Siswa memiliki jadwal belajar', kegiatan: 'Bimbingan kelompok belajar efektif', waktu: 'November', penanggung_jawab: 'Guru BK', status: 'selesai', hasil: 'Peserta membuat jadwal belajar.' },
    { kelas_id: kelas[4].id, kebutuhan: 'Kesiapan karier kelas XII', tujuan: 'Siswa memiliki rencana setelah lulus', kegiatan: 'Klasikal karier dan konseling individual', waktu: 'Semester ganjil', penanggung_jawab: 'Guru BK', status: 'rencana', hasil: '' }
  ]);
  var program = tambahBanyak_('ProgramSemester', [
    ['pribadi', 'layanan_dasar', 'Klasikal pengenalan diri', 'Kelas X', 'Agustus', 'terlaksana'],
    ['sosial', 'layanan_dasar', 'Klasikal anti-perundungan', 'Kelas X', 'November', 'belum'],
    ['belajar', 'responsif', 'Konseling siswa berprestasi menurun', 'Siswa tertentu', 'September–Desember', 'sebagian'],
    ['karier', 'peminatan', 'Bimbingan kelompok rencana karier', 'Kelas XII', 'Oktober', 'terlaksana'],
    ['belajar', 'layanan_dasar', 'Asesmen kebutuhan peserta didik', 'Kelas X–XI', 'Oktober', 'terlaksana'],
    ['pribadi', 'dukungan_sistem', 'Koordinasi dengan wali kelas', 'Wali kelas', 'Setiap bulan', 'sebagian']
  ].map(function (p) { return { tahun_ajaran: ta, semester: ambilSetelan_('semester', profil.semester), bidang: p[0], jenis_layanan: p[1], kegiatan: p[2], sasaran: p[3], bulan: p[4], status_realisasi: p[5] }; }));
  tambahBanyak_('TindakLanjut', [
    ['kasus', kasus[0], 'Koordinasi dengan orang tua tentang kehadiran', hr(3), 'proses'],
    ['kasus', kasus[5], 'Pemanggilan siswa terkait keterlambatan', hr(-1), 'belum'],
    ['konseling', konseling[1], 'Latihan presentasi di depan teman dekat', hr(7), 'belum'],
    ['kasus', kasus[1], 'Mediasi dengan teman sekelas', hr(-10), 'selesai'],
    ['kelompok', kelompok[1], 'Kunjungan industri bersama BKK', hr(14), 'belum']
  ].map(function (t) {
    return { sumber: t[0], sumber_id: t[1].id, siswa_id: t[1].siswa_id || '', judul: t[2], tenggat: t[3], status: t[4], selesai_pada: t[4] === 'selesai' ? hr(-9) : '' };
  }));
  tambahBanyak_('Evaluasi', [
    { program_id: program[0].id, periode: 'Agustus', indikator: '90% siswa kelas X mengikuti layanan', hasil: 'Tercapai 94%.', kendala: 'Jadwal bertabrakan dengan kegiatan MPLS.', rekomendasi: 'Jadwalkan lebih awal.' },
    { program_id: program[3].id, periode: 'Oktober', indikator: 'Peserta menyusun rencana karier', hasil: '8 dari 10 peserta menyusun rencana.', kendala: 'Informasi industri terbatas.', rekomendasi: 'Undang alumni dan BKK.' }
  ]);
  REQ_.contoh = false;
  log_('muat_contoh', '', '', 'Data contoh sekolah dimuat');
  return { dimuat: true };
}

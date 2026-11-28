/**
 * Skenario uji SIMBA BK (bagian 10 laporan perancangan) dijalankan terhadap kode server asli
 * dengan layanan Google tiruan. Jalankan: node dev/test.js
 */
'use strict';
const { buatLingkungan } = require('./gas-mock');

let lulus = 0, gagal = 0;
const hasil = [];
function uji(kode, nama, fn) {
  try { fn(); lulus++; hasil.push(`  LULUS  ${kode}  ${nama}`); }
  catch (e) { gagal++; hasil.push(`  GAGAL  ${kode}  ${nama}\n         ${e.message}`); }
}
function pastikan(kondisi, pesan) { if (!kondisi) throw new Error(pesan); }

const RAHASIA = 'PENANDA-RAHASIA-7731';
const { ctx, state, sebagai } = buatLingkungan({ pemilik: 'bk.smti@sekolah.sch.id' });

/** Panggil api() seperti google.script.run, sebagai email Google tertentu. */
function sesiGoogle(email) {
  sebagai(email);
  const r = ctx.api(null, 'auth.mulai', {});
  pastikan(r.ok, 'auth.mulai gagal: ' + r.pesan);
  return r.data;
}
function klien(email) {
  const m = sesiGoogle(email);
  pastikan(m.status === 'masuk', `${email} tidak bisa masuk (${m.status})`);
  const token = m.token;
  const f = (aksi, data) => { sebagai(email); return ctx.api(token, aksi, data || {}); };
  f.ok = (aksi, data) => { const r = f(aksi, data); if (!r.ok) throw new Error(`${aksi}: ${r.pesan}`); return r.data; };
  f.token = token;
  f.pengguna = m.pengguna;
  return f;
}
const logBaris = () => ctx.bacaSemua_('Log');

/* ---------- Penyiapan ---------- */
sebagai('bk.smti@sekolah.sch.id');
ctx.siapkanSimba();
const admin = klien('bk.smti@sekolah.sch.id');
admin.ok('jurusan.simpan', { daftar: ['Kimia Industri', 'Kimia Analisis'] });
const ta = admin.ok('ta.simpan', { nama: '2026/2027', semester: 'Ganjil', mulai: '2026-07-13', selesai: '2026-12-19', aktif: true });
const idUser = {};
[['kepala@sekolah.sch.id', 'Dra. Kepala BK', 'kepala_bk'], ['guru.a@sekolah.sch.id', 'Guru A', 'guru_bk'],
 ['guru.b@sekolah.sch.id', 'Guru B', 'guru_bk'], ['wali@sekolah.sch.id', 'Wali Kelas XI', 'wali_kelas']]
  .forEach(([email, nama, peran]) => { idUser[peran === 'guru_bk' ? nama : peran] = admin.ok('pengguna.simpan', { email, nama, peran, aktif: true }).id; });
const kelas = admin.ok('kelas.simpan', { nama: 'XI KI 1', tingkat: 'XI', jurusan: 'Kimia Industri', wali_kelas_id: idUser.wali_kelas, tahun_ajaran_id: ta.id });
const kelas2 = admin.ok('kelas.simpan', { nama: 'XII KA 2', tingkat: 'XII', jurusan: 'Kimia Analisis', tahun_ajaran_id: ta.id });
const s1 = admin.ok('siswa.simpan', { nis: '0012', nisn: '1234567890', nama: 'Andi Saputra', jenis_kelamin: 'L', kelas_id: kelas.id, guru_bk_id: idUser['Guru A'], status: 'aktif' });
const s2 = admin.ok('siswa.simpan', { nis: '0013', nama: 'Bunga Lestari', jenis_kelamin: 'P', kelas_id: kelas.id, guru_bk_id: idUser['Guru A'], status: 'aktif' });
const s3 = admin.ok('siswa.simpan', { nis: '0014', nama: 'Citra Dewi', jenis_kelamin: 'P', kelas_id: kelas2.id, guru_bk_id: idUser['Guru B'], status: 'aktif' });

const kepala = klien('kepala@sekolah.sch.id');
const guruA = klien('guru.a@sekolah.sch.id');
const guruB = klien('guru.b@sekolah.sch.id');
const wali = klien('wali@sekolah.sch.id');

/* ---------- Skenario ---------- */
uji('T-01', 'Login 4 peran masuk ke dashboard sesuai peran', () => {
  [[admin, 'admin'], [kepala, 'kepala_bk'], [guruA, 'guru_bk'], [wali, 'wali_kelas']].forEach(([k, peran]) => {
    pastikan(k.pengguna.peran === peran, 'peran salah');
    pastikan(k.ok('dashboard').peran === peran, 'dashboard bukan milik ' + peran);
  });
  pastikan(logBaris().filter(l => l.aksi === 'login').length >= 4, 'login tidak tercatat di Log');
});

uji('T-02', 'Akun Google tidak terdaftar ditolak', () => {
  const r = sesiGoogle('orang.asing@gmail.com');
  pastikan(r.status === 'ditolak' && !r.token, 'tidak ditolak');
  const x = ctx.api('a'.repeat(64), 'siswa.daftar', {});
  pastikan(!x.ok && x.kode === 'SESI', 'token palsu diterima');
  pastikan(!ctx.api(null, 'dashboard', {}).ok, 'tanpa token diterima');
});

// Data sesi untuk skenario berikutnya
const sesiA = guruA.ok('sesi.simpan', {
  sesi: { siswa_id: s1.id, tanggal: '2026-11-20', jam_mulai: '09:00', jam_selesai: '09:45', jenis: 'panggilan', bidang: 'pribadi', status: 'selesai' },
  catatan: { latar_belakang: RAHASIA + ' latar', identifikasi_masalah: RAHASIA, proses: RAHASIA + ' proses', hasil: 'ok' },
  catatJurnal: true
});

uji('T-03', 'Wali kelas memanggil fungsi sesi lewat konsol → ditolak tanpa data', () => {
  ['sesi.daftar', 'sesi.detail', 'catatan.baca', 'sesi.simpan', 'tl.daftar', 'jurnal.daftar', 'pengaturan.data', 'log.daftar'].forEach(a => {
    const r = wali(a, { id: sesiA.id, sesi_id: sesiA.id, sesi: {} });
    pastikan(!r.ok && !r.data, a + ' tidak ditolak');
  });
  // Hanya fungsi aman yang terbuka untuk google.script.run (tanpa garis bawah)
  const publik = Object.keys(ctx).filter(k => typeof ctx[k] === 'function' && !k.endsWith('_'));
  const boleh = ['doGet', 'api', 'onOpen', 'siapkanSimba', 'menuResetSandi', 'menuCadangan', 'menuJadwalCadangan', 'jalankanCadangan'];
  const lebih = publik.filter(k => boleh.indexOf(k) < 0 && !/^(console|JSON|Math|Object|Array|String|Number|Boolean|RegExp|Error|parseInt|parseFloat|isNaN|Date)$/.test(k));
  pastikan(!lebih.length, 'fungsi publik tak terduga: ' + lebih.join(', '));
  sebagai('wali@sekolah.sch.id');
  let ditolak = false;
  try { ctx.siapkanSimba(); } catch (e) { ditolak = true; }
  pastikan(ditolak, 'siapkanSimba bisa dipanggil non-pemilik');
});

uji('T-04', 'Guru BK A membuka sesi milik Guru BK B → ditolak & tercatat', () => {
  const sesiB = guruB.ok('sesi.simpan', { sesi: { siswa_id: s3.id, tanggal: '2026-11-21', jam_mulai: '10:00', jenis: 'sukarela', bidang: 'belajar', status: 'selesai' },
    catatan: { proses: 'milik B' } });
  const n = logBaris().filter(l => l.aksi === 'akses_ditolak').length;
  const r = guruA('sesi.detail', { id: sesiB.id });
  pastikan(!r.ok, 'sesi B terbuka untuk A');
  pastikan(!guruA('catatan.baca', { sesi_id: sesiB.id }).ok, 'catatan B terbaca A');
  pastikan(logBaris().filter(l => l.aksi === 'akses_ditolak').length >= n + 2, 'penolakan tidak tercatat');
  pastikan(!guruA.ok('sesi.daftar').some(x => x.id === sesiB.id), 'sesi B muncul di daftar A');
  // Guru A tidak bisa membuat sesi untuk siswa binaan B, dan konselor_id dari browser diabaikan
  pastikan(!guruA('sesi.simpan', { sesi: { siswa_id: s3.id, tanggal: '2026-11-22', jam_mulai: '08:00', jenis: 'panggilan', bidang: 'sosial', status: 'selesai' } }).ok, 'sesi untuk siswa bukan binaan');
  const tipu = guruB.ok('sesi.simpan', { sesi: { siswa_id: s3.id, konselor_id: idUser['Guru A'], tanggal: '2026-11-22', jam_mulai: '08:00', jenis: 'panggilan', bidang: 'sosial', status: 'selesai' } });
  pastikan(ctx.cariId_('Sesi', tipu.id).konselor_id === idUser['Guru B'], 'konselor_id dari browser dipakai');
});

uji('T-05', 'Kepala BK membuka sesi tanpa izin → data administratif tampil, catatan tidak', () => {
  const d = kepala.ok('sesi.detail', { id: sesiA.id });
  pastikan(d.sesi.kode && !d.bolehBacaCatatan, 'flag salah');
  pastikan(JSON.stringify(d).indexOf(RAHASIA) < 0, 'isi rahasia ikut terkirim');
  pastikan(!kepala('catatan.baca', { sesi_id: sesiA.id }).ok, 'catatan terbaca tanpa izin');
});

uji('T-06', 'Guru pemilik memberi izin ke Kepala BK → catatan terbaca & tercatat', () => {
  guruA.ok('izin.beri', { sesi_id: sesiA.id, pengguna_id: idUser.kepala_bk, alasan: 'Konsultasi kasus' });
  const c = kepala.ok('catatan.baca', { sesi_id: sesiA.id });
  pastikan(c.proses.indexOf(RAHASIA) === 0, 'catatan tidak terbaca');
  const l = logBaris().filter(x => x.aksi === 'buka_catatan' && x.pengguna_id === idUser.kepala_bk);
  pastikan(l.length === 1 && l[0].keterangan.indexOf(RAHASIA) < 0, 'pembukaan tidak tercatat dengan benar');
  pastikan(logBaris().some(x => x.aksi === 'beri_izin'), 'pemberian izin tidak tercatat');
  // Izin hanya untuk guru BK/kepala BK; tidak untuk wali kelas atau admin
  pastikan(!guruA('izin.beri', { sesi_id: sesiA.id, pengguna_id: idUser.wali_kelas, alasan: 'x' }).ok, 'izin ke wali kelas diterima');
});

uji('T-07', 'Admin mencoba membaca catatan rahasia → ditolak', () => {
  pastikan(!admin('catatan.baca', { sesi_id: sesiA.id }).ok, 'admin membaca catatan');
  pastikan(!admin('sesi.detail', { id: sesiA.id }).ok, 'admin membuka sesi');
  // Admin tidak bisa mengambil alih identitas akun guru BK
  const r = admin('pengguna.simpan', { id: idUser['Guru A'], email: 'bk.smti@sekolah.sch.id', nama: 'Guru A', peran: 'guru_bk', aktif: true });
  pastikan(!r.ok, 'admin mengganti email guru BK');
  const r2 = admin('pengguna.simpan', { id: idUser['Guru A'], email: 'guru.a@sekolah.sch.id', nama: 'Guru A', peran: 'guru_bk', aktif: true, sandi: 'sandibaru123' });
  pastikan(!r2.ok, 'admin mengatur sandi guru BK');
  // Jalur memutar: turunkan peran lalu ganti email → tetap terkunci karena punya data BK
  admin.ok('pengguna.simpan', { id: idUser['Guru A'], email: 'guru.a@sekolah.sch.id', nama: 'Guru A', peran: 'wali_kelas', aktif: true });
  const r3 = admin('pengguna.simpan', { id: idUser['Guru A'], email: 'admin.lain@sekolah.sch.id', nama: 'Guru A', peran: 'wali_kelas', aktif: true });
  admin.ok('pengguna.simpan', { id: idUser['Guru A'], email: 'guru.a@sekolah.sch.id', nama: 'Guru A', peran: 'guru_bk', aktif: true });
  pastikan(!r3.ok, 'jalur memutar penggantian email berhasil');
});

uji('T-08', 'Tambah, ubah, hapus siswa; impor berisi baris salah dilaporkan per baris', () => {
  const s = admin.ok('siswa.simpan', { nis: '0099', nama: 'Siswa Uji', jenis_kelamin: 'L', kelas_id: kelas.id, status: 'aktif' });
  admin.ok('siswa.simpan', { id: s.id, nis: '0099', nama: 'Siswa Uji Diubah', jenis_kelamin: 'L', kelas_id: kelas.id, status: 'aktif' });
  pastikan(ctx.cariId_('Siswa', s.id).nama === 'Siswa Uji Diubah', 'ubah gagal');
  pastikan(ctx.cariId_('Siswa', s.id).nis === '0099', 'NIS kehilangan nol di depan');
  admin.ok('siswa.hapus', { id: s.id });
  pastikan(!ctx.cariId_('Siswa', s.id) && ctx.bacaSemua_('Siswa').some(x => x.id === s.id && x.dihapus === 'TRUE'), 'hapus lunak gagal');
  pastikan(!admin('siswa.simpan', { nis: '0012', nama: 'Duplikat', jenis_kelamin: 'L', kelas_id: kelas.id, status: 'aktif' }).ok, 'NIS ganda diterima');
  pastikan(!guruA('siswa.simpan', { nis: '0100', nama: 'X', jenis_kelamin: 'L', kelas_id: kelas.id, status: 'aktif' }).ok, 'guru BK bisa menambah siswa');
  const teks = 'NIS\tNISN\tNama\tJK\tKelas\n0201\t\tDoni\tL\tXI KI 1\n0202\t\tEka\tX\tXI KI 1\n0203\t\tFani\tP\tKelas Hantu\n0201\t\tGanda\tL\tXI KI 1\n0204\t\t=HYPERLINK("x")\tP\tXII KA 2';
  const cek = admin.ok('siswa.impor', { teks, periksa: true });
  pastikan(cek.valid === 2 && cek.gagal.length === 3, 'hasil periksa salah: ' + JSON.stringify(cek));
  pastikan(cek.gagal.map(g => g.baris).join(',') === '3,4,5', 'nomor baris salah: ' + cek.gagal.map(g => g.baris));
  const imp = admin.ok('siswa.impor', { teks, periksa: false });
  pastikan(imp.disimpan === 2, 'impor tidak menyimpan baris valid');
  const sel = state.utama.getSheetByName('Siswa').data.flat().find(v => String(v).indexOf('HYPERLINK') >= 0);
  pastikan(sel && sel.charAt(0) === "'", 'rumus tidak dinetralkan di sel');
});

uji('T-09', 'Wali kelas mengajukan rujukan → guru BK menerima & membuat sesi → status terlihat pengaju', () => {
  pastikan(!wali('rujukan.ajukan', { siswa_id: s3.id, bidang: 'sosial', urgensi: 'tinggi', alasan: 'x' }).ok, 'rujukan untuk siswa kelas lain diterima');
  const r = wali.ok('rujukan.ajukan', { siswa_id: s2.id, bidang: 'belajar', urgensi: 'tinggi', alasan: 'Sering tidak masuk' });
  pastikan(!guruB('rujukan.tanggapi', { id: r.id, aksi: 'terima' }).ok, 'guru lain memproses rujukan');
  guruA.ok('rujukan.tanggapi', { id: r.id, aksi: 'terima' });
  const sesi = guruA.ok('sesi.simpan', { sesi: { siswa_id: s2.id, rujukan_id: r.id, tanggal: '2026-11-25', jam_mulai: '10:00', jenis: 'rujukan', bidang: 'belajar', status: 'dijadwalkan' } });
  let w = wali.ok('rujukan.daftar').find(x => x.id === r.id);
  pastikan(w.status === 'dijadwalkan' && w.sesi_kode === sesi.kode, 'status rujukan tidak berubah');
  guruA.ok('sesi.simpan', { id: sesi.id, sesi: { siswa_id: s2.id, tanggal: '2026-11-25', jam_mulai: '10:00', jam_selesai: '10:40', jenis: 'rujukan', bidang: 'belajar', status: 'selesai' } });
  w = wali.ok('rujukan.daftar').find(x => x.id === r.id);
  pastikan(w.status === 'selesai', 'rujukan tidak selesai setelah sesi selesai');
  pastikan(JSON.stringify(wali.ok('dashboard')).indexOf('selesai') >= 0, 'dashboard wali tidak memuat status');
});

let tl;
uji('T-10', 'Sesi, catatan, tindak lanjut; tandai selesai → riwayat siswa & dashboard', () => {
  tl = guruA.ok('tl.simpan', { sesi_id: sesiA.id, judul: 'Koordinasi dengan orang tua', tenggat: '2026-11-01' });
  let dash = guruA.ok('dashboard');
  pastikan(dash.stat.tlTertunda === 1 && dash.stat.tlTerlambat === 1, 'TL tertunda/terlambat tidak terhitung');
  pastikan(!guruB('tl.status', { id: tl.id, status: 'selesai' }).ok, 'guru lain mengubah TL');
  guruA.ok('tl.status', { id: tl.id, status: 'selesai', catatan_selesai: 'Orang tua hadir' });
  dash = guruA.ok('dashboard');
  pastikan(dash.stat.tlTertunda === 0, 'TL selesai masih tertunda');
  const prof = guruA.ok('siswa.profil', { id: s1.id });
  pastikan(prof.sesi.some(x => x.id === sesiA.id) && prof.tindakLanjut.some(x => x.id === tl.id && x.status === 'selesai'), 'riwayat siswa tidak lengkap');
  pastikan(admin.ok('siswa.profil', { id: s1.id }).sesi === null, 'admin melihat riwayat sesi');
  pastikan(!guruB('siswa.profil', { id: s1.id }).ok, 'guru B melihat profil siswa A');
});

uji('T-11', 'Jurnal: isi, tautkan sesi, rekap jumlah & durasi benar', () => {
  guruA.ok('jurnal.simpan', { tanggal: '2026-11-20', jam_mulai: '10:00', jam_selesai: '11:30', kategori: 'Bimbingan Klasikal', judul: 'Klasikal karier', uraian: 'Materi karier' });
  guruA.ok('jurnal.simpan', { tanggal: '2026-11-21', jam_mulai: '13:00', jam_selesai: '13:20', kategori: 'Konseling Individual', judul: 'Tindak lanjut', uraian: 'Ringkas', sesi_id: sesiA.id });
  pastikan(!guruB('jurnal.simpan', { tanggal: '2026-11-21', jam_mulai: '13:00', jam_selesai: '13:20', kategori: 'Konsultasi', judul: 'x', uraian: 'x', sesi_id: sesiA.id }).ok, 'guru B menautkan sesi A');
  pastikan(!guruA('jurnal.simpan', { tanggal: '2026-11-21', jam_mulai: '14:00', jam_selesai: '13:00', kategori: 'Konsultasi', judul: 'x', uraian: 'x' }).ok, 'jam terbalik diterima');
  const j = guruA.ok('jurnal.daftar', { mulai: '2026-11-01', selesai: '2026-11-30' });
  // 3 entri: 1 otomatis dari sesi (45 m) + 90 m + 20 m
  pastikan(j.length === 3, 'jumlah jurnal ' + j.length);
  pastikan(j.reduce((a, x) => a + x.durasi, 0) === 155, 'durasi total salah');
  pastikan(j.every(x => JSON.stringify(x).indexOf(RAHASIA) < 0), 'jurnal memuat isi rahasia');
  const jk = kepala.ok('jurnal.daftar', { mulai: '2026-11-01', selesai: '2026-11-30' });
  pastikan(jk.length === 3, 'kepala tidak melihat semua jurnal');
  pastikan(guruB.ok('jurnal.daftar', { mulai: '2026-11-01', selesai: '2026-11-30' }).length === 0, 'guru B melihat jurnal A');
});

const pratinjau = {};
uji('T-12', 'Lima jenis laporan; PDF & Excel; angka sama dengan pratinjau', () => {
  ['konseling', 'jurnal', 'layanan', 'tindak_lanjut', 'rujukan'].forEach(jenis => {
    const f = { jenis, mulai: '2026-11-01', selesai: '2026-11-30' };
    const p = guruA.ok('laporan.pratinjau', f);
    pratinjau[jenis] = p;
    const pdf = guruA.ok('laporan.simpanPdf', f);
    const html = Buffer.from(pdf.base64, 'base64').toString('utf8');
    p.ringkasan.forEach(r => pastikan(html.indexOf('<td>' + String(r.nilai).replace(/&/g, '&amp;') + '</td>') >= 0, `${jenis}: angka ${r.label} tidak ada di PDF`));
    pastikan(/^\d{3}\/BK-SMTI\/[IVX]+\/2026$/.test(pdf.nomor), 'format nomor: ' + pdf.nomor);
    const x = guruA.ok('laporan.excel', Object.assign({ nomor: pdf.nomor }, f));
    pastikan(x.base64 && x.nama.endsWith('.xlsx'), 'excel gagal');
  });
  pastikan(pratinjau.konseling.ringkasan[0].nilai === ctx.aktif_('Sesi').filter(s => s.konselor_id === idUser['Guru A'] && s.tanggal >= '2026-11-01').length, 'jumlah sesi tidak sesuai spreadsheet');
  const kp = kepala.ok('laporan.pratinjau', { jenis: 'konseling', mulai: '2026-11-01', selesai: '2026-11-30' });
  pastikan(kp.ringkasan[0].nilai > pratinjau.konseling.ringkasan[0].nilai, 'kepala tidak melihat semua guru');
  const paksa = guruB.ok('laporan.pratinjau', { jenis: 'konseling', mulai: '2026-11-01', selesai: '2026-11-30', guru_id: idUser['Guru A'] });
  pastikan(paksa.tabel[1].baris.every(b => b[9] === 'Guru B'), 'guru B melihat data guru A lewat filter');
  pastikan(!wali('laporan.pratinjau', { jenis: 'rujukan' }).ok, 'wali membuat laporan');
  pastikan(!admin('laporan.pratinjau', { jenis: 'konseling' }).ok, 'admin membuat laporan konseling');
  pastikan(admin.ok('laporan.pratinjau', { jenis: 'siswa' }).ringkasan[0].nilai >= 3, 'laporan siswa admin gagal');
  const arsip = guruA.ok('laporan.arsip');
  pastikan(arsip.length === 5, 'arsip tidak berisi 5 laporan');
  pastikan(!guruB('laporan.unduh', { id: arsip[0].id }).ok, 'guru lain mengunduh arsip');
  pastikan(guruA.ok('laporan.unduh', { id: arsip[0].id }).base64, 'unduh arsip gagal');
  pastikan(logBaris().filter(l => l.aksi === 'ekspor_pdf').length === 5 && logBaris().some(l => l.aksi === 'ekspor_excel'), 'ekspor tidak tercatat');
});

uji('T-13', 'Teks catatan rahasia tidak muncul di dashboard, daftar, laporan, jurnal, dan log', () => {
  const sumber = {
    dashboardGuru: guruA.ok('dashboard'), dashboardKepala: kepala.ok('dashboard'), dashboardAdmin: admin.ok('dashboard'),
    sesiDaftar: kepala.ok('sesi.daftar'), profil: kepala.ok('siswa.profil', { id: s1.id }), tl: kepala.ok('tl.daftar'),
    jurnal: kepala.ok('jurnal.daftar', { mulai: '2026-11-01', selesai: '2026-11-30' }), laporan: pratinjau,
    laporanKepala: ['konseling', 'jurnal', 'layanan', 'tindak_lanjut', 'rujukan'].map(j => kepala.ok('laporan.pratinjau', { jenis: j, mulai: '2026-11-01', selesai: '2026-11-30' })),
    log: logBaris(),
    notifGuru: guruA.ok('notifikasi'), notifKepala: kepala.ok('notifikasi'), notifWali: wali.ok('notifikasi'), notifAdmin: admin.ok('notifikasi')
  };
  pastikan(sumber.dashboardGuru.aktivitas.length > 0 && sumber.dashboardGuru.tlStatus.selesai === 1, 'aktivitas/progres TL kosong');
  pastikan(!wali('notifikasi').data || wali.ok('notifikasi').item.every(x => x.jenis === 'rujukan'), 'notifikasi wali memuat data lain');
  Object.keys(sumber).forEach(k => pastikan(JSON.stringify(sumber[k]).indexOf(RAHASIA) < 0, 'rahasia bocor di ' + k));
  const pdfSemua = [...state.files.values()].map(f => f.blob.getDataAsString()).join('');
  pastikan(pdfSemua.indexOf(RAHASIA) < 0, 'rahasia bocor di PDF');
});

uji('T-14', 'Penulisan memakai LockService (konkurensi nyata hanya bisa diuji di Apps Script)', () => {
  const sebelum = state.kunciDipakai;
  guruA.ok('jurnal.simpan', { tanggal: '2026-11-22', jam_mulai: '08:00', jam_selesai: '08:30', kategori: 'Administrasi BK', judul: 'Admin', uraian: 'Arsip' });
  guruB.ok('jurnal.simpan', { tanggal: '2026-11-22', jam_mulai: '08:00', jam_selesai: '08:30', kategori: 'Administrasi BK', judul: 'Admin B', uraian: 'Arsip' });
  pastikan(state.kunciDipakai >= sebelum + 2, 'kunci tidak dipakai');
  const ids = ctx.bacaSemua_('Jurnal').map(j => j.id);
  pastikan(new Set(ids).size === ids.length, 'ID ganda');
});

uji('EXTRA', 'Login kata sandi: nonaktif secara bawaan, kunci setelah 5 kali gagal', () => {
  pastikan(!ctx.api(null, 'auth.masuk', { username: 'admin', sandi: 'x' }).ok, 'login sandi aktif tanpa izin');
  admin.ok('profil.simpan', { nama_sekolah: 'SMK SMTI Padang', izinkanLoginSandi: true });
  admin.ok('pengguna.simpan', { id: idUser.wali_kelas, email: 'wali@sekolah.sch.id', username: 'wali11', nama: 'Wali Kelas XI', peran: 'wali_kelas', aktif: true, sandi: 'rahasiaWali1' });
  sebagai('');
  pastikan(ctx.api(null, 'auth.mulai', {}).data.status === 'perlu_login', 'tidak meminta login');
  const ok = ctx.api(null, 'auth.masuk', { username: 'wali11', sandi: 'rahasiaWali1' });
  pastikan(ok.ok && ok.data.pengguna.peran === 'wali_kelas', 'login sandi gagal');
  pastikan(JSON.stringify(ok.data).indexOf('hash') < 0, 'hash sandi terkirim');
  for (let i = 0; i < 5; i++) ctx.api(null, 'auth.masuk', { username: 'wali11', sandi: 'salah' });
  const kunci = ctx.api(null, 'auth.masuk', { username: 'wali11', sandi: 'rahasiaWali1' });
  pastikan(!kunci.ok && /dikunci/.test(kunci.pesan), 'akun tidak dikunci');
  pastikan(ctx.api(ok.data.token, 'auth.keluar', {}).ok && !ctx.api(ok.data.token, 'dashboard', {}).ok, 'token masih berlaku setelah keluar');
});

uji('EXTRA', 'Galat internal tidak membocorkan detail server', () => {
  const r = guruA('sesi.detail', { id: { bukan: 'string' } });
  pastikan(!r.ok && r.pesan.indexOf('stack') < 0, 'galat bocor');
  pastikan(!guruA('aksi.palsu', {}).ok && !guruA('constructor', {}).ok && !guruA('__proto__', {}).ok, 'aksi palsu diterima');
});

console.log('\nSIMBA BK — hasil uji\n' + hasil.join('\n') + `\n\n${lulus} lulus, ${gagal} gagal\n`);
process.exit(gagal ? 1 : 0);

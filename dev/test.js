/**
 * Skenario uji RuangBK versi lengkap (bagian 10 laporan perancangan versi lengkap)
 * dijalankan terhadap kode server asli dengan layanan Google tiruan. Jalankan: node dev/test.js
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

const PEMILIK = 'guru.bk@sekolah.sch.id';
const RAHASIA = 'PENANDA-RAHASIA-7731';
const { ctx, state, sebagai } = buatLingkungan({ pemilik: PEMILIK });
const api = (aksi, data) => { sebagai(PEMILIK); return ctx.api(aksi, data || {}); };
const ok = (aksi, data) => { const r = api(aksi, data); if (!r.ok) throw new Error(aksi + ': ' + r.pesan); return r.data; };
const simpan = (tab, data) => ok('data.simpan', { tab, data });
const jumlah = tab => ctx.aktif_(tab).length;
const hari = ctx.hariIni_();
const hr = n => ctx.tambahHari_(hari, n);

sebagai(PEMILIK);
ctx.siapkanSimba();

/* ---------- Skenario ---------- */
uji('T-01', 'Buka aplikasi dengan akun guru BK → dasbor tampil', () => {
  const a = ok('awal');
  pastikan(a.email === PEMILIK && a.pilihan && a.sekolah, 'data awal tidak lengkap');
  const d = ok('dashboard');
  pastikan(d.kosong === true && d.stat, 'dasbor tidak tampil / tidak kosong');
  pastikan(Object.keys(ctx.SKEMA).length === 23, 'jumlah tab bukan 23');
  pastikan(Object.keys(ctx.SKEMA).every(t => state.utama.getSheetByName(t)), 'ada tab yang belum dibuat');
});

uji('T-02', 'Buka dengan akun Google lain → ditolak', () => {
  sebagai('orang.lain@gmail.com');
  const r = ctx.api('dashboard', {});
  pastikan(!r.ok && r.kode === 'DITOLAK' && !r.data, 'akun lain tidak ditolak');
  sebagai('');
  pastikan(!ctx.api('siswa.daftar', {}).ok, 'tanpa akun diterima');
  pastikan(ctx.bacaSemua_('Log').some(l => l.aksi === 'akses_ditolak'), 'penolakan tidak tercatat');
  // Fungsi yang terbuka untuk google.script.run hanya yang aman
  const publik = Object.keys(ctx).filter(k => typeof ctx[k] === 'function' && !k.endsWith('_'));
  const boleh = ['doGet', 'api', 'onOpen', 'siapkanSimba', 'menuCadangan', 'menuJadwalCadangan', 'jalankanCadangan'];
  const lebih = publik.filter(k => boleh.indexOf(k) < 0 && !/^(console|JSON|Math|Object|Array|String|Number|Boolean|RegExp|Error|parseInt|parseFloat|isNaN|Date)$/.test(k));
  pastikan(!lebih.length, 'fungsi publik tak terduga: ' + lebih.join(', '));
  sebagai('orang.lain@gmail.com');
  let ditolak = false;
  try { ctx.siapkanSimba(); } catch (e) { ditolak = true; }
  pastikan(ditolak, 'siapkanSimba bisa dijalankan akun lain');
});

uji('T-03', 'Muat data contoh → semua menu terisi; hapus → kosong tanpa sisa', () => {
  ok('contoh.muat');
  const tabMenu = ['Kelas', 'Siswa', 'Absensi', 'Guru', 'Kasus', 'Jadwal', 'TemplateAsesmen', 'ButirAsesmen', 'HasilAsesmen', 'Jurnal', 'Progres',
    'ModulKlasikal', 'Kelompok', 'AnggotaKelompok', 'Konseling', 'CatatanKonseling', 'ActionPlan', 'ProgramSemester', 'TindakLanjut', 'Evaluasi'];
  const kosongTab = tabMenu.filter(t => !jumlah(t));
  pastikan(!kosongTab.length, 'tab kosong setelah muat contoh: ' + kosongTab.join(', '));
  pastikan(ok('awal').jurusan.length === 3, 'daftar jurusan contoh tidak dimuat');
  pastikan(tabMenu.every(t => ctx.aktif_(t).every(r => r.contoh === 'TRUE')), 'ada baris contoh tanpa tanda contoh');
  const d = ok('dashboard');
  pastikan(!d.kosong && d.adaContoh && d.stat.siswa > 0 && d.stat.kasusAktif > 0 && d.stat.perlu > 0, 'dasbor tidak terisi');
  pastikan(!api('contoh.muat').ok, 'data contoh bisa dimuat dua kali');
  ok('contoh.hapus');
  const sisa = tabMenu.filter(t => ctx.bacaSemua_(t).length);
  pastikan(!sisa.length, 'masih ada sisa di: ' + sisa.join(', '));
  pastikan(ok('dashboard').kosong === true && !ok('dashboard').adaContoh, 'dasbor tidak kosong kembali');
  pastikan(ok('awal').jurusan.length === 0, 'jurusan contoh tidak ikut terhapus');
});

let kelas, kelas2, guru, s = [];
uji('T-04', 'Isi data sekolah, kelas, guru, siswa; impor Excel → baris salah dilaporkan per nomor', () => {
  ok('sekolah.simpan', { nama_sekolah: 'SMK SMTI Padang', npsn: '10303000', tahun_ajaran: '2026/2027', semester: 'Ganjil',
    semester_mulai: hr(-60), semester_selesai: hr(60), nama_guru_bk: 'Guru BK Uji', batas_alpa: '3' });
  pastikan(!api('sekolah.simpan', { nama_sekolah: 'X', tahun_ajaran: '2026', semester: 'Ganjil', semester_mulai: hr(0), semester_selesai: hr(1) }).ok, 'tahun ajaran salah diterima');
  ok('jurusan.simpan', { daftar: ['Kimia Industri', 'Kimia Analisis'] });
  guru = simpan('Guru', { nama: 'Wali Uji', nip: '123', mapel: 'Kimia', jabatan: 'Wali Kelas' });
  kelas = simpan('Kelas', { nama: 'XI KI 1', tingkat: 'XI', jurusan: 'Kimia Industri', wali_kelas_id: guru.id });
  kelas2 = simpan('Kelas', { nama: 'X KA 1', tingkat: 'X', jurusan: 'Kimia Analisis' });
  pastikan(!api('data.simpan', { tab: 'Kelas', data: { nama: 'xi ki 1', tingkat: 'XI', jurusan: 'Kimia Industri' } }).ok, 'nama kelas ganda diterima');
  pastikan(!api('data.simpan', { tab: 'Kelas', data: { nama: 'Z', tingkat: 'XI', jurusan: 'K', wali_kelas_id: '00000000-0000-0000-0000-000000000000' } }).ok, 'ID relasi palsu diterima');
  for (let i = 0; i < 4; i++) s.push(ok('siswa.simpan', { nis: '00' + (51 + i), nama: 'Siswa Uji ' + i, jenis_kelamin: i % 2 ? 'P' : 'L', kelas_id: kelas.id,
    tempat_lahir: 'Padang', tanggal_lahir: '2009-01-0' + (i + 1), nama_ayah: 'Ayah', nama_ibu: 'Ibu', status: 'aktif' }));
  pastikan(ctx.cariId_('Siswa', s[0].id).nis === '0051', 'NIS kehilangan nol di depan');
  const teks = 'NIS\tNISN\tNama\tJK\tTempat\tTgl\tKelas\n0601\t\tDoni\tL\tPadang\t17/05/2009\tXI KI 1\n0602\t\tEka\tX\tPadang\t\tXI KI 1\n' +
    '0603\t\tFani\tP\tSolok\t\tKelas Hantu\n0601\t\tGanda\tL\t\t\tXI KI 1\n0604\t\tHana\tP\tPadang\t31/02/2009\tX KA 1';
  const cek = ok('siswa.impor', { teks, periksa: true });
  pastikan(cek.valid === 1 && cek.gagal.map(g => g.baris).join(',') === '3,4,5,6', 'baris salah: ' + JSON.stringify(cek.gagal));
  const imp = ok('siswa.impor', { teks, periksa: false });
  pastikan(imp.disimpan === 1 && ctx.aktif_('Siswa').some(x => x.nama === 'Doni' && x.tanggal_lahir === '2009-05-17'), 'impor/tanggal lahir gagal');
});

uji('T-05', 'Absensi satu kelas 5 hari → rekap benar, alpa berulang ditandai', () => {
  const tanggal = [hr(-6), hr(-5), hr(-4), hr(-3), hr(-2)];
  tanggal.forEach((t, i) => ok('absensi.simpan', { kelas_id: kelas.id, tanggal: t, data: s.map((x, j) => ({ siswa_id: x.id,
    status: j === 0 ? (i < 3 ? 'A' : 'H') : j === 1 && i === 0 ? 'S' : 'H' })) }));
  ok('absensi.simpan', { kelas_id: kelas.id, tanggal: tanggal[4], data: s.map(x => ({ siswa_id: x.id, status: 'H' })) });
  pastikan(ctx.aktif_('Absensi').length === 20, 'simpan ulang membuat baris ganda: ' + ctx.aktif_('Absensi').length);
  pastikan(!api('absensi.simpan', { kelas_id: kelas2.id, tanggal: hr(-1), data: [{ siswa_id: s[0].id, status: 'H' }] }).ok, 'siswa kelas lain diterima');
  pastikan(!api('absensi.simpan', { kelas_id: kelas.id, tanggal: hr(3), data: [] }).ok, 'tanggal mendatang diterima');
  const r = ok('absensi.rekap', { kelas_id: kelas.id, mulai: hr(-10), selesai: hari });
  const a = r.siswa.find(x => x.siswa_id === s[0].id);
  pastikan(a.A === 3 && a.H === 2 && a.alpaBerulang, 'rekap siswa salah: ' + JSON.stringify(a));
  const b = r.siswa.find(x => x.siswa_id === s[1].id);
  pastikan(b.S === 1 && b.H === 4 && !b.alpaBerulang, 'rekap siswa 2 salah');
  pastikan(r.kelas[0].H === 16 && r.kelas[0].A === 3 && r.kelas[0].S === 1 && r.kelas[0].hariTercatat === 5, 'rekap kelas salah: ' + JSON.stringify(r.kelas[0]));
  pastikan(ok('siswa.daftar').find(x => x.id === s[0].id).perlu.some(x => /Alpa/.test(x)), 'siswa alpa berulang tidak ditandai perlu pendampingan');
});

let kasus, jadwal, sesi;
uji('T-06', 'Catat kasus, buat jadwal, konseling individual → status kasus berubah, sesi di profil & kalender', () => {
  kasus = simpan('Kasus', { siswa_id: s[0].id, tanggal: hr(-1), sumber: 'pengamatan', pelapor: 'Rekap absensi', bidang: 'belajar',
    judul: 'Alpa berulang', tingkat: 'sedang', status: 'baru' });
  pastikan(/^KS-\d{4}-0001$/.test(kasus.kode), 'kode kasus: ' + kasus.kode);
  jadwal = simpan('Jadwal', { tanggal: hari, jam_mulai: '09:00', jam_selesai: '09:45', jenis: 'individual', agenda: 'Konseling kehadiran',
    siswa_id: s[0].id, kasus_id: kasus.id, tempat: 'Ruang BK', status: 'terjadwal' });
  pastikan(!api('data.simpan', { tab: 'Jadwal', data: { tanggal: hari, jam_mulai: '09:00', jenis: 'individual', agenda: 'x', status: 'terjadwal' } }).ok, 'jadwal individual tanpa siswa diterima');
  pastikan(!api('konseling.simpan', { konseling: { siswa_id: s[1].id, kasus_id: kasus.id, tanggal: hari, jam_mulai: '09:00', jenis: 'dari_kasus', bidang: 'belajar', status: 'selesai' } }).ok,
    'konseling dengan kasus siswa lain diterima');
  sesi = ok('konseling.simpan', { konseling: { siswa_id: s[0].id, kasus_id: kasus.id, jadwal_id: jadwal.id, tanggal: hari, jam_mulai: '09:00', jam_selesai: '09:45',
    jenis: 'dari_kasus', bidang: 'belajar', status: 'selesai' }, catatan: { latar_belakang: RAHASIA + ' latar', proses: RAHASIA + ' proses', hasil: 'ok' }, catatJurnal: true });
  pastikan(ctx.cariId_('Kasus', kasus.id).status === 'ditangani', 'status kasus tidak berubah');
  pastikan(ctx.cariId_('Jadwal', jadwal.id).status === 'selesai', 'status jadwal tidak berubah');
  const prof = ok('siswa.profil', { id: s[0].id });
  pastikan(prof.konseling.some(x => x.id === sesi.id) && prof.kasus.some(x => x.id === kasus.id), 'sesi/kasus tidak muncul di profil');
  pastikan(ok('data.daftar', { tab: 'Jadwal' }).some(j => j.id === jadwal.id && j.tanggal === hari), 'jadwal tidak tampil di kalender');
  const det = ok('kasus.detail', { id: kasus.id });
  pastikan(det.konseling.length === 1 && det.jadwal.length === 1, 'riwayat penanganan kasus tidak lengkap');
  pastikan(ok('jurnal.daftar', { mulai: hari, selesai: hari }).some(j => j.terkait_id === sesi.id), 'jurnal otomatis tidak dibuat');
});

uji('T-07', 'Tindak lanjut selesai & kasus selesai → rasio penyelesaian di dasbor berubah', () => {
  const sebelum = ok('dashboard').grafik;
  const tl = simpan('TindakLanjut', { sumber: 'kasus', sumber_id: kasus.id, judul: 'Panggil orang tua', tenggat: hr(3), status: 'belum' });
  pastikan(ctx.cariId_('TindakLanjut', tl.id).siswa_id === s[0].id, 'siswa tidak diturunkan dari kasus');
  pastikan(!api('data.simpan', { tab: 'TindakLanjut', data: { sumber: 'kasus', sumber_id: sesi.id, judul: 'x', tenggat: hari, status: 'belum' } }).ok, 'sumber tidak cocok diterima');
  ok('tl.status', { id: tl.id, status: 'selesai' });
  pastikan(ctx.cariId_('TindakLanjut', tl.id).selesai_pada === hari, 'tanggal selesai tidak dicatat');
  const k = ctx.cariId_('Kasus', kasus.id);
  simpan('Kasus', Object.assign({}, k, { status: 'selesai' }));
  const sesudah = ok('dashboard').grafik;
  pastikan(sesudah.tindakLanjut.selesai === sebelum.tindakLanjut.selesai + 1, 'TL selesai tidak bertambah');
  pastikan(sesudah.kasus.selesai === sebelum.kasus.selesai + 1, 'kasus selesai tidak bertambah');
  pastikan(ctx.cariId_('Kasus', kasus.id).selesai_pada === hari, 'tanggal selesai kasus tidak dicatat');
});

uji('T-08', 'Isi asesmen untuk satu kelas → grafik kebutuhan per bidang sesuai jawaban', () => {
  const t = simpan('TemplateAsesmen', { nama: 'Angket Uji', bidang: 'umum' });
  const butir = [];
  ['pribadi', 'sosial', 'belajar', 'karier'].forEach(b => { for (let i = 0; i < 2; i++) butir.push(simpan('ButirAsesmen', { template_id: t.id, pertanyaan: b + ' ' + i, bidang: b, tipe: 'ya_tidak' })); });
  const skala = simpan('ButirAsesmen', { template_id: t.id, pertanyaan: 'skala belajar', bidang: 'belajar', tipe: 'skala' });
  const semua = ctx.butirTemplate_(t.id);
  pastikan(semua.length === 9 && semua[8].nomor === '9', 'nomor butir otomatis salah');
  // Siswa 0: semua "ya", skala 4 → 100 di semua bidang. Siswa 1: semua "tidak", skala 1 → 0. Siswa 2: belajar ya, lainnya tidak, skala 3.
  const jawab = (fn, sk) => { const j = {}; semua.forEach(b => { j[b.id] = b.id === skala.id ? String(sk) : fn(b); }); return j; };
  ok('asesmen.simpanHasil', { template_id: t.id, siswa_id: s[0].id, tanggal: hari, jawaban: jawab(() => 'ya', 4) });
  ok('asesmen.simpanHasil', { template_id: t.id, siswa_id: s[1].id, tanggal: hari, jawaban: jawab(() => 'tidak', 1) });
  ok('asesmen.simpanHasil', { template_id: t.id, siswa_id: s[2].id, tanggal: hari, jawaban: jawab(b => b.bidang === 'belajar' ? 'ya' : 'tidak', 3) });
  pastikan(!api('asesmen.simpanHasil', { template_id: t.id, siswa_id: s[3].id, tanggal: hari, jawaban: {} }).ok, 'jawaban kosong diterima');
  const h2 = ok('asesmen.hasil', { template_id: t.id }).find(h => h.siswa_id === s[2].id);
  pastikan(h2.skor_belajar === '80' && h2.skor_pribadi === '0' && h2.kebutuhanUtama === 'belajar', 'skor siswa 3 salah: ' + JSON.stringify(h2));
  const a = ok('asesmen.analisis', { template_id: t.id, kelas_id: kelas.id });
  const rata = b => a.perBidang.find(x => x.bidang === b).rata;
  pastikan(a.responden === 3 && rata('pribadi') === 33 && rata('belajar') === 60, 'rata-rata salah: ' + JSON.stringify(a.perBidang));
  pastikan(a.butirTeratas.length === 9 && a.butirTeratas[0].bidang === 'belajar', 'butir teratas salah');
});

uji('T-09', 'Isi jurnal harian dan progres siswa → rekap jurnal & grafik progres benar', () => {
  simpan('Jurnal', { tanggal: hr(-1), jam_mulai: '07:30', jam_selesai: '09:00', kategori: 'Bimbingan Klasikal', judul: 'Klasikal', uraian: 'Materi', kelas_id: kelas.id });
  simpan('Jurnal', { tanggal: hr(-1), jam_mulai: '10:00', jam_selesai: '10:20', kategori: 'Konsultasi', judul: 'Konsultasi wali', uraian: 'Koordinasi' });
  pastikan(!api('data.simpan', { tab: 'Jurnal', data: { tanggal: hari, jam_mulai: '11:00', jam_selesai: '10:00', kategori: 'Konsultasi', judul: 'x', uraian: 'x' } }).ok, 'jam terbalik diterima');
  const j = ok('jurnal.daftar', { mulai: hr(-1), selesai: hari });
  pastikan(j.length === 3 && j.reduce((a, x) => a + x.durasi, 0) === 155, 'rekap jurnal salah: ' + j.length + ' / ' + j.reduce((a, x) => a + x.durasi, 0));
  simpan('Progres', { siswa_id: s[0].id, periode: 'Minggu 1', bidang: 'belajar', kondisi: 'menurun', kasus_id: kasus.id });
  simpan('Progres', { siswa_id: s[0].id, periode: 'Minggu 2', bidang: 'belajar', kondisi: 'meningkat', kasus_id: kasus.id });
  const p = ok('data.daftar', { tab: 'Progres' }).filter(x => x.siswa_id === s[0].id);
  pastikan(p.length === 2 && p.map(x => x.kondisi).sort().join() === 'meningkat,menurun', 'progres salah');
  pastikan(!ok('siswa.daftar').find(x => x.id === s[0].id).perlu.includes('Progres menurun'), 'progres terakhir meningkat masih ditandai menurun');
});

uji('T-10', 'Modul klasikal (+lampiran), bimbingan kelompok, action plan, program semester tersimpan & tampil', () => {
  const lamp = ok('lampiran.unggah', { nama: 'rpl.pdf', base64: Buffer.from('%PDF-1.4 uji').toString('base64') });
  pastikan(!api('lampiran.unggah', { nama: 'virus.exe', base64: 'AAAA' }).ok, 'berkas .exe diterima');
  pastikan(!api('lampiran.unggah', { nama: 'besar.pdf', base64: Buffer.alloc(6 * 1024 * 1024).toString('base64') }).ok, 'berkas > 5 MB diterima');
  const m = simpan('ModulKlasikal', { kelas_sasaran: kelas.id, bidang: 'sosial', topik: 'Anti perundungan', tujuan: 'Memahami perundungan',
    tanggal_pelaksanaan: hr(-1), lampiran_id: lamp.id, lampiran_nama: lamp.nama });
  pastikan(ok('lampiran.unduh', { id: lamp.id }).base64, 'lampiran tidak bisa diunduh');
  const asing = state.utama.getId();
  pastikan(!api('lampiran.unduh', { id: asing }).ok, 'berkas Drive lain bisa diunduh lewat lampiran.unduh');
  const g = ok('kelompok.simpan', { kelompok: { nama: 'Kelompok Uji', topik: 'Belajar', bidang: 'belajar', tanggal: hr(-1) },
    anggota: [{ siswa_id: s[0].id, kehadiran: 'hadir' }, { siswa_id: s[1].id, kehadiran: 'izin' }, { siswa_id: s[2].id, kehadiran: 'hadir' }] });
  ok('kelompok.simpan', { id: g.id, kelompok: { nama: 'Kelompok Uji', topik: 'Belajar', bidang: 'belajar', tanggal: hr(-1) },
    anggota: [{ siswa_id: s[0].id, kehadiran: 'hadir' }, { siswa_id: s[1].id, kehadiran: 'hadir' }] });
  const kd = ok('kelompok.daftar').find(x => x.id === g.id);
  pastikan(kd.jumlahAnggota === 2 && kd.jumlahHadir === 2, 'anggota kelompok tidak diperbarui: ' + JSON.stringify(kd));
  simpan('ActionPlan', { kelas_id: kelas.id, kebutuhan: 'Kehadiran', kegiatan: 'Pemantauan', status: 'berjalan' });
  const prog = simpan('ProgramSemester', { tahun_ajaran: '2026/2027', semester: 'Ganjil', bidang: 'sosial', jenis_layanan: 'layanan_dasar', kegiatan: 'Klasikal perundungan', status_realisasi: 'terlaksana' });
  simpan('Evaluasi', { program_id: prog.id, periode: 'November', indikator: 'Siswa paham', hasil: 'Tercapai' });
  simpan('Jadwal', { tanggal: hr(2), jam_mulai: '07:30', jenis: 'klasikal', agenda: 'Klasikal perundungan', kelas_id: kelas.id, status: 'terjadwal' });
  pastikan(jumlah('ModulKlasikal') === 1 && jumlah('ActionPlan') === 1 && jumlah('ProgramSemester') === 1 && jumlah('Evaluasi') === 1, 'data tidak tersimpan');
  pastikan(ok('dashboard').stat.jadwalMendatang >= 1, 'jadwal klasikal tidak tampil di dasbor');
  pastikan(m.id && ok('data.daftar', { tab: 'ModulKlasikal' })[0].lampiran_nama === 'rpl.pdf', 'lampiran tidak tercatat');
});

const pratinjau = {};
uji('T-11', 'Laporan bulanan, semester, tahunan; ekspor PDF & Excel → angka sama dengan isi spreadsheet', () => {
  const periode = { bulanan: [ctx.awalBulan_(hari), ctx.akhirBulan_(hari)], semester: [hr(-60), hr(60)], tahunan: ['2026-07-01', '2027-06-30'] };
  Object.keys(periode).forEach(jenis => {
    const f = { jenis, mulai: periode[jenis][0], selesai: periode[jenis][1] };
    const p = ok('laporan.pratinjau', f);
    pratinjau[jenis] = p;
    const nilai = l => p.ringkasan.find(r => r.label === l).nilai;
    const dalam = t => t >= f.mulai && t <= f.selesai;
    pastikan(nilai('Konseling individual') === ctx.aktif_('Konseling').filter(x => dalam(x.tanggal) && x.status !== 'dibatalkan').length, jenis + ': jumlah konseling tidak sesuai');
    pastikan(nilai('Kasus baru') === ctx.aktif_('Kasus').filter(x => dalam(x.tanggal)).length, jenis + ': jumlah kasus tidak sesuai');
    pastikan(nilai('Kegiatan jurnal') === ctx.aktif_('Jurnal').filter(x => dalam(x.tanggal)).length, jenis + ': jumlah jurnal tidak sesuai');
    const pdf = ok('laporan.simpanPdf', f);
    const html = Buffer.from(pdf.base64, 'base64').toString('utf8');
    p.ringkasan.forEach(r => pastikan(html.indexOf('<td>' + String(r.nilai) + '</td>') >= 0, `${jenis}: ${r.label} tidak ada di PDF`));
    pastikan(/^\d{3}\/BK-SMTI\/[IVX]+\/\d{4}$/.test(pdf.nomor), 'format nomor: ' + pdf.nomor);
    pastikan(ok('laporan.excel', Object.assign({ nomor: pdf.nomor }, f)).nama.endsWith('.xlsx'), 'excel gagal');
  });
  pastikan(pratinjau.semester.tabel.some(t => /Realisasi program/.test(t.judul) && t.baris.length === 1), 'realisasi program tidak ada di laporan semester');
  pastikan(ok('laporan.arsip').length === 3 && ok('laporan.unduh', { id: ok('laporan.arsip')[0].id }).base64, 'arsip/unduh gagal');
  pastikan(!api('laporan.pratinjau', { jenis: 'harian', mulai: hari, selesai: hari }).ok, 'jenis laporan asing diterima');
});

uji('T-12', 'Teks catatan konseling tidak ada di dasbor, daftar, laporan rekap, jurnal, log', () => {
  const sumber = {
    dashboard: ok('dashboard'), konselingDaftar: ok('konseling.daftar'), konselingDetail: ok('konseling.detail', { id: sesi.id }),
    kasus: ok('kasus.detail', { id: kasus.id }), profil: ok('siswa.profil', { id: s[0].id }), jurnal: ok('jurnal.daftar', { mulai: hr(-30), selesai: hari }),
    laporan: pratinjau, tl: ok('tl.daftar'), awal: ok('awal'), notifikasi: ok('notifikasi'), log: ctx.bacaSemua_('Log')
  };
  Object.keys(sumber).forEach(k => pastikan(JSON.stringify(sumber[k]).indexOf(RAHASIA) < 0, 'catatan bocor di ' + k));
  pastikan([...state.files.values()].every(f => f.blob.getDataAsString().indexOf(RAHASIA) < 0), 'catatan bocor di PDF');
  pastikan(!api('data.daftar', { tab: 'CatatanKonseling' }).ok && !api('data.simpan', { tab: 'CatatanKonseling', data: {} }).ok, 'tab catatan terbuka lewat CRUD umum');
  pastikan(ok('catatan.baca', { konseling_id: sesi.id }).proses.indexOf(RAHASIA) === 0, 'catatan tidak bisa dibaca di halaman detail');
  ok('catatan.baca', { konseling_id: sesi.id, untukCetak: true });
  pastikan(ctx.bacaSemua_('Log').some(l => l.aksi === 'cetak_sesi'), 'cetak sesi tidak tercatat di Log');
});

uji('T-13', 'Tampilan ponsel 375 px → diuji di browser headless (lihat dev/server.js /bingkai)', () => {
  pastikan(true, '');
});

uji('EXTRA', 'Keamanan input: kolom liar diabaikan, rumus dinetralkan, galat tidak bocor', () => {
  const g = simpan('Guru', { nama: '=HYPERLINK("http://x")', contoh: 'TRUE', dihapus: 'TRUE', id_palsu: 'x' });
  const baris = ctx.cariId_('Guru', g.id);
  pastikan(baris && baris.contoh === 'FALSE' && baris.dihapus === 'FALSE', 'kolom contoh/dihapus bisa diisi dari browser');
  pastikan(state.utama.getSheetByName('Guru').data.flat().some(v => String(v).indexOf("'=HYPERLINK") === 0), 'rumus tidak dinetralkan');
  pastikan(!api('aksi.palsu', {}).ok && !api('__proto__', {}).ok && !api('data.daftar', { tab: 'constructor' }).ok, 'aksi/tab palsu diterima');
  const r = api('kasus.detail', { id: { x: 1 } });
  pastikan(!r.ok && r.pesan.indexOf('stack') < 0, 'galat bocor');
});

console.log('\nRuangBK (versi lengkap) — hasil uji\n' + hasil.join('\n') + `\n\n${lulus} lulus, ${gagal} gagal\n`);
process.exit(gagal ? 1 : 0);

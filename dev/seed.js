/**
 * Data contoh SIMBA BK — hanya untuk pratinjau lokal dan demo online. Tidak pernah masuk ke versi produksi.
 * Dipakai oleh dev/server.js (Node) dan versi demo di browser (docs/index.html).
 * @param ctx  objek berisi fungsi server: api, siapkanSimba, cariId_
 * @param sebagai  fungsi untuk mengganti email Google aktif
 */
function isiDataContoh(ctx, sebagai) {
  function ok(r) { if (!r.ok) throw new Error(r.pesan); return r.data; }
  function klien(email) {
    sebagai(email);
    const t = ok(ctx.api(null, 'auth.mulai', {})).token;
    return (aksi, data) => { sebagai(email); return ok(ctx.api(t, aksi, data || {})); };
  }

  sebagai('bk.smti@sekolah.sch.id');
  ctx.siapkanSimba();
  const admin = klien('bk.smti@sekolah.sch.id');
  admin('profil.simpan', { nama_sekolah: 'SMK SMTI Padang', alamat_sekolah: 'Jl. Contoh No. 1, Padang', kota: 'Padang', kepala_sekolah: 'Kepala Sekolah (contoh)' });
  admin('jurusan.simpan', { daftar: ['Kimia Industri', 'Kimia Analisis', 'Teknik Mekatronika'] });
  const ta = admin('ta.simpan', { nama: '2026/2027', semester: 'Ganjil', mulai: '2026-07-13', selesai: '2026-12-19', aktif: true });
  const u = {};
  [['kepala@sekolah.sch.id', 'Kepala BK (contoh)', 'kepala_bk'], ['guru.a@sekolah.sch.id', 'Guru BK Satu', 'guru_bk'],
   ['guru.b@sekolah.sch.id', 'Guru BK Dua', 'guru_bk'], ['wali@sekolah.sch.id', 'Wali Kelas Contoh', 'wali_kelas']]
    .forEach(([email, nama, peran]) => { u[email] = admin('pengguna.simpan', { email, nama, peran, aktif: true }).id; });
  const kelas = ['X KI 1', 'XI KI 1', 'XI KA 2', 'XII TM 1'].map((n, i) => admin('kelas.simpan', {
    nama: n, tingkat: n.split(' ')[0], jurusan: ['Kimia Industri', 'Kimia Industri', 'Kimia Analisis', 'Teknik Mekatronika'][i],
    wali_kelas_id: i === 1 ? u['wali@sekolah.sch.id'] : '', tahun_ajaran_id: ta.id
  }));
  const namaDepan = ['Siswa A', 'Siswa B', 'Siswa C', 'Siswa D', 'Siswa E', 'Siswa F', 'Siswa G', 'Siswa H', 'Siswa I', 'Siswa J', 'Siswa K', 'Siswa L'];
  const siswa = namaDepan.map((n, i) => admin('siswa.simpan', {
    nis: String(2400 + i).padStart(5, '0'), nisn: String(9000000000 + i), nama: n + ' (contoh)', jenis_kelamin: i % 2 ? 'P' : 'L',
    kelas_id: kelas[i % 4].id, guru_bk_id: i % 3 === 2 ? u['guru.b@sekolah.sch.id'] : u['guru.a@sekolah.sch.id'], status: 'aktif',
    nama_ortu: 'Orang tua ' + n, telepon_ortu: '08123' + (400000 + i)
  }));
  const guru = klien('guru.a@sekolah.sch.id');
  const binaan = siswa.filter((s, i) => i % 3 !== 2);
  const bidang = ['pribadi', 'sosial', 'belajar', 'karier'];
  const tanggal = ['2026-06-15', '2026-07-20', '2026-08-11', '2026-08-25', '2026-09-08', '2026-09-22', '2026-10-06', '2026-10-13', '2026-10-27',
    '2026-11-03', '2026-11-10', '2026-11-17', '2026-11-24', '2026-11-26'];
  const sesi = tanggal.map((t, i) => guru('sesi.simpan', {
    sesi: { siswa_id: binaan[i % binaan.length].id, tanggal: t, jam_mulai: '09:00', jam_selesai: '09:45', jenis: i % 4 ? 'panggilan' : 'sukarela',
      bidang: bidang[i % 4], status: 'selesai', jadwal_berikutnya: i === 13 ? '2026-12-03' : '' },
    catatan: { latar_belakang: 'Contoh catatan.', proses: 'Contoh proses konseling.', hasil: 'Contoh hasil.' }, catatJurnal: true
  }));
  guru('sesi.simpan', { sesi: { siswa_id: binaan[2].id, tanggal: '2026-12-01', jam_mulai: '10:00', jenis: 'lanjutan', bidang: 'belajar', status: 'dijadwalkan' } });
  guru('tl.simpan', { sesi_id: sesi[12].id, judul: 'Koordinasi dengan wali kelas tentang kehadiran', tenggat: '2026-12-05' });
  guru('tl.simpan', { sesi_id: sesi[10].id, judul: 'Hubungi orang tua untuk pertemuan', tenggat: '2026-11-20' });
  guru('jurnal.simpan', { tanggal: '2026-11-26', jam_mulai: '07:30', jam_selesai: '09:00', kategori: 'Bimbingan Klasikal', judul: 'Bimbingan klasikal: perencanaan karier', uraian: 'Materi pengenalan dunia kerja industri kimia untuk kelas XII.', hasil: 'Siswa mengisi lembar minat karier.' });
  guru('jurnal.simpan', { tanggal: '2026-11-25', jam_mulai: '13:00', jam_selesai: '14:00', kategori: 'Administrasi BK', judul: 'Rekap kehadiran layanan', uraian: 'Merapikan arsip layanan bulan November.' });
  const wali = klien('wali@sekolah.sch.id');
  const sk = siswa.filter(s => s.id && ctx.cariId_('Siswa', s.id).kelas_id === kelas[1].id);
  wali('rujukan.ajukan', { siswa_id: sk[0].id, bidang: 'belajar', urgensi: 'tinggi', alasan: 'Contoh: sering terlambat dan tidak mengumpulkan tugas dua minggu terakhir.' });
  wali('rujukan.ajukan', { siswa_id: sk[1].id, bidang: 'sosial', urgensi: 'sedang', alasan: 'Contoh: tampak menarik diri dari teman sekelas.' });
}

if (typeof module !== 'undefined') module.exports = { isiDataContoh };

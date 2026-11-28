/**
 * Data contoh SIMBA BK (versi lengkap) — untuk pratinjau lokal dan demo online.
 * Memakai fitur "Muat Data Contoh Sekolah" milik aplikasi sendiri, jadi semua baris bertanda contoh
 * dan bisa dihapus sekaligus dari menu Data Sekolah.
 */
var PEMILIK_CONTOH = 'guru.bk@sekolah.sch.id';

function isiDataContoh(ctx, sebagai) {
  sebagai(PEMILIK_CONTOH);
  ctx.siapkanSimba();
  ctx.api('sekolah.simpan', { nama_sekolah: 'SMK SMTI Padang', alamat_sekolah: 'Jl. Contoh No. 1, Padang', kota: 'Padang',
    nama_guru_bk: 'Guru BK (contoh)', tahun_ajaran: '2026/2027', semester: 'Ganjil', semester_mulai: '2026-07-13', semester_selesai: '2026-12-19', batas_alpa: '3' });
  var r = ctx.api('contoh.muat', {});
  if (!r.ok) throw new Error(r.pesan);
}

if (typeof module !== 'undefined') module.exports = { isiDataContoh, PEMILIK_CONTOH };

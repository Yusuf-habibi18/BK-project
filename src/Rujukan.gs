/**
 * SIMBA BK — F-04 Rujukan (wali kelas → guru BK).
 */

function ringkasRujukan_(r) {
  var siswa = petaId_('Siswa')[r.siswa_id] || {};
  var kelas = petaId_('Kelas')[siswa.kelas_id] || {};
  var user = petaId_('Pengguna');
  var sesi = r.sesi_id ? (petaId_('Sesi')[r.sesi_id] || {}) : {};
  return {
    id: r.id, tanggal: r.tanggal, siswa_id: r.siswa_id, siswa: siswa.nama || '', nis: siswa.nis || '',
    kelas: kelas.nama || '', pengaju_id: r.pengaju_id, pengaju: namaPengguna_(user, r.pengaju_id),
    bidang: r.bidang, alasan: r.alasan, urgensi: r.urgensi, status: r.status, guru_bk_id: r.guru_bk_id,
    guru_bk: namaPengguna_(user, r.guru_bk_id), sesi_id: sesi.dihapus === 'TRUE' ? '' : r.sesi_id,
    sesi_kode: sesi.dihapus === 'TRUE' ? '' : (sesi.kode || ''), tanggapan: r.tanggapan
  };
}

function rujukanDaftar_(ctx) {
  wajibPeran_(ctx, 'rujukan.lihat');
  return aktif_('Rujukan').filter(function (r) {
    if (ctx.peran === 'kepala_bk') return true;
    if (ctx.peran === 'guru_bk') return r.guru_bk_id === ctx.id;
    return r.pengaju_id === ctx.id;
  }).map(ringkasRujukan_).sort(function (a, b) {
    return (b.tanggal + b.id).localeCompare(a.tanggal + a.id);
  });
}

function rujukanAjukan_(ctx, d) {
  wajibPeran_(ctx, 'rujukan.ajukan');
  var v = bersihkan_(d, {
    siswa_id: { label: 'Siswa', wajib: true, tipe: 'id' },
    bidang: { label: 'Bidang', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.bidang },
    urgensi: { label: 'Urgensi', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.urgensi },
    alasan: { label: 'Alasan rujukan', wajib: true, tipe: 'panjang', maks: 2000 }
  });
  var s = wajibAda_('Siswa', v.siswa_id, 'Siswa');
  if (!bolehLihatSiswa_(ctx, s)) tolak_(ctx, 'Siswa', s.id, 'Rujukan untuk siswa di luar kelasnya');
  if (!s.guru_bk_id) throw galat_('Siswa ini belum memiliki guru BK. Hubungi admin untuk menetapkan guru BK.');
  var r = tambah_('Rujukan', {
    siswa_id: s.id, pengaju_id: ctx.id, tanggal: hariIni_(), bidang: v.bidang, alasan: v.alasan,
    urgensi: v.urgensi, status: 'diajukan', guru_bk_id: s.guru_bk_id, sesi_id: '', tanggapan: ''
  });
  log_(ctx, 'ajukan_rujukan', 'Rujukan', r.id, 'Urgensi ' + v.urgensi);
  return { id: r.id };
}

/** Guru BK menerima atau menolak. Penjadwalan dilakukan lewat sesi.simpan dengan rujukan_id. */
function rujukanTanggapi_(ctx, d) {
  wajibPeran_(ctx, 'rujukan.proses');
  var r = wajibAda_('Rujukan', d.id, 'Rujukan');
  wajibPemilik_(ctx, r.guru_bk_id === ctx.id, 'Rujukan', r.id);
  var tanggapan = bersihkan_(d, { tanggapan: { label: 'Tanggapan', tipe: 'panjang', maks: 1000 } }).tanggapan;
  if (d.aksi === 'terima') {
    if (r.status !== 'diajukan') throw galat_('Rujukan ini sudah ditanggapi.');
    ubah_('Rujukan', r.id, { status: 'diterima', tanggapan: tanggapan });
  } else if (d.aksi === 'tolak') {
    if (['diajukan', 'diterima'].indexOf(r.status) < 0) throw galat_('Rujukan ini tidak dapat ditolak lagi.');
    if (!tanggapan) throw galat_('Tuliskan alasan penolakan agar wali kelas memahaminya.');
    ubah_('Rujukan', r.id, { status: 'ditolak', tanggapan: tanggapan });
  } else {
    throw galat_('Aksi tidak valid.');
  }
  log_(ctx, d.aksi + '_rujukan', 'Rujukan', r.id, '');
  return true;
}

function rujukanTarik_(ctx, d) {
  wajibPeran_(ctx, 'rujukan.ajukan');
  var r = wajibAda_('Rujukan', d.id, 'Rujukan');
  wajibPemilik_(ctx, r.pengaju_id === ctx.id, 'Rujukan', r.id);
  if (r.status !== 'diajukan') throw galat_('Rujukan yang sudah ditanggapi guru BK tidak dapat ditarik.');
  hapusLunak_('Rujukan', r.id);
  log_(ctx, 'tarik_rujukan', 'Rujukan', r.id, '');
  return true;
}

/**
 * SIMBA BK — F-06 Tindak Lanjut dan F-07 Jurnal Harian BK.
 */

/* ---------- Tindak lanjut ---------- */

function terlambat_(t) {
  return (t.status === 'belum' || t.status === 'proses') && t.tenggat && t.tenggat < hariIni_();
}

function ringkasTL_(t, ctx) {
  var sesi = petaId_('Sesi')[t.sesi_id] || {};
  var siswa = petaId_('Siswa')[t.siswa_id] || {};
  var kelas = petaId_('Kelas')[siswa.kelas_id] || {};
  var user = petaId_('Pengguna');
  return {
    id: t.id, sesi_id: t.sesi_id, sesi_kode: sesi.kode || '', siswa_id: t.siswa_id, siswa: siswa.nama || '',
    kelas: kelas.nama || '', penanggung_jawab_id: t.penanggung_jawab_id,
    penanggung_jawab: namaPengguna_(user, t.penanggung_jawab_id), konselor_id: sesi.konselor_id || '',
    konselor: namaPengguna_(user, sesi.konselor_id), judul: t.judul, tenggat: t.tenggat, status: t.status,
    selesai_pada: t.selesai_pada, catatan_selesai: t.catatan_selesai, terlambat: terlambat_(t),
    bisaKelola: !!ctx && ctx.peran === 'guru_bk' && (t.penanggung_jawab_id === ctx.id || sesi.konselor_id === ctx.id),
    bisaUbah: !!ctx && ctx.peran === 'guru_bk' && sesi.konselor_id === ctx.id
  };
}

function tlTerlihat_(ctx) {
  var sesi = petaId_('Sesi');
  return aktif_('TindakLanjut').filter(function (t) {
    if (ctx.peran === 'kepala_bk') return true;
    if (ctx.peran !== 'guru_bk') return false;
    var x = sesi[t.sesi_id];
    return t.penanggung_jawab_id === ctx.id || (x && x.konselor_id === ctx.id);
  });
}

function tlDaftar_(ctx) {
  wajibPeran_(ctx, 'tl.lihat');
  return tlTerlihat_(ctx).map(function (t) { return ringkasTL_(t, ctx); }).sort(function (a, b) {
    var aa = (a.status === 'selesai' || a.status === 'batal') ? 1 : 0;
    var bb = (b.status === 'selesai' || b.status === 'batal') ? 1 : 0;
    return aa - bb || String(a.tenggat).localeCompare(String(b.tenggat));
  });
}

function validasiPJ_(id) {
  var u = cariId_('Pengguna', id);
  if (!penggunaAktif_(u) || ['guru_bk', 'kepala_bk'].indexOf(u.peran) < 0) {
    throw galat_('Penanggung jawab harus guru BK atau kepala BK yang aktif.');
  }
}

function tlSimpan_(ctx, d) {
  wajibPeran_(ctx, 'tl.kelola');
  var v = bersihkan_(d, {
    sesi_id: { label: 'Sesi', wajib: !d.id, tipe: 'id' },
    judul: { label: 'Judul tindak lanjut', wajib: true, maks: 200 },
    penanggung_jawab_id: { label: 'Penanggung jawab', tipe: 'id' },
    tenggat: { label: 'Tenggat', wajib: true, tipe: 'tanggal' }
  });
  v.penanggung_jawab_id = v.penanggung_jawab_id || ctx.id;
  validasiPJ_(v.penanggung_jawab_id);
  if (d.id) {
    var t = wajibAda_('TindakLanjut', d.id, 'Tindak lanjut');
    var sesiLama = cariId_('Sesi', t.sesi_id);
    wajibPemilik_(ctx, sesiLama && sesiLama.konselor_id === ctx.id, 'TindakLanjut', t.id);
    ubah_('TindakLanjut', t.id, { judul: v.judul, penanggung_jawab_id: v.penanggung_jawab_id, tenggat: v.tenggat });
    log_(ctx, 'ubah', 'TindakLanjut', t.id, '');
    return { id: t.id };
  }
  var x = wajibAda_('Sesi', v.sesi_id, 'Sesi');
  wajibPemilik_(ctx, x.konselor_id === ctx.id, 'Sesi', x.id);
  var baru = tambah_('TindakLanjut', {
    sesi_id: x.id, siswa_id: x.siswa_id, penanggung_jawab_id: v.penanggung_jawab_id, judul: v.judul,
    tenggat: v.tenggat, status: 'belum', selesai_pada: '', catatan_selesai: ''
  });
  log_(ctx, 'tambah', 'TindakLanjut', baru.id, x.kode);
  return { id: baru.id };
}

function tlStatus_(ctx, d) {
  wajibPeran_(ctx, 'tl.kelola');
  var t = wajibAda_('TindakLanjut', d.id, 'Tindak lanjut');
  wajibPemilik_(ctx, bolehKelolaTL_(ctx, t), 'TindakLanjut', t.id);
  var v = bersihkan_(d, {
    status: { label: 'Status', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.status_tl },
    catatan_selesai: { label: 'Catatan penyelesaian', tipe: 'panjang', maks: 1000 }
  });
  ubah_('TindakLanjut', t.id, {
    status: v.status,
    selesai_pada: v.status === 'selesai' ? hariIni_() : '',
    catatan_selesai: v.catatan_selesai
  });
  log_(ctx, 'status_' + v.status, 'TindakLanjut', t.id, '');
  return true;
}

/* ---------- Jurnal harian BK ---------- */

function periode_(d) {
  var hari = hariIni_();
  var mulai = d && d.mulai ? String(d.mulai) : awalBulan_(hari);
  var selesai = d && d.selesai ? String(d.selesai) : akhirBulan_(hari);
  if (!tanggalValid_(mulai) || !tanggalValid_(selesai)) throw galat_('Periode tidak valid.');
  if (selesai < mulai) throw galat_('Tanggal akhir periode harus setelah tanggal awal.');
  return { mulai: mulai, selesai: selesai };
}

function ringkasJurnal_(j, ctx) {
  var siswa = j.siswa_id ? (petaId_('Siswa')[j.siswa_id] || {}) : {};
  var sesi = j.sesi_id ? (petaId_('Sesi')[j.sesi_id] || {}) : {};
  return {
    id: j.id, guru_id: j.guru_id, guru: namaPengguna_(petaId_('Pengguna'), j.guru_id), tanggal: j.tanggal,
    jam_mulai: j.jam_mulai, jam_selesai: j.jam_selesai, durasi: durasiMenit_(j.jam_mulai, j.jam_selesai),
    kategori: j.kategori, judul: j.judul, uraian: j.uraian, siswa_id: j.siswa_id, siswa: siswa.nama || '',
    sesi_id: sesi.dihapus === 'TRUE' ? '' : j.sesi_id, sesi_kode: sesi.dihapus === 'TRUE' ? '' : (sesi.kode || ''),
    hasil: j.hasil, tindak_lanjut: j.tindak_lanjut, milik: j.guru_id === ctx.id
  };
}

function jurnalDaftar_(ctx, d) {
  wajibPeran_(ctx, 'jurnal.lihat');
  var p = periode_(d);
  var guru = ctx.peran === 'guru_bk' ? ctx.id : (d.guru_id || '');
  return aktif_('Jurnal').filter(function (j) {
    return dalamRentang_(j.tanggal, p.mulai, p.selesai) && (!guru || j.guru_id === guru);
  }).map(function (j) { return ringkasJurnal_(j, ctx); }).sort(function (a, b) {
    return (b.tanggal + b.jam_mulai).localeCompare(a.tanggal + a.jam_mulai);
  });
}

function jurnalSimpan_(ctx, d) {
  wajibPeran_(ctx, 'jurnal.kelola');
  var v = bersihkan_(d, {
    tanggal: { label: 'Tanggal', wajib: true, tipe: 'tanggal' },
    jam_mulai: { label: 'Jam mulai', wajib: true, tipe: 'jam' },
    jam_selesai: { label: 'Jam selesai', wajib: true, tipe: 'jam' },
    kategori: { label: 'Kategori', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.kategori_jurnal },
    judul: { label: 'Judul kegiatan', wajib: true, maks: 150 },
    uraian: { label: 'Uraian kegiatan', wajib: true, tipe: 'panjang', maks: 3000 },
    siswa_id: { label: 'Siswa', tipe: 'id' },
    sesi_id: { label: 'Sesi konseling', tipe: 'id' },
    hasil: { label: 'Hasil kegiatan', tipe: 'panjang', maks: 2000 },
    tindak_lanjut: { label: 'Tindak lanjut', tipe: 'panjang', maks: 1000 }
  });
  cekRentangJam_(v.jam_mulai, v.jam_selesai);
  if (v.sesi_id) {
    var x = wajibAda_('Sesi', v.sesi_id, 'Sesi');
    wajibPemilik_(ctx, x.konselor_id === ctx.id, 'Sesi', x.id);
    if (!v.siswa_id) v.siswa_id = x.siswa_id;
  }
  if (v.siswa_id) {
    var s = wajibAda_('Siswa', v.siswa_id, 'Siswa');
    if (!bolehLihatSiswa_(ctx, s)) tolak_(ctx, 'Siswa', s.id, 'Jurnal untuk siswa bukan binaan');
  }
  if (d.id) {
    var j = wajibAda_('Jurnal', d.id, 'Jurnal');
    wajibPemilik_(ctx, j.guru_id === ctx.id, 'Jurnal', j.id);
    ubah_('Jurnal', j.id, v);
    log_(ctx, 'ubah', 'Jurnal', j.id, '');
    return { id: j.id };
  }
  v.guru_id = ctx.id;
  var baru = tambah_('Jurnal', v);
  log_(ctx, 'tambah', 'Jurnal', baru.id, '');
  return { id: baru.id };
}

function jurnalHapus_(ctx, d) {
  wajibPeran_(ctx, 'jurnal.kelola');
  var j = wajibAda_('Jurnal', d.id, 'Jurnal');
  wajibPemilik_(ctx, j.guru_id === ctx.id, 'Jurnal', j.id);
  hapusLunak_('Jurnal', j.id);
  log_(ctx, 'hapus', 'Jurnal', j.id, '');
  return true;
}

/**
 * SIMBA BK — F-05 Konseling Individual.
 * Data administratif ada di tab Sesi; isi konseling di tab CatatanRahasia dan hanya
 * dikirim lewat catatanBaca_ setelah pemeriksaan izin per sesi.
 */

var KOLOM_CATATAN = ['latar_belakang', 'identifikasi_masalah', 'keluhan_siswa', 'proses', 'hasil', 'kesepakatan',
  'rencana_tindak_lanjut'];

function aturanCatatan_() {
  var a = {};
  var label = {
    latar_belakang: 'Latar belakang', identifikasi_masalah: 'Identifikasi masalah', keluhan_siswa: 'Keluhan siswa',
    proses: 'Proses konseling', hasil: 'Hasil konseling', kesepakatan: 'Kesepakatan',
    rencana_tindak_lanjut: 'Rencana tindak lanjut'
  };
  KOLOM_CATATAN.forEach(function (k) { a[k] = { label: label[k], tipe: 'panjang', maks: 5000 }; });
  return a;
}

function aturanSesi_() {
  return {
    siswa_id: { label: 'Siswa', wajib: true, tipe: 'id' },
    rujukan_id: { label: 'Rujukan', tipe: 'id' },
    tanggal: { label: 'Tanggal', wajib: true, tipe: 'tanggal' },
    jam_mulai: { label: 'Jam mulai', wajib: true, tipe: 'jam' },
    jam_selesai: { label: 'Jam selesai', tipe: 'jam' },
    jenis: { label: 'Jenis konseling', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.jenis_sesi },
    bidang: { label: 'Bidang layanan', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.bidang },
    status: { label: 'Status sesi', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.status_sesi },
    jadwal_berikutnya: { label: 'Jadwal berikutnya', tipe: 'tanggal' }
  };
}

/** Ringkasan administratif — tidak pernah berisi catatan rahasia. */
function ringkasSesi_(x) {
  var siswa = petaId_('Siswa')[x.siswa_id] || {};
  var kelas = petaId_('Kelas')[siswa.kelas_id] || {};
  var user = petaId_('Pengguna');
  return {
    id: x.id, kode: x.kode, siswa_id: x.siswa_id, siswa: siswa.nama || '', nis: siswa.nis || '',
    kelas_id: siswa.kelas_id || '', kelas: kelas.nama || '', jurusan: kelas.jurusan || '',
    konselor_id: x.konselor_id, konselor: namaPengguna_(user, x.konselor_id), rujukan_id: x.rujukan_id,
    tanggal: x.tanggal, jam_mulai: x.jam_mulai, jam_selesai: x.jam_selesai, jenis: x.jenis, bidang: x.bidang,
    status: x.status, jadwal_berikutnya: x.jadwal_berikutnya
  };
}

function sesiDaftar_(ctx) {
  wajibPeran_(ctx, 'sesi.lihat');
  return aktif_('Sesi').filter(function (x) { return bolehLihatSesi_(ctx, x); }).map(function (x) {
    var o = ringkasSesi_(x);
    o.milik = x.konselor_id === ctx.id;
    return o;
  }).sort(function (a, b) { return (b.tanggal + b.jam_mulai).localeCompare(a.tanggal + a.jam_mulai); });
}

function catatanSesi_(sesiId) {
  var rows = aktif_('CatatanRahasia').filter(function (c) { return c.sesi_id === sesiId; });
  return rows.length ? rows[rows.length - 1] : null;
}

function sesiDetail_(ctx, d) {
  wajibPeran_(ctx, 'sesi.lihat');
  var x = cariId_('Sesi', d.id);
  if (!x) throw galat_('Sesi tidak ditemukan.');
  if (!bolehLihatSesi_(ctx, x)) tolak_(ctx, 'Sesi', x.id, 'Membuka sesi milik konselor lain');
  var milik = ctx.peran === 'guru_bk' && x.konselor_id === ctx.id;
  var user = petaId_('Pengguna');
  var hasil = {
    sesi: ringkasSesi_(x),
    milik: milik,
    bolehBacaCatatan: bolehBacaCatatan_(ctx, x),
    adaCatatan: !!catatanSesi_(x.id),
    rujukan: null,
    izin: null,
    tindakLanjut: aktif_('TindakLanjut').filter(function (t) { return t.sesi_id === x.id; })
      .map(function (t) { return ringkasTL_(t, ctx); })
  };
  if (x.rujukan_id) {
    var r = cariId_('Rujukan', x.rujukan_id);
    if (r) {
      var rr = ringkasRujukan_(r);
      hasil.rujukan = { id: rr.id, tanggal: rr.tanggal, pengaju: rr.pengaju, urgensi: rr.urgensi,
        alasan: milik ? rr.alasan : '' };
    }
  }
  if (milik) {
    hasil.izin = aktif_('IzinAkses').filter(function (z) { return z.sesi_id === x.id; }).map(function (z) {
      var u = user[z.pengguna_id] || {};
      return { id: z.id, pengguna_id: z.pengguna_id, nama: u.nama || '', peran: u.peran || '', alasan: z.alasan,
        dibuat_pada: z.dibuat_pada };
    });
  }
  return hasil;
}

/** Membuka catatan rahasia: hanya pemilik sesi atau penerima izin. Setiap pembukaan dicatat. */
function catatanBaca_(ctx, d) {
  var x = cariId_('Sesi', d.sesi_id);
  if (!x) throw galat_('Sesi tidak ditemukan.');
  if (!bolehBacaCatatan_(ctx, x)) tolak_(ctx, 'CatatanRahasia', x.id, 'Membuka catatan rahasia tanpa izin');
  var c = catatanSesi_(x.id);
  log_(ctx, d.untukCetak ? 'cetak_sesi' : 'buka_catatan', 'CatatanRahasia', x.id,
    x.konselor_id === ctx.id ? 'Pemilik sesi' : 'Dengan izin');
  var o = {};
  KOLOM_CATATAN.forEach(function (k) { o[k] = c ? c[k] : ''; });
  return o;
}

function kodeSesiBaru_(tanggal) {
  var awal = 'KI-' + tanggal.substring(0, 4) + '-';
  var maks = 0;
  bacaSemua_('Sesi').forEach(function (x) {
    if (String(x.kode).indexOf(awal) === 0) maks = Math.max(maks, Number(String(x.kode).substring(awal.length)) || 0);
  });
  return awal + ('000' + (maks + 1)).slice(-4);
}

function sesiSimpan_(ctx, d) {
  wajibPeran_(ctx, 'sesi.kelola');
  var v = bersihkan_(d.sesi, aturanSesi_());
  cekRentangJam_(v.jam_mulai, v.jam_selesai);
  var siswa = wajibAda_('Siswa', v.siswa_id, 'Siswa');
  if (!bolehLihatSiswa_(ctx, siswa)) tolak_(ctx, 'Siswa', siswa.id, 'Sesi untuk siswa bukan binaan');

  var lama = null;
  if (d.id) {
    lama = wajibAda_('Sesi', d.id, 'Sesi');
    wajibPemilik_(ctx, lama.konselor_id === ctx.id, 'Sesi', lama.id);
    v.rujukan_id = lama.rujukan_id; // tautan rujukan tidak diubah saat edit
  }

  var rujukan = null;
  if (v.rujukan_id) {
    rujukan = wajibAda_('Rujukan', v.rujukan_id, 'Rujukan');
    wajibPemilik_(ctx, rujukan.guru_bk_id === ctx.id, 'Rujukan', rujukan.id);
    if (rujukan.siswa_id !== v.siswa_id) throw galat_('Rujukan tidak sesuai dengan siswa yang dipilih.');
    if (!lama && ['diajukan', 'diterima'].indexOf(rujukan.status) < 0) {
      throw galat_('Rujukan ini sudah dijadwalkan atau ditutup.');
    }
  }

  var catatan = d.catatan ? bersihkan_(d.catatan, aturanCatatan_()) : null;
  var sesi;
  if (lama) {
    sesi = ubah_('Sesi', lama.id, v);
    log_(ctx, 'ubah', 'Sesi', lama.id, lama.kode);
  } else {
    v.konselor_id = ctx.id;
    v.kode = kodeSesiBaru_(v.tanggal);
    sesi = tambah_('Sesi', v);
    log_(ctx, 'tambah', 'Sesi', sesi.id, sesi.kode);
  }

  if (catatan) {
    var ada = catatanSesi_(sesi.id);
    var isi = KOLOM_CATATAN.some(function (k) { return catatan[k]; });
    if (ada) {
      ubah_('CatatanRahasia', ada.id, catatan);
    } else if (isi) {
      catatan.sesi_id = sesi.id;
      tambah_('CatatanRahasia', catatan);
    }
  }

  if (rujukan) {
    var st = sesi.status === 'selesai' ? 'selesai' : (sesi.status === 'dibatalkan' ? 'diterima' : 'dijadwalkan');
    ubah_('Rujukan', rujukan.id, { status: st, sesi_id: sesi.status === 'dibatalkan' ? '' : sesi.id });
  }

  if (!lama && d.catatJurnal && sesi.status !== 'dibatalkan') {
    tambah_('Jurnal', {
      guru_id: ctx.id, tanggal: sesi.tanggal, jam_mulai: sesi.jam_mulai,
      jam_selesai: sesi.jam_selesai || sesi.jam_mulai, kategori: 'Konseling Individual',
      judul: 'Konseling individual ' + sesi.kode,
      uraian: 'Layanan konseling individual bidang ' + sesi.bidang + '. Catatan lengkap tersimpan terlindungi di sesi ' +
        sesi.kode + '.',
      siswa_id: sesi.siswa_id, sesi_id: sesi.id, hasil: sesi.status === 'selesai' ? 'Sesi selesai' : 'Sesi dijadwalkan',
      tindak_lanjut: ''
    });
  }
  return { id: sesi.id, kode: sesi.kode };
}

function sesiHapus_(ctx, d) {
  wajibPeran_(ctx, 'sesi.kelola');
  var x = wajibAda_('Sesi', d.id, 'Sesi');
  wajibPemilik_(ctx, x.konselor_id === ctx.id, 'Sesi', x.id);
  hapusLunak_('Sesi', x.id);
  aktif_('CatatanRahasia').filter(function (c) { return c.sesi_id === x.id; })
    .forEach(function (c) { hapusLunak_('CatatanRahasia', c.id); });
  aktif_('IzinAkses').filter(function (z) { return z.sesi_id === x.id; })
    .forEach(function (z) { hapusLunak_('IzinAkses', z.id); });
  aktif_('TindakLanjut').filter(function (t) { return t.sesi_id === x.id && t.status !== 'selesai'; })
    .forEach(function (t) { ubah_('TindakLanjut', t.id, { status: 'batal' }); });
  if (x.rujukan_id) {
    var r = cariId_('Rujukan', x.rujukan_id);
    if (r && r.sesi_id === x.id) ubah_('Rujukan', r.id, { status: 'diterima', sesi_id: '' });
  }
  log_(ctx, 'hapus', 'Sesi', x.id, x.kode);
  return true;
}

/* ---------- Izin baca catatan per sesi ---------- */

function izinBeri_(ctx, d) {
  wajibPeran_(ctx, 'sesi.kelola');
  var x = wajibAda_('Sesi', d.sesi_id, 'Sesi');
  wajibPemilik_(ctx, x.konselor_id === ctx.id, 'Sesi', x.id);
  var v = bersihkan_(d, {
    pengguna_id: { label: 'Penerima izin', wajib: true, tipe: 'id' },
    alasan: { label: 'Alasan pemberian izin', wajib: true, maks: 300 }
  });
  var u = cariId_('Pengguna', v.pengguna_id);
  if (!penggunaAktif_(u) || ['guru_bk', 'kepala_bk'].indexOf(u.peran) < 0) {
    throw galat_('Izin hanya dapat diberikan kepada guru BK atau kepala BK yang aktif.');
  }
  if (u.id === ctx.id) throw galat_('Anda sudah memiliki akses ke sesi Anda sendiri.');
  if (adaIzin_(x.id, u.id)) throw galat_(u.nama + ' sudah memiliki izin untuk sesi ini.');
  var z = tambah_('IzinAkses', { sesi_id: x.id, pengguna_id: u.id, pemberi_id: ctx.id, alasan: v.alasan });
  log_(ctx, 'beri_izin', 'IzinAkses', z.id, x.kode + ' → ' + u.nama);
  return { id: z.id };
}

function izinCabut_(ctx, d) {
  wajibPeran_(ctx, 'sesi.kelola');
  var z = wajibAda_('IzinAkses', d.id, 'Izin');
  var x = wajibAda_('Sesi', z.sesi_id, 'Sesi');
  wajibPemilik_(ctx, x.konselor_id === ctx.id, 'IzinAkses', z.id);
  hapusLunak_('IzinAkses', z.id);
  log_(ctx, 'cabut_izin', 'IzinAkses', z.id, x.kode);
  return true;
}

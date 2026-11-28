/**
 * SIMBA BK (versi lengkap) — Layanan BK:
 * F-07 riwayat kasus, F-09 asesmen, F-10 jurnal, F-11 lampiran modul klasikal, F-12 bimbingan kelompok,
 * F-13 konseling individual, F-16 tindak lanjut.
 * Catatan konseling (tab CatatanKonseling) hanya keluar lewat catatanBaca_ ke halaman detail/cetak sesi.
 */

function infoSiswa_(id) {
  var s = petaId_('Siswa')[id] || {};
  var k = petaId_('Kelas')[s.kelas_id] || {};
  return { siswa: s.nama || '', nis: s.nis || '', kelas: k.nama || '', kelas_id: s.kelas_id || '' };
}

/* ==================== KONSELING INDIVIDUAL ==================== */

var KOLOM_CATATAN = ['latar_belakang', 'identifikasi_masalah', 'proses', 'hasil', 'kesepakatan', 'rencana'];

function aturanKonseling_() {
  return {
    siswa_id: { label: 'Siswa', wajib: true, tipe: 'id' },
    kasus_id: { label: 'Kasus', tipe: 'id' },
    jadwal_id: { label: 'Jadwal', tipe: 'id' },
    tanggal: { label: 'Tanggal', wajib: true, tipe: 'tanggal' },
    jam_mulai: { label: 'Jam mulai', wajib: true, tipe: 'jam' },
    jam_selesai: { label: 'Jam selesai', tipe: 'jam' },
    jenis: { label: 'Jenis konseling', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.jenis_konseling },
    bidang: { label: 'Bidang layanan', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.bidang },
    status: { label: 'Status sesi', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.status_konseling }
  };
}

function aturanCatatan_() {
  var label = { latar_belakang: 'Latar belakang', identifikasi_masalah: 'Identifikasi masalah', proses: 'Proses konseling',
    hasil: 'Hasil konseling', kesepakatan: 'Kesepakatan', rencana: 'Rencana tindak lanjut' };
  var a = {};
  KOLOM_CATATAN.forEach(function (k) { a[k] = { label: label[k], tipe: 'panjang', maks: 5000 }; });
  return a;
}

/** Ringkasan administratif — tidak pernah berisi catatan konseling. */
function ringkasKonseling_(x) {
  var o = infoSiswa_(x.siswa_id);
  var kasus = x.kasus_id ? (petaId_('Kasus')[x.kasus_id] || {}) : {};
  ['id', 'kode', 'kasus_id', 'siswa_id', 'jadwal_id', 'tanggal', 'jam_mulai', 'jam_selesai', 'jenis', 'bidang', 'status', 'contoh']
    .forEach(function (k) { o[k] = x[k]; });
  o.kasus_kode = kasus.kode || '';
  o.kasus_judul = kasus.judul || '';
  return o;
}

function konselingDaftar_() {
  return aktif_('Konseling').map(ringkasKonseling_)
    .sort(function (a, b) { return (b.tanggal + b.jam_mulai).localeCompare(a.tanggal + a.jam_mulai); });
}

function catatanKonseling_(id) {
  var rows = aktif_('CatatanKonseling').filter(function (c) { return c.konseling_id === id; });
  return rows.length ? rows[rows.length - 1] : null;
}

function konselingDetail_(ctx, d) {
  var x = wajibAda_('Konseling', String(d.id || ''), 'Sesi konseling');
  var jadwal = x.jadwal_id ? cariId_('Jadwal', x.jadwal_id) : null;
  return {
    konseling: ringkasKonseling_(x),
    jadwal: jadwal ? { id: jadwal.id, tanggal: jadwal.tanggal, jam_mulai: jadwal.jam_mulai, tempat: jadwal.tempat, agenda: jadwal.agenda } : null,
    adaCatatan: !!catatanKonseling_(x.id),
    tindakLanjut: tlDaftar_().filter(function (t) { return t.sumber === 'konseling' && t.sumber_id === x.id; })
  };
}

/** Catatan konseling hanya untuk halaman detail sesi dan cetak sesi. */
function catatanBaca_(ctx, d) {
  var x = wajibAda_('Konseling', String(d.konseling_id || ''), 'Sesi konseling');
  var c = catatanKonseling_(x.id);
  if (d.untukCetak) log_('cetak_sesi', 'Konseling', x.id, x.kode);
  var o = {};
  KOLOM_CATATAN.forEach(function (k) { o[k] = c ? c[k] : ''; });
  return o;
}

function konselingSimpan_(ctx, d) {
  var v = bersihkan_(d.konseling, aturanKonseling_());
  cekRentangJam_(v.jam_mulai, v.jam_selesai);
  wajibAda_('Siswa', v.siswa_id, 'Siswa');
  var kasus = v.kasus_id ? wajibAda_('Kasus', v.kasus_id, 'Kasus') : null;
  if (kasus && kasus.siswa_id !== v.siswa_id) throw galat_('Kasus yang dipilih bukan milik siswa ini.');
  var jadwal = v.jadwal_id ? wajibAda_('Jadwal', v.jadwal_id, 'Jadwal') : null;
  if (jadwal && (jadwal.jenis !== 'individual' || jadwal.siswa_id !== v.siswa_id)) {
    throw galat_('Jadwal yang dipilih bukan jadwal individual siswa ini.');
  }
  var catatan = d.catatan ? bersihkan_(d.catatan, aturanCatatan_()) : null;
  var lama = d.id ? wajibAda_('Konseling', String(d.id), 'Sesi konseling') : null;
  var sesi;
  if (lama) {
    sesi = ubah_('Konseling', lama.id, v);
    log_('ubah', 'Konseling', lama.id, lama.kode);
  } else {
    v.kode = kodeBaru_('Konseling', 'KI', v.tanggal);
    sesi = tambah_('Konseling', v);
    log_('tambah', 'Konseling', sesi.id, sesi.kode);
  }
  if (catatan) {
    var ada = catatanKonseling_(sesi.id);
    var isi = KOLOM_CATATAN.some(function (k) { return catatan[k]; });
    if (ada) ubah_('CatatanKonseling', ada.id, catatan);
    else if (isi) { catatan.konseling_id = sesi.id; tambah_('CatatanKonseling', catatan); }
  }
  if (kasus && kasus.status === 'baru' && sesi.status !== 'dibatalkan') ubah_('Kasus', kasus.id, { status: 'ditangani' });
  if (jadwal && jadwal.status !== 'batal') {
    ubah_('Jadwal', jadwal.id, { status: sesi.status === 'selesai' ? 'selesai' : (sesi.status === 'dibatalkan' ? 'batal' : 'terjadwal') });
  }
  if (!lama && d.catatJurnal && sesi.status !== 'dibatalkan') {
    tambah_('Jurnal', {
      tanggal: sesi.tanggal, jam_mulai: sesi.jam_mulai, jam_selesai: sesi.jam_selesai || sesi.jam_mulai,
      kategori: 'Konseling Individual', judul: 'Konseling individual ' + sesi.kode,
      uraian: 'Layanan konseling individual bidang ' + sesi.bidang + (kasus ? ' untuk kasus ' + kasus.kode : '') +
        '. Catatan lengkap tersimpan di sesi ' + sesi.kode + '.',
      siswa_id: sesi.siswa_id, kelas_id: infoSiswa_(sesi.siswa_id).kelas_id, terkait_id: sesi.id,
      hasil: sesi.status === 'selesai' ? 'Sesi selesai' : 'Sesi dijadwalkan'
    });
  }
  return { id: sesi.id, kode: sesi.kode };
}

function konselingHapus_(ctx, d) {
  var x = wajibAda_('Konseling', String(d.id || ''), 'Sesi konseling');
  hapusLunak_('Konseling', x.id);
  aktif_('CatatanKonseling').filter(function (c) { return c.konseling_id === x.id; })
    .forEach(function (c) { hapusLunak_('CatatanKonseling', c.id); });
  aktif_('TindakLanjut').filter(function (t) { return t.sumber === 'konseling' && t.sumber_id === x.id && t.status !== 'selesai'; })
    .forEach(function (t) { ubah_('TindakLanjut', t.id, { status: 'batal' }); });
  log_('hapus', 'Konseling', x.id, x.kode);
  return true;
}

/* ==================== KASUS: riwayat penanganan ==================== */

function kasusDaftar_() {
  return aktif_('Kasus').map(function (k) {
    var o = bersihBaris_(k);
    var s = infoSiswa_(k.siswa_id);
    o.siswa = s.siswa; o.kelas = s.kelas; o.nis = s.nis;
    o.jumlahKonseling = aktif_('Konseling').filter(function (x) { return x.kasus_id === k.id; }).length;
    return o;
  }).sort(function (a, b) { return (b.tanggal + b.kode).localeCompare(a.tanggal + a.kode); });
}

function kasusDetail_(ctx, d) {
  var k = wajibAda_('Kasus', String(d.id || ''), 'Kasus');
  var o = bersihBaris_(k);
  var s = infoSiswa_(k.siswa_id);
  o.siswa = s.siswa; o.kelas = s.kelas; o.nis = s.nis;
  var konseling = aktif_('Konseling').filter(function (x) { return x.kasus_id === k.id; }).map(ringkasKonseling_);
  var idKonseling = konseling.map(function (x) { return x.id; });
  return {
    kasus: o,
    jadwal: aktif_('Jadwal').filter(function (j) { return j.kasus_id === k.id; }).map(bersihBaris_).sort(urutTanggalTurun_),
    konseling: konseling.sort(urutTanggalTurun_),
    tindakLanjut: tlDaftar_().filter(function (t) {
      return (t.sumber === 'kasus' && t.sumber_id === k.id) || (t.sumber === 'konseling' && idKonseling.indexOf(t.sumber_id) >= 0);
    }),
    progres: aktif_('Progres').filter(function (p) { return p.kasus_id === k.id; }).map(bersihBaris_)
  };
}

/* ==================== BIMBINGAN KELOMPOK ==================== */

function aturanKelompok_() {
  return {
    nama: { label: 'Nama kelompok', wajib: true, maks: 100 },
    topik: { label: 'Topik', wajib: true, maks: 150 },
    bidang: { label: 'Bidang', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.bidang },
    tanggal: { label: 'Tanggal', wajib: true, tipe: 'tanggal' },
    jam: { label: 'Jam', tipe: 'jam' },
    tujuan: { label: 'Tujuan', tipe: 'panjang', maks: 1500 },
    proses: { label: 'Proses kegiatan', tipe: 'panjang', maks: 3000 },
    hasil: { label: 'Hasil', tipe: 'panjang', maks: 2000 },
    evaluasi: { label: 'Evaluasi', tipe: 'panjang', maks: 2000 }
  };
}

function anggotaKelompok_(id) {
  return aktif_('AnggotaKelompok').filter(function (a) { return a.kelompok_id === id; });
}

function kelompokDaftar_() {
  return aktif_('Kelompok').map(function (g) {
    var o = bersihBaris_(g);
    var ang = anggotaKelompok_(g.id);
    o.jumlahAnggota = ang.length;
    o.jumlahHadir = ang.filter(function (a) { return a.kehadiran === 'hadir'; }).length;
    return o;
  }).sort(urutTanggalTurun_);
}

function kelompokDetail_(ctx, d) {
  var g = wajibAda_('Kelompok', String(d.id || ''), 'Kelompok');
  return {
    kelompok: bersihBaris_(g),
    anggota: anggotaKelompok_(g.id).map(function (a) {
      var s = infoSiswa_(a.siswa_id);
      return { id: a.id, siswa_id: a.siswa_id, nama: s.siswa, kelas: s.kelas, nis: s.nis, kehadiran: a.kehadiran };
    }).sort(function (a, b) { return a.nama.localeCompare(b.nama); }),
    tindakLanjut: tlDaftar_().filter(function (t) { return t.sumber === 'kelompok' && t.sumber_id === g.id; })
  };
}

function kelompokSimpan_(ctx, d) {
  var v = bersihkan_(d.kelompok, aturanKelompok_());
  var anggota = Array.isArray(d.anggota) ? d.anggota : [];
  if (!anggota.length) throw galat_('Pilih minimal satu peserta.');
  if (anggota.length > 40) throw galat_('Maksimal 40 peserta per kelompok.');
  var bersih = {};
  anggota.forEach(function (a) {
    var x = bersihkan_(a, {
      siswa_id: { label: 'Peserta', wajib: true, tipe: 'id' },
      kehadiran: { label: 'Kehadiran', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.kehadiran }
    });
    wajibAda_('Siswa', x.siswa_id, 'Peserta');
    bersih[x.siswa_id] = x.kehadiran;
  });
  var lama = d.id ? wajibAda_('Kelompok', String(d.id), 'Kelompok') : null;
  var g = lama ? ubah_('Kelompok', lama.id, v) : tambah_('Kelompok', v);
  var ada = {};
  anggotaKelompok_(g.id).forEach(function (a) { ada[a.siswa_id] = a; });
  Object.keys(ada).forEach(function (sid) { if (!bersih[sid]) hapusLunak_('AnggotaKelompok', ada[sid].id); });
  var baru = [];
  Object.keys(bersih).forEach(function (sid) {
    if (ada[sid]) { if (ada[sid].kehadiran !== bersih[sid]) ubah_('AnggotaKelompok', ada[sid].id, { kehadiran: bersih[sid] }); }
    else baru.push({ kelompok_id: g.id, siswa_id: sid, kehadiran: bersih[sid] });
  });
  tambahBanyak_('AnggotaKelompok', baru);
  log_(lama ? 'ubah' : 'tambah', 'Kelompok', g.id, Object.keys(bersih).length + ' peserta');
  return { id: g.id };
}

function kelompokHapus_(ctx, d) {
  var g = wajibAda_('Kelompok', String(d.id || ''), 'Kelompok');
  hapusLunak_('Kelompok', g.id);
  anggotaKelompok_(g.id).forEach(function (a) { hapusLunak_('AnggotaKelompok', a.id); });
  log_('hapus', 'Kelompok', g.id, g.nama);
  return true;
}

/* ==================== ASESMEN ==================== */

function butirTemplate_(id) {
  return aktif_('ButirAsesmen').filter(function (b) { return b.template_id === id; })
    .sort(function (a, b) { return Number(a.nomor) - Number(b.nomor); });
}

function asesmenTemplate_(ctx, d) {
  var t = wajibAda_('TemplateAsesmen', String(d.id || ''), 'Template');
  return { template: bersihBaris_(t), butir: butirTemplate_(t.id).map(bersihBaris_) };
}

function asesmenTemplateDaftar_() {
  return aktif_('TemplateAsesmen').map(function (t) {
    var o = bersihBaris_(t);
    o.jumlahButir = butirTemplate_(t.id).length;
    o.jumlahHasil = aktif_('HasilAsesmen').filter(function (h) { return h.template_id === t.id; }).length;
    return o;
  });
}

function ringkasHasil_(h) {
  var o = infoSiswa_(h.siswa_id);
  var t = petaId_('TemplateAsesmen')[h.template_id] || {};
  ['id', 'template_id', 'siswa_id', 'tanggal', 'skor_pribadi', 'skor_sosial', 'skor_belajar', 'skor_karier', 'contoh']
    .forEach(function (k) { o[k] = h[k]; });
  o.template = t.nama || '';
  var tertinggi = '', nilai = -1;
  PILIHAN.bidang.forEach(function (b) {
    var s = h['skor_' + b];
    if (s !== '' && Number(s) > nilai) { nilai = Number(s); tertinggi = b; }
  });
  o.kebutuhanUtama = tertinggi;
  return o;
}

/**
 * Skor kebutuhan per bidang (0–100). Ya/tidak: "ya" = 1 dari 1. Skala 1–4: nilai − 1 dari 3.
 * Skor tinggi = kebutuhan layanan lebih besar. Ini informasi bimbingan, bukan diagnosis psikologis.
 */
function hitungSkor_(butir, jawaban) {
  var poin = {}, maks = {};
  butir.forEach(function (b) {
    var j = jawaban[b.id];
    if (j === undefined || j === '') return;
    var p, m;
    if (b.tipe === 'ya_tidak') {
      if (j !== 'ya' && j !== 'tidak') throw galat_('Jawaban butir ' + b.nomor + ' harus ya atau tidak.');
      p = j === 'ya' ? 1 : 0; m = 1;
    } else {
      var n = Number(j);
      if ([1, 2, 3, 4].indexOf(n) < 0) throw galat_('Jawaban butir ' + b.nomor + ' harus 1–4.');
      p = n - 1; m = 3;
    }
    poin[b.bidang] = (poin[b.bidang] || 0) + p;
    maks[b.bidang] = (maks[b.bidang] || 0) + m;
  });
  var skor = {};
  PILIHAN.bidang.forEach(function (bd) { skor['skor_' + bd] = maks[bd] ? String(Math.round(poin[bd] / maks[bd] * 100)) : ''; });
  return skor;
}

function asesmenSimpanHasil_(ctx, d) {
  var v = bersihkan_(d, {
    template_id: { label: 'Template', wajib: true, tipe: 'id' },
    siswa_id: { label: 'Siswa', wajib: true, tipe: 'id' },
    tanggal: { label: 'Tanggal', wajib: true, tipe: 'tanggal' }
  });
  wajibAda_('TemplateAsesmen', v.template_id, 'Template');
  wajibAda_('Siswa', v.siswa_id, 'Siswa');
  var butir = butirTemplate_(v.template_id);
  if (!butir.length) throw galat_('Template ini belum memiliki butir pertanyaan.');
  var jawabanMasuk = d.jawaban && typeof d.jawaban === 'object' ? d.jawaban : {};
  var jawaban = {};
  butir.forEach(function (b) {
    var j = jawabanMasuk[b.id];
    if (j === undefined || j === null || j === '') throw galat_('Butir nomor ' + b.nomor + ' belum dijawab.');
    jawaban[b.id] = String(j);
  });
  var skor = hitungSkor_(butir, jawaban);
  var data = Object.assign({ template_id: v.template_id, siswa_id: v.siswa_id, tanggal: v.tanggal, jawaban: JSON.stringify(jawaban) }, skor);
  var lama = aktif_('HasilAsesmen').filter(function (h) {
    return h.template_id === v.template_id && h.siswa_id === v.siswa_id && h.tanggal === v.tanggal;
  })[0];
  var h = lama ? ubah_('HasilAsesmen', lama.id, data) : tambah_('HasilAsesmen', data);
  log_(lama ? 'ubah' : 'tambah', 'HasilAsesmen', h.id, '');
  return ringkasHasil_(h);
}

function asesmenHasilDaftar_(ctx, d) {
  var kelasId = String(d.kelas_id || ''), templateId = String(d.template_id || '');
  return aktif_('HasilAsesmen').filter(function (h) {
    return (!templateId || h.template_id === templateId) && (!kelasId || infoSiswa_(h.siswa_id).kelas_id === kelasId);
  }).map(ringkasHasil_).sort(urutTanggalTurun_);
}

function asesmenHapusHasil_(ctx, d) {
  var h = wajibAda_('HasilAsesmen', String(d.id || ''), 'Hasil asesmen');
  hapusLunak_('HasilAsesmen', h.id);
  log_('hapus', 'HasilAsesmen', h.id, '');
  return true;
}

/** Analisis kebutuhan: rata-rata skor per bidang, sebaran tingkat kebutuhan, butir yang paling banyak dipilih. */
function asesmenAnalisis_(ctx, d) {
  var hasil = asesmenHasilDaftar_(ctx, d);
  var perBidang = PILIHAN.bidang.map(function (b) {
    var nilai = hasil.map(function (h) { return h['skor_' + b]; }).filter(function (x) { return x !== ''; }).map(Number);
    var rata = nilai.length ? Math.round(nilai.reduce(function (a, x) { return a + x; }, 0) / nilai.length) : 0;
    return { bidang: b, rata: rata, responden: nilai.length,
      tinggi: nilai.filter(function (x) { return x >= 67; }).length,
      sedang: nilai.filter(function (x) { return x >= 34 && x < 67; }).length,
      rendah: nilai.filter(function (x) { return x < 34; }).length };
  });
  var butirTeratas = [];
  if (d.template_id) {
    var butir = butirTemplate_(String(d.template_id));
    var mentah = aktif_('HasilAsesmen').filter(function (h) { return hasil.some(function (x) { return x.id === h.id; }); });
    butirTeratas = butir.map(function (b) {
      var total = 0, n = 0;
      mentah.forEach(function (h) {
        var j;
        try { j = JSON.parse(h.jawaban || '{}')[b.id]; } catch (e) { j = undefined; }
        if (j === undefined) return;
        n++;
        total += b.tipe === 'ya_tidak' ? (j === 'ya' ? 100 : 0) : (Number(j) - 1) / 3 * 100;
      });
      return { nomor: b.nomor, pertanyaan: b.pertanyaan, bidang: b.bidang, persen: n ? Math.round(total / n) : 0, n: n };
    }).sort(function (a, b) { return b.persen - a.persen; }).slice(0, 10);
  }
  return { responden: hasil.length, perBidang: perBidang, butirTeratas: butirTeratas, hasil: hasil };
}

/* ==================== TINDAK LANJUT ==================== */

function terlambat_(t) {
  return (t.status === 'belum' || t.status === 'proses') && t.tenggat && t.tenggat < hariIni_();
}

function labelSumber_(t) {
  if (t.sumber === 'kasus') { var k = petaId_('Kasus')[t.sumber_id] || {}; return (k.kode || '') + ' ' + (k.judul || ''); }
  if (t.sumber === 'konseling') { var x = petaId_('Konseling')[t.sumber_id] || {}; return 'Konseling ' + (x.kode || ''); }
  if (t.sumber === 'kelompok') { var g = petaId_('Kelompok')[t.sumber_id] || {}; return 'Kelompok ' + (g.nama || ''); }
  var h = petaId_('HasilAsesmen')[t.sumber_id] || {};
  return 'Asesmen ' + ((petaId_('TemplateAsesmen')[h.template_id] || {}).nama || '');
}

function tlDaftar_() {
  return aktif_('TindakLanjut').map(function (t) {
    var o = bersihBaris_(t);
    var s = infoSiswa_(t.siswa_id);
    o.siswa = s.siswa; o.kelas = s.kelas;
    o.sumber_label = labelSumber_(t).trim();
    o.terlambat = terlambat_(t);
    return o;
  }).sort(function (a, b) {
    var aa = (a.status === 'selesai' || a.status === 'batal') ? 1 : 0;
    var bb = (b.status === 'selesai' || b.status === 'batal') ? 1 : 0;
    return aa - bb || String(a.tenggat).localeCompare(String(b.tenggat));
  });
}

function tlStatus_(ctx, d) {
  var t = wajibAda_('TindakLanjut', String(d.id || ''), 'Tindak lanjut');
  var v = bersihkan_(d, { status: { label: 'Status', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.status_tl } });
  ubah_('TindakLanjut', t.id, { status: v.status, selesai_pada: v.status === 'selesai' ? hariIni_() : '' });
  log_('status_' + v.status, 'TindakLanjut', t.id, '');
  return true;
}

/* ==================== JURNAL ==================== */

function periode_(d) {
  var hari = hariIni_();
  var mulai = d && d.mulai ? String(d.mulai) : awalBulan_(hari);
  var selesai = d && d.selesai ? String(d.selesai) : akhirBulan_(hari);
  if (!tanggalValid_(mulai) || !tanggalValid_(selesai)) throw galat_('Periode tidak valid.');
  if (selesai < mulai) throw galat_('Tanggal akhir periode harus setelah tanggal awal.');
  return { mulai: mulai, selesai: selesai };
}

function jurnalDaftar_(ctx, d) {
  var p = periode_(d);
  var kelas = petaId_('Kelas');
  return aktif_('Jurnal').filter(function (j) { return dalamRentang_(j.tanggal, p.mulai, p.selesai); }).map(function (j) {
    var o = bersihBaris_(j);
    o.durasi = durasiMenit_(j.jam_mulai, j.jam_selesai);
    o.siswa = infoSiswa_(j.siswa_id).siswa;
    o.kelas = namaKolom_(kelas, j.kelas_id);
    return o;
  }).sort(function (a, b) { return (b.tanggal + b.jam_mulai).localeCompare(a.tanggal + a.jam_mulai); });
}

/* ==================== LAMPIRAN MODUL KLASIKAL ==================== */

var TIPE_LAMPIRAN = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
var MAKS_LAMPIRAN = 5 * 1024 * 1024;

function lampiranUnggah_(ctx, d) {
  var nama = String(d.nama || '').replace(/[\\/:*?"<>|]+/g, '_').substring(0, 150);
  var ext = (nama.split('.').pop() || '').toLowerCase();
  if (!TIPE_LAMPIRAN[ext]) throw galat_('Jenis berkas tidak diizinkan. Gunakan PDF, Word, PowerPoint, Excel, JPG, atau PNG.');
  var b64 = String(d.base64 || '');
  if (!/^[A-Za-z0-9+/=]+$/.test(b64)) throw galat_('Berkas tidak valid.');
  var bytes = Utilities.base64Decode(b64);
  if (!bytes.length || bytes.length > MAKS_LAMPIRAN) throw galat_('Ukuran berkas maksimal 5 MB.');
  var folder = folder_('FOLDER_LAMPIRAN', 'SIMBA BK - Lampiran Modul (rahasia)');
  var file = folder.createFile(Utilities.newBlob(bytes, TIPE_LAMPIRAN[ext], nama));
  log_('unggah_lampiran', 'ModulKlasikal', file.getId(), nama);
  return { id: file.getId(), nama: nama };
}

/** Hanya berkas yang tercatat sebagai lampiran modul yang boleh diunduh. */
function lampiranUnduh_(ctx, d) {
  var id = String(d.id || '');
  var modul = aktif_('ModulKlasikal').filter(function (m) { return m.lampiran_id && m.lampiran_id === id; })[0];
  if (!modul) throw galat_('Lampiran tidak ditemukan.');
  var blob = DriveApp.getFileById(id).getBlob();
  return { nama: modul.lampiran_nama || blob.getName(), mime: blob.getContentType(), base64: Utilities.base64Encode(blob.getBytes()) };
}

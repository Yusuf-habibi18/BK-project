/**
 * SIMBA BK — F-02 Dashboard. Semua angka dihitung dari spreadsheet; tidak ada isi catatan rahasia.
 */

function dashboard_(ctx) {
  wajibPeran_(ctx, 'dashboard');
  var hari = hariIni_();
  var b = { mulai: awalBulan_(hari), selesai: akhirBulan_(hari), hari: hari };
  if (ctx.peran === 'guru_bk') return dashGuru_(ctx, b);
  if (ctx.peran === 'kepala_bk') return dashKepala_(ctx, b);
  if (ctx.peran === 'admin') return dashAdmin_(ctx, b);
  return dashWali_(ctx, b);
}

function enamBulan_(hari) {
  var p = hari.split('-').map(Number);
  var hasil = [];
  for (var i = 5; i >= 0; i--) {
    var d = new Date(Date.UTC(p[0], p[1] - 1 - i, 1));
    hasil.push(d.toISOString().substring(0, 7));
  }
  return hasil;
}

function grafikSesi_(sesi, hari) {
  var bulan = enamBulan_(hari);
  var perBulan = bulan.map(function (m) {
    return {
      bulan: m, label: BULAN_ID[Number(m.substring(5)) - 1].substring(0, 3) + ' ' + m.substring(2, 4),
      jumlah: sesi.filter(function (x) { return x.tanggal.substring(0, 7) === m; }).length
    };
  });
  var awal = bulan[0] + '-01';
  var dalam = sesi.filter(function (x) { return x.tanggal >= awal; });
  var perBidang = PILIHAN.bidang.map(function (bd) {
    return { bidang: bd, jumlah: dalam.filter(function (x) { return x.bidang === bd; }).length };
  });
  return { perBulan: perBulan, perBidang: perBidang };
}

function statusTL_(daftar) {
  var c = hitung_(daftar, function (t) { return t.status; });
  return { belum: c.belum || 0, proses: c.proses || 0, selesai: c.selesai || 0, batal: c.batal || 0,
    terlambat: daftar.filter(terlambat_).length };
}

/** Aktivitas terbaru (hanya data administratif). */
function aktivitas_(ctx, sesi, jurnal, rujukan) {
  var user = petaId_('Pengguna');
  var a = [];
  sesi.forEach(function (x) {
    var r = ringkasSesi_(x);
    a.push({ waktu: x.dibuat_pada, urut: x.tanggal, jenis: 'sesi', judul: 'Sesi ' + x.kode + ' · ' + r.siswa,
      ket: (x.status === 'dijadwalkan' ? 'Dijadwalkan ' : 'Konseling ') + 'bidang ' + x.bidang +
        (ctx.peran === 'kepala_bk' ? ' · ' + r.konselor : ''), id: x.id });
  });
  jurnal.forEach(function (j) {
    a.push({ waktu: j.dibuat_pada, urut: j.tanggal + j.jam_mulai, jenis: 'jurnal', judul: j.judul,
      ket: j.kategori + (ctx.peran === 'kepala_bk' ? ' · ' + namaPengguna_(user, j.guru_id) : ''), id: j.id });
  });
  rujukan.forEach(function (r) {
    var rr = ringkasRujukan_(r);
    a.push({ waktu: r.dibuat_pada, urut: r.tanggal, jenis: 'rujukan', judul: 'Rujukan ' + rr.siswa, ket: 'Dari ' + rr.pengaju + ' · ' + r.status, id: r.id });
  });
  return a.sort(function (x, y) {
    return String(y.waktu).localeCompare(String(x.waktu)) || String(y.urut).localeCompare(String(x.urut));
  }).slice(0, 7);
}

/** Notifikasi ringan untuk ikon lonceng — tanpa isi rahasia. */
function notifikasi_(ctx) {
  wajibPeran_(ctx, 'dashboard');
  var hari = hariIni_(), besok = tambahHari_(hari, 1);
  var item = [];
  if (ctx.peran === 'guru_bk' || ctx.peran === 'kepala_bk') {
    aktif_('Rujukan').filter(function (r) {
      return r.status === 'diajukan' && (ctx.peran === 'kepala_bk' || r.guru_bk_id === ctx.id);
    }).forEach(function (r) {
      var rr = ringkasRujukan_(r);
      item.push({ jenis: 'rujukan', judul: 'Rujukan baru: ' + rr.siswa, ket: rr.kelas + ' · urgensi ' + r.urgensi,
        waktu: r.dibuat_pada, hal: 'rujukan', penting: r.urgensi === 'tinggi' });
    });
    tlTerlihat_(ctx).filter(terlambat_).forEach(function (t) {
      var tt = ringkasTL_(t, ctx);
      item.push({ jenis: 'tl', judul: 'Tindak lanjut terlambat', ket: tt.judul + ' · tenggat ' + t.tenggat,
        waktu: t.tenggat, hal: 'tindaklanjut', penting: true });
    });
  }
  if (ctx.peran === 'guru_bk') {
    aktif_('Sesi').filter(function (x) {
      return x.konselor_id === ctx.id && x.status === 'dijadwalkan' && (x.tanggal === hari || x.tanggal === besok);
    }).forEach(function (x) {
      var r = ringkasSesi_(x);
      item.push({ jenis: 'jadwal', judul: (x.tanggal === hari ? 'Hari ini ' : 'Besok ') + x.jam_mulai + ' · ' + r.siswa,
        ket: 'Sesi ' + x.kode, waktu: x.tanggal, hal: 'konseling' });
    });
  }
  if (ctx.peran === 'wali_kelas') {
    var batas = tambahHari_(hari, -14);
    aktif_('Rujukan').filter(function (r) {
      return r.pengaju_id === ctx.id && r.status !== 'diajukan' && r.diubah_pada.substring(0, 10) >= batas;
    }).forEach(function (r) {
      var rr = ringkasRujukan_(r);
      item.push({ jenis: 'rujukan', judul: 'Rujukan ' + rr.siswa + ' ' + r.status, ket: 'Ditanggapi ' + rr.guru_bk,
        waktu: r.diubah_pada, hal: 'rujukan', penting: r.status === 'ditolak' });
    });
  }
  if (ctx.peran === 'admin') {
    var tanpa = aktif_('Siswa').filter(function (s) { return s.status === 'aktif' && !s.guru_bk_id; }).length;
    if (tanpa) item.push({ jenis: 'siswa', judul: tanpa + ' siswa belum memiliki guru BK', ket: 'Tetapkan di Data Siswa', hal: 'siswa', waktu: '' });
    var seminggu = tambahHari_(hari, -7);
    var ditolak = bacaSemua_('Log').filter(function (l) {
      return (l.aksi === 'akses_ditolak' || l.aksi === 'login_gagal') && l.waktu.substring(0, 10) >= seminggu;
    }).length;
    if (ditolak) item.push({ jenis: 'keamanan', judul: ditolak + ' percobaan akses ditolak (7 hari)', ket: 'Periksa log aktivitas',
      hal: 'pengaturan', param: { tab: 'log' }, waktu: '', penting: true });
  }
  item.sort(function (a, c) { return (c.penting ? 1 : 0) - (a.penting ? 1 : 0); });
  return { jumlah: item.length, item: item.slice(0, 12) };
}

function dashGuru_(ctx, b) {
  var sesiSaya = aktif_('Sesi').filter(function (x) { return x.konselor_id === ctx.id && x.status !== 'dibatalkan'; });
  var tl = tlTerlihat_(ctx).filter(function (t) { return t.status === 'belum' || t.status === 'proses'; });
  var jurnal = aktif_('Jurnal').filter(function (j) {
    return j.guru_id === ctx.id && dalamRentang_(j.tanggal, b.mulai, b.selesai);
  });
  var jadwal = sesiSaya.filter(function (x) { return x.status === 'dijadwalkan' && x.tanggal >= b.hari; })
    .map(function (x) { var o = ringkasSesi_(x); o.keterangan = 'Sesi terjadwal'; return o; });
  sesiSaya.forEach(function (x) {
    if (x.status === 'selesai' && x.jadwal_berikutnya && x.jadwal_berikutnya >= b.hari) {
      var o = ringkasSesi_(x);
      o.tanggal = x.jadwal_berikutnya;
      o.jam_mulai = '';
      o.keterangan = 'Pertemuan lanjutan dari ' + x.kode;
      jadwal.push(o);
    }
  });
  jadwal.sort(function (a, c) { return (a.tanggal + a.jam_mulai).localeCompare(c.tanggal + c.jam_mulai); });
  return {
    peran: 'guru_bk',
    stat: {
      siswaBinaan: aktif_('Siswa').filter(function (s) { return s.guru_bk_id === ctx.id && s.status === 'aktif'; }).length,
      sesiBulanIni: sesiSaya.filter(function (x) { return dalamRentang_(x.tanggal, b.mulai, b.selesai); }).length,
      totalSesi: sesiSaya.length,
      tlTertunda: tl.length,
      tlTerlambat: tl.filter(terlambat_).length,
      rujukanBaru: aktif_('Rujukan').filter(function (r) { return r.guru_bk_id === ctx.id && r.status === 'diajukan'; }).length,
      jurnalBulanIni: jurnal.length,
      menitJurnal: jurnal.reduce(function (s, j) { return s + durasiMenit_(j.jam_mulai, j.jam_selesai); }, 0),
      jurnalHariIni: jurnal.filter(function (j) { return j.tanggal === b.hari; }).length
    },
    jadwal: jadwal.slice(0, 6),
    tindakLanjut: tl.map(function (t) { return ringkasTL_(t, ctx); })
      .sort(function (a, c) { return String(a.tenggat).localeCompare(String(c.tenggat)); }).slice(0, 5),
    jurnalTerbaru: jurnal.map(function (j) { return ringkasJurnal_(j, ctx); })
      .sort(function (a, c) { return (c.tanggal + c.jam_mulai).localeCompare(a.tanggal + a.jam_mulai); }).slice(0, 5),
    grafik: grafikSesi_(sesiSaya, b.hari),
    tlStatus: statusTL_(tlTerlihat_(ctx)),
    aktivitas: aktivitas_(ctx, sesiSaya,
      aktif_('Jurnal').filter(function (j) { return j.guru_id === ctx.id; }),
      aktif_('Rujukan').filter(function (r) { return r.guru_bk_id === ctx.id; }))
  };
}

function dashKepala_(ctx, b) {
  var sesi = aktif_('Sesi').filter(function (x) { return x.status !== 'dibatalkan'; });
  var sesiBulan = sesi.filter(function (x) { return dalamRentang_(x.tanggal, b.mulai, b.selesai); });
  var tl = aktif_('TindakLanjut').filter(function (t) { return t.status === 'belum' || t.status === 'proses'; });
  var jurnalBulan = aktif_('Jurnal').filter(function (j) { return dalamRentang_(j.tanggal, b.mulai, b.selesai); });
  var siswaUnik = {};
  sesiBulan.forEach(function (x) { siswaUnik[x.siswa_id] = 1; });
  var sesiPeta = petaId_('Sesi');
  var guru = aktif_('Pengguna').filter(function (u) { return u.peran === 'guru_bk' && penggunaAktif_(u); })
    .map(function (u) {
      var jr = jurnalBulan.filter(function (j) { return j.guru_id === u.id; });
      var tlg = tl.filter(function (t) { var x = sesiPeta[t.sesi_id]; return x && x.konselor_id === u.id; });
      return {
        id: u.id, nama: u.nama,
        binaan: aktif_('Siswa').filter(function (s) { return s.guru_bk_id === u.id && s.status === 'aktif'; }).length,
        sesiBulanIni: sesiBulan.filter(function (x) { return x.konselor_id === u.id; }).length,
        jurnalBulanIni: jr.length,
        menitJurnal: jr.reduce(function (s, j) { return s + durasiMenit_(j.jam_mulai, j.jam_selesai); }, 0),
        tlTertunda: tlg.length,
        tlTerlambat: tlg.filter(terlambat_).length
      };
    });
  return {
    peran: 'kepala_bk',
    stat: {
      siswaAktif: aktif_('Siswa').filter(function (s) { return s.status === 'aktif'; }).length,
      siswaDilayani: Object.keys(siswaUnik).length,
      sesiBulanIni: sesiBulan.length,
      tlTertunda: tl.length,
      tlTerlambat: tl.filter(terlambat_).length,
      rujukanBaru: aktif_('Rujukan').filter(function (r) { return r.status === 'diajukan'; }).length,
      jurnalBulanIni: jurnalBulan.length
    },
    guru: guru,
    rujukanTerbaru: rujukanDaftar_(ctx).slice(0, 5).map(function (r) { r.alasan = ''; return r; }),
    grafik: grafikSesi_(sesi, b.hari),
    tlStatus: statusTL_(aktif_('TindakLanjut')),
    aktivitas: aktivitas_(ctx, sesi, aktif_('Jurnal'), aktif_('Rujukan'))
  };
}

function dashAdmin_(ctx, b) {
  var siswa = aktif_('Siswa').filter(function (s) { return s.status === 'aktif'; });
  var user = aktif_('Pengguna').filter(penggunaAktif_);
  var kelas = petaId_('Kelas');
  var perJurusan = {};
  siswa.forEach(function (s) {
    var j = (kelas[s.kelas_id] || {}).jurusan || 'Tanpa jurusan';
    perJurusan[j] = (perJurusan[j] || 0) + 1;
  });
  var ta = aktif_('TahunAjaran').filter(function (t) { return t.aktif === 'TRUE'; })[0];
  var userPeta = petaId_('Pengguna');
  var log = bacaSemua_('Log').slice(-8).reverse().map(function (l) {
    return { waktu: l.waktu, pengguna: namaPengguna_(userPeta, l.pengguna_id) || '—', aksi: l.aksi, tab: l.tab };
  });
  return {
    peran: 'admin',
    stat: {
      siswaAktif: siswa.length,
      penggunaAktif: user.length,
      kelas: aktif_('Kelas').length,
      tanpaGuruBK: siswa.filter(function (s) { return !s.guru_bk_id; }).length
    },
    perPeran: PILIHAN.peran.map(function (p) {
      return { peran: p, jumlah: user.filter(function (u) { return u.peran === p; }).length };
    }),
    perJurusan: Object.keys(perJurusan).sort().map(function (k) { return { jurusan: k, jumlah: perJurusan[k] }; }),
    tahunAjaran: ta ? { nama: ta.nama, semester: ta.semester, mulai: ta.mulai, selesai: ta.selesai } : null,
    log: log
  };
}

function dashWali_(ctx, b) {
  var kelasIds = kelasWali_(ctx);
  var kelas = aktif_('Kelas').filter(function (k) { return kelasIds.indexOf(k.id) >= 0; }).map(function (k) { return k.nama; });
  var rujukan = rujukanDaftar_(ctx);
  var perStatus = PILIHAN.status_rujukan.map(function (st) {
    return { status: st, jumlah: rujukan.filter(function (r) { return r.status === st; }).length };
  });
  return {
    peran: 'wali_kelas',
    kelas: kelas,
    stat: {
      siswa: siswaTerlihat_(ctx).filter(function (s) { return s.status === 'aktif'; }).length,
      rujukan: rujukan.length,
      rujukanProses: rujukan.filter(function (r) { return ['diajukan', 'diterima', 'dijadwalkan'].indexOf(r.status) >= 0; }).length,
      rujukanSelesai: rujukan.filter(function (r) { return r.status === 'selesai'; }).length
    },
    perStatus: perStatus,
    rujukanTerbaru: rujukan.slice(0, 6)
  };
}

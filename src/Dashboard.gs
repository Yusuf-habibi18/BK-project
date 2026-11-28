/**
 * SIMBA BK (versi lengkap) — F-01 Dasbor & Analitik. Semua angka dihitung dari spreadsheet;
 * tidak ada isi catatan konseling.
 */

function enamBulan_(hari) {
  var p = hari.split('-').map(Number);
  var hasil = [];
  for (var i = 5; i >= 0; i--) hasil.push(new Date(Date.UTC(p[0], p[1] - 1 - i, 1)).toISOString().substring(0, 7));
  return hasil;
}

function labelBulan_(m) { return BULAN_ID[Number(m.substring(5)) - 1].substring(0, 3) + ' ' + m.substring(2, 4); }

/** Layanan yang terlaksana (individual, kelompok, klasikal) — dipakai dasbor dan laporan. */
function layananTerlaksana_() {
  var a = [];
  aktif_('Konseling').forEach(function (x) {
    if (x.status !== 'dibatalkan') a.push({ jenis: 'individual', tanggal: x.tanggal, bidang: x.bidang });
  });
  aktif_('Kelompok').forEach(function (g) { a.push({ jenis: 'kelompok', tanggal: g.tanggal, bidang: g.bidang }); });
  aktif_('ModulKlasikal').forEach(function (m) {
    if (m.tanggal_pelaksanaan && m.tanggal_pelaksanaan <= hariIni_()) a.push({ jenis: 'klasikal', tanggal: m.tanggal_pelaksanaan, bidang: m.bidang });
  });
  return a;
}

function adaDataContoh_() {
  return Object.keys(SKEMA).some(function (t) {
    return t !== 'Log' && bacaSemua_(t).some(function (r) { return r.contoh === 'TRUE'; });
  });
}

function dashboard_() {
  var hari = hariIni_();
  var bMulai = awalBulan_(hari), bSelesai = akhirBulan_(hari);
  var siswa = aktif_('Siswa').filter(function (s) { return s.status === 'aktif'; });
  var perlu = perluPendampingan_();
  var siswaPeta = petaId_('Siswa');
  var perluAktif = Object.keys(perlu).filter(function (id) {
    return siswaPeta[id] && siswaPeta[id].dihapus !== 'TRUE' && siswaPeta[id].status === 'aktif';
  });
  var kasus = aktif_('Kasus');
  var kasusAktif = kasus.filter(function (k) { return k.status === 'baru' || k.status === 'ditangani'; });
  var mendatang = aktif_('Jadwal').filter(function (j) {
    return (j.status === 'terjadwal' || j.status === 'berlangsung') && j.tanggal >= hari;
  }).sort(function (a, b) { return (a.tanggal + a.jam_mulai).localeCompare(b.tanggal + b.jam_mulai); });
  var layanan = layananTerlaksana_();
  var jurnalBulan = aktif_('Jurnal').filter(function (j) { return dalamRentang_(j.tanggal, bMulai, bSelesai); });
  var bulan = enamBulan_(hari);
  var awal6 = bulan[0] + '-01';
  var sebaran = {};
  PILIHAN.bidang.forEach(function (b) { sebaran[b] = 0; });
  layanan.concat(kasus.map(function (k) { return { tanggal: k.tanggal, bidang: k.bidang }; })).forEach(function (x) {
    if (x.tanggal >= awal6 && sebaran[x.bidang] !== undefined) sebaran[x.bidang]++;
  });
  var tl = aktif_('TindakLanjut');
  var kelasPeta = petaId_('Kelas'), kelompokPeta = petaId_('Kelompok');

  return {
    kosong: siswa.length === 0 && aktif_('Kelas').length === 0,
    adaContoh: adaDataContoh_(),
    stat: {
      siswa: siswa.length,
      perlu: perluAktif.length,
      kasusAktif: kasusAktif.length,
      kasusBerat: kasusAktif.filter(function (k) { return k.tingkat === 'berat'; }).length,
      jadwalMendatang: mendatang.length,
      jadwalHariIni: mendatang.filter(function (j) { return j.tanggal === hari; }).length,
      layananBulanIni: layanan.filter(function (x) { return dalamRentang_(x.tanggal, bMulai, bSelesai); }).length,
      jurnalBulanIni: jurnalBulan.length,
      menitJurnal: jurnalBulan.reduce(function (s, j) { return s + durasiMenit_(j.jam_mulai, j.jam_selesai); }, 0)
    },
    jadwal: mendatang.slice(0, 6).map(function (j) {
      var o = bersihBaris_(j);
      o.sasaran = j.jenis === 'individual' ? infoSiswa_(j.siswa_id).siswa
        : (j.jenis === 'kelompok' ? namaKolom_(kelompokPeta, j.kelompok_id) : namaKolom_(kelasPeta, j.kelas_id));
      return o;
    }),
    perluPendampingan: perluAktif.slice(0, 8).map(function (id) {
      var s = infoSiswa_(id);
      return { id: id, nama: s.siswa, kelas: s.kelas, alasan: perlu[id] };
    }),
    grafik: {
      sebaranBidang: PILIHAN.bidang.map(function (b) { return { bidang: b, jumlah: sebaran[b] }; }),
      volume: bulan.map(function (m) {
        var di = layanan.filter(function (x) { return x.tanggal.substring(0, 7) === m; });
        return { bulan: m, label: labelBulan_(m), jumlah: di.length,
          individual: di.filter(function (x) { return x.jenis === 'individual'; }).length,
          kelompok: di.filter(function (x) { return x.jenis === 'kelompok'; }).length,
          klasikal: di.filter(function (x) { return x.jenis === 'klasikal'; }).length };
      }),
      kasus: {
        total: kasus.length,
        selesai: kasus.filter(function (k) { return k.status === 'selesai'; }).length,
        ditangani: kasus.filter(function (k) { return k.status === 'ditangani'; }).length,
        baru: kasus.filter(function (k) { return k.status === 'baru'; }).length,
        dirujuk: kasus.filter(function (k) { return k.status === 'dirujuk'; }).length
      },
      tindakLanjut: {
        belum: tl.filter(function (t) { return t.status === 'belum'; }).length,
        proses: tl.filter(function (t) { return t.status === 'proses'; }).length,
        selesai: tl.filter(function (t) { return t.status === 'selesai'; }).length,
        terlambat: tl.filter(terlambat_).length
      }
    }
  };
}

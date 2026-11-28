/**
 * SIMBA BK — F-08 Laporan.
 * Pratinjau, PDF, dan Excel dibangun dari satu fungsi data (laporanData_) sehingga angkanya selalu sama.
 * Laporan tidak pernah membaca tab CatatanRahasia.
 */

var JUDUL_LAPORAN = {
  konseling: 'Rekap Konseling Individual',
  jurnal: 'Jurnal Kegiatan BK',
  layanan: 'Rekap Layanan BK',
  tindak_lanjut: 'Laporan Tindak Lanjut',
  rujukan: 'Laporan Rujukan',
  siswa: 'Rekap Data Siswa'
};

var LABEL_PERAN = { admin: 'Admin Sekolah', kepala_bk: 'Koordinator BK', guru_bk: 'Guru BK', wali_kelas: 'Wali Kelas' };

function formatDurasi_(menit) {
  var j = Math.floor(menit / 60), m = menit % 60;
  return (j ? j + ' jam ' : '') + (m || !j ? m + ' menit' : '').trim();
}

function kapital_(s) { return s ? String(s).charAt(0).toUpperCase() + String(s).substring(1).replace(/_/g, ' ') : ''; }

/** Validasi jenis & filter sesuai hak akses. Guru BK selalu dibatasi ke datanya sendiri. */
function filterLaporan_(ctx, d) {
  var jenis = String(d.jenis || '');
  if (PILIHAN.jenis_laporan.indexOf(jenis) < 0) throw galat_('Jenis laporan tidak valid.');
  if (jenis === 'siswa') wajibPeran_(ctx, 'laporan.siswa');
  else wajibPeran_(ctx, 'laporan.bk');
  var p = periode_(d);
  var guru = '';
  if (ctx.peran === 'guru_bk') guru = ctx.id;
  else if (ctx.peran === 'kepala_bk' && d.guru_id) {
    var g = cariId_('Pengguna', String(d.guru_id));
    if (!g || g.peran !== 'guru_bk') throw galat_('Guru BK tidak valid.');
    guru = g.id;
  }
  var kelas = '';
  if (d.kelas_id) kelas = wajibAda_('Kelas', String(d.kelas_id), 'Kelas').id;
  return { jenis: jenis, mulai: p.mulai, selesai: p.selesai, guru_id: guru, kelas_id: kelas };
}

function laporanData_(ctx, d) {
  var f = filterLaporan_(ctx, d);
  var siswaPeta = petaId_('Siswa'), kelasPeta = petaId_('Kelas'), user = petaId_('Pengguna');
  var diKelas = function (siswaId) { return !f.kelas_id || ((siswaPeta[siswaId] || {}).kelas_id === f.kelas_id); };
  var namaSiswa = function (id) { return (siswaPeta[id] || {}).nama || ''; };
  var namaKelas = function (id) { return (kelasPeta[(siswaPeta[id] || {}).kelas_id] || {}).nama || ''; };
  var filterTeks = [];
  if (f.jenis !== 'siswa') filterTeks.push('Periode ' + formatTanggalId_(f.mulai) + ' – ' + formatTanggalId_(f.selesai));
  if (f.guru_id) filterTeks.push('Guru BK: ' + namaPengguna_(user, f.guru_id));
  if (f.kelas_id) filterTeks.push('Kelas: ' + kelasPeta[f.kelas_id].nama);
  var data = {
    jenis: f.jenis, judul: JUDUL_LAPORAN[f.jenis], filter: f, filterTeks: filterTeks.join(' · ') || 'Semua data',
    ringkasan: [], tabel: []
  };

  var sesiAll = aktif_('Sesi').filter(function (x) {
    return (!f.guru_id || x.konselor_id === f.guru_id) && diKelas(x.siswa_id);
  });
  var sesiP = sesiAll.filter(function (x) { return dalamRentang_(x.tanggal, f.mulai, f.selesai); });
  var jurnalP = aktif_('Jurnal').filter(function (j) {
    return dalamRentang_(j.tanggal, f.mulai, f.selesai) && (!f.guru_id || j.guru_id === f.guru_id) &&
      (!f.kelas_id || (j.siswa_id && diKelas(j.siswa_id)));
  });
  var sesiPeta = petaId_('Sesi');
  var tlFilter = function (t) {
    var x = sesiPeta[t.sesi_id] || {};
    return (!f.guru_id || x.konselor_id === f.guru_id || t.penanggung_jawab_id === f.guru_id) && diKelas(t.siswa_id);
  };
  var rujukanP = aktif_('Rujukan').filter(function (r) {
    return dalamRentang_(r.tanggal, f.mulai, f.selesai) && (!f.guru_id || r.guru_bk_id === f.guru_id) && diKelas(r.siswa_id);
  });

  if (f.jenis === 'konseling') {
    var unik = {};
    sesiP.forEach(function (x) { unik[x.siswa_id] = 1; });
    var st = hitung_(sesiP, function (x) { return x.status; });
    data.ringkasan = [
      { label: 'Jumlah sesi', nilai: sesiP.length },
      { label: 'Siswa dilayani', nilai: Object.keys(unik).length },
      { label: 'Selesai', nilai: st.selesai || 0 },
      { label: 'Dijadwalkan', nilai: st.dijadwalkan || 0 },
      { label: 'Dibatalkan', nilai: st.dibatalkan || 0 }
    ];
    data.tabel.push({
      judul: 'Sesi per bidang layanan', kolom: ['Bidang', 'Jumlah sesi'],
      baris: PILIHAN.bidang.map(function (b) {
        return [kapital_(b), sesiP.filter(function (x) { return x.bidang === b; }).length];
      })
    });
    data.tabel.push({
      judul: 'Daftar sesi konseling',
      kolom: ['No', 'Kode', 'Tanggal', 'Jam', 'Siswa', 'Kelas', 'Jenis', 'Bidang', 'Status', 'Konselor'],
      baris: sesiP.sort(function (a, b) { return (a.tanggal + a.jam_mulai).localeCompare(b.tanggal + b.jam_mulai); })
        .map(function (x, i) {
          return [i + 1, x.kode, x.tanggal, x.jam_mulai + (x.jam_selesai ? '–' + x.jam_selesai : ''), namaSiswa(x.siswa_id),
            namaKelas(x.siswa_id), kapital_(x.jenis), kapital_(x.bidang), kapital_(x.status),
            namaPengguna_(user, x.konselor_id)];
        })
    });
  } else if (f.jenis === 'jurnal') {
    var total = jurnalP.reduce(function (s, j) { return s + durasiMenit_(j.jam_mulai, j.jam_selesai); }, 0);
    var hari = {};
    jurnalP.forEach(function (j) { hari[j.tanggal] = 1; });
    data.ringkasan = [
      { label: 'Jumlah kegiatan', nilai: jurnalP.length },
      { label: 'Total durasi', nilai: formatDurasi_(total) },
      { label: 'Hari aktif tercatat', nilai: Object.keys(hari).length }
    ];
    data.tabel.push({
      judul: 'Rekap per kategori', kolom: ['Kategori', 'Jumlah kegiatan', 'Durasi'],
      baris: PILIHAN.kategori_jurnal.map(function (k) {
        var js = jurnalP.filter(function (j) { return j.kategori === k; });
        return [k, js.length, formatDurasi_(js.reduce(function (s, j) { return s + durasiMenit_(j.jam_mulai, j.jam_selesai); }, 0))];
      }).filter(function (r) { return r[1] > 0; })
    });
    data.tabel.push({
      judul: 'Rincian kegiatan',
      kolom: ['No', 'Tanggal', 'Jam', 'Kategori', 'Kegiatan', 'Uraian', 'Hasil', 'Guru BK'],
      baris: jurnalP.sort(function (a, b) { return (a.tanggal + a.jam_mulai).localeCompare(b.tanggal + b.jam_mulai); })
        .map(function (j, i) {
          var sesi = j.sesi_id ? sesiPeta[j.sesi_id] : null;
          return [i + 1, j.tanggal, j.jam_mulai + '–' + j.jam_selesai, j.kategori,
            j.judul + (sesi && sesi.dihapus !== 'TRUE' ? ' (sesi ' + sesi.kode + ')' : ''), j.uraian, j.hasil,
            namaPengguna_(user, j.guru_id)];
        })
    });
  } else if (f.jenis === 'layanan') {
    var bulan = [];
    var cur = f.mulai.substring(0, 7);
    while (cur <= f.selesai.substring(0, 7) && bulan.length < 24) {
      bulan.push(cur);
      cur = tambahHari_(akhirBulan_(cur + '-01'), 1).substring(0, 7);
    }
    var tlAll = aktif_('TindakLanjut').filter(tlFilter);
    var baris = bulan.map(function (m) {
      var s = sesiP.filter(function (x) { return x.tanggal.substring(0, 7) === m && x.status !== 'dibatalkan'; });
      var u = {};
      s.forEach(function (x) { u[x.siswa_id] = 1; });
      var j = jurnalP.filter(function (x) { return x.tanggal.substring(0, 7) === m; });
      var tlDibuat = tlAll.filter(function (t) {
        return t.dibuat_pada.substring(0, 7) === m && dalamRentang_(t.dibuat_pada.substring(0, 10), f.mulai, f.selesai);
      });
      var tlSelesai = tlAll.filter(function (t) {
        return t.status === 'selesai' && t.selesai_pada.substring(0, 7) === m && dalamRentang_(t.selesai_pada, f.mulai, f.selesai);
      });
      return [BULAN_ID[Number(m.substring(5)) - 1] + ' ' + m.substring(0, 4), s.length, Object.keys(u).length,
        rujukanP.filter(function (r) { return r.tanggal.substring(0, 7) === m; }).length, tlDibuat.length,
        tlSelesai.length, j.length,
        formatDurasi_(j.reduce(function (a, x) { return a + durasiMenit_(x.jam_mulai, x.jam_selesai); }, 0))];
    });
    var jml = function (i) { return baris.reduce(function (a, r) { return a + r[i]; }, 0); };
    var unikAll = {};
    sesiP.forEach(function (x) { if (x.status !== 'dibatalkan') unikAll[x.siswa_id] = 1; });
    var totalMenit = jurnalP.reduce(function (a, x) { return a + durasiMenit_(x.jam_mulai, x.jam_selesai); }, 0);
    data.ringkasan = [
      { label: 'Sesi konseling', nilai: jml(1) },
      { label: 'Siswa dilayani', nilai: Object.keys(unikAll).length },
      { label: 'Rujukan masuk', nilai: jml(3) },
      { label: 'Tindak lanjut selesai', nilai: jml(5) },
      { label: 'Kegiatan jurnal', nilai: jml(6) }
    ];
    baris.push(['Jumlah', jml(1), Object.keys(unikAll).length, jml(3), jml(4), jml(5), jml(6), formatDurasi_(totalMenit)]);
    data.tabel.push({
      judul: 'Rekap per bulan',
      kolom: ['Bulan', 'Sesi konseling', 'Siswa dilayani', 'Rujukan masuk', 'TL dibuat', 'TL selesai',
        'Kegiatan jurnal', 'Durasi kegiatan'],
      baris: baris, barisTotal: true
    });
    data.tabel.push({
      judul: 'Sesi per bidang layanan', kolom: ['Bidang', 'Jumlah sesi'],
      baris: PILIHAN.bidang.map(function (b) {
        return [kapital_(b), sesiP.filter(function (x) { return x.bidang === b && x.status !== 'dibatalkan'; }).length];
      })
    });
    if (ctx.peran === 'kepala_bk' && !f.guru_id) {
      data.tabel.push({
        judul: 'Rekap per guru BK', kolom: ['Guru BK', 'Sesi konseling', 'Kegiatan jurnal', 'Durasi kegiatan'],
        baris: aktif_('Pengguna').filter(function (u) { return u.peran === 'guru_bk'; }).map(function (u) {
          var jj = jurnalP.filter(function (x) { return x.guru_id === u.id; });
          return [u.nama, sesiP.filter(function (x) { return x.konselor_id === u.id && x.status !== 'dibatalkan'; }).length,
            jj.length, formatDurasi_(jj.reduce(function (a, x) { return a + durasiMenit_(x.jam_mulai, x.jam_selesai); }, 0))];
        })
      });
    }
  } else if (f.jenis === 'tindak_lanjut') {
    var tl = aktif_('TindakLanjut').filter(function (t) { return tlFilter(t) && dalamRentang_(t.tenggat, f.mulai, f.selesai); });
    var c = hitung_(tl, function (t) { return t.status; });
    data.ringkasan = [
      { label: 'Jumlah tindak lanjut', nilai: tl.length },
      { label: 'Selesai', nilai: c.selesai || 0 },
      { label: 'Dalam proses', nilai: c.proses || 0 },
      { label: 'Belum dimulai', nilai: c.belum || 0 },
      { label: 'Terlambat', nilai: tl.filter(terlambat_).length }
    ];
    data.tabel.push({
      judul: 'Daftar tindak lanjut',
      kolom: ['No', 'Tindak lanjut', 'Siswa', 'Kelas', 'Sesi', 'Penanggung jawab', 'Tenggat', 'Status', 'Keterangan'],
      baris: tl.sort(function (a, b) { return a.tenggat.localeCompare(b.tenggat); }).map(function (t, i) {
        var ket = t.status === 'selesai' ? 'Selesai ' + t.selesai_pada + (t.selesai_pada > t.tenggat ? ' (lewat tenggat)' : '')
          : (terlambat_(t) ? 'Terlambat' : '');
        return [i + 1, t.judul, namaSiswa(t.siswa_id), namaKelas(t.siswa_id), (sesiPeta[t.sesi_id] || {}).kode || '',
          namaPengguna_(user, t.penanggung_jawab_id), t.tenggat, kapital_(t.status), ket];
      })
    });
  } else if (f.jenis === 'rujukan') {
    var cr = hitung_(rujukanP, function (r) { return r.status; });
    data.ringkasan = PILIHAN.status_rujukan.map(function (s) { return { label: kapital_(s), nilai: cr[s] || 0 }; });
    data.ringkasan.unshift({ label: 'Jumlah rujukan', nilai: rujukanP.length });
    data.tabel.push({
      judul: 'Daftar rujukan',
      kolom: ['No', 'Tanggal', 'Siswa', 'Kelas', 'Pengaju', 'Bidang', 'Urgensi', 'Status', 'Guru BK', 'Sesi'],
      baris: rujukanP.sort(function (a, b) { return a.tanggal.localeCompare(b.tanggal); }).map(function (r, i) {
        var s = r.sesi_id ? sesiPeta[r.sesi_id] : null;
        return [i + 1, r.tanggal, namaSiswa(r.siswa_id), namaKelas(r.siswa_id), namaPengguna_(user, r.pengaju_id),
          kapital_(r.bidang), kapital_(r.urgensi), kapital_(r.status), namaPengguna_(user, r.guru_bk_id),
          s && s.dihapus !== 'TRUE' ? s.kode : ''];
      })
    });
  } else if (f.jenis === 'siswa') {
    var siswa = aktif_('Siswa').filter(function (s) { return !f.kelas_id || s.kelas_id === f.kelas_id; });
    var cs = hitung_(siswa, function (s) { return s.status; });
    data.ringkasan = [{ label: 'Jumlah siswa', nilai: siswa.length }].concat(PILIHAN.status_siswa.map(function (s) {
      return { label: kapital_(s), nilai: cs[s] || 0 };
    }));
    var kelasList = aktif_('Kelas').filter(function (k) { return !f.kelas_id || k.id === f.kelas_id; })
      .sort(function (a, b) { return a.nama.localeCompare(b.nama); });
    data.tabel.push({
      judul: 'Rekap per kelas (siswa aktif)', kolom: ['Kelas', 'Jurusan', 'Laki-laki', 'Perempuan', 'Jumlah'],
      baris: kelasList.map(function (k) {
        var sk = siswa.filter(function (s) { return s.kelas_id === k.id && s.status === 'aktif'; });
        var l = sk.filter(function (s) { return s.jenis_kelamin === 'L'; }).length;
        return [k.nama, k.jurusan, l, sk.length - l, sk.length];
      })
    });
    data.tabel.push({
      judul: 'Daftar siswa', kolom: ['No', 'NIS', 'NISN', 'Nama', 'L/P', 'Kelas', 'Jurusan', 'Status', 'Guru BK'],
      baris: siswa.sort(function (a, b) { return (namaKelas(a.id) + a.nama).localeCompare(namaKelas(b.id) + b.nama); })
        .map(function (s, i) {
          var k = kelasPeta[s.kelas_id] || {};
          return [i + 1, s.nis, s.nisn, s.nama, s.jenis_kelamin, k.nama || '', k.jurusan || '', kapital_(s.status),
            namaPengguna_(user, s.guru_bk_id)];
        })
    });
  }
  data.dibuatPada = sekarangIso_();
  data.disusunOleh = { nama: ctx.nama, peran: LABEL_PERAN[ctx.peran] };
  return data;
}

function laporanPratinjau_(ctx, d) {
  return laporanData_(ctx, d);
}

function romawi_(n) {
  return ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][n - 1];
}

function nomorBaru_() {
  var hari = hariIni_();
  var thn = hari.substring(0, 4);
  var terakhir = String(ambilSetelan_('nomor_laporan_terakhir', ''));
  var n = 1;
  if (terakhir.indexOf(thn + ':') === 0) n = (Number(terakhir.split(':')[1]) || 0) + 1;
  simpanSetelan_('nomor_laporan_terakhir', thn + ':' + n);
  return ('00' + n).slice(-3) + '/BK-SMTI/' + romawi_(Number(hari.substring(5, 7))) + '/' + thn;
}

function profilSekolah_() {
  var k = ['nama_sekolah', 'alamat_sekolah', 'kota', 'kepala_sekolah', 'nip_kepala_sekolah', 'koordinator_bk',
    'nip_koordinator_bk'];
  var o = {};
  k.forEach(function (x) { o[x] = ambilSetelan_(x, ''); });
  return o;
}

/** HTML laporan untuk PDF (semua isi di-escape). */
function htmlLaporan_(data, nomor, ctx) {
  var p = profilSekolah_();
  var u = cariId_('Pengguna', ctx.id) || {};
  var h = [];
  h.push('<html><head><meta charset="utf-8"><style>' +
    'body{font-family:Arial,Helvetica,sans-serif;font-size:10pt;color:#1E293B;margin:24px}' +
    '.kop{text-align:center;border-bottom:3px double #1E4E79;padding-bottom:8px;margin-bottom:14px}' +
    '.kop h1{font-size:15pt;margin:0;color:#1E4E79}.kop p{margin:2px 0;font-size:9pt}' +
    'h2{font-size:13pt;text-align:center;margin:6px 0 2px}.sub{text-align:center;font-size:9pt;color:#475569;margin-bottom:12px}' +
    'h3{font-size:10.5pt;margin:16px 0 6px;color:#1E4E79}' +
    'table{border-collapse:collapse;width:100%;margin-bottom:8px}th,td{border:1px solid #94A3B8;padding:4px 5px;' +
    'text-align:left;vertical-align:top;font-size:8.5pt}th{background:#E8F2FA}tr.total td{font-weight:bold;background:#F5F7FA}' +
    '.ring td{border:1px solid #CBD5E1}.ttd{width:100%;margin-top:28px}.ttd td{border:none;width:50%;text-align:center;' +
    'font-size:9.5pt}.meta{font-size:8.5pt;color:#475569}</style></head><body>');
  h.push('<div class="kop"><h1>' + escHtml_(p.nama_sekolah || 'SMK SMTI Padang') + '</h1><p>Layanan Bimbingan dan Konseling</p>' +
    (p.alamat_sekolah ? '<p>' + escHtml_(p.alamat_sekolah) + '</p>' : '') + '</div>');
  h.push('<h2>' + escHtml_(data.judul) + '</h2>');
  h.push('<div class="sub">Nomor: ' + escHtml_(nomor || '—') + '<br>' + escHtml_(data.filterTeks) + '</div>');
  if (data.ringkasan.length) {
    h.push('<table class="ring"><tr>' + data.ringkasan.map(function (r) { return '<th>' + escHtml_(r.label) + '</th>'; }).join('') +
      '</tr><tr>' + data.ringkasan.map(function (r) { return '<td>' + escHtml_(r.nilai) + '</td>'; }).join('') + '</tr></table>');
  }
  data.tabel.forEach(function (t) {
    h.push('<h3>' + escHtml_(t.judul) + '</h3>');
    if (!t.baris.length) { h.push('<p class="meta">Tidak ada data pada periode ini.</p>'); return; }
    h.push('<table><tr>' + t.kolom.map(function (k) { return '<th>' + escHtml_(k) + '</th>'; }).join('') + '</tr>');
    t.baris.forEach(function (b, i) {
      var tot = t.barisTotal && i === t.baris.length - 1;
      h.push('<tr' + (tot ? ' class="total"' : '') + '>' + b.map(function (c) { return '<td>' + escHtml_(c) + '</td>'; }).join('') + '</tr>');
    });
    h.push('</table>');
  });
  h.push('<p class="meta">Dibuat pada ' + escHtml_(formatTanggalId_(data.dibuatPada)) + ' pukul ' +
    escHtml_(data.dibuatPada.substring(11, 16)) + ' WIB oleh ' + escHtml_(ctx.nama) + '. Laporan ini tidak memuat isi catatan konseling.</p>');
  h.push('<table class="ttd"><tr><td>Mengetahui,<br>Kepala Sekolah<br><br><br><br><b>' +
    escHtml_(p.kepala_sekolah || '.............................') + '</b><br>NIP. ' + escHtml_(p.nip_kepala_sekolah || '') +
    '</td><td>' + escHtml_(p.kota || 'Padang') + ', ' + escHtml_(formatTanggalId_(hariIni_())) + '<br>' +
    escHtml_(LABEL_PERAN[ctx.peran]) + '<br><br><br><br><b>' + escHtml_(ctx.nama) + '</b><br>NIP. ' + escHtml_(u.nip || '') +
    '</td></tr></table>');
  h.push('</body></html>');
  return h.join('');
}

function namaBerkas_(data, ext) {
  var dasar = 'Laporan ' + data.judul + ' ' + (data.jenis === 'siswa' ? hariIni_() : data.filter.mulai + ' sd ' + data.filter.selesai);
  return dasar.replace(/[^\w\- ]+/g, '').replace(/\s+/g, '_') + '.' + ext;
}

/** Beri nomor, simpan PDF sebagai snapshot di folder Drive terbatas, kirim ke browser pembuat. */
function laporanSimpanPdf_(ctx, d) {
  var data = laporanData_(ctx, d);
  var nomor = nomorBaru_();
  var html = htmlLaporan_(data, nomor, ctx);
  var nama = namaBerkas_(data, 'pdf');
  var pdf = Utilities.newBlob(html, 'text/html', 'laporan.html').getAs('application/pdf').setName(nama);
  var folder = folder_('FOLDER_LAPORAN', 'SIMBA BK - Laporan (rahasia)');
  var file = folder.createFile(pdf);
  var rec = tambah_('Laporan', {
    nomor: nomor, jenis: data.jenis, periode_mulai: data.filter.mulai, periode_selesai: data.filter.selesai,
    filter: JSON.stringify({ guru_id: data.filter.guru_id, kelas_id: data.filter.kelas_id }), pembuat_id: ctx.id,
    file_pdf_id: file.getId()
  });
  log_(ctx, 'ekspor_pdf', 'Laporan', rec.id, nomor);
  return { id: rec.id, nomor: nomor, nama: nama, mime: 'application/pdf', base64: Utilities.base64Encode(pdf.getBytes()) };
}

function laporanExcel_(ctx, d) {
  var data = laporanData_(ctx, d);
  var nomor = '';
  if (d.nomor) {
    var ada = aktif_('Laporan').some(function (l) { return l.nomor === d.nomor && l.pembuat_id === ctx.id; });
    if (ada) nomor = String(d.nomor);
  }
  var p = profilSekolah_();
  var rows = [[data.judul], [p.nama_sekolah || 'SMK SMTI Padang'], ['Nomor: ' + (nomor || '—')], [data.filterTeks],
    ['Dibuat: ' + data.dibuatPada.replace('T', ' ') + ' oleh ' + ctx.nama], []];
  var tebal = [1];
  if (data.ringkasan.length) {
    tebal.push(rows.length + 1);
    rows.push(data.ringkasan.map(function (r) { return r.label; }));
    rows.push(data.ringkasan.map(function (r) { return r.nilai; }));
    rows.push([]);
  }
  data.tabel.forEach(function (t) {
    tebal.push(rows.length + 1);
    rows.push([t.judul]);
    tebal.push(rows.length + 1);
    rows.push(t.kolom);
    t.baris.forEach(function (b) { rows.push(b); });
    rows.push([]);
  });
  var lebar = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 1);
  var nilai = rows.map(function (r) {
    var x = r.map(function (c) { return typeof c === 'number' ? c : aman_(c); });
    while (x.length < lebar) x.push('');
    return x;
  });
  var temp = SpreadsheetApp.create('SIMBA BK ekspor sementara');
  try {
    var sh = temp.getSheets()[0];
    sh.setName('Laporan');
    sh.getRange(1, 1, nilai.length, lebar).setValues(nilai);
    tebal.forEach(function (r) { sh.getRange(r, 1, 1, lebar).setFontWeight('bold'); });
    sh.getRange(1, 1).setFontSize(14);
    SpreadsheetApp.flush();
    var resp = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + temp.getId() + '/export?format=xlsx', {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true
    });
    if (resp.getResponseCode() !== 200) throw new Error('Ekspor xlsx gagal: HTTP ' + resp.getResponseCode());
    log_(ctx, 'ekspor_excel', 'Laporan', '', data.judul + (nomor ? ' ' + nomor : ''));
    return {
      nama: namaBerkas_(data, 'xlsx'), base64: Utilities.base64Encode(resp.getContent()),
      mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    };
  } finally {
    DriveApp.getFileById(temp.getId()).setTrashed(true);
  }
}

function laporanCatatCetak_(ctx, d) {
  var f = filterLaporan_(ctx, d);
  log_(ctx, 'cetak_laporan', 'Laporan', '', JUDUL_LAPORAN[f.jenis]);
  return true;
}

function laporanArsip_(ctx) {
  if (!punyaIzin_(ctx, 'laporan.bk') && !punyaIzin_(ctx, 'laporan.siswa')) tolak_(ctx, 'Laporan', '', 'Arsip laporan');
  return aktif_('Laporan').filter(function (l) { return l.pembuat_id === ctx.id; }).map(function (l) {
    return { id: l.id, nomor: l.nomor, jenis: l.jenis, judul: JUDUL_LAPORAN[l.jenis] || l.jenis,
      periode_mulai: l.periode_mulai, periode_selesai: l.periode_selesai, dibuat_pada: l.dibuat_pada };
  }).sort(function (a, b) { return b.dibuat_pada.localeCompare(a.dibuat_pada); });
}

function laporanUnduh_(ctx, d) {
  var l = wajibAda_('Laporan', d.id, 'Laporan');
  wajibPemilik_(ctx, l.pembuat_id === ctx.id, 'Laporan', l.id);
  var blob = DriveApp.getFileById(l.file_pdf_id).getBlob();
  log_(ctx, 'unduh_laporan', 'Laporan', l.id, l.nomor);
  return { nama: blob.getName() || (l.nomor + '.pdf'), mime: 'application/pdf', base64: Utilities.base64Encode(blob.getBytes()) };
}

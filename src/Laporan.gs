/**
 * SIMBA BK (versi lengkap) — F-17 Evaluasi & Laporan: laporan bulanan, semester, tahunan.
 * Pratinjau, PDF, dan Excel dibangun dari satu fungsi data (laporanData_) sehingga angkanya selalu sama.
 * Laporan tidak pernah membaca tab CatatanKonseling.
 */

var JUDUL_LAPORAN = { bulanan: 'Laporan Bulanan Layanan BK', semester: 'Laporan Semester Layanan BK', tahunan: 'Laporan Tahunan Layanan BK' };

function formatDurasi_(menit) {
  var j = Math.floor(menit / 60), m = menit % 60;
  return ((j ? j + ' jam ' : '') + (m || !j ? m + ' menit' : '')).trim();
}

function kapital_(s) { return s ? String(s).charAt(0).toUpperCase() + String(s).substring(1).replace(/_/g, ' ') : ''; }

function filterLaporan_(d) {
  var jenis = String(d.jenis || '');
  if (PILIHAN.jenis_laporan.indexOf(jenis) < 0) throw galat_('Jenis laporan tidak valid.');
  var p = periode_(d);
  return { jenis: jenis, mulai: p.mulai, selesai: p.selesai };
}

function laporanData_(d) {
  var f = filterLaporan_(d);
  var dalam = function (t) { return dalamRentang_(t, f.mulai, f.selesai); };
  var siswaPeta = petaId_('Siswa'), kelasPeta = petaId_('Kelas');
  var kasus = aktif_('Kasus');
  var kasusP = kasus.filter(function (k) { return dalam(k.tanggal); });
  var kasusSelesaiP = kasus.filter(function (k) { return k.status === 'selesai' && dalam(k.selesai_pada); });
  var konselingP = aktif_('Konseling').filter(function (x) { return dalam(x.tanggal) && x.status !== 'dibatalkan'; });
  var kelompokP = aktif_('Kelompok').filter(function (g) { return dalam(g.tanggal); });
  var pesertaP = aktif_('AnggotaKelompok').filter(function (a) { return kelompokP.some(function (g) { return g.id === a.kelompok_id; }); });
  var klasikalP = aktif_('ModulKlasikal').filter(function (m) { return dalam(m.tanggal_pelaksanaan); });
  var asesmenP = aktif_('HasilAsesmen').filter(function (h) { return dalam(h.tanggal); });
  var jurnalP = aktif_('Jurnal').filter(function (j) { return dalam(j.tanggal); });
  var menitJurnal = jurnalP.reduce(function (s, j) { return s + durasiMenit_(j.jam_mulai, j.jam_selesai); }, 0);
  var tlP = aktif_('TindakLanjut').filter(function (t) { return dalam(t.tenggat); });
  var absenP = aktif_('Absensi').filter(function (a) { return dalam(a.tanggal); });
  var hitungAbsen = hitung_(absenP, function (a) { return a.status; });
  var persenHadir = absenP.length ? Math.round((hitungAbsen.H || 0) / absenP.length * 100) + '%' : '—';
  var progresP = aktif_('Progres').filter(function (p) { return dalam(p.dibuat_pada.substring(0, 10)); });

  var data = {
    jenis: f.jenis, judul: JUDUL_LAPORAN[f.jenis], filter: f,
    filterTeks: 'Periode ' + formatTanggalId_(f.mulai) + ' – ' + formatTanggalId_(f.selesai),
    ringkasan: [
      { label: 'Kasus baru', nilai: kasusP.length },
      { label: 'Kasus selesai', nilai: kasusSelesaiP.length },
      { label: 'Konseling individual', nilai: konselingP.length },
      { label: 'Bimbingan kelompok', nilai: kelompokP.length },
      { label: 'Layanan klasikal', nilai: klasikalP.length },
      { label: 'Asesmen diisi', nilai: asesmenP.length },
      { label: 'Kegiatan jurnal', nilai: jurnalP.length },
      { label: 'Kehadiran siswa', nilai: persenHadir }
    ],
    tabel: []
  };

  // 1. Rekap per bulan
  var bulan = [], cur = f.mulai.substring(0, 7);
  while (cur <= f.selesai.substring(0, 7) && bulan.length < 24) {
    bulan.push(cur);
    cur = tambahHari_(akhirBulan_(cur + '-01'), 1).substring(0, 7);
  }
  var diBulan = function (arr, kol, m) { return arr.filter(function (x) { return String(x[kol]).substring(0, 7) === m; }).length; };
  var baris = bulan.map(function (m) {
    return [BULAN_ID[Number(m.substring(5)) - 1] + ' ' + m.substring(0, 4), diBulan(kasusP, 'tanggal', m), diBulan(kasusSelesaiP, 'selesai_pada', m),
      diBulan(konselingP, 'tanggal', m), diBulan(kelompokP, 'tanggal', m), diBulan(klasikalP, 'tanggal_pelaksanaan', m),
      diBulan(jurnalP, 'tanggal', m), diBulan(tlP.filter(function (t) { return t.status === 'selesai'; }), 'selesai_pada', m)];
  });
  var jml = function (i) { return baris.reduce(function (a, r) { return a + r[i]; }, 0); };
  baris.push(['Jumlah', jml(1), jml(2), jml(3), jml(4), jml(5), jml(6), jml(7)]);
  data.tabel.push({ judul: 'Rekap layanan per bulan', barisTotal: true,
    kolom: ['Bulan', 'Kasus baru', 'Kasus selesai', 'Konseling individual', 'Bimbingan kelompok', 'Layanan klasikal', 'Kegiatan jurnal', 'Tindak lanjut selesai'],
    baris: baris });

  // 2. Kasus per bidang dan tingkat
  data.tabel.push({ judul: 'Kasus per bidang dan tingkat', kolom: ['Bidang', 'Ringan', 'Sedang', 'Berat', 'Jumlah'],
    baris: PILIHAN.bidang.map(function (b) {
      var kb = kasusP.filter(function (k) { return k.bidang === b; });
      var t = function (x) { return kb.filter(function (k) { return k.tingkat === x; }).length; };
      return [kapital_(b), t('ringan'), t('sedang'), t('berat'), kb.length];
    }) });

  // 3. Daftar kasus (data administratif saja)
  data.tabel.push({ judul: 'Daftar kasus', kolom: ['No', 'Kode', 'Tanggal', 'Siswa', 'Kelas', 'Bidang', 'Tingkat', 'Status'],
    baris: kasusP.sort(function (a, b) { return a.tanggal.localeCompare(b.tanggal); }).map(function (k, i) {
      var s = siswaPeta[k.siswa_id] || {};
      return [i + 1, k.kode, k.tanggal, s.nama || '', namaKolom_(kelasPeta, s.kelas_id), kapital_(k.bidang), kapital_(k.tingkat), kapital_(k.status)];
    }) });

  // 4. Layanan per jenis dan bidang
  data.tabel.push({ judul: 'Layanan per jenis dan bidang', kolom: ['Bidang', 'Individual', 'Kelompok', 'Klasikal', 'Jumlah'],
    baris: PILIHAN.bidang.map(function (b) {
      var i = konselingP.filter(function (x) { return x.bidang === b; }).length;
      var g = kelompokP.filter(function (x) { return x.bidang === b; }).length;
      var c = klasikalP.filter(function (x) { return x.bidang === b; }).length;
      return [kapital_(b), i, g, c, i + g + c];
    }) });

  // 5. Kehadiran per kelas
  var perKelas = {};
  absenP.forEach(function (a) {
    var k = perKelas[a.kelas_id] = perKelas[a.kelas_id] || { H: 0, S: 0, I: 0, A: 0 };
    k[a.status]++;
  });
  data.tabel.push({ judul: 'Kehadiran siswa per kelas', kolom: ['Kelas', 'Hadir', 'Sakit', 'Izin', 'Alpa', '% Hadir'],
    baris: Object.keys(perKelas).map(function (id) {
      var k = perKelas[id], tot = k.H + k.S + k.I + k.A;
      return [namaKolom_(kelasPeta, id), k.H, k.S, k.I, k.A, tot ? Math.round(k.H / tot * 100) + '%' : '—'];
    }).sort(function (a, b) { return String(a[0]).localeCompare(String(b[0])); }) });

  // 6. Progres dan tindak lanjut
  data.tabel.push({ judul: 'Progres perkembangan siswa', kolom: ['Bidang', 'Meningkat', 'Tetap', 'Menurun'],
    baris: PILIHAN.bidang.map(function (b) {
      var pb = progresP.filter(function (p) { return p.bidang === b; });
      var c = function (x) { return pb.filter(function (p) { return p.kondisi === x; }).length; };
      return [kapital_(b), c('meningkat'), c('tetap'), c('menurun')];
    }) });
  var ctl = hitung_(tlP, function (t) { return t.status; });
  data.tabel.push({ judul: 'Tindak lanjut (tenggat dalam periode)', kolom: ['Belum', 'Proses', 'Selesai', 'Batal', 'Terlambat'],
    baris: [[ctl.belum || 0, ctl.proses || 0, ctl.selesai || 0, ctl.batal || 0, tlP.filter(terlambat_).length]] });

  // 7. Program BK dan evaluasi (laporan semester/tahunan)
  if (f.jenis !== 'bulanan') {
    var ta = ambilSetelan_('tahun_ajaran', ''), sm = ambilSetelan_('semester', '');
    var program = aktif_('ProgramSemester').filter(function (p) { return p.tahun_ajaran === ta && (f.jenis === 'tahunan' || p.semester === sm); });
    data.tabel.push({ judul: 'Realisasi program BK ' + (f.jenis === 'tahunan' ? 'TA ' + ta : 'semester ' + sm + ' ' + ta),
      kolom: ['Semester', 'Bidang', 'Jenis layanan', 'Kegiatan', 'Bulan', 'Realisasi'],
      baris: program.map(function (p) {
        return [p.semester, kapital_(p.bidang), kapital_(p.jenis_layanan), p.kegiatan, p.bulan, kapital_(p.status_realisasi)];
      }) });
    var evaluasi = aktif_('Evaluasi').filter(function (e) { return dalam(e.dibuat_pada.substring(0, 10)); });
    data.tabel.push({ judul: 'Evaluasi program dan layanan', kolom: ['Periode', 'Indikator', 'Hasil', 'Kendala', 'Rekomendasi'],
      baris: evaluasi.map(function (e) { return [e.periode, e.indikator, e.hasil, e.kendala, e.rekomendasi]; }) });
  }
  data.ringkasan.push({ label: 'Durasi kegiatan', nilai: formatDurasi_(menitJurnal) });
  data.dibuatPada = sekarangIso_();
  data.disusunOleh = { nama: ambilSetelan_('nama_guru_bk', 'Guru BK') || 'Guru BK', peran: 'Guru BK' };
  return data;
}

function laporanPratinjau_(ctx, d) { return laporanData_(d); }

function romawi_(n) { return ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][n - 1]; }

function nomorBaru_() {
  var hari = hariIni_();
  var thn = hari.substring(0, 4);
  var terakhir = String(ambilSetelan_('nomor_laporan_terakhir', ''));
  var n = 1;
  if (terakhir.indexOf(thn + ':') === 0) n = (Number(terakhir.split(':')[1]) || 0) + 1;
  var lama = REQ_.contoh;
  REQ_.contoh = false;
  simpanSetelan_('nomor_laporan_terakhir', thn + ':' + n);
  REQ_.contoh = lama;
  return ('00' + n).slice(-3) + '/BK-SMTI/' + romawi_(Number(hari.substring(5, 7))) + '/' + thn;
}

function profilSekolah_() {
  var o = {};
  ['nama_sekolah', 'npsn', 'alamat_sekolah', 'kota', 'kepala_sekolah', 'nip_kepala_sekolah', 'nama_guru_bk', 'nip_guru_bk']
    .forEach(function (x) { o[x] = ambilSetelan_(x, ''); });
  return o;
}

/** HTML laporan untuk PDF (semua isi di-escape). */
function htmlLaporan_(data, nomor) {
  var p = profilSekolah_();
  var h = [];
  h.push('<html><head><meta charset="utf-8"><style>' +
    'body{font-family:Arial,Helvetica,sans-serif;font-size:10pt;color:#1E293B;margin:24px}' +
    '.kop{text-align:center;border-bottom:3px double #1E4E79;padding-bottom:8px;margin-bottom:14px}' +
    '.kop h1{font-size:15pt;margin:0;color:#1E4E79}.kop p{margin:2px 0;font-size:9pt}' +
    'h2{font-size:13pt;text-align:center;margin:6px 0 2px}.sub{text-align:center;font-size:9pt;color:#475569;margin-bottom:12px}' +
    'h3{font-size:10.5pt;margin:16px 0 6px;color:#1E4E79}' +
    'table{border-collapse:collapse;width:100%;margin-bottom:8px}th,td{border:1px solid #94A3B8;padding:4px 5px;' +
    'text-align:left;vertical-align:top;font-size:8.5pt}th{background:#E8F2FA}tr.total td{font-weight:bold;background:#F5F7FA}' +
    '.ttd{width:100%;margin-top:28px}.ttd td{border:none;width:50%;text-align:center;font-size:9.5pt}.meta{font-size:8.5pt;color:#475569}' +
    '</style></head><body>');
  h.push('<div class="kop"><h1>' + escHtml_(p.nama_sekolah || 'SMK SMTI Padang') + '</h1><p>Layanan Bimbingan dan Konseling</p>' +
    (p.alamat_sekolah ? '<p>' + escHtml_(p.alamat_sekolah) + (p.npsn ? ' · NPSN ' + escHtml_(p.npsn) : '') + '</p>' : '') + '</div>');
  h.push('<h2>' + escHtml_(data.judul) + '</h2>');
  h.push('<div class="sub">Nomor: ' + escHtml_(nomor || '—') + '<br>' + escHtml_(data.filterTeks) + '</div>');
  h.push('<table><tr>' + data.ringkasan.map(function (r) { return '<th>' + escHtml_(r.label) + '</th>'; }).join('') +
    '</tr><tr>' + data.ringkasan.map(function (r) { return '<td>' + escHtml_(r.nilai) + '</td>'; }).join('') + '</tr></table>');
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
    escHtml_(data.dibuatPada.substring(11, 16)) + ' WIB. Laporan ini tidak memuat isi catatan konseling.</p>');
  h.push('<table class="ttd"><tr><td>Mengetahui,<br>Kepala Sekolah<br><br><br><br><b>' +
    escHtml_(p.kepala_sekolah || '.............................') + '</b><br>NIP. ' + escHtml_(p.nip_kepala_sekolah || '') +
    '</td><td>' + escHtml_(p.kota || 'Padang') + ', ' + escHtml_(formatTanggalId_(hariIni_())) + '<br>Guru BK<br><br><br><br><b>' +
    escHtml_(p.nama_guru_bk || '.............................') + '</b><br>NIP. ' + escHtml_(p.nip_guru_bk || '') + '</td></tr></table>');
  h.push('</body></html>');
  return h.join('');
}

function namaBerkas_(data, ext) {
  return ('Laporan ' + data.judul + ' ' + data.filter.mulai + ' sd ' + data.filter.selesai)
    .replace(/[^\w\- ]+/g, '').replace(/\s+/g, '_') + '.' + ext;
}

function laporanSimpanPdf_(ctx, d) {
  var data = laporanData_(d);
  var nomor = nomorBaru_();
  var nama = namaBerkas_(data, 'pdf');
  var pdf = Utilities.newBlob(htmlLaporan_(data, nomor), 'text/html', 'laporan.html').getAs('application/pdf').setName(nama);
  var file = folder_('FOLDER_LAPORAN', 'SIMBA BK - Laporan (rahasia)').createFile(pdf);
  var lama = REQ_.contoh;
  REQ_.contoh = false;
  var rec = tambah_('Laporan', { nomor: nomor, jenis: data.jenis, periode_mulai: data.filter.mulai, periode_selesai: data.filter.selesai,
    file_pdf_id: file.getId() });
  REQ_.contoh = lama;
  log_('ekspor_pdf', 'Laporan', rec.id, nomor);
  return { id: rec.id, nomor: nomor, nama: nama, mime: 'application/pdf', base64: Utilities.base64Encode(pdf.getBytes()) };
}

function laporanExcel_(ctx, d) {
  var data = laporanData_(d);
  var nomor = d.nomor && aktif_('Laporan').some(function (l) { return l.nomor === d.nomor; }) ? String(d.nomor) : '';
  var p = profilSekolah_();
  var rows = [[data.judul], [p.nama_sekolah || 'SMK SMTI Padang'], ['Nomor: ' + (nomor || '—')], [data.filterTeks],
    ['Dibuat: ' + data.dibuatPada.replace('T', ' ')], []];
  var tebal = [1, rows.length + 1];
  rows.push(data.ringkasan.map(function (r) { return r.label; }));
  rows.push(data.ringkasan.map(function (r) { return r.nilai; }));
  rows.push([]);
  data.tabel.forEach(function (t) {
    tebal.push(rows.length + 1); rows.push([t.judul]);
    tebal.push(rows.length + 1); rows.push(t.kolom);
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
    SpreadsheetApp.flush();
    var resp = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + temp.getId() + '/export?format=xlsx', {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true
    });
    if (resp.getResponseCode() !== 200) throw new Error('Ekspor xlsx gagal: HTTP ' + resp.getResponseCode());
    log_('ekspor_excel', 'Laporan', '', data.judul + (nomor ? ' ' + nomor : ''));
    return { nama: namaBerkas_(data, 'xlsx'), base64: Utilities.base64Encode(resp.getContent()),
      mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
  } finally {
    DriveApp.getFileById(temp.getId()).setTrashed(true);
  }
}

function laporanCatatCetak_(ctx, d) {
  var f = filterLaporan_(d);
  log_('cetak_laporan', 'Laporan', '', JUDUL_LAPORAN[f.jenis]);
  return true;
}

function laporanArsip_() {
  return aktif_('Laporan').map(function (l) {
    return { id: l.id, nomor: l.nomor, jenis: l.jenis, judul: JUDUL_LAPORAN[l.jenis] || l.jenis,
      periode_mulai: l.periode_mulai, periode_selesai: l.periode_selesai, dibuat_pada: l.dibuat_pada };
  }).sort(function (a, b) { return b.dibuat_pada.localeCompare(a.dibuat_pada); });
}

function laporanUnduh_(ctx, d) {
  var l = wajibAda_('Laporan', String(d.id || ''), 'Laporan');
  var blob = DriveApp.getFileById(l.file_pdf_id).getBlob();
  log_('unduh_laporan', 'Laporan', l.id, l.nomor);
  return { nama: blob.getName() || (l.nomor + '.pdf'), mime: 'application/pdf', base64: Utilities.base64Encode(blob.getBytes()) };
}

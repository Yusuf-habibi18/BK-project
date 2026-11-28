/**
 * SIMBA BK (versi lengkap) — F-05 Absensi Siswa: kehadiran harian per kelas (H/S/I/A).
 */

function absensiKelas_(ctx, d) {
  var kelas = wajibAda_('Kelas', String(d.kelas_id || ''), 'Kelas');
  var tanggal = String(d.tanggal || '');
  if (!tanggalValid_(tanggal)) throw galat_('Tanggal tidak valid.');
  var ada = {};
  aktif_('Absensi').forEach(function (a) { if (a.tanggal === tanggal && a.kelas_id === kelas.id) ada[a.siswa_id] = a; });
  var siswa = aktif_('Siswa').filter(function (s) { return s.kelas_id === kelas.id && s.status === 'aktif'; })
    .sort(function (a, b) { return a.nama.localeCompare(b.nama); })
    .map(function (s) {
      var a = ada[s.id];
      return { id: s.id, nama: s.nama, nis: s.nis, jenis_kelamin: s.jenis_kelamin, status: a ? a.status : '', keterangan: a ? a.keterangan : '' };
    });
  return { kelas: { id: kelas.id, nama: kelas.nama }, tanggal: tanggal, siswa: siswa, sudahDiisi: Object.keys(ada).length > 0 };
}

function absensiSimpan_(ctx, d) {
  var kelas = wajibAda_('Kelas', String(d.kelas_id || ''), 'Kelas');
  var tanggal = String(d.tanggal || '');
  if (!tanggalValid_(tanggal)) throw galat_('Tanggal tidak valid.');
  if (tanggal > hariIni_()) throw galat_('Absensi tidak dapat diisi untuk tanggal yang akan datang.');
  var daftar = Array.isArray(d.data) ? d.data : [];
  var siswaKelas = {};
  aktif_('Siswa').forEach(function (s) { if (s.kelas_id === kelas.id) siswaKelas[s.id] = s; });
  var ada = {};
  aktif_('Absensi').forEach(function (a) { if (a.tanggal === tanggal && a.kelas_id === kelas.id) ada[a.siswa_id] = a; });
  var baru = [], diubah = 0;
  daftar.forEach(function (x) {
    var v = bersihkan_(x, {
      siswa_id: { label: 'Siswa', wajib: true, tipe: 'id' },
      status: { label: 'Status kehadiran', wajib: true, tipe: 'pilihan', pilihan: PILIHAN.status_absen },
      keterangan: { label: 'Keterangan', maks: 200 }
    });
    if (!siswaKelas[v.siswa_id]) throw galat_('Ada siswa yang bukan anggota kelas ' + kelas.nama + '.');
    var lama = ada[v.siswa_id];
    if (lama) {
      if (lama.status !== v.status || lama.keterangan !== v.keterangan) { ubah_('Absensi', lama.id, { status: v.status, keterangan: v.keterangan }); diubah++; }
    } else {
      baru.push({ tanggal: tanggal, kelas_id: kelas.id, siswa_id: v.siswa_id, status: v.status, keterangan: v.keterangan });
    }
  });
  tambahBanyak_('Absensi', baru);
  log_('absensi', 'Absensi', kelas.id, kelas.nama + ' ' + tanggal + ': ' + baru.length + ' baru, ' + diubah + ' diubah');
  return { baru: baru.length, diubah: diubah };
}

/** Rekap per siswa dan per kelas dalam periode; tandai alpa berulang. */
function absensiRekap_(ctx, d) {
  var sem = semesterAktif_();
  var mulai = d.mulai && tanggalValid_(String(d.mulai)) ? String(d.mulai) : sem.mulai;
  var selesai = d.selesai && tanggalValid_(String(d.selesai)) ? String(d.selesai) : sem.selesai;
  if (selesai < mulai) throw galat_('Tanggal akhir harus setelah tanggal awal.');
  var kelasId = String(d.kelas_id || '');
  if (kelasId) wajibAda_('Kelas', kelasId, 'Kelas');
  var batas = Number(ambilSetelan_('batas_alpa', '3')) || 3;
  var kelasPeta = petaId_('Kelas'), siswaPeta = petaId_('Siswa');
  var perSiswa = {}, perKelas = {}, hari = {};
  aktif_('Absensi').forEach(function (a) {
    if (!dalamRentang_(a.tanggal, mulai, selesai) || (kelasId && a.kelas_id !== kelasId)) return;
    var s = siswaPeta[a.siswa_id];
    if (!s || s.dihapus === 'TRUE') return;
    hari[a.kelas_id + a.tanggal] = 1;
    var ps = perSiswa[a.siswa_id] = perSiswa[a.siswa_id] || { siswa_id: a.siswa_id, nama: s.nama, nis: s.nis,
      kelas: namaKolom_(kelasPeta, s.kelas_id), H: 0, S: 0, I: 0, A: 0 };
    ps[a.status]++;
    var pk = perKelas[a.kelas_id] = perKelas[a.kelas_id] || { kelas_id: a.kelas_id, kelas: namaKolom_(kelasPeta, a.kelas_id),
      H: 0, S: 0, I: 0, A: 0, hari: {} };
    pk[a.status]++;
    pk.hari[a.tanggal] = 1;
  });
  var siswa = Object.keys(perSiswa).map(function (k) {
    var x = perSiswa[k];
    var total = x.H + x.S + x.I + x.A;
    x.total = total;
    x.persenHadir = total ? Math.round(x.H / total * 100) : 0;
    x.alpaBerulang = x.A >= batas;
    return x;
  }).sort(function (a, b) { return b.A - a.A || a.kelas.localeCompare(b.kelas) || a.nama.localeCompare(b.nama); });
  var kelas = Object.keys(perKelas).map(function (k) {
    var x = perKelas[k];
    var total = x.H + x.S + x.I + x.A;
    return { kelas_id: x.kelas_id, kelas: x.kelas, H: x.H, S: x.S, I: x.I, A: x.A, hariTercatat: Object.keys(x.hari).length,
      persenHadir: total ? Math.round(x.H / total * 100) : 0 };
  }).sort(function (a, b) { return a.kelas.localeCompare(b.kelas); });
  return { mulai: mulai, selesai: selesai, batasAlpa: batas, siswa: siswa, kelas: kelas };
}

/** Arsipkan absensi sebelum tanggal tertentu ke spreadsheet terpisah di folder cadangan (NF-08). */
function absensiArsip_(ctx, d) {
  var sebelum = String(d.sebelum || '');
  if (!tanggalValid_(sebelum)) throw galat_('Pilih tanggal batas arsip.');
  var akan = aktif_('Absensi').filter(function (a) { return a.tanggal < sebelum; });
  if (!akan.length) throw galat_('Tidak ada data absensi sebelum ' + formatTanggalId_(sebelum) + '.');
  var head = kolom_('Absensi');
  var arsip = SpreadsheetApp.create('SIMBA BK Arsip Absensi sebelum ' + sebelum);
  var sh = arsip.getSheets()[0];
  var kelasPeta = petaId_('Kelas'), siswaPeta = petaId_('Siswa');
  var judul = head.concat(['nama_siswa', 'nis', 'nama_kelas']);
  var isi = akan.map(function (a) {
    return head.map(function (h) { return aman_(a[h]); })
      .concat([aman_(namaKolom_(siswaPeta, a.siswa_id)), aman_(namaKolom_(siswaPeta, a.siswa_id, 'nis')), aman_(namaKolom_(kelasPeta, a.kelas_id))]);
  });
  sh.getRange(1, 1, 1, judul.length).setValues([judul]);
  sh.getRange(2, 1, isi.length, judul.length).setNumberFormat('@').setValues(isi);
  var folder = folder_('FOLDER_CADANGAN', 'SIMBA BK - Cadangan (rahasia)');
  var file = DriveApp.getFileById(arsip.getId());
  file.makeCopy(file.getName(), folder);
  file.setTrashed(true);
  var dibuang = buangBaris_('Absensi', function (a) { return a.tanggal < sebelum; });
  log_('arsip_absensi', 'Absensi', '', dibuang.length + ' baris sebelum ' + sebelum);
  return { diarsipkan: dibuang.length };
}

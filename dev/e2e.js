/**
 * Uji alur antarmuka (end-to-end) di browser: mengisi formulir sungguhan lewat DOM.
 * Disuntikkan oleh dev/server.js bila URL memuat ?e2e=1; hasil ditulis ke document.title.
 */
(function () {
  var hasil = [], galatJs = [];
  window.addEventListener('error', function (ev) { galatJs.push(ev.message); });
  var tunggu = function (cek, ms) {
    return new Promise(function (res, rej) {
      var t0 = Date.now();
      (function ulang() {
        var v; try { v = cek(); } catch (e) { v = null; }
        if (v) return res(v);
        if (Date.now() - t0 > (ms || 6000)) return rej(new Error('waktu habis'));
        setTimeout(ulang, 60);
      })();
    });
  };
  var q = function (s) { return document.querySelector(s); };
  var isi = function (s, v) { var el = q(s); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  var pilihPertama = function (s) { var el = q(s); var o = Array.from(el.options).find(function (x) { return x.value; }); el.value = o.value; el.dispatchEvent(new Event('change', { bubbles: true })); };
  var galatToast = function () { var t = document.querySelector('.toast.galat'); return t ? t.textContent : ''; };
  var bersihToast = function () { document.querySelectorAll('.toast').forEach(function (t) { t.remove(); }); };
  async function langkah(nama, fn) {
    bersihToast();
    try {
      await fn();
      var g = galatToast();
      hasil.push((g ? 'GAGAL ' : 'OK ') + nama + (g ? ' (' + g.trim() + ')' : ''));
    } catch (e) { hasil.push('GAGAL ' + nama + ' (' + e.message + ' ' + galatToast().trim() + ')'); }
  }
  async function simpanDialog() {
    q('#simpan-dialog').click();
    await tunggu(function () { return !q('#dialog-latar') || galatToast(); }, 8000);
    if (galatToast()) throw new Error('simpan ditolak');
  }
  async function buka(hal, param) {
    navigasi(hal, param || {});
    await tunggu(function () { return S.hal === hal && !q('#konten .memuat-hal') && q('#konten .kepala-hal, #konten .hero'); }, 8000);
  }

  async function jalankan() {
    await tunggu(function () { return typeof S !== 'undefined' && S.ref && q('#konten .hero'); }, 15000);
    await langkah('Data Kelas: tambah', async function () {
      await buka('kelas'); q('#tambah-entitas').click(); await tunggu(function () { return q('#form-dialog'); });
      isi('#f-nama', 'E2E KI 9'); isi('#f-tingkat', 'X'); pilihPertama('#f-jurusan'); await simpanDialog();
      await tunggu(function () { return q('#konten').textContent.indexOf('E2E KI 9') >= 0; });
    });
    await langkah('Data Guru: tambah', async function () {
      await buka('guru'); q('#tambah-entitas').click(); await tunggu(function () { return q('#form-dialog'); });
      isi('#f-nama', 'Guru E2E'); isi('#f-mapel', 'Kimia'); await simpanDialog();
      await tunggu(function () { return q('#konten').textContent.indexOf('Guru E2E') >= 0; });
    });
    await langkah('Siswa: tambah', async function () {
      await buka('siswa'); q('#tambah-siswa').click(); await tunggu(function () { return q('#form-dialog'); });
      isi('#f-nis', '99901'); isi('#f-nama', 'Siswa E2E'); isi('#f-jenis_kelamin', 'L'); pilihPertama('#f-kelas_id'); await simpanDialog();
      await tunggu(function () { return S.ref.siswa.some(function (s) { return s.nama === 'Siswa E2E'; }); });
    });
    await langkah('Absensi: semua hadir & simpan', async function () {
      await buka('absensi'); await tunggu(function () { return q('#simpan-absen'); });
      q('#semua-hadir').click(); q('#simpan-absen').click();
      await tunggu(function () { return document.querySelector('.toast.sukses') || galatToast(); });
    });
    await langkah('Data Kasus: catat', async function () {
      await buka('kasus', { baru: true }); await tunggu(function () { return q('#form-dialog'); });
      pilihPertama('#f-siswa_id'); isi('#f-sumber', 'guru'); isi('#f-bidang', 'sosial'); isi('#f-judul', 'Kasus E2E'); await simpanDialog();
      await tunggu(function () { return S.ref.kasus.some(function (k) { return k.judul === 'Kasus E2E'; }); });
    });
    await langkah('Jadwal: buat individual', async function () {
      await buka('jadwal', { baru: true }); await tunggu(function () { return q('#form-dialog'); });
      isi('#f-jam_mulai', '10:00'); isi('#f-agenda', 'Jadwal E2E'); pilihPertama('#f-siswa_id'); await simpanDialog();
    });
    await langkah('Jadwal: tampilan kalender', async function () {
      await buka('jadwal'); document.querySelector('#seg-jadwal [data-v="kalender"]').click();
      await tunggu(function () { return q('.kalender .kal-item'); });
    });
    await langkah('Konseling individual: sesi baru + catatan', async function () {
      await buka('konseling-form'); pilihPertama('#f-siswa_id'); isi('#f-bidang', 'pribadi'); isi('#f-jam_mulai', '11:00'); isi('#f-proses', 'Proses E2E');
      q('#simpan-ki').click(); await tunggu(function () { return S.hal === 'konseling-detail' && q('#buka-catatan'); }, 8000);
      q('#buka-catatan').click(); await tunggu(function () { return q('#catatan-isi').textContent.indexOf('Proses E2E') >= 0; });
    });
    await langkah('Jurnal: isi', async function () {
      await buka('jurnal', { baru: true }); await tunggu(function () { return q('#form-dialog'); });
      isi('#f-jam_mulai', '13:00'); isi('#f-jam_selesai', '13:30'); pilihPertama('#f-kategori'); isi('#f-judul', 'Jurnal E2E'); isi('#f-uraian', 'Uraian'); await simpanDialog();
      await tunggu(function () { return q('#konten').textContent.indexOf('Jurnal E2E') >= 0; });
    });
    await langkah('Progres: catat', async function () {
      await buka('jurnal', { tab: 'progres', baru: true }); await tunggu(function () { return q('#form-dialog'); });
      pilihPertama('#f-siswa_id'); isi('#f-periode', 'Minggu E2E'); isi('#f-bidang', 'belajar'); isi('#f-kondisi', 'meningkat'); await simpanDialog();
    });
    await langkah('Asesmen: isi angket satu siswa', async function () {
      await buka('asesmen', { tab: 'isi' }); await tunggu(function () { return q('[data-isi]'); });
      q('[data-isi]').click(); await tunggu(function () { return q('#form-angket'); });
      document.querySelectorAll('#form-angket .butir-angket').forEach(function (b) { b.querySelector('input[type=radio]').checked = true; });
      q('#simpan-angket').click(); await tunggu(function () { return !q('#form-angket') || galatToast(); });
    });
    await langkah('Bimbingan kelompok: buat dengan 2 peserta', async function () {
      await buka('kelompok', { baru: true }); await tunggu(function () { return q('#form-kelompok'); });
      isi('#f-nama', 'Kelompok E2E'); isi('#f-topik', 'Topik'); isi('#f-bidang', 'sosial');
      var c = document.querySelectorAll('#daftar-peserta input'); c[0].checked = true; c[1].checked = true;
      q('#daftar-peserta').dispatchEvent(new Event('change', { bubbles: true }));
      q('#simpan-kelompok').click(); await tunggu(function () { return S.hal === 'kelompok-detail' && q('#konten').textContent.indexOf('Peserta (2)') >= 0; }, 8000);
    });
    await langkah('Modul klasikal: buat', async function () {
      await buka('modul', { baru: true }); await tunggu(function () { return q('#form-dialog'); });
      isi('#f-topik', 'Modul E2E'); pilihPertama('#f-kelas_sasaran'); isi('#f-bidang', 'karier'); isi('#f-tujuan', 'Tujuan'); await simpanDialog();
      await tunggu(function () { return q('#konten').textContent.indexOf('Modul E2E') >= 0; });
    });
    await langkah('Action plan: buat', async function () {
      await buka('actionplan', { baru: true }); await tunggu(function () { return q('#form-dialog'); });
      pilihPertama('#f-kelas_id'); isi('#f-kebutuhan', 'Kebutuhan E2E'); isi('#f-kegiatan', 'Kegiatan'); await simpanDialog();
    });
    await langkah('Program semester: buat', async function () {
      await buka('program', { baru: true }); await tunggu(function () { return q('#form-dialog'); });
      isi('#f-bidang', 'karier'); isi('#f-jenis_layanan', 'responsif'); isi('#f-kegiatan', 'Program E2E'); await simpanDialog();
    });
    await langkah('Tindak lanjut: dari kasus', async function () {
      await buka('tindaklanjut'); q('#tambah-tl').click(); await tunggu(function () { return q('#form-dialog'); });
      pilihPertama('#f-sid_kasus'); isi('#f-judul', 'TL E2E'); await simpanDialog();
      await tunggu(function () { return q('#konten').textContent.indexOf('TL E2E') >= 0; });
    });
    await langkah('Laporan: pratinjau bulanan', async function () {
      await buka('laporan'); q('#tombol-pratinjau').click(); await tunggu(function () { return q('#pratinjau .dokumen'); }, 8000);
    });
    await langkah('Evaluasi: tambah', async function () {
      await buka('laporan', { tab: 'evaluasi' }); await tunggu(function () { return q('#tambah-entitas'); });
      q('#tambah-entitas').click(); await tunggu(function () { return q('#form-dialog'); });
      isi('#f-periode', 'Nov'); isi('#f-indikator', 'Indikator E2E'); isi('#f-hasil', 'Hasil'); await simpanDialog();
    });
    await langkah('Data Sekolah: simpan profil', async function () {
      await buka('sekolah'); q('#simpan-sekolah').click();
      await tunggu(function () { return document.querySelector('.toast.sukses') || galatToast(); });
    });
    await langkah('Dasbor: kembali tampil', async function () { await buka('dashboard'); await tunggu(function () { return q('.strip-pintasan'); }); });
    var gagal = hasil.filter(function (h) { return h.indexOf('GAGAL') === 0; });
    document.title = 'E2E ' + (hasil.length - gagal.length) + '/' + hasil.length + (galatJs.length ? ' JSERR:' + galatJs.join('|') : '') + ' ' + gagal.join(' ; ');
  }
  window.addEventListener('load', function () { jalankan().catch(function (e) { document.title = 'E2E CRASH ' + e.message; }); });
})();

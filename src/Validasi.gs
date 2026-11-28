/**
 * SIMBA BK — Validasi input di server dan utilitas umum.
 */

/** Galat yang pesannya aman ditampilkan ke pengguna. */
function galat_(pesan, kode) {
  var e = new Error(pesan);
  e.pengguna = true;
  if (kode) e.kode = kode;
  return e;
}

var PILIHAN = {
  tingkat: ['X', 'XI', 'XII'],
  semester: ['Ganjil', 'Genap'],
  jenis_kelamin: ['L', 'P'],
  status_siswa: ['aktif', 'lulus', 'pindah', 'keluar'],
  bidang: ['pribadi', 'sosial', 'belajar', 'karier'],
  status_absen: ['H', 'S', 'I', 'A'],
  sumber_kasus: ['guru', 'wali_kelas', 'orang_tua', 'siswa', 'pengamatan'],
  tingkat_kasus: ['ringan', 'sedang', 'berat'],
  status_kasus: ['baru', 'ditangani', 'selesai', 'dirujuk'],
  jenis_jadwal: ['individual', 'kelompok', 'klasikal'],
  status_jadwal: ['terjadwal', 'berlangsung', 'selesai', 'batal'],
  tipe_butir: ['ya_tidak', 'skala'],
  kondisi: ['meningkat', 'tetap', 'menurun'],
  jenis_konseling: ['panggilan', 'sukarela', 'lanjutan', 'dari_kasus'],
  status_konseling: ['dijadwalkan', 'selesai', 'dibatalkan'],
  kehadiran: ['hadir', 'izin', 'sakit', 'alpa'],
  status_aksi: ['rencana', 'berjalan', 'selesai', 'batal'],
  jenis_layanan: ['layanan_dasar', 'peminatan', 'responsif', 'dukungan_sistem'],
  status_realisasi: ['belum', 'terlaksana', 'sebagian', 'tidak_terlaksana'],
  sumber_tl: ['kasus', 'konseling', 'kelompok', 'asesmen'],
  status_tl: ['belum', 'proses', 'selesai', 'batal'],
  kategori_jurnal: ['Konseling Individual', 'Bimbingan Kelompok', 'Bimbingan Klasikal', 'Konsultasi', 'Asesmen Siswa',
    'Penanganan Kasus', 'Penyusunan Program', 'Evaluasi Program', 'Administrasi BK', 'Kegiatan Lainnya'],
  jenis_laporan: ['bulanan', 'semester', 'tahunan']
};

function tanggalValid_(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  var p = s.split('-').map(Number);
  var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
}

/**
 * Bersihkan dan validasi input. Hanya kolom yang ada di `aturan` yang diterima
 * (mencegah penulisan kolom lain seperti konselor_id atau dihapus dari browser).
 * aturan: { kolom: { label, wajib, tipe: teks|tanggal|jam|pilihan|email|angka|id, pilihan, maks } }
 */
function bersihkan_(input, aturan) {
  input = input || {};
  var out = {}, salah = [];
  Object.keys(aturan).forEach(function (k) {
    var a = aturan[k];
    var label = a.label || k;
    var v = input[k];
    v = (v === null || v === undefined) ? '' : String(v).replace(/\r\n/g, '\n').trim();
    if (v === '') {
      if (a.wajib) salah.push(label + ' wajib diisi');
      out[k] = '';
      return;
    }
    var maks = a.maks || (a.tipe === 'panjang' ? 5000 : 200);
    if (v.length > maks) salah.push(label + ' terlalu panjang (maks. ' + maks + ' karakter)');
    switch (a.tipe) {
      case 'tanggal':
        if (!tanggalValid_(v)) salah.push(label + ' harus berupa tanggal yang valid');
        break;
      case 'jam':
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) salah.push(label + ' harus berformat JJ:MM');
        break;
      case 'pilihan':
        if (a.pilihan.indexOf(v) < 0) salah.push(label + ' tidak valid');
        break;
      case 'email':
        v = v.toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) salah.push(label + ' bukan alamat email yang valid');
        break;
      case 'angka':
        if (!/^\d+$/.test(v)) salah.push(label + ' hanya boleh berisi angka');
        break;
      case 'id':
        if (!/^[0-9a-f-]{36}$/i.test(v)) salah.push(label + ' tidak valid');
        break;
    }
    out[k] = v;
  });
  if (salah.length) throw galat_(salah.join('; ') + '.');
  return out;
}

function menit_(jam) {
  if (!jam || !/^\d{2}:\d{2}$/.test(jam)) return 0;
  var p = jam.split(':');
  return Number(p[0]) * 60 + Number(p[1]);
}

function durasiMenit_(mulai, selesai) {
  var d = menit_(selesai) - menit_(mulai);
  return d > 0 ? d : 0;
}

function cekRentangJam_(mulai, selesai) {
  if (mulai && selesai && menit_(selesai) <= menit_(mulai)) throw galat_('Jam selesai harus setelah jam mulai.');
}

function awalBulan_(tgl) { return tgl.substring(0, 8) + '01'; }

function akhirBulan_(tgl) {
  var p = tgl.split('-').map(Number);
  var d = new Date(Date.UTC(p[0], p[1], 0));
  return tgl.substring(0, 8) + ('0' + d.getUTCDate()).slice(-2);
}

function tambahHari_(tgl, n) {
  var p = tgl.split('-').map(Number);
  var d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
  return d.toISOString().substring(0, 10);
}

function dalamRentang_(tgl, mulai, selesai) {
  if (!tgl) return false;
  return (!mulai || tgl >= mulai) && (!selesai || tgl <= selesai);
}

var BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober',
  'November', 'Desember'];

function formatTanggalId_(tgl) {
  if (!tgl || !tanggalValid_(tgl.substring(0, 10))) return tgl || '';
  var p = tgl.substring(0, 10).split('-').map(Number);
  return p[2] + ' ' + BULAN_ID[p[1] - 1] + ' ' + p[0];
}

function escHtml_(s) {
  return String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function hitung_(arr, fn) {
  var m = {};
  arr.forEach(function (x) { var k = fn(x); m[k] = (m[k] || 0) + 1; });
  return m;
}

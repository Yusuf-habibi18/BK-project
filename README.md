# SIMBA BK — Sistem Informasi Manajemen Bimbingan dan Konseling (versi lengkap)

SMK SMTI Padang · Google Apps Script + Google Sheets · biaya operasional Rp0

Dibangun sesuai *Laporan Analisis dan Perancangan Sistem SIMBA BK — Versi Lengkap*: aplikasi untuk **satu guru BK**,
**17 menu dalam 4 kelompok** (mengikuti acuan RuangBK), dan **23 tab** Google Sheets.

## Demo online

**https://yusuf-habibi18.github.io/BK-project/**: versi demo dengan data contoh. Seluruh aplikasi, termasuk kode server asli,
berjalan di browser. Data demo tersimpan di browser masing-masing pengunjung dan bisa dikembalikan lewat **Reset data**.
**Jangan masukkan data siswa asli ke demo.** Di demo, unduhan PDF berupa berkas HTML siap cetak dan unduhan Excel berupa CSV.

## Menu

| Kelompok | Menu |
|---|---|
| Utama & Analitik | Dasbor & Analitik |
| Data Master & Kehadiran | Data Sekolah · Data Kelas · Siswa & Biodata · Absensi Siswa · Data Guru · Data Kasus · Jadwal Konseling |
| Asesmen & Layanan BK | Asesmen & Analisis · Jurnal & Progres Siswa · Modul BK Klasikal · Bimbingan Kelompok · Konseling Individual |
| Program, Aksi & Laporan | Action Plan Kelas · Program BK Semester · Tindak Lanjut · Evaluasi & Laporan |

Tombol **Rekap & Laporan** di bilah atas setiap halaman membuka Evaluasi & Laporan.

## Struktur

```
src/                      ← isi proyek Apps Script
  appsscript.json         manifest: jalankan sebagai pengguna yang mengakses, akses hanya saya
  Kode.gs                 doGet, router api() tunggal, penyiapan 23 tab, menu spreadsheet, cadangan
  Akses.gs                pemeriksaan pemilik (email aktif = email guru BK), Log
  Db.gs                   skema 23 tab, baca/tulis, LockService, hapus lunak, kolom "contoh"
  Validasi.gs             validasi input, daftar pilihan, utilitas tanggal
  Entitas.gs              CRUD umum + aturan validasi untuk tab sederhana
  Siswa.gs                Siswa & Biodata, impor Excel, siswa perlu pendampingan
  Absensi.gs              absensi harian per kelas, rekap, arsip per tahun ajaran
  Layanan.gs              kasus, konseling + catatan, kelompok, asesmen, tindak lanjut, jurnal, lampiran
  Dashboard.gs            dasbor & analitik
  Laporan.gs              laporan bulanan/semester/tahunan, PDF bernomor, Excel
  Sekolah.gs              data sekolah, jurusan, muat/hapus data contoh, log
  Index.html, Css.html    kerangka & desain
  Js*.html                antarmuka (tanpa build)
dev/                      ← hanya untuk pengembangan, tidak dipasang ke Apps Script
  gas-mock.js             tiruan layanan Google untuk Node.js
  test.js                 skenario uji T-01 s.d. T-13 (+ tambahan keamanan)
  e2e.js                  uji alur antarmuka di browser (buka /?e2e=1 di pratinjau lokal)
  server.js               pratinjau lokal dengan data contoh
  seed.js, demo-mock.js, build-demo.js   demo GitHub Pages
docs/                     ← hasil build demo
```

## Pemasangan (sekali)

1. Masuk ke **akun Google guru BK** (sebaiknya akun sekolah, aktifkan verifikasi 2 langkah). Semua data tinggal di akun ini.
2. Buat Google Spreadsheet baru bernama `SIMBA BK`. **Jangan bagikan** ke siapa pun.
3. **Ekstensi › Apps Script**: salin semua berkas dari `src/` (nama sama; `.gs` sebagai *Script*, `.html` sebagai *HTML*) dan isi `appsscript.json`
   (*Setelan proyek › Tampilkan file manifes*). Alternatif: `clasp push` dengan `.clasp.json` dari `.clasp.json.contoh`.
4. Muat ulang spreadsheet → menu **SIMBA BK › Siapkan / perbarui struktur data**. Izinkan akses yang diminta. Fungsi ini membuat 23 tab,
   folder Drive (laporan, lampiran modul, cadangan), dan mencatat email Anda sebagai pemilik.
5. **Terapkan › Deployment baru › Aplikasi web**: *Jalankan sebagai*: **Pengguna yang mengakses aplikasi web**; *Yang memiliki akses*: **Hanya saya**.
6. Buka URL aplikasi. Saat masih kosong, dasbor menawarkan **Muat Data Contoh Sekolah** (untuk mencoba) atau **Isi Data Sekolah Manual**.
   Sebelum memakai data asli, hapus data contoh lewat **Data Sekolah › Data contoh**.
7. **Data Sekolah › Cadangan & arsip › Aktifkan mingguan**.

Setiap kali kode diperbarui: *Terapkan › Kelola deployment › Edit › Versi baru*.

## Keamanan dan privasi

- **Satu pengguna**: Google menolak akun lain (akses "hanya saya"); setiap panggilan `api()` juga memastikan email aktif = email pemilik.
- **Catatan konseling** di tab `CatatanKonseling`, hanya tampil di halaman detail sesi dan saat **Cetak sesi**. Tidak pernah masuk ke dasbor,
  daftar, jurnal, laporan rekap, maupun Log. Tab ini tidak bisa disentuh lewat CRUD umum.
- **Validasi di server** untuk semua input; hanya kolom yang diizinkan yang ditulis; relasi ID wajib ada; teks diawali `= + - @` dinetralkan.
- **Lampiran modul**: hanya PDF/Word/PowerPoint/Excel/JPG/PNG ≤ 5 MB; hanya berkas yang tercatat sebagai lampiran yang bisa diunduh.
- **LockService** untuk semua penulisan; **hapus lunak** (`dihapus = TRUE`); data contoh bertanda `contoh = TRUE` dan bisa dihapus sekaligus.
- **Log** mencatat aksi penting (hapus, cetak sesi, ekspor, unggah, akses ditolak) tanpa isi catatan.
- Data siswa dan catatan konseling dilindungi UU No. 27 Tahun 2022 (PDP). Jangan kirim ekspor PDF/Excel lewat grup WhatsApp.

## Pengembangan lokal

Tanpa dependensi tambahan (Node.js 18+):

```
npm test          # skenario uji terhadap kode server asli
npm run dev       # pratinjau di http://localhost:8787/ (tambahkan ?e2e=1 untuk uji alur antarmuka)
npm run demo      # bangun ulang docs/index.html setelah mengubah src/ (lalu commit & push)
```

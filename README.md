# SIMBA BK — Sistem Informasi Manajemen Bimbingan dan Konseling

SMK SMTI Padang · Google Apps Script + Google Sheets · biaya operasional Rp0

Dibangun sesuai *Laporan Analisis dan Perancangan Sistem SIMBA BK*: 4 peran, 13 tab data, modul F-01 s.d. F-09.

## Demo online

**https://yusuf-habibi18.github.io/BK-project/**: versi demo dengan data contoh. Seluruh aplikasi (termasuk kode server asli)
berjalan di browser; pilih peran lewat bilah "Mode demo" di pojok kanan bawah. Data demo tersimpan di browser masing-masing
pengunjung dan bisa dikembalikan dengan **Reset data**. **Jangan masukkan data siswa asli ke demo.**
Di demo, unduhan PDF berupa berkas HTML siap cetak dan unduhan Excel berupa CSV.

Versi sungguhan (data di Google Sheets) dipasang lewat Google Apps Script; lihat **Pemasangan** di bawah.

## Struktur

```
src/                      ← isi proyek Apps Script (di-push apa adanya)
  appsscript.json         manifest: zona waktu, web app, izin OAuth
  Kode.gs                 doGet, router api() tunggal, penyiapan, menu, cadangan
  Akses.gs                login, token sesi, objek IZIN, wajibPeran_/wajibPemilik_, Log
  Db.gs                   skema 13 tab, baca/tulis, LockService, hapus lunak
  Validasi.gs             validasi input di server, pilihan (enum), utilitas tanggal
  Siswa.gs                F-03 Data Siswa (+ impor tempelan Excel)
  Rujukan.gs              F-04 Rujukan
  Konseling.gs            F-05 Sesi, catatan rahasia, izin baca per sesi
  Kegiatan.gs             F-06 Tindak Lanjut, F-07 Jurnal Harian BK
  Dashboard.gs            F-02 Dashboard per peran
  Laporan.gs              F-08 Laporan (pratinjau, PDF bernomor, Excel)
  Pengaturan.gs           F-09 Pengaturan
  Index.html, Css.html    kerangka & token desain
  Js*.html                antarmuka (SPA tanpa build)
dev/                      ← hanya untuk pengembangan, tidak dipasang ke Apps Script
  gas-mock.js             tiruan layanan Google untuk Node.js
  test.js                 skenario uji T-01 s.d. T-14 (+ tambahan)
  server.js               pratinjau lokal dengan data contoh
  seed.js                 data contoh (pratinjau & demo)
  demo-mock.js            tiruan layanan Google untuk browser
  build-demo.js           membangun docs/index.html (demo GitHub Pages)
docs/                     ← hasil build demo, disajikan GitHub Pages
```

## Pemasangan (sekali)

1. Masuk ke **akun Google khusus BK sekolah** (aktifkan verifikasi 2 langkah). Akun ini menjadi pemilik data.
2. Buat Google Spreadsheet baru bernama `SIMBA BK`. **Jangan bagikan** spreadsheet ini ke siapa pun.
3. Buka **Ekstensi › Apps Script**. Salin semua berkas dari `src/` (nama berkas sama, `.gs` sebagai *Script*, `.html` sebagai *HTML*), lalu ganti isi `appsscript.json`
   (tampilkan lewat *Setelan proyek › Tampilkan file manifes*).
   Alternatif: `npm i -g @google/clasp`, `clasp login`, salin `.clasp.json.contoh` menjadi `.clasp.json`, isi `scriptId`, lalu `clasp push`.
4. Muat ulang spreadsheet → menu **SIMBA BK › Siapkan / perbarui struktur data**. Izinkan akses yang diminta.
   Fungsi ini membuat 13 tab, folder Drive rahasia untuk laporan & cadangan, dan **akun admin pertama** untuk email pemilik
   (username `admin`, kata sandi acak ditampilkan sekali — simpan).
5. Di editor Apps Script: **Terapkan › Deployment baru › Aplikasi web**
   - Jalankan sebagai: **Saya** (akun pemilik)
   - Yang memiliki akses: **Siapa saja di domain sekolah** (Google Workspace).
     Jika sekolah belum memakai Google Workspace, pilih **Siapa saja yang memiliki akun Google**, lalu aktifkan
     *Pengaturan › Profil sekolah › Izinkan masuk dengan username dan kata sandi* dan berikan username + sandi ke tiap pengguna.
     Ubah juga `"access": "DOMAIN"` menjadi `"ANYONE"` di `appsscript.json`.
6. Buka URL aplikasi web sebagai admin → **Pengaturan**: isi profil sekolah, jurusan, tahun ajaran, pengguna (guru BK, kepala BK, wali kelas), kelas.
   Lalu **Data Siswa › Impor dari Excel**.
7. **Pengaturan › Cadangan › Aktifkan cadangan mingguan** (atau menu spreadsheet *Aktifkan cadangan mingguan*).

Setiap kali kode diperbarui: *Terapkan › Kelola deployment › Edit › Versi baru*.

## Peran dan hak akses (ditegakkan di server)

| Hak akses | Admin | Kepala BK | Guru BK | Wali Kelas |
|---|---|---|---|---|
| Lihat data siswa | Semua | Semua | Siswa binaan | Siswa di kelasnya |
| Tambah, ubah, hapus, impor siswa | Ya | — | — | — |
| Ajukan rujukan | — | — | — | Ya (siswa kelasnya) |
| Proses rujukan | — | Lihat | Siswa binaan | Lihat status miliknya |
| Kelola sesi konseling | — | — | Sesi sendiri | — |
| Lihat data administratif sesi | — | Semua | Sesi sendiri / diberi izin | — |
| Baca catatan rahasia | **Tidak pernah** | Hanya dengan izin pemilik sesi | Sesi sendiri / diberi izin | — |
| Beri / cabut izin baca catatan | — | — | Sesi sendiri | — |
| Tindak lanjut | — | Pantau semua | Sesi sendiri / sebagai PJ | — |
| Jurnal harian | — | Lihat semua | Kelola milik sendiri | — |
| Laporan | Rekap data siswa | Semua guru | Data sendiri | — |
| Pengguna, kelas, jurusan, tahun ajaran, profil | Ya | — | — | — |
| Log aktivitas, cadangan | Ya | — | — | — |

Aturan ini ada di objek `IZIN` (`src/Akses.gs`) dan diperiksa di awal setiap fungsi server.

## Keamanan dan privasi

- **Satu pintu**: browser hanya bisa memanggil `api(token, aksi, data)`. Fungsi lain berakhiran `_` (privat) atau menolak pemanggil selain pemilik.
- **Tiga pemeriksaan** tiap permintaan: token sesi valid & akun aktif → izin peran (`wajibPeran_`) → kepemilikan data (`wajibPemilik_`, siswa binaan, kelas perwalian).
- **Catatan rahasia** di tab `CatatanRahasia`, hanya dikirim oleh `catatan.baca` setelah cek izin. Tidak pernah masuk ke daftar, dashboard, jurnal, laporan, atau Log.
- **Admin tidak bisa menyamar sebagai guru BK**: email, username, dan kata sandi akun BK (atau akun yang pernah punya data BK) dikunci dari admin.
  Atur ulang kata sandi akun BK hanya lewat menu spreadsheet *SIMBA BK › Atur ulang kata sandi pengguna* oleh pemilik.
- **Log**: login, login gagal/ditolak, akses ditolak, pembukaan & cetak catatan, pemberian/pencabutan izin, perubahan data, ekspor, cadangan.
- **Validasi** semua input di server (wajib, format tanggal/jam, pilihan, panjang); hanya kolom yang diizinkan yang ditulis. Teks diawali `= + - @` dinetralkan.
- **LockService** untuk semua penulisan; **hapus lunak** (`dihapus = TRUE`).
- **Kata sandi** (opsional): SHA-256 dengan garam per pengguna + "lada" di Script Properties; terkunci 15 menit setelah 5 kali gagal. Token sesi 6 jam di CacheService.
- **Laporan bernomor** disimpan sebagai PDF di folder Drive pemilik (tidak dibagikan); hanya pembuat yang dapat mengunduh ulang lewat aplikasi.

## Pengembangan lokal

Tanpa dependensi tambahan (Node.js 18+):

```
npm test          # menjalankan skenario uji terhadap kode server asli
npm run dev       # pratinjau di http://localhost:8787/?as=guru.a@sekolah.sch.id
npm run demo      # bangun ulang docs/index.html setelah mengubah src/ (lalu commit & push)
```

Ganti `as=` dengan `kepala@…`, `wali@…`, atau `bk.smti@…` (admin) untuk melihat peran lain. Data contoh hanya ada di pratinjau lokal.

## Modul yang ditunda (tahap berikutnya)

Sesuai keputusan perancangan, modul berikut belum termasuk versi ini: Asesmen, Peta Kebutuhan, Konseling Kelompok, Home Visit,
Program BK, Prakerin, Media BK. Struktur `SKEMA` (Db.gs), `IZIN` (Akses.gs), dan router `daftarAksi_()` (Kode.gs) dirancang agar modul baru
cukup menambah tab, izin, dan aksi baru.

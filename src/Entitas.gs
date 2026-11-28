/**
 * SIMBA BK (versi lengkap) — CRUD umum untuk tab sederhana.
 * Setiap entitas punya aturan validasi (hanya kolom di aturan yang diterima), relasi ID yang wajib ada,
 * serta kait opsional sebelum simpan/hapus. Tab yang tidak terdaftar di sini tidak bisa disentuh lewat aksi umum
 * (CatatanKonseling, misalnya, hanya lewat Konseling.gs).
 */

function entitas_() {
  var P = PILIHAN;
  return {
    Kelas: {
      label: 'Kelas',
      aturan: {
        nama: { label: 'Nama kelas', wajib: true, maks: 40 },
        tingkat: { label: 'Tingkat', wajib: true, tipe: 'pilihan', pilihan: P.tingkat },
        jurusan: { label: 'Jurusan', wajib: true, maks: 60 },
        wali_kelas_id: { label: 'Wali kelas', tipe: 'id' },
        tahun_ajaran: { label: 'Tahun ajaran', maks: 9 }
      },
      relasi: { wali_kelas_id: 'Guru' },
      unik: ['nama'],
      sebelumSimpan: function (v) {
        if (v.tahun_ajaran && !/^\d{4}\/\d{4}$/.test(v.tahun_ajaran)) throw galat_('Format tahun ajaran: 2026/2027.');
        if (!v.tahun_ajaran) v.tahun_ajaran = ambilSetelan_('tahun_ajaran', '');
      },
      sebelumHapus: function (r) {
        if (aktif_('Siswa').some(function (s) { return s.kelas_id === r.id; })) {
          throw galat_('Kelas masih memiliki siswa. Pindahkan siswa terlebih dahulu.');
        }
      }
    },
    Guru: {
      label: 'Guru',
      aturan: {
        nama: { label: 'Nama guru', wajib: true, maks: 100 },
        nip: { label: 'NIP', maks: 30 },
        mapel: { label: 'Mata pelajaran', maks: 80 },
        jabatan: { label: 'Jabatan', maks: 60 },
        telepon: { label: 'Telepon', maks: 20 }
      },
      sebelumHapus: function (r) {
        if (aktif_('Kelas').some(function (k) { return k.wali_kelas_id === r.id; })) {
          throw galat_('Guru ini masih menjadi wali kelas. Ganti wali kelas terlebih dahulu.');
        }
      }
    },
    Kasus: {
      label: 'Kasus',
      aturan: {
        siswa_id: { label: 'Siswa', wajib: true, tipe: 'id' },
        tanggal: { label: 'Tanggal', wajib: true, tipe: 'tanggal' },
        sumber: { label: 'Sumber laporan', wajib: true, tipe: 'pilihan', pilihan: P.sumber_kasus },
        pelapor: { label: 'Nama pelapor', maks: 100 },
        bidang: { label: 'Bidang', wajib: true, tipe: 'pilihan', pilihan: P.bidang },
        judul: { label: 'Judul kasus', wajib: true, maks: 150 },
        uraian_singkat: { label: 'Uraian singkat', tipe: 'panjang', maks: 1000 },
        tingkat: { label: 'Tingkat', wajib: true, tipe: 'pilihan', pilihan: P.tingkat_kasus },
        status: { label: 'Status', wajib: true, tipe: 'pilihan', pilihan: P.status_kasus }
      },
      relasi: { siswa_id: 'Siswa' },
      sebelumSimpan: function (v, lama) {
        if (!lama) v.kode = kodeBaru_('Kasus', 'KS', v.tanggal);
        if (v.status === 'selesai') v.selesai_pada = (lama && lama.selesai_pada) || hariIni_();
        else v.selesai_pada = '';
      }
    },
    Jadwal: {
      label: 'Jadwal',
      aturan: {
        tanggal: { label: 'Tanggal', wajib: true, tipe: 'tanggal' },
        jam_mulai: { label: 'Jam mulai', wajib: true, tipe: 'jam' },
        jam_selesai: { label: 'Jam selesai', tipe: 'jam' },
        jenis: { label: 'Jenis layanan', wajib: true, tipe: 'pilihan', pilihan: P.jenis_jadwal },
        agenda: { label: 'Agenda', wajib: true, maks: 150 },
        siswa_id: { label: 'Siswa', tipe: 'id' },
        kelompok_id: { label: 'Kelompok', tipe: 'id' },
        kelas_id: { label: 'Kelas', tipe: 'id' },
        kasus_id: { label: 'Kasus', tipe: 'id' },
        tempat: { label: 'Tempat', maks: 80 },
        status: { label: 'Status', wajib: true, tipe: 'pilihan', pilihan: P.status_jadwal }
      },
      relasi: { siswa_id: 'Siswa', kelompok_id: 'Kelompok', kelas_id: 'Kelas', kasus_id: 'Kasus' },
      sebelumSimpan: function (v) {
        cekRentangJam_(v.jam_mulai, v.jam_selesai);
        if (v.jenis === 'individual' && !v.siswa_id) throw galat_('Jadwal individual wajib memilih siswa.');
        if (v.jenis === 'kelompok' && !v.kelompok_id) throw galat_('Jadwal kelompok wajib memilih kelompok.');
        if (v.jenis === 'klasikal' && !v.kelas_id) throw galat_('Jadwal klasikal wajib memilih kelas.');
        if (v.jenis !== 'individual') { v.siswa_id = ''; v.kasus_id = v.jenis === 'kelompok' ? '' : v.kasus_id; }
      }
    },
    TemplateAsesmen: {
      label: 'Template asesmen',
      aturan: {
        nama: { label: 'Nama template', wajib: true, maks: 120 },
        bidang: { label: 'Bidang', tipe: 'pilihan', pilihan: P.bidang.concat(['umum']) },
        keterangan: { label: 'Keterangan', tipe: 'panjang', maks: 1000 }
      },
      sebelumSimpan: function (v) { if (!v.bidang) v.bidang = 'umum'; },
      sesudahHapus: function (r) {
        aktif_('ButirAsesmen').filter(function (b) { return b.template_id === r.id; })
          .forEach(function (b) { hapusLunak_('ButirAsesmen', b.id); });
      }
    },
    ButirAsesmen: {
      label: 'Butir asesmen',
      aturan: {
        template_id: { label: 'Template', wajib: true, tipe: 'id' },
        nomor: { label: 'Nomor', tipe: 'angka', maks: 4 },
        pertanyaan: { label: 'Pertanyaan', wajib: true, maks: 300 },
        bidang: { label: 'Bidang', wajib: true, tipe: 'pilihan', pilihan: P.bidang },
        tipe: { label: 'Tipe jawaban', wajib: true, tipe: 'pilihan', pilihan: P.tipe_butir }
      },
      relasi: { template_id: 'TemplateAsesmen' },
      sebelumSimpan: function (v) {
        if (!v.nomor) {
          var n = aktif_('ButirAsesmen').filter(function (b) { return b.template_id === v.template_id; }).length;
          v.nomor = String(n + 1);
        }
      }
    },
    Jurnal: {
      label: 'Jurnal',
      aturan: {
        tanggal: { label: 'Tanggal', wajib: true, tipe: 'tanggal' },
        jam_mulai: { label: 'Jam mulai', wajib: true, tipe: 'jam' },
        jam_selesai: { label: 'Jam selesai', wajib: true, tipe: 'jam' },
        kategori: { label: 'Kategori', wajib: true, tipe: 'pilihan', pilihan: P.kategori_jurnal },
        judul: { label: 'Judul kegiatan', wajib: true, maks: 150 },
        uraian: { label: 'Uraian kegiatan', wajib: true, tipe: 'panjang', maks: 3000 },
        siswa_id: { label: 'Siswa', tipe: 'id' },
        kelas_id: { label: 'Kelas', tipe: 'id' },
        terkait_id: { label: 'Kegiatan terkait', tipe: 'id' },
        hasil: { label: 'Hasil kegiatan', tipe: 'panjang', maks: 2000 }
      },
      relasi: { siswa_id: 'Siswa', kelas_id: 'Kelas' },
      sebelumSimpan: function (v) { cekRentangJam_(v.jam_mulai, v.jam_selesai); }
    },
    Progres: {
      label: 'Progres siswa',
      aturan: {
        siswa_id: { label: 'Siswa', wajib: true, tipe: 'id' },
        periode: { label: 'Periode', wajib: true, maks: 40 },
        bidang: { label: 'Bidang', wajib: true, tipe: 'pilihan', pilihan: P.bidang },
        kondisi: { label: 'Kondisi', wajib: true, tipe: 'pilihan', pilihan: P.kondisi },
        catatan: { label: 'Catatan perkembangan', tipe: 'panjang', maks: 1000 },
        kasus_id: { label: 'Kasus', tipe: 'id' }
      },
      relasi: { siswa_id: 'Siswa', kasus_id: 'Kasus' }
    },
    ModulKlasikal: {
      label: 'Modul klasikal',
      aturan: {
        kelas_sasaran: { label: 'Kelas sasaran', wajib: true, tipe: 'id' },
        bidang: { label: 'Bidang', wajib: true, tipe: 'pilihan', pilihan: P.bidang },
        topik: { label: 'Topik', wajib: true, maks: 150 },
        tujuan: { label: 'Tujuan layanan', wajib: true, tipe: 'panjang', maks: 2000 },
        metode: { label: 'Metode', maks: 200 },
        langkah: { label: 'Langkah kegiatan', tipe: 'panjang', maks: 4000 },
        evaluasi: { label: 'Evaluasi', tipe: 'panjang', maks: 2000 },
        tanggal_pelaksanaan: { label: 'Tanggal pelaksanaan', tipe: 'tanggal' },
        lampiran_id: { label: 'Lampiran', maks: 80 },
        lampiran_nama: { label: 'Nama lampiran', maks: 200 }
      },
      relasi: { kelas_sasaran: 'Kelas' },
      sebelumSimpan: function (v) {
        if (v.lampiran_id && !/^[\w-]{10,80}$/.test(v.lampiran_id)) throw galat_('Lampiran tidak valid.');
      }
    },
    ActionPlan: {
      label: 'Action plan',
      aturan: {
        kelas_id: { label: 'Kelas', wajib: true, tipe: 'id' },
        kebutuhan: { label: 'Kebutuhan kelas', wajib: true, tipe: 'panjang', maks: 1000 },
        tujuan: { label: 'Tujuan', tipe: 'panjang', maks: 1000 },
        kegiatan: { label: 'Kegiatan', wajib: true, tipe: 'panjang', maks: 1500 },
        waktu: { label: 'Waktu', maks: 80 },
        penanggung_jawab: { label: 'Penanggung jawab', maks: 100 },
        status: { label: 'Status', wajib: true, tipe: 'pilihan', pilihan: P.status_aksi },
        hasil: { label: 'Hasil', tipe: 'panjang', maks: 1500 }
      },
      relasi: { kelas_id: 'Kelas' }
    },
    ProgramSemester: {
      label: 'Program BK',
      aturan: {
        tahun_ajaran: { label: 'Tahun ajaran', wajib: true, maks: 9 },
        semester: { label: 'Semester', wajib: true, tipe: 'pilihan', pilihan: P.semester },
        bidang: { label: 'Bidang', wajib: true, tipe: 'pilihan', pilihan: P.bidang },
        jenis_layanan: { label: 'Jenis layanan', wajib: true, tipe: 'pilihan', pilihan: P.jenis_layanan },
        kegiatan: { label: 'Kegiatan', wajib: true, maks: 200 },
        sasaran: { label: 'Sasaran', maks: 150 },
        bulan: { label: 'Bulan pelaksanaan', maks: 80 },
        status_realisasi: { label: 'Status realisasi', wajib: true, tipe: 'pilihan', pilihan: P.status_realisasi }
      },
      sebelumSimpan: function (v) {
        if (!/^\d{4}\/\d{4}$/.test(v.tahun_ajaran)) throw galat_('Format tahun ajaran: 2026/2027.');
      }
    },
    TindakLanjut: {
      label: 'Tindak lanjut',
      aturan: {
        sumber: { label: 'Sumber', wajib: true, tipe: 'pilihan', pilihan: P.sumber_tl },
        sumber_id: { label: 'Data sumber', wajib: true, tipe: 'id' },
        siswa_id: { label: 'Siswa', tipe: 'id' },
        judul: { label: 'Judul tindak lanjut', wajib: true, maks: 200 },
        tenggat: { label: 'Tenggat', wajib: true, tipe: 'tanggal' },
        status: { label: 'Status', wajib: true, tipe: 'pilihan', pilihan: P.status_tl }
      },
      relasi: { siswa_id: 'Siswa' },
      sebelumSimpan: function (v, lama) {
        var tab = { kasus: 'Kasus', konseling: 'Konseling', kelompok: 'Kelompok', asesmen: 'HasilAsesmen' }[v.sumber];
        var src = wajibAda_(tab, v.sumber_id, 'Data sumber');
        if (!v.siswa_id && src.siswa_id) v.siswa_id = src.siswa_id;
        if (v.status === 'selesai') v.selesai_pada = (lama && lama.selesai_pada) || hariIni_();
        else v.selesai_pada = '';
      }
    },
    Evaluasi: {
      label: 'Evaluasi',
      aturan: {
        program_id: { label: 'Program', tipe: 'id' },
        periode: { label: 'Periode', wajib: true, maks: 40 },
        indikator: { label: 'Indikator keberhasilan', wajib: true, maks: 300 },
        hasil: { label: 'Hasil evaluasi', wajib: true, tipe: 'panjang', maks: 2000 },
        kendala: { label: 'Kendala', tipe: 'panjang', maks: 1500 },
        rekomendasi: { label: 'Rekomendasi', tipe: 'panjang', maks: 1500 }
      },
      relasi: { program_id: 'ProgramSemester' }
    }
  };
}

function defEntitas_(tab) {
  var def = entitas_()[tab];
  if (!def || !Object.prototype.hasOwnProperty.call(entitas_(), tab)) throw galat_('Jenis data tidak dikenal.');
  return def;
}

/** Kode berurutan per tahun, mis. KS-2026-0007. */
function kodeBaru_(tab, awalan, tanggal) {
  var awal = awalan + '-' + String(tanggal || hariIni_()).substring(0, 4) + '-';
  var maks = 0;
  bacaSemua_(tab).forEach(function (x) {
    if (String(x.kode).indexOf(awal) === 0) maks = Math.max(maks, Number(String(x.kode).substring(awal.length)) || 0);
  });
  return awal + ('000' + (maks + 1)).slice(-4);
}

function bersihBaris_(r) {
  var o = {};
  Object.keys(r).forEach(function (k) { if (k !== 'dihapus') o[k] = r[k]; });
  return o;
}

function dataDaftar_(ctx, d) {
  var tab = String(d.tab || '');
  defEntitas_(tab);
  return aktif_(tab).map(bersihBaris_);
}

function dataSimpan_(ctx, d) {
  var tab = String(d.tab || '');
  var def = defEntitas_(tab);
  var v = bersihkan_(d.data, def.aturan);
  Object.keys(def.relasi || {}).forEach(function (k) {
    if (v[k]) wajibAda_(def.relasi[k], v[k], def.aturan[k].label);
  });
  var lama = null;
  var id = d.data && d.data.id ? String(d.data.id) : '';
  if (id) lama = wajibAda_(tab, id, def.label);
  (def.unik || []).forEach(function (k) {
    var nilai = String(v[k]).toLowerCase();
    if (aktif_(tab).some(function (r) { return r.id !== id && String(r[k]).toLowerCase() === nilai; })) {
      throw galat_(def.aturan[k].label + ' "' + v[k] + '" sudah ada.');
    }
  });
  if (def.sebelumSimpan) def.sebelumSimpan(v, lama);
  var hasil = lama ? ubah_(tab, id, v) : tambah_(tab, v);
  log_(lama ? 'ubah' : 'tambah', tab, hasil.id, v.kode || '');
  return { id: hasil.id, kode: hasil.kode || '' };
}

function dataHapus_(ctx, d) {
  var tab = String(d.tab || '');
  var def = defEntitas_(tab);
  var r = wajibAda_(tab, String(d.id || ''), def.label);
  if (def.sebelumHapus) def.sebelumHapus(r);
  hapusLunak_(tab, r.id);
  if (def.sesudahHapus) def.sesudahHapus(r);
  log_('hapus', tab, r.id, r.kode || '');
  return true;
}

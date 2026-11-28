/**
 * Membangun VERSI DEMO SIMBA BK menjadi satu berkas statis: docs/index.html (untuk GitHub Pages).
 * Kode server asli (src/*.gs) dijalankan di browser dengan layanan Google tiruan (dev/demo-mock.js)
 * dan data contoh (dev/seed.js). Data pengunjung tersimpan di localStorage browser mereka sendiri.
 *   node dev/build-demo.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'docs');
const baca = f => fs.readFileSync(f, 'utf8');

// 1. Tampilan: sama persis dengan doGet() di Kode.gs
const kode = baca(path.join(SRC, 'Kode.gs'));
const berkasJs = JSON.parse(/var BERKAS_JS = (\[[^\]]+\])/.exec(kode)[1].replace(/'/g, '"'));
const css = baca(path.join(SRC, 'Css.html'));
const js = berkasJs.map(f => baca(path.join(SRC, f + '.html'))).join('\n');

// 2. Server di browser: tiruan + kode .gs + data contoh, terbungkus dalam satu fungsi
const gs = fs.readdirSync(SRC).filter(f => f.endsWith('.gs')).sort()
  .map(f => `// ===== ${f} =====\n` + baca(path.join(SRC, f))).join('\n');
const server = `<script>
/* SIMBA BK — mode demo: kode server asli berjalan di browser dengan data contoh. */
(function () {
${baca(path.join(__dirname, 'demo-mock.js'))}
${gs}
${baca(path.join(__dirname, 'seed.js')).replace(/^if \(typeof module.*$/m, '')}
function sebagai(email) { demoState.aktif = email; }
if (!demoMuat()) {
  demoState.utama = new DemoSpreadsheet('SIMBA BK');
  isiDataContoh({ api: api, siapkanSimba: siapkanSimba }, sebagai);
  demoSimpan();
}
window.SIMBA_DEMO = {
  panggil: function (aksi, data) {
    demoState.aktif = DEMO_PEMILIK;
    var r = api(aksi, data);
    demoSimpan();
    return r;
  },
  reset: function () { localStorage.removeItem(DEMO_KUNCI); }
};
})();
</script>`;

// 3. Pengganti google.script.run + bilah demo (ganti peran, reset data)
const shim = `<script>
(function () {
  function olah(aksi, r) {
    if (!r || !r.ok || !r.data || !r.data.base64) return r;
    if (aksi === 'laporan.simpanPdf' || aksi === 'laporan.unduh') {
      r.data.nama = r.data.nama.replace(/\.pdf$/i, '') + ' (demo).html';
      r.data.mime = 'text/html';
    } else if (aksi === 'laporan.excel') {
      r.data.nama = r.data.nama.replace(/\.xlsx$/i, '') + ' (demo).csv';
      r.data.mime = 'text/csv';
    }
    return r;
  }
  function run(sukses, gagal) {
    return {
      withSuccessHandler: function (h) { return run(h, gagal); },
      withFailureHandler: function (h) { return run(sukses, h); },
      api: function (aksi, data) {
        setTimeout(function () {
          var r;
          try { r = olah(aksi, window.SIMBA_DEMO.panggil(aksi, JSON.parse(JSON.stringify(data || {})))); }
          catch (e) { console.error(e); if (gagal) gagal(e); return; }
          if (sukses) sukses(r);
        }, 120);
      }
    };
  }
  window.google = { script: { run: run() } };
  window.addEventListener('load', function () {
    var bar = document.createElement('div');
    bar.id = 'demo-bar';
    bar.innerHTML = '<span class="demo-label">Mode demo · data contoh · tersimpan di browser ini · jangan isi data asli</span>' +
      '<button type="button" class="demo-reset">Reset data</button>';
    document.body.appendChild(bar);
    bar.querySelector('.demo-reset').onclick = function () {
      if (!confirm('Kembalikan semua data demo ke data contoh awal?')) return;
      window.SIMBA_DEMO.reset();
      location.href = location.pathname;
    };
  });
})();
</script>
<style>
#demo-bar { position: fixed; right: 16px; bottom: 16px; z-index: 70; display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
  padding: 8px 10px 8px 14px; border-radius: 16px; background: rgba(24, 59, 99, .92); color: #fff; font: 600 12.5px var(--font);
  box-shadow: 0 12px 32px rgba(24, 59, 99, .28); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); max-width: calc(100vw - 32px); }
#demo-bar .demo-label { opacity: .85; }
#demo-bar .demo-reset { font: inherit; border: 1px solid rgba(255, 255, 255, .4); background: transparent; color: #fff; border-radius: 9px; padding: 5px 10px; cursor: pointer; }
@media (max-width: 680px) {
  #demo-bar { left: 10px; right: 10px; bottom: 10px; justify-content: space-between; padding: 7px 10px; }
  #demo-bar .demo-label { font-size: 11px; }
}
@media print { #demo-bar { display: none !important; } }
</style>`;

let html = baca(path.join(SRC, 'Index.html'))
  .replace('<?!= css ?>', () => css)
  .replace('<?!= js ?>', () => js)
  .replace('<title>SIMBA BK</title>', '<title>SIMBA BK — Demo</title>\n  <meta name="robots" content="noindex">')
  .replace('<base target="_top">', () => server + '\n' + shim);

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), html);
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
console.log('Demo dibangun: docs/index.html (' + Math.round(html.length / 1024) + ' KB)');

/**
 * Server pratinjau lokal SIMBA BK (hanya untuk pengembangan).
 * Menjalankan kode server asli dengan layanan Google tiruan dan data contoh.
 *   node dev/server.js            → http://localhost:8787/
 * Parameter: as=<email Google tiruan> (bawaan: guru BK pemilik), hal=<halaman awal>, ukur=1
 * Data contoh di sini TIDAK pernah masuk ke versi produksi.
 */
'use strict';
const http = require('http');
const { buatLingkungan } = require('./gas-mock');

const PORT = Number(process.env.PORT || 8787);
const { PEMILIK_CONTOH } = require('./seed');
const { ctx, sebagai } = buatLingkungan({ pemilik: PEMILIK_CONTOH });

/* ---------- Data contoh untuk pratinjau ---------- */
require('./seed').isiDataContoh(ctx, sebagai);

/* ---------- HTTP ---------- */
function tiruanKlien(as, hal, ukur, param) {
  return `<script>
  window.__AS = ${JSON.stringify(as)};
  (function () {
    function mk(s, f) {
      return {
        withSuccessHandler: function (h) { return mk(h, f); },
        withFailureHandler: function (h) { return mk(s, h); },
        api: function (a, d) {
          fetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-As': window.__AS }, body: JSON.stringify({ a: a, d: d }) })
            .then(function (r) { return r.json(); }).then(s, f);
        }
      };
    }
    window.google = { script: { run: mk(function () {}, function () {}) } };
    var hal = ${JSON.stringify(hal || '')}, ukur = ${ukur ? 'true' : 'false'};
    var tunggu = setInterval(function () {
      if (typeof S !== 'undefined' && S.ref && document.getElementById('konten')) {
        clearInterval(tunggu);
        if (hal) navigasi(hal, ${param || '{}'});
        if (ukur) setTimeout(function () {
          var vw = window.innerWidth, luar = [];
          document.querySelectorAll('body *').forEach(function (el) {
            if (el.closest('.tabel-bungkus, .tab-bar, .sidebar, #area-cetak, .aurora, .pita-hero')) return;
            var r = el.getBoundingClientRect();
            if (r.width && r.right > vw + 1) luar.push(el.tagName + '.' + String(el.className).split(' ')[0] + '(' + Math.round(r.right) + ')');
          });
          var galat = document.querySelector('#konten .kosong .tebal');
          var t = (galat ? 'GALAT[' + galat.textContent + '] ' : '') + 'VW=' + vw + ' SW=' + document.documentElement.scrollWidth + '/' + document.body.scrollWidth + ' LUAR=' + luar.length + ' ' + luar.slice(0, 4).join(' | ');
          document.title = t;
          try { parent.document.title = t; } catch (e) { /* abaikan */ }
        }, 2500);
      }
    }, 100);
  })();
  </script>`;
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'POST' && url.pathname === '/api') {
    let body = '';
    req.on('data', c => { body += c; });
    req.on('end', () => {
      const b = JSON.parse(body || '{}');
      sebagai(req.headers['x-as'] || '');
      const r = ctx.api(b.a, b.d);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(r));
    });
    return;
  }
  if (url.pathname === '/bingkai') {
    const q = url.search.replace(/^\?/, '');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><html><head><title>memuat</title><style>body{margin:0;background:#ccc}</style></head><body>
      <iframe src="/?${q}&ukur=1" width="375" height="812" style="border:0;background:#fff;display:block"></iframe></body></html>`);
    return;
  }
  if (url.pathname === '/') {
    const e2e = url.searchParams.get('e2e') ? '<script>' + require('fs').readFileSync(require('path').join(__dirname, 'e2e.js'), 'utf8') + '</script>' : '';
    const html = ctx.doGet().getContent().replace('<head>', '<head>' + e2e + tiruanKlien(url.searchParams.get('as') || PEMILIK_CONTOH,
      url.searchParams.get('hal'), url.searchParams.get('ukur'), url.searchParams.get('param') ? JSON.stringify(JSON.parse(url.searchParams.get('param'))) : ''));
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }
  res.writeHead(404); res.end();
}).listen(PORT, () => console.log('SIMBA BK pratinjau: http://localhost:' + PORT + '/'));

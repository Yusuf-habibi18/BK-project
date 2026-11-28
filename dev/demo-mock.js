/**
 * Tiruan layanan Google Apps Script untuk VERSI DEMO di browser (docs/index.html).
 * Disisipkan di dalam satu fungsi bersama kode server (src/*.gs) oleh dev/build-demo.js,
 * sehingga nama-nama di sini tidak bentrok dengan kode tampilan.
 * Data disimpan di localStorage browser pengunjung — tidak dikirim ke mana pun.
 */
var DEMO_KUNCI = 'simba-bk-demo-v2';
var DEMO_PEMILIK = 'guru.bk@sekolah.sch.id';
var demoState = { aktif: DEMO_PEMILIK, props: {}, cache: {}, spreadsheets: {}, files: {}, folders: {}, triggers: [] };

/* ---------- SHA-256 sinkron (pengganti Utilities.computeDigest) ---------- */
function demoSha256(teks) {
  var K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
    0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f,
    0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70,
    0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
    0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  var b = Array.from(new TextEncoder().encode(teks));
  var bitLen = b.length * 8;
  b.push(0x80);
  while (b.length % 64 !== 56) b.push(0);
  for (var s = 56; s >= 0; s -= 8) b.push(s >= 32 ? Math.floor(bitLen / Math.pow(2, s)) & 0xff : (bitLen >>> s) & 0xff);
  var rotr = function (x, n) { return (x >>> n) | (x << (32 - n)); };
  for (var i = 0; i < b.length; i += 64) {
    var w = new Array(64);
    for (var t = 0; t < 16; t++) w[t] = (b[i + 4 * t] << 24) | (b[i + 4 * t + 1] << 16) | (b[i + 4 * t + 2] << 8) | b[i + 4 * t + 3];
    for (t = 16; t < 64; t++) {
      var s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
      var s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
    }
    var a = H[0], bb = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (t = 0; t < 64; t++) {
      var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25), ch = (e & f) ^ (~e & g);
      var t1 = (h + S1 + ch + K[t] + w[t]) | 0;
      var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22), maj = (a & bb) ^ (a & c) ^ (bb & c);
      var t2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    H = [H[0] + a, H[1] + bb, H[2] + c, H[3] + d, H[4] + e, H[5] + f, H[6] + g, H[7] + h].map(function (x) { return x | 0; });
  }
  var out = [];
  H.forEach(function (x) { out.push((x >>> 24) & 0xff, (x >>> 16) & 0xff, (x >>> 8) & 0xff, x & 0xff); });
  return out.map(function (x) { return x > 127 ? x - 256 : x; });
}

/* ---------- Sheets ---------- */
function DemoRange(sh, r, c, nr, nc) { this.sh = sh; this.r = r; this.c = c; this.nr = nr; this.nc = nc; }
DemoRange.prototype.getValues = function () {
  var out = [];
  for (var i = 0; i < this.nr; i++) {
    var row = this.sh.data[this.r - 1 + i] || [], o = [];
    for (var j = 0; j < this.nc; j++) { var v = row[this.c - 1 + j]; o.push(v === undefined || v === null ? '' : v); }
    out.push(o);
  }
  return out;
};
DemoRange.prototype.setValues = function (v) {
  var self = this;
  v.forEach(function (row, i) {
    var idx = self.r - 1 + i;
    while (self.sh.data.length <= idx) self.sh.data.push([]);
    row.forEach(function (x, j) { self.sh.data[idx][self.c - 1 + j] = x; });
  });
  return this;
};
DemoRange.prototype.clearContent = function () {
  for (var i = 0; i < this.nr; i++) {
    var row = this.sh.data[this.r - 1 + i];
    if (row) for (var j = 0; j < this.nc; j++) row[this.c - 1 + j] = '';
  }
  return this;
};
['setNumberFormat', 'setFontWeight', 'setBackground', 'setFontSize'].forEach(function (m) { DemoRange.prototype[m] = function () { return this; }; });

function DemoSheet(name, data) { this.name = name; this.data = data || []; }
DemoSheet.prototype.getName = function () { return this.name; };
DemoSheet.prototype.setName = function (n) { this.name = n; return this; };
DemoSheet.prototype.getLastRow = function () {
  for (var i = this.data.length - 1; i >= 0; i--) if ((this.data[i] || []).some(function (v) { return v !== '' && v !== undefined && v !== null; })) return i + 1;
  return 0;
};
DemoSheet.prototype.getLastColumn = function () { return this.data.reduce(function (m, r) { return Math.max(m, (r || []).length); }, 0); };
DemoSheet.prototype.getMaxRows = function () { return Math.max(1000, this.data.length); };
DemoSheet.prototype.getRange = function (r, c, nr, nc) { return new DemoRange(this, r, c, nr || 1, nc || 1); };
DemoSheet.prototype.getDataRange = function () { return new DemoRange(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); };
DemoSheet.prototype.setFrozenRows = function () { return this; };

function DemoSpreadsheet(name, id, sheets) {
  this.id = id || Utilities.getUuid(); this.name = name;
  this.sheets = sheets || [new DemoSheet('Sheet1')];
  demoState.spreadsheets[this.id] = this;
}
DemoSpreadsheet.prototype.getId = function () { return this.id; };
DemoSpreadsheet.prototype.getSheetByName = function (n) { return this.sheets.filter(function (s) { return s.name === n; })[0] || null; };
DemoSpreadsheet.prototype.insertSheet = function (n) { var s = new DemoSheet(n); this.sheets.push(s); return s; };
DemoSpreadsheet.prototype.getSheets = function () { return this.sheets.slice(); };
DemoSpreadsheet.prototype.deleteSheet = function (s) { this.sheets = this.sheets.filter(function (x) { return x !== s; }); };

/* ---------- Blob & Drive ---------- */
function DemoBlob(bytes, mime, name) { this.bytes = bytes; this.mime = mime; this.name = name || ''; }
DemoBlob.prototype.getBytes = function () { return this.bytes.slice(); };
DemoBlob.prototype.getAs = function (mime) { return new DemoBlob(this.bytes, mime, this.name); };
DemoBlob.prototype.setName = function (n) { this.name = n; return this; };
DemoBlob.prototype.getName = function () { return this.name; };
DemoBlob.prototype.getContentType = function () { return this.mime; };
DemoBlob.prototype.getDataAsString = function () { return new TextDecoder().decode(new Uint8Array(this.bytes.map(function (b) { return b < 0 ? b + 256 : b; }))); };

function demoBuatFile(blob, folderId, id) {
  id = id || Utilities.getUuid();
  var f = {
    id: id, blob: blob, folderId: folderId, trashed: false, dibuat: Date.now(),
    getId: function () { return id; }, getBlob: function () { return blob; }, getName: function () { return blob.getName(); },
    setTrashed: function (t) { f.trashed = t; if (t) delete demoState.files[id]; return f; },
    getDateCreated: function () { return new Date(f.dibuat); }, isTrashed: function () { return f.trashed; },
    makeCopy: function (nama, fol) { return demoBuatFile(Utilities.newBlob('cadangan demo', 'text/plain', nama), fol ? fol.getId() : ''); }
  };
  demoState.files[id] = f;
  return f;
}
function demoBuatFolder(nama, id) {
  id = id || Utilities.getUuid();
  var fo = {
    getId: function () { return id; }, isTrashed: function () { return false; },
    createFile: function (blob) { return demoBuatFile(blob, id); },
    getFiles: function () {
      var daftar = Object.keys(demoState.files).map(function (k) { return demoState.files[k]; }).filter(function (f) { return f.folderId === id; });
      var i = 0;
      return { hasNext: function () { return i < daftar.length; }, next: function () { return daftar[i++]; } };
    }
  };
  demoState.folders[id] = fo;
  return fo;
}

/* ---------- Layanan ---------- */
function demoBagianWaktu(d) {
  var p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
    .formatToParts(d).reduce(function (o, x) { o[x.type] = x.value; return o; }, {});
  if (p.hour === '24') p.hour = '00';
  return p;
}
var Utilities = {
  getUuid: function () { return crypto.randomUUID(); },
  DigestAlgorithm: { SHA_256: 'sha256' },
  Charset: { UTF_8: 'utf8' },
  computeDigest: function (alg, s) { return demoSha256(String(s)); },
  base64Encode: function (bytes) {
    var s = '';
    bytes.forEach(function (b) { s += String.fromCharCode(b < 0 ? b + 256 : b); });
    return btoa(s);
  },
  formatDate: function (d, tz, fmt) {
    var p = demoBagianWaktu(d);
    return fmt.replace(/'T'/g, 'T').replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day)
      .replace('HH', p.hour).replace('mm', p.minute).replace('ss', p.second);
  },
  newBlob: function (data, mime, name) {
    return new DemoBlob(Array.isArray(data) ? data.slice() : Array.from(new TextEncoder().encode(String(data))), mime, name);
  },
  base64Decode: function (b64) { return Array.from(atob(String(b64))).map(function (ch) { var c = ch.charCodeAt(0); return c > 127 ? c - 256 : c; }); },
  sleep: function () {}
};
var Logger = { log: function () {} };
var Session = {
  getActiveUser: function () { return { getEmail: function () { return demoState.aktif || ''; } }; },
  getEffectiveUser: function () { return { getEmail: function () { return DEMO_PEMILIK; } }; }
};
var PropertiesService = { getScriptProperties: function () { return {
  getProperty: function (k) { return Object.prototype.hasOwnProperty.call(demoState.props, k) ? demoState.props[k] : null; },
  setProperty: function (k, v) { demoState.props[k] = String(v); }
}; } };
var CacheService = { getScriptCache: function () { return {
  get: function (k) { return Object.prototype.hasOwnProperty.call(demoState.cache, k) ? demoState.cache[k] : null; },
  put: function (k, v) { demoState.cache[k] = String(v); },
  remove: function (k) { delete demoState.cache[k]; }
}; } };
var LockService = { getScriptLock: function () { return { waitLock: function () {}, releaseLock: function () {}, tryLock: function () { return true; } }; } };
var SpreadsheetApp = {
  getActiveSpreadsheet: function () { return demoState.utama; },
  openById: function (id) { var s = demoState.spreadsheets[id]; if (!s) throw new Error('Spreadsheet tidak ada'); return s; },
  create: function (n) { return new DemoSpreadsheet(n); },
  flush: function () {},
  getUi: function () { throw new Error('Tidak tersedia di demo.'); }
};
var DriveApp = {
  createFolder: function (n) { return demoBuatFolder(n); },
  getFolderById: function (id) { return demoState.folders[id] || demoBuatFolder('folder', id); },
  getFileById: function (id) {
    if (demoState.files[id]) return demoState.files[id];
    if (demoState.spreadsheets[id]) return demoBuatFile(Utilities.newBlob('', 'sheet', 'ss'), '');
    throw new Error('File tidak ada');
  }
};
/** Ekspor "xlsx" di demo: isi spreadsheet sementara dijadikan CSV (dibuka Excel). */
var UrlFetchApp = { fetch: function (url) {
  var m = /\/d\/([^/]+)\/export/.exec(url);
  var ss = m && demoState.spreadsheets[m[1]];
  var data = ss ? ss.sheets[0].data : [];
  var csv = '﻿' + data.map(function (r) {
    return (r || []).map(function (v) { v = String(v === undefined || v === null ? '' : v).replace(/^'/, ''); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';');
  }).join('\r\n');
  var bytes = Array.from(new TextEncoder().encode(csv));
  return { getResponseCode: function () { return 200; }, getContent: function () { return bytes; } };
} };
var ScriptApp = {
  getOAuthToken: function () { return 'demo'; },
  getProjectTriggers: function () { return demoState.triggers.map(function (fn) { return { getHandlerFunction: function () { return fn; } }; }); },
  WeekDay: { SUNDAY: 'SUNDAY' },
  newTrigger: function (fn) {
    var b = { timeBased: function () { return b; }, onWeekDay: function () { return b; }, atHour: function () { return b; }, everyWeeks: function () { return b; },
      create: function () { demoState.triggers.push(fn); } };
    return b;
  }
};
var HtmlService = { XFrameOptionsMode: { DEFAULT: 'DEFAULT' } };

/* ---------- Simpan & muat dari localStorage ---------- */
function demoSimpan() {
  try {
    var u = demoState.utama;
    var files = {};
    Object.keys(demoState.files).forEach(function (k) {
      var f = demoState.files[k];
      if (!f.trashed) files[k] = { folderId: f.folderId, nama: f.blob.name, mime: f.blob.mime, bytes: Utilities.base64Encode(f.blob.bytes), dibuat: f.dibuat };
    });
    localStorage.setItem(DEMO_KUNCI, JSON.stringify({
      id: u.id, sheets: u.sheets.map(function (s) { return [s.name, s.data]; }), props: demoState.props,
      folders: Object.keys(demoState.folders), files: files, triggers: demoState.triggers
    }));
  } catch (e) { console.warn('Demo: data tidak dapat disimpan', e); }
}
function demoMuat() {
  var raw = null;
  try { raw = JSON.parse(localStorage.getItem(DEMO_KUNCI) || 'null'); } catch (e) { raw = null; }
  if (!raw) return false;
  demoState.utama = new DemoSpreadsheet('SIMBA BK', raw.id, raw.sheets.map(function (s) { return new DemoSheet(s[0], s[1]); }));
  demoState.props = raw.props || {};
  demoState.triggers = raw.triggers || [];
  (raw.folders || []).forEach(function (id) { demoBuatFolder('folder', id); });
  Object.keys(raw.files || {}).forEach(function (id) {
    var f = raw.files[id];
    var bytes = Array.from(atob(f.bytes)).map(function (ch) { var c = ch.charCodeAt(0); return c > 127 ? c - 256 : c; });
    var berkas = demoBuatFile(new DemoBlob(bytes, f.mime, f.nama), f.folderId, id);
    berkas.dibuat = f.dibuat;
  });
  return true;
}

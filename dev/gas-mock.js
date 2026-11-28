/**
 * Tiruan (mock) layanan Google Apps Script untuk menguji SIMBA BK secara lokal dengan Node.js.
 * Memuat semua berkas src/*.gs ke satu konteks VM, persis seperti Apps Script menggabungkan berkas.
 * Hanya untuk pengembangan — tidak ikut di-deploy.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const SRC = path.join(__dirname, '..', 'src');

function buatLingkungan(opsi) {
  opsi = opsi || {};
  const state = {
    pemilik: opsi.pemilik || 'bk.smti@sekolah.sch.id',
    aktif: opsi.pemilik || 'bk.smti@sekolah.sch.id',
    props: new Map(),
    cache: new Map(),
    spreadsheets: new Map(),
    files: new Map(),
    folders: new Map(),
    triggers: [],
    kunciDipakai: 0,
    sekarang: null
  };

  /* ---------- Sheets ---------- */
  class Range {
    constructor(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr, nc }); }
    getValues() {
      const out = [];
      for (let i = 0; i < this.nr; i++) {
        const row = this.sh.data[this.r - 1 + i] || [];
        const o = [];
        for (let j = 0; j < this.nc; j++) { const v = row[this.c - 1 + j]; o.push(v === undefined ? '' : v); }
        out.push(o);
      }
      return out;
    }
    setValues(v) {
      if (v.length !== this.nr || v.some(r => r.length !== this.nc)) throw new Error('Ukuran setValues tidak cocok');
      v.forEach((row, i) => {
        const idx = this.r - 1 + i;
        while (this.sh.data.length <= idx) this.sh.data.push([]);
        row.forEach((x, j) => { this.sh.data[idx][this.c - 1 + j] = x; });
      });
      return this;
    }
    clearContent() {
      for (let i = 0; i < this.nr; i++) {
        const row = this.sh.data[this.r - 1 + i];
        if (row) for (let j = 0; j < this.nc; j++) row[this.c - 1 + j] = '';
      }
      return this;
    }
    setNumberFormat() { return this; }
    setFontWeight() { return this; }
    setBackground() { return this; }
    setFontSize() { return this; }
  }
  class Sheet {
    constructor(name) { this.name = name; this.data = []; }
    getName() { return this.name; }
    setName(n) { this.name = n; return this; }
    getLastRow() {
      for (let i = this.data.length - 1; i >= 0; i--) if ((this.data[i] || []).some(v => v !== '' && v !== undefined)) return i + 1;
      return 0;
    }
    getLastColumn() { return this.data.reduce((m, r) => Math.max(m, (r || []).length), 0); }
    getMaxRows() { return Math.max(1000, this.data.length); }
    getRange(r, c, nr, nc) { return new Range(this, r, c, nr || 1, nc || 1); }
    getDataRange() { return new Range(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); }
    setFrozenRows() { return this; }
    appendRow(row) { this.data.push(row.slice()); return this; }
  }
  class Spreadsheet {
    constructor(name) { this.id = crypto.randomUUID(); this.name = name; this.sheets = [new Sheet('Sheet1')]; state.spreadsheets.set(this.id, this); }
    getId() { return this.id; }
    getSheetByName(n) { return this.sheets.find(s => s.name === n) || null; }
    insertSheet(n) { const s = new Sheet(n); this.sheets.push(s); return s; }
    getSheets() { return this.sheets.slice(); }
    deleteSheet(s) { this.sheets = this.sheets.filter(x => x !== s); }
  }
  const utama = new Spreadsheet('SIMBA BK');
  state.utama = utama;

  /* ---------- Blob & Drive ---------- */
  class Blob {
    constructor(bytes, mime, name) { this.bytes = Buffer.from(bytes); this.mime = mime; this.name = name || ''; }
    getBytes() { return Array.from(this.bytes).map(b => (b > 127 ? b - 256 : b)); }
    getDataAsString() { return this.bytes.toString('utf8'); }
    getAs(mime) { return new Blob(this.bytes, mime, this.name); }
    setName(n) { this.name = n; return this; }
    getName() { return this.name; }
    getContentType() { return this.mime; }
  }
  function buatFile(blob, folder) {
    const id = crypto.randomUUID();
    const f = {
      id, blob, folder, trashed: false, dibuat: new Date(),
      getId: () => id, getBlob: () => blob, getName: () => blob.getName(), setTrashed: t => { f.trashed = t; return f; },
      getDateCreated: () => f.dibuat, isTrashed: () => f.trashed,
      makeCopy: (nama, fol) => buatFile(new Blob(Buffer.from('salinan'), 'application/vnd.google-apps.spreadsheet', nama), fol)
    };
    state.files.set(id, f);
    return f;
  }
  function buatFolder(nama) {
    const id = crypto.randomUUID();
    const fo = {
      id, nama, getId: () => id, isTrashed: () => false,
      createFile: blob => buatFile(blob, fo),
      getFiles: () => { const fs_ = [...state.files.values()].filter(f => f.folder === fo && !f.trashed); let i = 0; return { hasNext: () => i < fs_.length, next: () => fs_[i++] }; }
    };
    state.folders.set(id, fo);
    return fo;
  }

  /* ---------- Utilities ---------- */
  function bagianWaktu(d) {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
      .formatToParts(d).reduce((o, x) => { o[x.type] = x.value; return o; }, {});
    if (p.hour === '24') p.hour = '00';
    return p;
  }
  const Utilities = {
    getUuid: () => crypto.randomUUID(),
    DigestAlgorithm: { SHA_256: 'sha256' },
    Charset: { UTF_8: 'utf8' },
    computeDigest: (alg, s) => Array.from(crypto.createHash(alg).update(String(s), 'utf8').digest()).map(b => (b > 127 ? b - 256 : b)),
    base64Encode: bytes => Buffer.from(bytes.map ? bytes.map(b => (b < 0 ? b + 256 : b)) : bytes).toString('base64'),
    formatDate: (d, tz, fmt) => {
      const p = bagianWaktu(d);
      return fmt.replace(/'T'/g, 'T').replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day)
        .replace('HH', p.hour).replace('mm', p.minute).replace('ss', p.second);
    },
    newBlob: (data, mime, name) => new Blob(Array.isArray(data) ? Buffer.from(data.map(b => (b < 0 ? b + 256 : b))) : Buffer.from(String(data), 'utf8'), mime, name),
    base64Decode: s => Array.from(Buffer.from(String(s), 'base64')).map(b => (b > 127 ? b - 256 : b)),
    sleep: () => {}
  };
  const RealDate = Date;
  class TiruDate extends RealDate {
    constructor(...a) { if (a.length === 0 && state.sekarang) super(state.sekarang); else super(...a); }
    static now() { return state.sekarang ? new RealDate(state.sekarang).getTime() : RealDate.now(); }
  }

  const globals = {
    console, JSON, Math, Object, Array, String, Number, Boolean, RegExp, Error, parseInt, parseFloat, isNaN, Date: TiruDate,
    Logger: { log: () => {} },
    Session: {
      getActiveUser: () => ({ getEmail: () => state.aktif || '' }),
      getEffectiveUser: () => ({ getEmail: () => state.pemilik })
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: k => (state.props.has(k) ? state.props.get(k) : null),
        setProperty: (k, v) => { state.props.set(k, String(v)); }
      })
    },
    CacheService: {
      getScriptCache: () => ({
        get: k => (state.cache.has(k) ? state.cache.get(k) : null),
        put: (k, v) => { state.cache.set(k, String(v)); },
        remove: k => { state.cache.delete(k); }
      })
    },
    LockService: { getScriptLock: () => ({ waitLock: () => { state.kunciDipakai++; }, releaseLock: () => {}, tryLock: () => true }) },
    Utilities,
    SpreadsheetApp: {
      getActiveSpreadsheet: () => utama,
      openById: id => { const s = state.spreadsheets.get(id); if (!s) throw new Error('Spreadsheet tidak ada'); return s; },
      create: n => new Spreadsheet(n),
      flush: () => {},
      getUi: () => { throw new Error('Cannot call SpreadsheetApp.getUi() from this context.'); }
    },
    DriveApp: {
      createFolder: n => buatFolder(n),
      getFolderById: id => { const f = state.folders.get(id); if (!f) throw new Error('Folder tidak ada'); return f; },
      getFileById: id => {
        if (state.files.has(id)) return state.files.get(id);
        if (state.spreadsheets.has(id)) return buatFile(new Blob(Buffer.from(''), 'sheet', 'ss'), null);
        throw new Error('File tidak ada');
      }
    },
    UrlFetchApp: { fetch: () => ({ getResponseCode: () => 200, getContent: () => Array.from(Buffer.from('PK-xlsx-tiruan')) }) },
    ScriptApp: {
      getOAuthToken: () => 'token-tiruan',
      getProjectTriggers: () => state.triggers.slice(),
      WeekDay: { SUNDAY: 'SUNDAY' },
      newTrigger: fn => {
        const b = { timeBased: () => b, onWeekDay: () => b, atHour: () => b, everyWeeks: () => b, create: () => { state.triggers.push({ getHandlerFunction: () => fn }); } };
        return b;
      }
    },
    HtmlService: {
      XFrameOptionsMode: { DEFAULT: 'DEFAULT', ALLOWALL: 'ALLOWALL' },
      createHtmlOutputFromFile: n => ({ getContent: () => fs.readFileSync(path.join(SRC, n + '.html'), 'utf8') }),
      createTemplateFromFile: n => {
        const t = {
          evaluate: () => {
            const html = fs.readFileSync(path.join(SRC, n + '.html'), 'utf8').replace(/<\?!=\s*(\w+)\s*\?>/g, (_, k) => t[k] || '');
            const out = { getContent: () => html, setTitle: () => out, addMetaTag: () => out, setXFrameOptionsMode: () => out };
            return out;
          }
        };
        return t;
      }
    }
  };
  const ctx = vm.createContext(globals);
  fs.readdirSync(SRC).filter(f => f.endsWith('.gs')).sort().forEach(f => {
    vm.runInContext(fs.readFileSync(path.join(SRC, f), 'utf8'), ctx, { filename: f });
  });
  return { ctx, state, sebagai: email => { state.aktif = email; } };
}

module.exports = { buatLingkungan, SRC };

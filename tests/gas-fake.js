/* =====================================================================
   가짜 Google Apps Script 실행기
   - Code.gs 를 실제로 실행하고, 구글 시트 대신 메모리 속 시트를 씁니다.
   - 실제 시트처럼: 날짜·숫자 문자열 자동 변환, 텍스트(@) 서식, ' 접두어 숨김,
     시트 크기를 넘는 범위 접근 시 오류, 범위와 값 크기가 다르면 오류
   ===================================================================== */
const fs = require('fs');
const vm = require('vm');
const crypto = require('crypto');

const TZ = 'Asia/Seoul';

function seoulParts(date) {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  });
  const o = {};
  f.formatToParts(date).forEach(p => { o[p.type] = p.value; });
  return o;
}
function formatDate(date, tz, pattern) {
  if (Object.prototype.toString.call(date) !== '[object Date]' || isNaN(date.getTime())) throw new Error('Utilities.formatDate: 잘못된 날짜');
  const p = seoulParts(date);
  return pattern
    .replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day)
    .replace('HH', p.hour).replace('mm', p.minute).replace('ss', p.second);
}
// "2026-12-10" → 서울 자정의 Date
function seoulDate(y, m, d, hh = 0, mi = 0, ss = 0, DateCtor = Date) {
  return new DateCtor(Date.UTC(y, m - 1, d, hh - 9, mi, ss));
}

/* 실제 시트가 값을 저장할 때 하는 자동 변환 */
function coerceForCell(v, isText, DateCtor) {
  if (typeof v !== 'string') return v;
  if (v.startsWith("'")) return v.slice(1);       // ' 접두어는 텍스트 강제, 표시되지 않음
  if (/^[=+\-@]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v)) return '[FORMULA]' + v;   // 실제 시트라면 수식으로 해석될 값
  if (isText) return v;
  let m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return seoulDate(+m[1], +m[2], +m[3], 0, 0, 0, DateCtor);
  m = v.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/);
  if (m) return seoulDate(+m[1], +m[2], +m[3], +m[4], +m[5], +m[6], DateCtor);
  if (/^-?\d+(\.\d+)?$/.test(v.trim()) && v.trim() !== '') return Number(v);
  return v;
}

class Sheet {
  constructor(name, DateCtor) {
    this.name = name;
    this.DateCtor = DateCtor;
    this.rows = [];               // rows[r-1][c-1]
    this.textFmt = new Set();     // "r,c"
    this.maxRows = 1000;
    this.maxCols = 26;
  }
  getName() { return this.name; }
  getMaxRows() { return this.maxRows; }
  getMaxColumns() { return this.maxCols; }
  insertColumnsAfter(c, n) { this.maxCols += n; }
  getLastRow() {
    for (let r = this.rows.length; r >= 1; r--) {
      const row = this.rows[r - 1];
      if (row && row.some(v => v !== '' && v != null)) return r;
    }
    return 0;
  }
  getLastColumn() {
    let max = 0;
    this.rows.forEach(row => { if (row) for (let c = row.length; c > max; c--) if (row[c - 1] !== '' && row[c - 1] != null) { max = c; break; } });
    return max;
  }
  _get(r, c) { const row = this.rows[r - 1]; return row && row[c - 1] !== undefined ? row[c - 1] : ''; }
  _set(r, c, v) {
    if (!this.rows[r - 1]) this.rows[r - 1] = [];
    if (c > this.maxCols) this.maxCols = c;
    this.rows[r - 1][c - 1] = coerceForCell(v, this.textFmt.has(r + ',' + c), this.DateCtor);
  }
  getRange(r, c, nr = 1, nc = 1) {
    if (typeof r !== 'number') throw new Error('A1 표기 getRange 는 가짜 실행기에서 지원하지 않습니다: ' + r);
    if (r < 1 || c < 1 || nr < 1 || nc < 1) throw new Error(`범위 좌표가 잘못되었습니다 (${r},${c},${nr},${nc})`);
    if (r + nr - 1 > this.maxRows) {
      throw new Error(`범위의 좌표가 시트 크기를 벗어납니다. (시트 ${this.name}: 최대 ${this.maxRows}행, 요청 ${r + nr - 1}행)`);
    }
    return makeRange(this, r, c, nr, nc);
  }
  insertRowsAfter(after, n) {
    this.rows.splice(after, 0, ...Array.from({ length: n }, () => []));
    this.maxRows += n;
    return this;
  }
  deleteRow(r) { return this.deleteRows(r, 1); }
  deleteRows(r, n) {
    if (r + n - 1 > this.maxRows) throw new Error('삭제할 행이 시트 범위를 벗어납니다.');
    this.rows.splice(r - 1, n);
    const moved = new Set();
    this.textFmt.forEach(k => {
      const [kr, kc] = k.split(',').map(Number);
      if (kr < r) moved.add(k);
      else if (kr >= r + n) moved.add((kr - n) + ',' + kc);
    });
    this.textFmt = moved;
    this.maxRows -= n;
    return this;
  }
  getRowHeight() { return 21; }
  getColumnWidth() { return 100; }
}

function makeRange(sheet, r, c, nr, nc) {
  const grid = fn => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => fn(r + i, c + j)));
  const api = {
    getValues: () => grid((rr, cc) => sheet._get(rr, cc)),
    getDisplayValues: () => grid((rr, cc) => String(sheet._get(rr, cc))),
    getValue: () => sheet._get(r, c),
    setValues(vals) {
      if (!Array.isArray(vals) || vals.length !== nr || vals.some(row => !Array.isArray(row) || row.length !== nc)) {
        throw new Error(`데이터 크기가 범위와 다릅니다. 범위 ${nr}x${nc}, 데이터 ${Array.isArray(vals) ? vals.length : '?'}x${Array.isArray(vals) && vals[0] ? vals[0].length : '?'}`);
      }
      vals.forEach((row, i) => row.forEach((v, j) => sheet._set(r + i, c + j, v)));
      return proxy;
    },
    setValue(v) { sheet._set(r, c, v); return proxy; },
    setNumberFormat(fmt) {
      for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) {
        const k = (r + i) + ',' + (c + j);
        if (fmt === '@') sheet.textFmt.add(k); else sheet.textFmt.delete(k);
      }
      return proxy;
    },
    clearContent() { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) sheet._set(r + i, c + j, ''); return proxy; },
    getRow: () => r, getColumn: () => c, getNumRows: () => nr, getNumColumns: () => nc, getSheet: () => sheet
  };
  // 서식 함수(setBackground, getFontColors …)는 동작만 흉내
  const proxy = new Proxy(api, {
    get(t, prop) {
      if (prop in t) return t[prop];
      if (typeof prop !== 'string') return undefined;
      if (prop.startsWith('set')) return () => proxy;
      if (prop.startsWith('get') && prop.endsWith('s')) return () => grid(() => '');
      if (prop.startsWith('get')) return () => '';
      return () => proxy;
    }
  });
  return proxy;
}
// Sheet 의 서식 함수(setFrozenRows, setColumnWidth …)도 흉내
function wrapSheet(sheet) {
  return new Proxy(sheet, {
    get(t, prop) {
      if (prop in t) return typeof t[prop] === 'function' ? t[prop].bind(t) : t[prop];
      if (typeof prop === 'string' && prop.startsWith('set')) return () => wrapped(t);
      return undefined;
    }
  });
}
const wrappedCache = new WeakMap();
function wrapped(s) { if (!wrappedCache.has(s)) wrappedCache.set(s, wrapSheet(s)); return wrappedCache.get(s); }

class Spreadsheet {
  constructor() { this.sheets = []; this.DateCtor = Date; }
  getId() { return 'SOURCE'; }
  getName() { return '테스트 시트'; }
  getSpreadsheetTimeZone() { return TZ; }
  getSheets() { return this.sheets.map(wrapped); }
  getSheetByName(n) { const s = this.sheets.find(x => x.name === n); return s ? wrapped(s) : null; }
  insertSheet(name, idx) {
    if (this.sheets.some(s => s.name === name)) throw new Error('같은 이름의 시트가 이미 있습니다: ' + name);
    const s = new Sheet(name, this.DateCtor);
    this.sheets.splice(idx == null ? this.sheets.length : idx, 0, s);
    return wrapped(s);
  }
  raw(name) { return this.sheets.find(s => s.name === name) || null; }
}

function createGas(codePath) {
  const ss = new Spreadsheet();
  const cache = new Map();          // key → {v, exp}
  const props = new Map();
  const logs = [];
  let lockHeld = false;
  const lockLog = [];               // 잠금 순서 기록: wait(ms) · flush · release

  /* 구글 드라이브 · 예약 실행 (자동 백업용) */
  const drive = { files: new Map(), folders: new Map(), triggers: [], failCopy: false, lockedAtCopy: [] };
  const driveItem = (map, id, name, folderId) => {
    const it = {
      id, name, folderId, trashed: false,
      getId: () => id, getName: () => it.name, isTrashed: () => it.trashed,
      setTrashed(v) { it.trashed = v; return it; },
      getParents() { const a = it.folderId ? [drive.folders.get(it.folderId)] : []; return { hasNext: () => a.length > 0, next: () => a.shift() }; },
      makeCopy(n, folder) {
        if (drive.failCopy) throw new Error('드라이브 저장 공간이 부족합니다');
        drive.lockedAtCopy.push(lockHeld);
        return driveItem(drive.files, 'file' + drive.files.size, n, folder.getId());
      }
    };
    map.set(id, it);
    return it;
  };
  const driveGet = map => id => { if (!map.has(id)) throw new Error('항목을 찾을 수 없습니다: ' + id); return map.get(id); };
  driveItem(drive.files, ss.getId(), ss.getName(), '');

  const ctx = {
    console,
    DriveApp: {
      getFileById: driveGet(drive.files),
      getFolderById: driveGet(drive.folders),
      createFolder: n => driveItem(drive.folders, 'folder' + drive.folders.size, n, '')
    },
    ScriptApp: {
      getProjectTriggers: () => drive.triggers.slice(),
      deleteTrigger: t => { drive.triggers = drive.triggers.filter(x => x !== t); },
      newTrigger: fn => {
        const t = { getHandlerFunction: () => fn, when: {} };
        const b = { timeBased: () => b, create: () => { drive.triggers.push(t); return t; } };
        ['everyDays', 'atHour', 'nearMinute', 'inTimezone'].forEach(k => { b[k] = v => { t.when[k] = v; return b; }; });
        return b;
      }
    },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, flush: () => { lockLog.push('flush'); } },
    Utilities: {
      formatDate,
      getUuid: () => crypto.randomUUID(),
      DigestAlgorithm: { SHA_256: 'sha256' },
      Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, str) => Array.from(crypto.createHash(alg).update(String(str), 'utf8').digest()).map(b => (b > 127 ? b - 256 : b)),
      newBlob: s => ({ getBytes: () => Buffer.from(String(s), 'utf8') }),
      sleep: () => {}
    },
    CacheService: {
      getScriptCache: () => ({
        get: k => { const e = cache.get(k); if (!e) return null; if (e.exp < Date.now()) { cache.delete(k); return null; } return e.v; },
        put: (k, v, ttl = 600) => {
          if (Buffer.byteLength(String(v), 'utf8') > 100 * 1024) throw new Error('Argument too large: value (CacheService 100KB 한도 초과)');
          cache.set(k, { v: String(v), exp: Date.now() + ttl * 1000 });
        },
        remove: k => { cache.delete(k); }
      })
    },
    LockService: {
      getScriptLock: () => ({
        waitLock(ms) { if (lockHeld) throw new Error('Lock timeout: another process was holding the lock'); lockHeld = true; lockLog.push('wait ' + ms); },
        tryLock() { if (lockHeld) return false; lockHeld = true; return true; },
        releaseLock() { lockHeld = false; lockLog.push('release'); },
        hasLock: () => lockHeld
      })
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: k => (props.has(k) ? props.get(k) : null),
        setProperty: (k, v) => { props.set(k, String(v)); },
        deleteProperty: k => { props.delete(k); }
      })
    },
    ContentService: {
      MimeType: { JSON: 'application/json', TEXT: 'text/plain' },
      createTextOutput: s => {
        const out = { content: String(s), setMimeType() { return out; }, getContent() { return out.content; } };
        return out;
      }
    },
    Logger: { log: (...a) => logs.push(a.join(' ')) }
  };
  vm.createContext(ctx);
  ss.DateCtor = vm.runInContext('Date', ctx);
  vm.runInContext(fs.readFileSync(codePath, 'utf8'), ctx, { filename: 'Code.gs' });

  const parse = out => JSON.parse(out.getContent());
  return {
    ss, logs, ctx, drive, props,
    get(params) { return parse(ctx.doGet({ parameter: params || {} })); },
    post(body) { return parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } })); },
    rawGet(params) { return ctx.doGet({ parameter: params || {} }).getContent(); },
    rawPost(text) { return ctx.doPost({ postData: { contents: text } }).getContent(); },
    setToken(t) { if (t) props.set('API_TOKEN', t); else props.delete('API_TOKEN'); },
    holdLock(v) { lockHeld = v; },
    isLocked: () => lockHeld,
    lockLog,
    clearCache() { cache.clear(); },
    sheet: name => ss.raw(name)
  };
}

module.exports = { createGas, formatDate, seoulDate };

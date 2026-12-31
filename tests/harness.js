/* 공용 테스트 도구: 앱 파일 제공, 가짜 서버 연결, 네트워크 고장 흉내, 오류 수집 */
const path = require('path');
const fs = require('fs');
const base = require('@playwright/test');
const { createGas, formatDate } = require('./gas-fake');

const APP_DIR = path.resolve(process.env.APP_DIR || path.join(__dirname, '..', 'app'));
const GAS_FILE = path.resolve(process.env.GAS_FILE || (fs.existsSync(path.join(__dirname, '..', 'server', 'Code.gs')) ? path.join(__dirname, '..', 'server', 'Code.gs') : path.join(APP_DIR, 'Code.gs')));
const API_URL = 'https://script.google.com/macros/s/TEST_DEPLOYMENT/exec';
const CFG_KEY = 'bhaven_pwa_cfg_v1';

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json' };

function todayStr(offsetDays = 0) {
  return formatDate(new Date(Date.now() + offsetDays * 86400000), 'Asia/Seoul', 'yyyy-MM-dd');
}

/* 오늘 옆의 '이번 달' 날짜: 달력은 이번 달만 불러오므로, 말일에 '내일'을 쓰면 다음 달이 되어 실패함 */
function sameMonthDay() { return todayStr(todayStr(0).slice(8) === '01' ? 1 : -1); }

/* 테스트마다 같은 출발점: 오늘·어제 생산스케줄, 냉장 재고 2 LOT, QC 기준 1건 */
function seed(gas) {
  const t = todayStr(0), y = todayStr(-1);
  const ok = r => { if (!r || r.ok === false) throw new Error('초기 데이터 입력 실패: ' + JSON.stringify(r)); return r; };
  ok(gas.post({ action: 'saveDaySchedule', payload: {
    date: y, summary: '어제 생산',
    slots: { large1: { bean: '콜드브루 블렌드', vol: '1L', qty: '240' }, large2: { bean: '디카페인', vol: '500ml', qty: '480' } },
    notice: '', bottles: { b500: 480, b1000: 240 }
  } }));
  ok(gas.post({ action: 'saveDaySchedule', payload: {
    date: t, summary: '오늘 생산',
    slots: {
      large1: { bean: '콜드브루 블렌드', vol: '1L', qty: '240' },
      large2: { bean: '디카페인', vol: '500ml', qty: '480' },
      large3: { bean: 'X' },
      giga1: { bean: '싱글오리진 에티오피아', vol: '2L', qty: '60' }
    },
    notice: '오후 2시 설비 점검'
  } }));
  ok(gas.post({ action: 'coldSaveCoffee', payload: { name: '콜드브루 블렌드', shelfDays: 60, box500: 24, box1000: 12, box2000: 6, boxCan: 24, defaultLocation: '가용', memo: '' } }));
  ok(gas.post({ action: 'coldSaveCoffee', payload: { name: '디카페인', shelfDays: 60, box500: 24, box1000: 12, box2000: 6, boxCan: 24, defaultLocation: '가용', memo: '' } }));
  ok(gas.post({ action: 'coldInboundBatch', payload: { product: '콜드브루 블렌드', mfgDate: y, expDate: todayStr(59), shelfDays: 60, lines: [{ vol: '1L', perBox: 12, boxes: 10, pcs: 0, location: '가용' }] } }));
  ok(gas.post({ action: 'coldInboundBatch', payload: { product: '디카페인', mfgDate: y, expDate: todayStr(59), shelfDays: 60, lines: [{ vol: '500ml', perBox: 24, boxes: 10, pcs: 0, location: '가용' }] } }));
  ok(gas.post({ action: 'saveQuality', scheduleDate: t, payload: { mfgDate: y, product: '콜드브루 블렌드', equip: '대형 1호기', brix: 4.3, tds: 3.65, ph: 5.1, temp: 4, memo: '초기 기록' } }));
}

const IGNORED_CONSOLE = [/Failed to load resource/i, /net::ERR_/i, /wakeLock|Wake Lock/i, /favicon/i];

const test = base.test.extend({
  gas: async ({}, use) => {
    const gas = createGas(GAS_FILE);
    seed(gas);
    gas.clearCache();
    await use(gas);
  },

  /* 네트워크 상태 조절: offline, delayMs, failActions, dropResponseActions(서버는 처리했지만 응답이 사라짐) */
  net: async ({}, use) => {
    await use({ offline: false, delayMs: 0, failActions: new Set(), failNth: {}, dropResponseActions: new Set(), calls: [], counts: {} });
  },

  app: async ({ page, gas, net, browser }, use, testInfo) => {
    const errors = [];
    const dialogs = [];
    const extraContexts = [];

    async function wire(pg, label) {
      pg.on('pageerror', e => errors.push(`${label} 페이지 오류: ` + e.message));
      pg.on('console', m => {
        if (m.type() === 'error' && !IGNORED_CONSOLE.some(re => re.test(m.text()))) errors.push(`${label} 콘솔 오류: ` + m.text());
      });
      pg.on('dialog', async d => { dialogs.push({ device: label, type: d.type(), message: d.message() }); await d.accept().catch(() => {}); });
      await pg.route('**/*', async route => {
        const req = route.request();
        const url = new URL(req.url());
        if (url.hostname === 'app.local') {
          const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
          const file = path.join(APP_DIR, rel);
          if (!file.startsWith(APP_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: 'not found' });
          return route.fulfill({ status: 200, contentType: MIME[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
        }
        if (url.hostname === 'script.google.com') {
          const isPost = req.method() === 'POST';
          const params = Object.fromEntries(url.searchParams.entries());
          let body = null;
          if (isPost) { try { body = JSON.parse(req.postData() || '{}'); } catch (e) { body = {}; } }
          const action = isPost ? body.action : params.action;
          net.calls.push({ device: label, method: req.method(), action, params, body, at: Date.now() });
          if (net.offline) return route.abort('internetdisconnected');
          if (net.delayMs) await new Promise(r => setTimeout(r, net.delayMs));
          net.counts[action] = (net.counts[action] || 0) + 1;
          if (net.failActions.has(action) || net.failNth[action] === net.counts[action]) return route.fulfill({ status: 500, body: 'Internal Server Error' });
          const out = isPost ? gas.rawPost(req.postData() || '{}') : gas.rawGet(params);
          if (net.dropResponseActions.has(action)) return route.abort('connectionreset');
          return route.fulfill({ status: 200, contentType: 'application/json', body: out });
        }
        return route.abort('blockedbyclient');     // 외부 글꼴 등은 차단
      });
    }

    async function openOn(pg, { mode = 'extract', cfg = {}, query = '', localStorageSeed = null, newYear = false } = {}) {
      await pg.addInitScript(([key, val, seed, mode, newYear]) => {
        if (!sessionStorage.getItem('__seeded')) {
          localStorage.setItem(key, val);
          if (seed) Object.keys(seed).forEach(k => localStorage.setItem(k, seed[k]));
          /* v7.16.1부터 앱은 새로 열면 홈부터, 새로고침이면 보던 화면 → 테스트가 고른 화면을 '보던 화면'으로 넣어 둠 */
          if (mode && mode !== 'home') sessionStorage.setItem('bw_last_mode', mode);
          if (!newYear) sessionStorage.setItem('bw_ny_off', '1');   /* 휴가 기간 신년 페이지가 다른 테스트를 가리지 않게 (v7.32.1) */
          sessionStorage.setItem('__seeded', '1');
        }
      }, [CFG_KEY, JSON.stringify({ apiUrl: API_URL, defaultMode: mode, wakeLock: false, splash: false, ...cfg }), localStorageSeed, mode, newYear]);
      await pg.goto('/' + query);
      await pg.waitForFunction(() => typeof switchMode === 'function');
    }

    await wire(page, '기기A');

    const helpers = {
      errors, dialogs, gas, net,
      open(opts) { return openOn(page, opts); },
      /* 같은 서버를 쓰는 두 번째 기기(다른 브라우저 저장소) */
      async newDevice(label = '기기B', opts = {}) {
        const ctx = await browser.newContext({
          baseURL: 'http://app.local', locale: 'ko-KR', timezoneId: 'Asia/Seoul',
          viewport: { width: 1366, height: 900 }, serviceWorkers: 'block'
        });
        extraContexts.push(ctx);
        const pg = await ctx.newPage();
        await wire(pg, label);
        await openOn(pg, opts);
        return pg;
      },
      postsOf(action) { return net.calls.filter(c => c.method === 'POST' && c.action === action); },
      ledgerRows() {
        const s = gas.sheet('냉장_입출고');
        return s ? s.rows.slice(1).filter(r => r && r.some(v => v !== '' && v != null)) : [];
      }
    };
    await use(helpers);

    for (const c of extraContexts) await c.close().catch(() => {});
    if (errors.length) {
      await testInfo.attach('수집된 오류', { body: errors.join('\n'), contentType: 'text/plain' });
    }
    base.expect(errors, '화면에서 자바스크립트 오류가 나면 안 됩니다').toEqual([]);
  }
});

module.exports = { test, expect: base.expect, todayStr, sameMonthDay, API_URL, CFG_KEY };

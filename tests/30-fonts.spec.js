// 글꼴: 모든 화면 프리텐다드(v7.25.0, 홈은 v7.23.3부터) (앱에 내장, 오프라인 캐시)
const { test, expect } = require('./harness');

test('글꼴: 홈과 다른 화면 모두 프리텐다드, 앱에서 받음 (v7.25.0)', async ({ page, app }) => {
  await app.open({ mode: 'home' });
  await expect(page.locator('#view_home')).toBeVisible();
  const fam = sel => page.locator(sel).first().evaluate(el => getComputedStyle(el).fontFamily);
  expect(await fam('.hm-clock')).toMatch(/^"?Pretendard Variable/);
  expect(await fam('.hm-tile .hm-name')).toMatch(/^"?Pretendard Variable/);
  await page.waitForFunction(() => document.fonts.check('800 20px "Pretendard Variable"', '가'));
  await page.locator('.hm-tile[data-go="cold"]').click();
  await expect(page.locator('#view_cold')).toBeVisible();
  expect(await fam('body')).toMatch(/^"?Pretendard Variable/);
  expect(await fam('.mode-tab')).toMatch(/^"?Pretendard Variable/);           // 버튼도 같은 글꼴
  const loaded = await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '')));
  expect(loaded).toContain('Pretendard Variable');
});

test('글꼴: 서비스 워커가 글꼴 파일을 미리 저장 (오프라인 대비, v7.17.0)', async () => {
  const sw = require('fs').readFileSync(require('path').join(__dirname, '..', 'app', 'sw.js'), 'utf8');
  for (const f of ['PretendardVariable.woff2']) {
    expect(sw).toContain(`'./${f}'`);
    expect(require('fs').existsSync(require('path').join(__dirname, '..', 'app', f))).toBe(true);
  }
});

test('홈: 캔 생산일 같은 오늘 일정 표시는 날짜 바로 아래 크게, 시계와 안 겹침 (v7.23.4, v7.30.0부터 날짜 아래)', async ({ page, app }) => {
  for (const [w, h] of [[1366, 768], [1024, 768], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h });
    await app.open({ mode: 'home' });
    await expect(page.locator('#hmNotice')).toBeVisible();
    await expect(async () => {   // 자동 갱신이 홈을 다시 그리는 순간과 겹치면 처음부터 다시 잼
      await page.evaluate(() => { const t = homeLast.date || getTodayStr(); homeLast.days[t] = Object.assign(homeLast.days[t] || {}, { summary: '캔 생산일' }); renderHome(homeLast, false); });
      await expect(page.locator('.hm-daterow .hm-tags span')).toHaveText(['캔 생산일']);
      const [dt, tg, ck, nb] = await Promise.all(['#hmDate', '#hmTags span', '.hm-clockrow', '#hmNotice'].map(s => page.locator(s).boundingBox()));
      expect(tg.y).toBeGreaterThanOrEqual(dt.y + dt.height - 1); expect(Math.abs(tg.x - dt.x)).toBeLessThanOrEqual(4);   // 날짜 바로 아래, 왼쪽 맞춤
      expect(tg.x + tg.width <= ck.x || tg.x >= ck.x + ck.width || tg.y + tg.height <= ck.y || tg.y >= ck.y + ck.height).toBe(true);   // 시계와 안 겹침
      expect(tg.y + tg.height).toBeLessThan(nb.y);                              // 특이사항 줄에는 없음
      expect(await page.locator('#hmTags span').evaluate(e => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16);
    }).toPass({ timeout: 10000 });
  }
});

test('구형 브라우저(LG 스탠바이미 등): 홈 타일 색은 color-mix 없이도 나옴, inset · dvh에는 대체값 (v7.23.4)', async ({ page, app }) => {
  await app.open({ mode: 'home' });
  await expect(page.locator('.hm-tile').first()).toBeVisible();
  // color-mix()가 든 선언을 모두 지워 구형 브라우저처럼 만든 뒤에도 타일 바탕색이 남는지
  await page.evaluate(() => {
    for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch (e) { continue; }
      for (const r of rules) { if (!r.style) continue;
        for (const prop of [...r.style]) if (r.style.getPropertyValue(prop).includes('color-mix')) r.style.removeProperty(prop); } }
  });
  const bgs = await page.locator('.hm-tile .hm-ico').evaluateAll(els => els.map(e => getComputedStyle(e).backgroundColor));   // v7.24.0: 색은 카드 안 아이콘 네모
  for (const c of bgs) expect(c).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
  expect(new Set(bgs).size).toBeGreaterThan(4);                       // 화면마다 다른 색
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'app', 'index.html'), 'utf8');
  expect(html).not.toMatch(/(^|[\s;{])inset:\s*0;/m);                 // inset은 Chromium 87 미만이 모름
  for (const m of html.matchAll(/((?:min-|max-)?height):\s*\d+dvh;/g)) {
    const before = html.slice(Math.max(0, m.index - 40), m.index);
    expect(before).toMatch(new RegExp(m[1] + ':\\s*\\d+vh;\\s*$'));     // dvh 앞에 vh 대체값
  }
});

test.describe('휴대폰(터치) 기기', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('글꼴: 휴대폰 스케줄 화면과 그 편집 · 소요량 창만 나눔고딕, 위 메뉴와 다른 화면은 프리텐다드 (v7.30.1, v7.30.2 아주 굵게, v7.30.3부터 터치 기기만)', async ({ page, app }) => {
    await app.open({ mode: 'calendar' });
    await expect(page.locator('#view_calendar')).toBeVisible();
    expect(await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches)).toBe(false);
    const fam = sel => page.locator(sel).first().evaluate(el => getComputedStyle(el).fontFamily);
    expect(await fam('#view_calendar')).toMatch(/^"?NanumGothic BW/);
    expect(await fam('#view_calendar .day-cell')).toMatch(/^"?NanumGothic BW/);
    expect(await fam('#calSummaryBtn')).toMatch(/^"?NanumGothic BW/);            // 위의 달력 도구 줄 버튼도
    expect(await fam('#calModalBackdrop')).toMatch(/^"?NanumGothic BW/);
    expect(await fam('#planSummaryBackdrop')).toMatch(/^"?NanumGothic BW/);
    expect(await fam('.mode-tab')).toMatch(/^"?Pretendard Variable/);            // 위 메뉴는 그대로
    const got = await page.evaluate(async () => (await Promise.all(['400', '700', '900'].map(w => document.fonts.load(`${w} 16px "NanumGothic BW"`, '가')))).map(r => r[0] && r[0].weight));
    expect(got).toEqual(['100 900', '100 900', '100 900']);                       // v7.30.2: 어떤 굵기든 ExtraBold 한 파일 (가늘지 않게)
    expect(await page.evaluate(() => { const d = document.createElement('div'); d.className = 'mini-item'; document.getElementById('view_calendar').appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; })).toBe('rgb(15, 23, 42)');   // 칸 제품 이름 진하게
    await page.evaluate(m => switchMode(m), 'cold');
    await expect(page.locator('#view_cold')).toBeVisible();
    expect(await fam('#view_cold')).toMatch(/^"?Pretendard Variable/);
    for (const f of ['NanumGothic-ExtraBold.ttf'])
      expect(require('fs').existsSync(require('path').join(__dirname, '..', 'app', f))).toBe(true);
  });
});

test('글꼴: 마우스로 쓰는 PC의 스케줄은 프리텐다드 굵게(700) · 12px, 나눔고딕은 받지 않음 (v7.30.3, Windows에서 나눔 작은 글씨가 거칠어서)', async ({ page, app }) => {
  await app.open({ mode: 'calendar' });
  await expect(page.locator('#view_calendar')).toBeVisible();
  expect(await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches)).toBe(true);
  const fam = sel => page.locator(sel).first().evaluate(el => getComputedStyle(el).fontFamily);
  for (const sel of ['#view_calendar', '#calSummaryBtn', '#calModalBackdrop', '#planSummaryBackdrop'])
    expect(await fam(sel)).toMatch(/^"?Pretendard Variable/);
  const st = await page.evaluate(() => {
    const cell = document.querySelector('#view_calendar .day-cell:not(.sun):not(.sat):not(.fri)');
    const sp = document.createElement('div'); sp.className = 'cell-split'; const d = document.createElement('div'); d.className = 'mini-item'; d.textContent = '디카페인'; sp.appendChild(d); cell.appendChild(sp);
    const cs = getComputedStyle(d); const r = [cs.fontWeight, cs.fontSize]; sp.remove(); return r;
  });
  expect(st).toEqual(['700', '12px']);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => [...document.fonts].filter(f => f.family.includes('NanumGothic')).map(f => f.status))).not.toContain('loaded');
});

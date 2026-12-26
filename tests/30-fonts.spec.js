// 글꼴: 홈 = 프리텐다드(v7.23.3, 이전 나눔스퀘어라운드 · 빗썸고딕), 나머지 = KoPubWorld돋움체 Medium (앱에 내장, 오프라인 캐시)
const { test, expect } = require('./harness');

test('글꼴: 홈은 프리텐다드(v7.23.3), 다른 화면은 KoPubWorld돋움, 두 파일 모두 앱에서 받음 (v7.17.0)', async ({ page, app }) => {
  await app.open({ mode: 'home' });
  await expect(page.locator('#view_home')).toBeVisible();
  const fam = sel => page.locator(sel).first().evaluate(el => getComputedStyle(el).fontFamily);
  expect(await fam('.hm-clock')).toMatch(/^"?Pretendard Variable/);
  expect(await fam('.hm-tile .hm-name')).toMatch(/^"?Pretendard Variable/);
  await page.waitForFunction(() => document.fonts.check('800 20px "Pretendard Variable"', '가'));
  await page.locator('.hm-tile[data-go="cold"]').click();
  await expect(page.locator('#view_cold')).toBeVisible();
  expect(await fam('body')).toMatch(/^"?KoPubWorld Dotum/);
  expect(await fam('.mode-tab')).toMatch(/^"?KoPubWorld Dotum/);           // 버튼도 같은 글꼴
  await page.waitForFunction(() => document.fonts.check('500 16px "KoPubWorld Dotum"', '가'));
  const loaded = await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '')));
  expect(loaded).toEqual(expect.arrayContaining(['KoPubWorld Dotum', 'Pretendard Variable']));
});

test('글꼴: 서비스 워커가 글꼴 파일을 미리 저장 (오프라인 대비, v7.17.0)', async () => {
  const sw = require('fs').readFileSync(require('path').join(__dirname, '..', 'app', 'sw.js'), 'utf8');
  for (const f of ['KoPubWorld-Dotum-Medium.woff2', 'PretendardVariable.woff2']) {
    expect(sw).toContain(`'./${f}'`);
    expect(require('fs').existsSync(require('path').join(__dirname, '..', 'app', f))).toBe(true);
  }
});

test('홈: 캔 생산일 같은 오늘 일정 표시는 날짜 오른쪽에 크게, 시계와 안 겹침 (v7.23.4)', async ({ page, app }) => {
  for (const [w, h] of [[1366, 768], [1024, 768], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h });
    await app.open({ mode: 'home' });
    await expect(page.locator('#hmNotice')).toBeVisible();
    await page.evaluate(() => { const t = homeLast.date || getTodayStr(); homeLast.days[t] = Object.assign(homeLast.days[t] || {}, { summary: '캔 생산일' }); renderHome(homeLast, false); });
    await expect(page.locator('.hm-daterow .hm-tags span')).toHaveText(['캔 생산일']);
    const [dt, tg, ck, nb] = await Promise.all(['#hmDate', '#hmTags span', '.hm-clockrow', '#hmNotice'].map(s => page.locator(s).boundingBox()));
    if (w > 640) { expect(tg.x).toBeGreaterThan(dt.x + dt.width); expect(tg.y).toBeLessThan(dt.y + dt.height); }   // 날짜 오른쪽
    expect(tg.x + tg.width <= ck.x || tg.x >= ck.x + ck.width || tg.y + tg.height <= ck.y || tg.y >= ck.y + ck.height).toBe(true);   // 시계와 안 겹침
    expect(tg.y + tg.height).toBeLessThan(nb.y);                              // 특이사항 줄에는 없음
    expect(await page.locator('#hmTags span').evaluate(e => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16);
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

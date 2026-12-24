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

test('홈: 캔 생산일 같은 오늘 일정 표시는 특이사항과 같은 줄, 둘 다 없으면 줄 숨김 (v7.23.3)', async ({ page, app }) => {
  await app.open({ mode: 'home' });
  await expect(page.locator('#hmNotice')).toBeVisible();
  const put = (summary, notice) => page.evaluate(([s, n]) => { const t = homeLast.date || getTodayStr(); homeLast.days[t] = Object.assign(homeLast.days[t] || {}, { summary: s, notice: n }); renderHome(homeLast, false); }, [summary, notice]);
  await put('캔 생산일', '오후 2시 설비 점검');
  await expect(page.locator('#hmToday .hm-tags span')).toHaveText(['캔 생산일']);
  const [tg, nb] = await Promise.all(['#hmTags span', '#hmNotice'].map(s => page.locator(s).boundingBox()));
  expect(Math.abs(tg.y - nb.y)).toBeLessThan(2);                      // 같은 줄, 같은 높이
  expect(Math.abs(tg.height - nb.height)).toBeLessThan(2);
  expect(tg.x).toBeLessThan(nb.x);                                    // 특이사항 왼쪽
  await expect(page.locator('.hm-tl .hm-tags')).toHaveCount(0);       // 날짜 아래에는 없음
  await put('캔 생산일', '');
  await expect(page.locator('#hmToday')).toBeVisible();
  await expect(page.locator('#hmNotice')).toBeHidden();
  await put('', '');
  await expect(page.locator('#hmToday')).toBeHidden();
});

// 글꼴: 홈 = 나눔스퀘어라운드(v7.18.1, 이전 빗썸고딕), 나머지 = KoPubWorld돋움체 Medium (앱에 내장, 오프라인 캐시)
const { test, expect } = require('./harness');

test('글꼴: 홈은 나눔스퀘어라운드(v7.18.1), 다른 화면은 KoPubWorld돋움, 두 파일 모두 앱에서 받음 (v7.17.0)', async ({ page, app }) => {
  await app.open({ mode: 'home' });
  await expect(page.locator('#view_home')).toBeVisible();
  const fam = sel => page.locator(sel).first().evaluate(el => getComputedStyle(el).fontFamily);
  expect(await fam('.hm-clock')).toMatch(/^"?NanumSquareRound/);
  expect(await fam('.hm-tile .hm-name')).toMatch(/^"?NanumSquareRound/);
  await page.waitForFunction(() => document.fonts.check('900 20px "NanumSquareRound"', '가'));
  await page.locator('.hm-tile[data-go="cold"]').click();
  await expect(page.locator('#view_cold')).toBeVisible();
  expect(await fam('body')).toMatch(/^"?KoPubWorld Dotum/);
  expect(await fam('.mode-tab')).toMatch(/^"?KoPubWorld Dotum/);           // 버튼도 같은 글꼴
  await page.waitForFunction(() => document.fonts.check('500 16px "KoPubWorld Dotum"', '가'));
  const loaded = await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '')));
  expect(loaded).toEqual(expect.arrayContaining(['KoPubWorld Dotum', 'NanumSquareRound']));
});

test('글꼴: 서비스 워커가 글꼴 파일을 미리 저장 (오프라인 대비, v7.17.0)', async () => {
  const sw = require('fs').readFileSync(require('path').join(__dirname, '..', 'app', 'sw.js'), 'utf8');
  for (const f of ['KoPubWorld-Dotum-Medium.woff2', 'NanumSquareRoundB.woff2', 'NanumSquareRoundEB.woff2']) {
    expect(sw).toContain(`'./${f}'`);
    expect(require('fs').existsSync(require('path').join(__dirname, '..', 'app', f))).toBe(true);
  }
});

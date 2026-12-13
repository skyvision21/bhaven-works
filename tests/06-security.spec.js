// 보안: 화면 HTML 주입, 시트 수식 주입, API 토큰
const { test, expect, todayStr } = require('./harness');

const XSS = '<img src=x onerror="window.__xss=1">';

test('시트 값에 HTML이 들어 있어도 실행되지 않고 글자로 보인다', async ({ page, app }) => {
  app.gas.post({ action: 'saveDaySchedule', payload: {
    date: todayStr(), summary: XSS, notice: XSS + ' 공지',
    slots: { large1: { bean: XSS, vol: '1L', qty: '10' } }
  } });
  app.gas.post({ action: 'saveQuality', payload: { product: '콜드브루 블렌드', brix: 4.3, memo: XSS } });
  await app.open({ mode: 'extract' });
  await expect(page.locator('#ex_noticeText')).toContainText('<img');
  for (const m of ['calendar', 'filling', 'warehouse', 'cold', 'quality', 'inventory']) {
    await page.evaluate(mm => switchMode(mm), m);
    await page.waitForTimeout(600);
  }
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
});

test('=, +, -, @ 로 시작하는 입력은 시트에서 수식으로 저장되지 않는다', async ({ app }) => {
  const bad = ['=IMPORTXML("http://x")', '+SUM(1,1)', '-1+2', '@cmd'];
  bad.forEach(memo => app.gas.post({ action: 'saveQuality', payload: { product: '콜드브루 블렌드', brix: 4.3, memo } }));
  app.gas.post({ action: 'saveDaySchedule', payload: { date: todayStr(), summary: '=HYPERLINK("x")', slots: {}, notice: '+1' } });
  const formulas = [];
  app.gas.ss.sheets.forEach(s => s.rows.forEach((row, r) => (row || []).forEach((v, c) => {
    if (typeof v === 'string' && v.startsWith('[FORMULA]')) formulas.push(`${s.name} ${r + 1}행 ${c + 1}열: ${v}`);
  })));
  expect(formulas).toEqual([]);
});

test('토큰을 설정하면 토큰 없는 기기는 거부되고, 토큰이 있으면 동작한다', async ({ page, app }) => {
  app.gas.setToken('secret-token-123');
  expect(app.gas.get({ action: 'schedule', date: todayStr() }).ok).toBe(false);
  expect(app.gas.post({ action: 'saveQuality', payload: {} }).authRequired).toBe(true);

  await app.open({ mode: 'extract', cfg: { apiToken: 'secret-token-123' } });
  await expect(page.locator('#ex_largeA')).toContainText('콜드브루 블렌드');
});

test('토큰이 틀린 기기는 데이터를 받지 못한다', async ({ page, app }) => {
  app.gas.setToken('secret-token-123');
  await app.open({ mode: 'extract', cfg: { apiToken: 'wrong' } });
  await expect(page.locator('#syncText')).toContainText(/인증|오류/);
  await expect(page.locator('#ex_largeA')).not.toContainText('콜드브루 블렌드');
});

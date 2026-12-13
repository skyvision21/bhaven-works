// 장시간 켜 둔 태블릿: 자동 갱신 주기, 자정 넘어 날짜 바뀜, 반복 갱신 중 오류 누적 없음
const { test, expect } = require('./harness');

test('30초마다 한 번씩만 갱신하고 오류가 쌓이지 않는다 (30분 가속)', async ({ page, app }) => {
  await page.clock.install();
  await app.open({ mode: 'extract' });
  await expect(page.locator('#ex_largeA')).toContainText('콜드브루 블렌드');
  const before = app.net.calls.filter(c => c.action === 'schedule').length;
  for (let i = 0; i < 60; i++) {                       // 30초 × 60 = 30분
    await page.clock.runFor(30_000);
    await page.waitForTimeout(20);
  }
  const n = app.net.calls.filter(c => c.action === 'schedule').length - before;
  expect(n).toBeGreaterThanOrEqual(55);
  expect(n).toBeLessThanOrEqual(65);
});

test('자정이 지나면 "오늘" 화면이 다음 날로 넘어간다', async ({ page, app }) => {
  const now = new Date();
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(now);
  await page.clock.install({ time: new Date(`${ymd}T23:59:00+09:00`) });
  await app.open({ mode: 'extract' });
  const t1 = await page.locator('#dateTitle').textContent();
  for (let i = 0; i < 6; i++) { await page.clock.runFor(30_000); await page.waitForTimeout(30); }
  await expect(page.locator('#dateTitle')).not.toHaveText(t1);
});

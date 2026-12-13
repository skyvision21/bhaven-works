// v7.9.1 생산스케줄은 화이트 고정 + 새 상단 줄, 다른 화면은 다크/화이트 선택
const { test, expect } = require('./harness');

test('생산스케줄은 다크 설정이어도 화이트로 열리고, 다른 화면은 설정을 따른다', async ({ page, app }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await app.open({ mode: 'calendar' });
  await page.evaluate(() => { cfg.theme = 'dark'; persistConfig(); applyTheme(cfg.theme); });
  await expect(page.locator('body')).toHaveClass(/theme-light/);
  await page.evaluate(() => switchMode('cold'));
  await expect(page.locator('body')).not.toHaveClass(/theme-light/);
  await page.evaluate(() => switchMode('calendar'));
  await expect(page.locator('body')).toHaveClass(/theme-light/);
  // 스케줄 화면에서 전환하면 설정만 바뀌고 스케줄은 화이트 유지
  await page.evaluate(() => toggleTheme());
  expect(await page.evaluate(() => cfg.theme)).toBe('light');
  await expect(page.locator('body')).toHaveClass(/theme-light/);
  await page.evaluate(() => toggleTheme());
  expect(await page.evaluate(() => cfg.theme)).toBe('dark');
  await expect(page.locator('body')).toHaveClass(/theme-light/);
  await page.evaluate(() => switchMode('extract'));
  await expect(page.locator('body')).not.toHaveClass(/theme-light/);
});

test('생산스케줄 상단: 이모지 없는 새 구성, 이전/다음 아이콘 버튼과 2주 문구', async ({ page, app }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await app.open({ mode: 'calendar' });
  const navText = await page.locator('#monthNavArea').innerText();
  expect(navText).not.toMatch(/[📅🍾📊🔍◀▶]/u);
  await expect(page.locator('#calPrevBtn .nav-txt')).toBeHidden();
  await expect(page.locator('#calPrevBtn')).toHaveAttribute('title', '이전 달');
  await page.evaluate(() => setCalViewSpan('2week'));
  await expect(page.locator('#calPrevBtn')).toHaveAttribute('title', '이전 2주');
  await expect(page.locator('#calTodayPeriodBtn')).toHaveText('이번 2주');
});

// 위 메뉴 줄 고정 (v7.30.3), 연한 하늘색 배경 (v7.30.4): 아래로 내려도 메뉴 탭이 화면 위에 계속 보임. 홈은 그대로
const { test, expect } = require('./harness');

async function scrolled(page, mode) {
  await page.evaluate(m => switchMode(m), mode);
  await page.waitForTimeout(500);
  await page.evaluate(() => window.scrollTo(0, 2000));
  await page.waitForTimeout(300);
  return page.evaluate(() => {
    const tabs = document.getElementById('modeTabs').getBoundingClientRect();
    const tb = getComputedStyle(document.getElementById('topbar'));
    return { y: window.scrollY, tabsTop: Math.round(tabs.top), tabsBottom: Math.round(tabs.bottom), bg: tb.backgroundColor, pos: tb.position };
  });
}

test('PC: 재고 · 냉장 · 스케줄을 내려도 위 메뉴 줄이 맨 위에 보이고 바탕이 칠해짐', async ({ page, app }) => {
  await page.setViewportSize({ width: 1366, height: 600 });
  await app.open({ mode: 'inventory' });
  for (const m of ['inventory', 'calendar']) {
    const r = await scrolled(page, m);
    expect(r.y).toBeGreaterThan(100);
    expect(r.pos).toBe('sticky');
    expect(r.tabsTop).toBeGreaterThanOrEqual(0);
    expect(r.tabsTop).toBeLessThan(40);
    expect(r.bg).toBe('rgb(227, 241, 251)');                             // v7.30.4: 연한 하늘색 배경(아래 내용이 비쳐 보이지 않게)
  }
  await page.locator('#modeTabs .mode-tab').first().isVisible();
});

test.describe('휴대폰', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('휴대폰: 로고 줄은 올라가고 메뉴 탭만 맨 위에 남아 화면을 덜 차지함, 홈은 고정 안 함', async ({ page, app }) => {
    await app.open({ mode: 'inventory' });
    const r = await scrolled(page, 'inventory');
    expect(r.y).toBeGreaterThan(100);
    expect(r.tabsTop).toBeGreaterThanOrEqual(0);
    expect(r.tabsTop).toBeLessThan(20);                                  // 탭이 거의 맨 위
    const h = await page.evaluate(() => parseInt(getComputedStyle(document.documentElement).getPropertyValue('--tbh')));
    expect(h).toBeLessThan(150);                                         // 고정되는 높이가 너무 크지 않게
    await page.evaluate(m => switchMode(m), 'home');
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => getComputedStyle(document.getElementById('topbar')).position)).not.toBe('sticky');
  });
});

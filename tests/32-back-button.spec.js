// v7.18.0 스마트폰 뒤로가기: 팝업 닫기 → 전에 보던 화면 → 홈 → (홈에서) 한 번 더 누르면 종료 안내
const { test, expect } = require('./harness');

async function back(page) {
  await page.goBack({ waitUntil: 'commit' }).catch(() => {});
  await page.waitForTimeout(250);
}

test('뒤로: 지나온 화면을 거꾸로 → 홈, 기록이 쌓이지 않음', async ({ page, app }) => {
  await app.open({ mode: 'home' });
  await page.locator('.hm-tile[data-go="extract"]').click();
  await expect(page.locator('#view_extract')).toBeVisible();
  await page.locator('.mode-tab[data-mode="filling"]').click();
  await page.locator('.mode-tab[data-mode="cold"]').click();
  await expect(page.locator('#view_cold')).toBeVisible();
  const len0 = await page.evaluate(() => history.length);

  await back(page);
  await expect(page.locator('#view_filling')).toBeVisible();
  await back(page);
  await expect(page.locator('#view_extract')).toBeVisible();
  await back(page);
  await expect(page.locator('#view_home')).toBeVisible();
  expect(await page.evaluate(() => history.length)).toBe(len0);     // 앞으로 칸이 늘지 않음
  expect(await page.evaluate(() => !!(history.state && history.state.bwGuard))).toBe(true);
  expect(app.errors).toEqual([]);
});

test('뒤로: 전에 본 화면이 없으면 홈으로 (새로고침으로 바로 연 화면)', async ({ page, app }) => {
  await app.open({ mode: 'warehouse' });
  await expect(page.locator('#view_warehouse')).toBeVisible();
  await page.locator('#view_warehouse').click({ position: { x: 5, y: 5 } });   // 첫 터치
  await back(page);
  await expect(page.locator('#view_home')).toBeVisible();
});

test('뒤로: 팝업이 열려 있으면 팝업만 닫고 화면은 그대로', async ({ page, app }) => {
  await app.open({ mode: 'home' });
  await page.locator('.hm-tile[data-go="cold"]').click();
  await expect(page.locator('#view_cold')).toBeVisible();
  await page.evaluate(() => openSettings());
  await expect(page.locator('#settingsBackdrop')).toHaveClass(/open/);
  await back(page);
  await expect(page.locator('#settingsBackdrop')).not.toHaveClass(/open/);
  await expect(page.locator('#view_cold')).toBeVisible();
  // 도구 메뉴도 닫힘
  await page.locator('#toolMenuBtn').click();
  await expect(page.locator('#toolMenuWrap')).toHaveClass(/open/);
  await back(page);
  await expect(page.locator('#toolMenuWrap')).not.toHaveClass(/open/);
  await expect(page.locator('#view_cold')).toBeVisible();
  await back(page);
  await expect(page.locator('#view_home')).toBeVisible();
});

test('뒤로: 홈에서는 종료 안내만, 2초 뒤 다시 앱 안에서 뒤로가기 대기', async ({ page, app }) => {
  await app.open({ mode: 'home' });
  await page.locator('#view_home').click({ position: { x: 5, y: 5 } });
  expect(await page.evaluate(() => !!(history.state && history.state.bwGuard))).toBe(true);
  await back(page);
  await expect(page.locator('#view_home')).toBeVisible();
  await expect(page.locator('#toast')).toContainText('한 번 더 누르면 앱이 닫힙니다');
  await page.waitForTimeout(2300);
  expect(await page.evaluate(() => !!(history.state && history.state.bwGuard))).toBe(true);
  expect(app.errors).toEqual([]);
});

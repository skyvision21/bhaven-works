// v7.24.0 → v7.30.0 홈: 번지는 색 배경 + 가운데 B-Haven 두 줄 로고 + 유리 도크, 숫자키 1~8
const { test, expect } = require('./harness');

test('새 홈(v7.30.0): 맨 위 비웍스 · 스마트 팩토리 시스템, 날짜 왼쪽 위 · 시계 오른쪽 위, 가운데 B-Haven 로고 · 특이사항, 아래 도크', async ({ page, app }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await app.open({ mode: 'home' });
  await expect(page.locator('.hm-head .hm-logo img')).toBeVisible();
  await expect(page.locator('.hm-head .hm-sub2')).toHaveText('스마트 팩토리 시스템');
  expect(await page.locator('.hm-sub2').evaluate(e => getComputedStyle(e).color)).toBe(getComputedStyle0());   // 모두 검정 계열 한 색
  await expect(page.locator('#view_home')).not.toContainText('TODAY');
  await expect(page.locator('#hmUpd')).toContainText('30초마다 자동');
  await expect(page.locator('#hmVer')).toContainText(/v7\.\d+\.\d+/);
  const [dt, ck, br, nb, dock] = await Promise.all(['#hmDate', '.hm-clockrow', '.hm-center .hm-brand', '#hmNotice', '.hm-dock'].map(s => page.locator(s).boundingBox()));
  expect(dt.x).toBeLessThan(200);                          // 날짜 왼쪽 위
  expect(ck.x + ck.width).toBeGreaterThan(1366 - 200);     // 시계 오른쪽 위
  expect(Math.abs(dt.y - ck.y)).toBeLessThan(60);
  expect(Math.abs(br.x + br.width / 2 - 683)).toBeLessThan(20);   // 로고 가운데
  expect(br.y).toBeGreaterThan(dt.y + dt.height);
  expect(nb.y).toBeGreaterThan(br.y + br.height - 2);      // 특이사항은 로고 아래
  expect(dock.y).toBeGreaterThan(nb.y + nb.height);        // 도크는 맨 아래
  expect(dock.y + dock.height).toBeLessThanOrEqual(768);   // PC 한 화면에 다 보임
  await expect(page.locator('.hm-dock .hm-tile')).toHaveCount(8);
});
function getComputedStyle0() { return 'rgb(42, 29, 20)'; }

test('새 홈: 숫자키 1~8로 카드 순서대로 열기, 입력칸 · 조합키 · 다른 화면에서는 무시 (v7.24.0)', async ({ page, app }) => {
  await app.open({ mode: 'home' });
  await expect(page.locator('.hm-tile .hm-kb')).toHaveText(['1', '2', '3', '4', '5', '6', '7', '8']);
  await page.keyboard.press('Control+3');
  await expect(page.locator('#view_home')).toBeVisible();                 // 조합키는 무시
  await page.keyboard.press('3');
  await expect(page.locator('#view_filling')).toBeVisible();              // 3 = 주입
  await page.evaluate(() => switchMode('home'));
  await expect(page.locator('#view_home')).toBeVisible();
  await page.keyboard.press('8');
  await expect(page.locator('#view_inventory')).toBeVisible();            // 8 = 재고
  await page.evaluate(() => switchMode('home'));
  await page.evaluate(() => { const i = document.createElement('input'); i.id = 'zzIn'; document.querySelector('#view_home').appendChild(i); });
  await page.locator('#zzIn').focus();
  await page.keyboard.press('2');
  await expect(page.locator('#view_home')).toBeVisible();
  await page.evaluate(() => switchMode('cold'));
  await page.locator('body').press('1');
  await expect(page.locator('#view_cold')).toBeVisible();
});

test('새 홈: 휴대폰은 도크에 4개씩 2줄, 가로 넘침 없음 · 어두운 화면도 같은 배치 (v7.30.0)', async ({ page, app }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await app.open({ mode: 'home' });
  const ys = await page.locator('.hm-tile').evaluateAll(bs => bs.map(b => Math.round(b.getBoundingClientRect().y)));
  expect(new Set(ys).size).toBe(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.evaluate(() => { cfg.theme = 'dark'; applyTheme(); });
  expect(await page.locator('.hm-wrap').evaluate(e => getComputedStyle(e).backgroundColor)).toBe('rgb(20, 17, 15)');
  await expect(page.locator('.hm-dock .hm-tile')).toHaveCount(8);
});

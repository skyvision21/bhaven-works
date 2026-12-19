// v7.16.0 홈: 이 기기가 쓸 수 있는 화면만 타일로 + 오늘 상태
const { test, expect } = require('./harness');

test('홈: 위 메뉴 없이 로고 + 타일 6개와 오늘 상태, 타일을 누르면 그 화면으로 (v7.16.0)', async ({ page, app }) => {
  await app.open({ mode: 'home' });
  await expect(page.locator('#view_home')).toBeVisible();
  await expect(page.locator('#topbar')).toBeHidden();                      // 홈은 위 메뉴 없음
  await expect(page.locator('.hm-logo img')).toBeVisible();
  await expect(page.locator('#hmNotice')).toContainText('오후 2시 설비 점검');
  await expect(page.locator('.hm-tile')).toHaveCount(6);
  await expect(page.locator('.hm-tile[data-go="filling"] .hm-big')).toContainText('0/2');      // 어제 추출분 2건, 아직 주입 안 함
  await expect(page.locator('.hm-tile[data-go="filling"] .hm-line')).toContainText('500ml 480');
  await expect(page.locator('.hm-tile[data-go="warehouse"] .hm-big')).toContainText('0/2');
  await expect(page.locator('.hm-tile[data-go="cold"] .hm-big')).toContainText('360');
  expect(await page.locator('.hm-tile').evaluateAll(b => b.map(x => x.dataset.go))).toEqual(['calendar', 'extract', 'filling', 'warehouse', 'cold', 'briefing']);
  await expect(page.locator('.hm-tile[data-go="extract"] .hm-line')).toContainText('장비 3대');
  await expect(page.locator('#dayNavArea')).toBeHidden();

  await page.locator('.hm-tile[data-go="filling"]').click();
  await expect(page.locator('#view_filling')).toBeVisible();
  await expect(page.locator('#topbar')).toBeVisible();                     // 다른 화면은 위 메뉴 그대로
  await expect(page.locator('.mode-tab[data-mode="filling"]')).toHaveClass(/active/);
  await page.locator('.mode-tab[data-mode="home"]').click();
  await expect(page.locator('#view_home')).toBeVisible();
});

test('홈: 권한 숨김 화면은 타일 없음, 보기만 되면 보기 전용 표시 (v7.16.0)', async ({ page, app }) => {
  await app.open({ mode: 'home' });
  await expect(page.locator('.hm-tile')).toHaveCount(6);
  await page.waitForTimeout(800);   // 기기 정보 갱신이 끝난 뒤 권한 적용
  await page.evaluate(() => {
    cfg.perms = { briefing: 'none', calendar: 'view', extract: 'view', filling: 'check', warehouse: 'check', cold: 'edit', quality: 'none', inventory: 'none' };
    cfg.roleName = '생산OP';
    applyPerms();
  });
  await expect(page.locator('.hm-tile')).toHaveCount(5);   // 브리핑 숨김
  await expect(page.locator('.hm-tile[data-go="briefing"]')).toHaveCount(0);
  await expect(page.locator('#hmFoot')).toContainText('생산OP');
  await expect(page.locator('.hm-tile[data-go="extract"] .hm-view')).toHaveText('보기 전용');
  await expect(page.locator('.hm-tile[data-go="filling"] .hm-view')).toHaveCount(0);
  await expect(page.locator('#hmRole')).toContainText('생산OP');
});

test('홈: 설정의 시작 화면에서 고를 수 있음 (v7.16.0)', async ({ page, app }) => {
  await app.open({ mode: 'extract' });
  await expect(page.locator('#s_defaultMode option[value="home"]')).toHaveCount(1);
});

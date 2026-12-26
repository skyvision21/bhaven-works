// v7.16.0 홈: 이 기기가 쓸 수 있는 화면만 타일로 + 오늘 상태
const { test, expect } = require('./harness');

test('홈: 위 메뉴 없이 로고 + 아이콘(권한 있는 화면만, 이름만), 누르면 그 화면으로 (v7.16.0)', async ({ page, app }) => {
  await app.open({ mode: 'home' });
  await expect(page.locator('#view_home')).toBeVisible();
  await expect(page.locator('#topbar')).toBeHidden();                      // 홈은 위 메뉴 없음
  await expect(page.locator('.hm-logo img')).toBeVisible();
  await expect(page.locator('#hmAmpm')).toHaveText(/^(오전|오후)$/);          // v7.16.2 12시간 시계
  expect(Number((await page.locator('#hmClock').textContent()).split(':')[0])).toBeLessThanOrEqual(12);
  await expect(page.locator('.hm-brand')).toBeVisible();
  await expect(page.locator('.hm-sub2')).toContainText('생산 · 품질 · 재고 통합관리');   // v7.16.4 부제
  await expect(page.locator('#hmNotice')).toContainText('오후 2시 설비 점검');
  await expect(page.locator('.hm-tile')).toHaveCount(8);
  expect(await page.locator('.hm-tile .hm-name').allTextContents()).toEqual(['스케줄', '추출', '주입', '창고', '냉장', '생산브리핑', '품질', '재고']);
  expect(await page.locator('.hm-tile').evaluateAll(b => b.map(x => x.dataset.go))).toEqual(['calendar', 'extract', 'filling', 'warehouse', 'cold', 'briefing', 'quality', 'inventory']);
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
  await expect(page.locator('.hm-tile')).toHaveCount(8);
  await page.waitForTimeout(800);   // 기기 정보 갱신이 끝난 뒤 권한 적용
  await page.evaluate(() => {
    cfg.perms = { briefing: 'none', calendar: 'view', extract: 'view', filling: 'check', warehouse: 'check', cold: 'edit', quality: 'none', inventory: 'none' };
    cfg.roleName = '생산OP';
    applyPerms();
  });
  await expect(page.locator('.hm-tile')).toHaveCount(5);   // 브리핑 숨김
  await expect(page.locator('.hm-tile[data-go="briefing"]')).toHaveCount(0);
  await expect(page.locator('#hmFoot')).toContainText('생산OP');
  await expect(page.locator('.hm-tile[data-go="quality"]')).toHaveCount(0);
  await expect(page.locator('#modeTabs .mode-tab-sep')).toBeHidden();      // 위 메뉴도 권한대로: 관리 묶음 · 구분선 숨김
  await expect(page.locator('.mode-tab[data-mode="quality"]')).toBeHidden();
  await expect(page.locator('.hm-tile[data-go="extract"] .hm-view')).toHaveText('보기 전용');
  await expect(page.locator('.hm-tile[data-go="filling"] .hm-view')).toHaveCount(0);
  await expect(page.locator('#hmRole')).toContainText('생산OP');
});

test('모든 기기(현장 고정 기기 포함)는 홈부터, 새로고침하면 보던 화면 그대로 (v7.16.1)', async ({ page, app }) => {
  await app.open({ mode: 'home', cfg: { defaultMode: 'filling' } });   // 예전에 시작 화면을 주입으로 해 둔 기기
  await expect(page.locator('#view_home')).toBeVisible();
  await page.locator('.hm-tile[data-go="cold"]').click();
  await expect(page.locator('#view_cold')).toBeVisible();
  await page.reload();
  await page.waitForFunction(() => typeof switchMode === 'function');
  await expect(page.locator('#view_cold')).toBeVisible();              // 새로고침은 보던 화면

  const dev = await app.newDevice('고정기기', { mode: 'home', cfg: { defaultMode: 'filling', lockMode: true } });
  await expect(dev.locator('#view_home')).toBeVisible();               // 고정 기기도 홈부터
  await expect(dev.locator('.hm-tile')).toHaveCount(8);
  await dev.locator('.hm-tile[data-go="filling"]').click();
  await expect(dev.locator('#view_filling')).toBeVisible();
  await expect(dev.locator('#modeTabs')).toBeHidden();                 // 공정 탭은 그대로 숨김
  await dev.locator('#lockHomeBtn').click();                           // 홈 버튼으로 돌아옴
  await expect(dev.locator('#view_home')).toBeVisible();
});

test('홈: 컬러 네모 타일 — 화면마다 다른 아이콘 · 색, 타일 안에 영문 제목 · 이름 (v7.16.5)', async ({ page, app }) => {
  await app.open({ mode: 'home' });
  const tiles = page.locator('.hm-tile');
  await expect(tiles).toHaveCount(8);
  expect(await page.locator('.hm-tile .hm-eb').allTextContents()).toEqual(['SCHEDULE', 'EXTRACT', 'FILLING', 'WAREHOUSE', 'COLD', 'BRIEFING', 'QUALITY', 'INVENTORY']);
  const info = await tiles.evaluateAll(bs => bs.map(b => ({ c: b.style.getPropertyValue('--c'), ico: b.querySelector('.hm-ico svg').innerHTML, w: b.offsetWidth, h: b.offsetHeight })));
  expect(new Set(info.map(x => x.c)).size).toBe(8);      // 색 겹침 없음 (예전엔 스케줄 · 품질 보라 겹침)
  expect(new Set(info.map(x => x.ico)).size).toBe(8);    // 그림 겹침 없음 (예전엔 주입 · 품질 플라스크 겹침)
  info.forEach(x => expect(x.w).toBeGreaterThan(x.h));   // v7.24.0: 가로로 긴 흰 카드 (PC)
  for (const vp of [{ width: 1366, height: 768 }, { width: 1024, height: 768 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(vp);
    const over = await page.locator('.hm-tile .hm-label').evaluateAll(ls => ls.filter(l => l.scrollWidth > l.parentElement.clientWidth - 8).length);
    expect(over, `${vp.width}px 글자 넘침`).toBe(0);
  }
});

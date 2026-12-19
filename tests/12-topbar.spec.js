// 상단 줄: 탭 8개(공정 5 + 관리 3) 한 줄, ⚙️ 메뉴, 새로고침 아이콘, 좁은 화면 자동 두 줄, 고정 모드
const { test, expect } = require('./harness');

const MODES = ['calendar', 'extract', 'filling', 'warehouse', 'cold', 'briefing', 'quality', 'inventory'];

test('8개 탭이 짧은 이름으로 한 줄에 모두 있다 (관리 묶음: 브리핑·품질·재고)', async ({ page, app }) => {
  await app.open({ mode: 'cold' });
  const labels = await page.locator('#modeTabs .mode-tab > span').allTextContents();
  expect(labels).toEqual(['홈', '스케줄', '추출', '주입', '창고', '냉장', '브리핑', '품질', '재고']);
  expect(await page.locator('#modeTabs .mgmt-group .mode-tab').evaluateAll(b => b.map(x => x.dataset.mode))).toEqual(['briefing', 'quality', 'inventory']);
  for (const m of MODES) {
    await page.click(`#modeTabs .mode-tab[data-mode="${m}"]`);
    await expect(page.locator(`#view_${m}`)).toHaveClass(/active/);
    await expect(page.locator(`#modeTabs .mode-tab[data-mode="${m}"]`)).toHaveClass(/active/);
  }
});

test('⚙️ 메뉴에서 화면 설정을 열고 닫을 수 있다', async ({ page, app }) => {
  await app.open({ mode: 'cold' });
  await expect(page.locator('#toolMenu')).toBeHidden();
  await page.click('#toolMenuBtn');
  await expect(page.locator('#toolMenu')).toBeVisible();
  await expect(page.locator('#toolMenu')).toContainText('다크 / 라이트 화면');
  await expect(page.locator('#toolMenu')).toContainText('앱 설정');
  const before = await page.evaluate(() => document.body.classList.contains('theme-light'));
  await page.locator('#toolMenu .tool-menu-item', { hasText: '다크 / 라이트' }).click();
  await expect(page.locator('#toolMenu')).toBeHidden();
  expect(await page.evaluate(() => document.body.classList.contains('theme-light'))).toBe(!before);
  await page.click('#toolMenuBtn');
  await page.mouse.click(400, 600);                    // 바깥을 누르면 닫힘
  await expect(page.locator('#toolMenu')).toBeHidden();
});

test('🔄 아이콘은 지금 화면을 새로 불러온다', async ({ page, app }) => {
  await app.open({ mode: 'cold' });
  await expect(page.locator('#coldKpiTotal')).toContainText('보틀');
  const n = app.net.calls.filter(c => c.action === 'cold').length;
  await page.click('#refreshBtn');
  await expect.poll(() => app.net.calls.filter(c => c.action === 'cold').length).toBeGreaterThan(n);
  expect(app.net.calls.filter(c => c.action === 'cold').slice(-1)[0].params.force).toBe('1');
});

for (const [w, mode, twoRow] of [[1366, 'cold', false], [1366, 'calendar', true], [1024, 'extract', true]]) {
  test(`폭 ${w}px ${mode} 화면: 상단이 ${twoRow ? '두 줄로 접히고' : '한 줄에 들어가고'} 잘리는 곳이 없다`, async ({ page, app }) => {
    await page.setViewportSize({ width: w, height: 800 });
    await app.open({ mode });
    await page.waitForTimeout(600);
    const bar = page.locator('#topbar');
    if (twoRow) await expect(bar).toHaveClass(/is-two-row/); else await expect(bar).not.toHaveClass(/is-two-row/);
    const r = await page.evaluate(() => {
      const b = document.getElementById('topbar');
      const br = b.getBoundingClientRect();
      const out = Array.from(b.querySelectorAll('button, .clock')).filter(el => el.offsetParent !== null && !el.closest('#toolMenu'))
        .filter(el => { const x = el.getBoundingClientRect(); return x.right > br.right + 1 || x.left < br.left - 1; })
        .map(el => el.textContent.trim().slice(0, 12));
      return out;
    });
    expect(r, '상단 밖으로 밀려난 버튼').toEqual([]);
  });
}

test('고정 모드에서는 탭이 숨겨지고, ⚙️ 메뉴에는 화면 밝기만 남는다', async ({ page, app }) => {
  await app.open({ mode: 'extract', query: '?mode=extract&lock=1' });
  await page.waitForTimeout(500);
  await expect(page.locator('#modeTabs')).toBeHidden();
  await page.click('#toolMenuBtn');
  await expect(page.locator('#toolMenu .tool-menu-item', { hasText: '다크 / 라이트' })).toBeVisible();
  await expect(page.locator('#toolMenu .tool-menu-item', { hasText: '앱 설정' })).toBeHidden();
  await expect(page.locator('#toolMenu .tool-menu-item', { hasText: '전체화면' })).toBeHidden();
});

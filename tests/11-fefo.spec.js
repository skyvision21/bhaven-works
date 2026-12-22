// 선입선출 화면: 제품·용량별 묶음, 묶음 안 소비기한 순, 임박도 색, 소비기한 지남 묶음, 제품별 요약 탭 삭제
const { test, expect, todayStr } = require('./harness');

function seedLots(gas) {
  const add = (product, vol, perBox, boxes, mfgOff, expOff, loc = '가용') => gas.post({ action: 'coldInboundBatch', payload: { product, mfgDate: todayStr(mfgOff), expDate: todayStr(expOff), lines: [{ vol, perBox, boxes, pcs: 0, location: loc }] } });
  add('디카페인', '1L', 12, 5, -50, 5);        // 위험(D-5)
  add('디카페인', '1L', 12, 2, -10, 40);       // 여유
  add('콜드브루 블렌드', '캔', 24, 3, -90, -3); // 소비기한 지남
  add('콜드브루 블렌드', '500ml', 24, 4, -40, 12); // 주의(D-12)
}

test('같은 제품·용량끼리 묶이고, 묶음 머리줄에 합계가 나온다', async ({ page, app }) => {
  seedLots(app.gas);
  await app.open({ mode: 'cold' });
  const g = page.locator('#coldStockGrid .fefo-group', { has: page.locator('.fefo-group-name', { hasText: '디카페인' }) })
    .filter({ has: page.locator('.cold-badge', { hasText: '1L' }) });
  await expect(g).toHaveCount(1);
  await expect(g.locator('.fefo-row')).toHaveCount(2);
  await expect(g.locator('.fefo-group-total')).toContainText('84');      // 12×5 + 12×2
  await expect(g.locator('.fefo-group-total')).toContainText('7박스');
});

test('묶음 안에서는 소비기한이 빠른 LOT가 위에 오고, 순위 표시는 없다', async ({ page, app }) => {
  seedLots(app.gas);
  await app.open({ mode: 'cold' });
  const rows = page.locator('#coldStockGrid .fefo-group', { has: page.locator('.fefo-group-name', { hasText: '디카페인' }) })
    .filter({ has: page.locator('.cold-badge', { hasText: '1L' }) }).locator('.fefo-row');
  await expect(rows.nth(0).locator('.fefo-exp')).toContainText(todayStr(5));
  await expect(rows.nth(1).locator('.fefo-exp')).toContainText(todayStr(40));
  await expect(page.locator('#coldStockGrid')).not.toContainText('먼저 출고');
  await expect(page.locator('#coldStockGrid')).not.toContainText('순위');
});

test('임박도에 따라 색 띠가 붙는다 (7일 이하 위험 · 14일 이하 주의)', async ({ page, app }) => {
  seedLots(app.gas);
  await app.open({ mode: 'cold' });
  await expect(page.locator('.fefo-row.urg-danger')).toContainText(todayStr(5));
  await expect(page.locator('.fefo-row.urg-warn')).toContainText(todayStr(12));
  await expect(page.locator('.fefo-group.urg-danger .fefo-group-name')).toContainText('디카페인');
});

test('소비기한이 지난 LOT는 맨 위 "출고 금지" 묶음에만 나오고, 첫 버튼은 폐기다', async ({ page, app }) => {
  seedLots(app.gas);
  await app.open({ mode: 'cold' });
  const first = page.locator('#coldStockGrid > .fefo-group').first();
  await expect(first).toHaveClass(/is-expired-block/);
  await expect(first).toContainText('출고 금지');
  await expect(first.locator('.fefo-row')).toHaveCount(1);
  await expect(first.locator('.cold-act-out')).toContainText('폐기');
  // 같은 LOT가 일반 묶음에 또 나오지 않음
  await expect(page.locator('#coldStockGrid .fefo-group:not(.is-expired-block) .fefo-exp', { hasText: todayStr(-3) })).toHaveCount(0);
  await first.locator('.cold-act-out').click();
  await expect(page.locator('#coldOutModalBackdrop')).toHaveClass(/open/);
  await expect(page.locator('#coldOutModalBackdrop .cold-mode-pill.active')).toHaveText('폐기');
});

test('묶음 안 체크박스로 다중 출고를 고를 수 있다', async ({ page, app }) => {
  seedLots(app.gas);
  await app.open({ mode: 'cold' });
  const boxes = page.locator('#coldStockGrid .fefo-group:not(.is-expired-block) input[data-select-lot-key]');
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await expect.poll(() => page.evaluate(() => selectedColdLotKeys.size)).toBe(2);
});

test('제품별 요약 탭은 없고, 선입선출과 입출고 이력만 있다', async ({ page, app }) => {
  await app.open({ mode: 'cold' });
  await expect(page.locator('#coldTabGroup')).toHaveCount(0);
  await expect(page.locator('#coldTabLot')).toHaveText(/선입선출/);
  await page.evaluate(() => setColdSubTab('group'));       // 예전 설정이 남아 있어도 선입선출로
  await expect(page.locator('#coldLotSection')).toBeVisible();
  await page.click('#coldTabHistory');
  await expect(page.locator('#coldHistorySection')).toBeVisible();
});

test('넓은 화면은 재고카드가 한 줄에 3개, 휴대폰은 1개', async ({ page, app }) => {
  seedLots(app.gas);
  await app.open({ mode: 'cold' });
  await page.locator('.fefo-group').first().waitFor();
  const cols = () => page.evaluate(() => getComputedStyle(document.getElementById('coldStockGrid')).gridTemplateColumns.split(' ').length);
  expect(await cols()).toBe(3);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await cols()).toBe(1);
});

test('재고카드의 용량 표시는 크게 보인다', async ({ page, app }) => {
  await app.open({ mode: 'cold' });
  await expect(page.locator('.fefo-group-head .cold-badge').first()).toHaveCSS('font-size', '24px');
});

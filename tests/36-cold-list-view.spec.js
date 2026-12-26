// 냉장 재고 카드 / 목록 선택 보기
const { test, expect, todayStr } = require('./harness');

function seedLots(gas) {
  const add = (product, vol, perBox, boxes, mfgOff, expOff) => gas.post({ action: 'coldInboundBatch', payload: { product, mfgDate: todayStr(mfgOff), expDate: todayStr(expOff), lines: [{ vol, perBox, boxes, pcs: 0, location: '가용' }] } });
  add('디카페인', '1L', 12, 2, -10, 40);
  add('디카페인', '1L', 12, 5, -50, 5);
  add('콜드브루 블렌드', '캔', 24, 3, -90, -3);   // 소비기한 지남
}
const rows = page => page.locator('#coldStockGrid .cl-row:not(.cl-head)');

test('처음에는 카드로 보이고, 목록을 누르면 LOT가 한 줄씩 나오며 새로고침해도 유지된다', async ({ page, app }) => {
  seedLots(app.gas);
  await app.open({ mode: 'cold' });
  await expect(page.locator('#coldStockGrid .fefo-group').first()).toBeVisible();
  await expect(page.locator('#coldViewC')).toHaveClass(/active/);
  await page.click('#coldViewT');
  await expect(rows(page)).toHaveCount(5);
  await expect(page.locator('#coldStockGrid .fefo-group')).toHaveCount(0);
  await page.reload();
  await expect(rows(page)).toHaveCount(5);
  await page.click('#coldViewC');
  await expect(page.locator('#coldStockGrid .fefo-group').first()).toBeVisible();
});

test('목록도 소비기한 지난 LOT가 맨 위, 같은 제품은 소비기한 순이고 폐기 · 출고 창이 열린다', async ({ page, app }) => {
  seedLots(app.gas);
  await app.open({ mode: 'cold' });
  await page.click('#coldViewT');
  await expect(rows(page).first()).toContainText('3일 지남');
  const deca = rows(page).filter({ hasText: '디카페인' }).filter({ hasText: '1L' });
  await expect(deca.nth(0).locator('.cl-exp')).toContainText(todayStr(5));
  await expect(deca.nth(1).locator('.cl-exp')).toContainText(todayStr(40));
  await rows(page).first().locator('.cold-act-out').click();
  await expect(page.locator('#coldOutModalBackdrop')).toHaveClass(/open/);
  await expect(page.locator('#coldOutModalBackdrop .cold-mode-pill.active')).toHaveText('폐기');
});

test('목록에서 고른 LOT는 카드로 바꿔도 선택이 남고, 용량 필터도 함께 적용된다', async ({ page, app }) => {
  seedLots(app.gas);
  await app.open({ mode: 'cold' });
  await page.click('#coldViewT');
  await rows(page).nth(1).locator('input[data-select-lot-key]').check();
  await page.click('#coldViewC');
  await expect(page.locator('#coldStockGrid input[data-select-lot-key]:checked')).toHaveCount(1);
  await page.click('#coldViewT');
  await page.locator('.cold-vol-pill[data-vol="500ml"]').click();
  await expect(rows(page)).toHaveCount(1);
});

test('휴대폰 목록은 가로로 넘치지 않고, 상태 · 조정은 출고 창에서 고른다', async ({ page, app }) => {
  seedLots(app.gas);
  await page.setViewportSize({ width: 390, height: 844 });
  await app.open({ mode: 'cold' });
  await page.click('#coldViewT');
  await expect(rows(page).first()).toBeVisible();
  expect(await page.evaluate(() => { const g = document.querySelector('.cold-list'); return g.scrollWidth <= g.clientWidth && document.documentElement.scrollWidth <= innerWidth; })).toBe(true);
  // 다섯 자리 수량이어도 날짜와 수량이 겹치지 않음
  app.gas.post({ action: 'coldInboundBatch', payload: { product: '빈브 블랙', mfgDate: todayStr(-1), expDate: todayStr(59), lines: [{ vol: '500ml', perBox: 24, boxes: 520, pcs: 0, location: '가용' }] } });
  await page.reload();
  await expect(page.locator('.cl-qty', { hasText: '12,480' })).toBeVisible();
  expect(await page.evaluate(() => [...document.querySelectorAll('.cl-row:not(.cl-head)')].every(r => {
    const x = document.createRange(); x.selectNodeContents(r.querySelector('.cl-exp'));
    return x.getBoundingClientRect().right <= r.querySelector('.cl-qty').getBoundingClientRect().left;
  }))).toBe(true);
  await expect(rows(page).nth(1).locator('.cold-act-adj')).toBeHidden();
  await rows(page).nth(1).locator('.cold-act-out').click();
  await expect(page.locator('#coldOutModalBackdrop .cold-mode-pill[data-type="조정"]')).toBeVisible();
});

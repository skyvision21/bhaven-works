// 냉장창고: 다중 출고를 한 번의 요청으로 처리, 실패하면 아무것도 바뀌지 않음, 응답 유실 후 재시도
const { test, expect } = require('./harness');

function stockQty(gas, product) {
  const st = gas.get({ action: 'cold', force: '1' }).stock || [];
  return st.filter(l => l.product === product).reduce((t, l) => t + Number(l.qty || 0), 0);
}

async function openMultiOut(page) {
  await expect(page.locator('#view_cold')).toContainText('콜드브루 블렌드', { timeout: 10000 });
  const n = await page.evaluate(() => {
    coldUnifiedLots.forEach(l => selectedColdLotKeys.add(l.key));
    openColdMultiOutModal();
    return coldMultiOutRows.length;
  });
  expect(n).toBeGreaterThanOrEqual(2);
  await expect(page.locator('#coldMultiOutModalBackdrop')).toHaveClass(/open/);
  // 각 품목에 낱개 3개씩 입력 (화면 입력칸 사용)
  const inputs = page.locator('#cmo_itemsList input[data-cmo-pcs]');
  const cnt = await inputs.count();
  for (let i = 0; i < cnt; i++) await inputs.nth(i).fill('3');
  await page.fill('#cmo_customer', '테스트상사');
  return cnt;
}

test('다중 출고는 요청 1번으로 저장되고 재고가 줄어든다', async ({ page, app }) => {
  await app.open({ mode: 'cold' });
  const before = stockQty(app.gas, '콜드브루 블렌드') + stockQty(app.gas, '디카페인');
  const cnt = await openMultiOut(page);
  await page.click('#cmo_saveBtn');
  await expect(page.locator('#coldMultiOutModalBackdrop')).not.toHaveClass(/open/);
  expect(app.postsOf('coldOutboundBatch').length).toBe(1);
  expect(app.postsOf('coldOutbound').length).toBe(0);
  const after = stockQty(app.gas, '콜드브루 블렌드') + stockQty(app.gas, '디카페인');
  expect(before - after).toBe(3 * cnt);
});

test('다중 출고 중 실패하면 재고가 하나도 바뀌지 않는다 (일부만 출고되면 안 됨)', async ({ page, app }) => {
  await app.open({ mode: 'cold' });
  const before = app.ledgerRows().length;
  await openMultiOut(page);
  app.net.failActions.add('coldOutboundBatch');   // 한 번에 보내는 방식이면 그 요청이 실패
  app.net.failNth.coldOutbound = 2;                // 품목별로 나눠 보내는 방식이면 두 번째 품목에서 실패
  await page.click('#cmo_saveBtn');
  await expect.poll(() => app.dialogs.some(d => /실패/.test(d.message))).toBe(true);
  expect(app.ledgerRows().length).toBe(before);
});

test('응답이 사라져 다시 눌러도 출고가 두 번 기록되지 않는다', async ({ page, app }) => {
  await app.open({ mode: 'cold' });
  const before = app.ledgerRows().length;
  const cnt = await openMultiOut(page);
  app.net.dropResponseActions.add('coldOutboundBatch');   // 서버는 저장했지만 응답이 끊김
  app.net.dropResponseActions.add('coldOutbound');
  await page.click('#cmo_saveBtn');
  await expect.poll(() => app.dialogs.some(d => /실패/.test(d.message))).toBe(true);
  app.net.dropResponseActions.clear();
  await page.click('#cmo_saveBtn');                       // 작업자가 다시 누름
  await expect(page.locator('#coldMultiOutModalBackdrop')).not.toHaveClass(/open/);
  expect(app.ledgerRows().length - before, '출고 기록 행 수').toBe(cnt);
});

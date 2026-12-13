// v7.12.0 보틀·캡 재고 장부: 크기별 보틀·캡 따로, 박스당 입수 설정, 불량 처리, 일반창고 투입 완료 때 보틀 1 + 캡 1 차감
const { test, expect, todayStr } = require('./harness');

const btRows = gas => {
  const s = gas.sheet('보틀_입출고');
  return s ? s.rows.slice(1).filter(r => r && r[0]) : [];
};
const item = (gas, key) => gas.get({ action: 'inventory' }).bottle.items.find(x => x.key === key);

/* 오늘 보틀 지시 500ml 480개, 1L 240개 + 500ml 보틀 20박스·캡 700개 */
function seedBottles(gas) {
  const t = todayStr(0);
  const ok = r => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
  ok(gas.post({ action: 'saveDaySchedule', payload: { date: t, summary: '오늘 생산', slots: { large1: { bean: '콜드브루 블렌드 25kg', vol: '1L', qty: '240' } }, notice: '', bottles: { b500: 480, b1000: 240 } } }));
  ok(gas.post({ action: 'bottleInbound', payload: { key: 'b500', kind: '입고', boxes: 20, loose: 0, supplier: '보틀공급사' } }));
  ok(gas.post({ action: 'bottleInbound', payload: { key: 'c500', kind: '기초재고', boxes: 0, loose: 700 } }));
  gas.clearCache();
}

test('서버: 투입 완료는 같은 크기 보틀·캡을 같은 개수만큼 빼고, 두 번 와도 한 번만, 취소하면 되돌린다', async ({ gas }) => {
  seedBottles(gas);
  const t = todayStr(0);
  expect(item(gas, 'b500').stock).toBe(2520);           // 20박스 × 기본 126개
  expect(item(gas, 'b500').planned).toBe(480);
  const r = gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'b500', done: true });
  expect(r.bottle.changes.map(c => [c.key, c.qty, c.left])).toEqual([['b500', -480, 2040], ['c500', -480, 220]]);
  expect(gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'b500', done: true }).bottle.already).toBe(true);
  expect(item(gas, 'c500').stock).toBe(220);
  expect(item(gas, 'b500').planned).toBe(0);            // 투입 완료한 것은 예정에서 빠짐
  gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'b500', done: false });
  expect(item(gas, 'b500').stock).toBe(2520);
  expect(item(gas, 'c500').stock).toBe(700);
  // 원두 칸 투입 완료는 보틀에 영향 없음
  expect(gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'bean_대1', done: true }).bottle).toBeUndefined();
});

test('서버: 박스당 입수 설정이 입고 계산에 쓰이고, 불량·실사 조정이 재고와 이번 달 불량에 반영된다', async ({ gas }) => {
  expect(gas.post({ action: 'bottleSaveSetting', payload: { key: 'b1000', perBox: 120, safety: 500, supplier: '공급사' } }).ok).toBe(true);
  gas.post({ action: 'bottleInbound', payload: { key: 'b1000', kind: '입고', boxes: 3, loose: 7 } });
  expect(item(gas, 'b1000').stock).toBe(367);
  const d = gas.post({ action: 'bottleInbound', payload: { key: 'b1000', kind: '불량', boxes: 0, loose: 7, reason: '찌그러짐·파손' } });
  expect(d.ok).toBe(true);
  const it = item(gas, 'b1000');
  expect([it.stock, it.badMonth, it.perBox, it.safety]).toEqual([360, 7, 120, 500]);
  expect(gas.post({ action: 'bottleInbound', payload: { key: 'b1000', kind: '불량', loose: 1 } }).error).toContain('불량 사유');
  gas.post({ action: 'bottleAdjust', payload: { key: 'b1000', actual: 355, reason: '월말 실사' } });
  expect(item(gas, 'b1000').stock).toBe(355);
  expect(btRows(gas).map(r => r[2])).toEqual(['입고', '불량', '실사조정']);
});

test('재고 > 보틀: 크기별 보틀·캡 카드, 박스 + 낱개 입고, 품목 설정·실사 조정, 불량 등록', async ({ page, app }) => {
  seedBottles(app.gas);
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('bottle'); });
  await expect(page.locator('#btSizes .bt-size')).toHaveCount(4);
  const b500 = page.locator('#btSizes .inv-card[data-bt-key="b500"]');
  await expect(b500).toContainText('2,520');
  await expect(b500).toContainText('20박스 + 0개');
  await expect(page.locator('#btSizes .inv-card.cap[data-bt-key="c500"]')).toContainText('700');
  await expect(page.locator('#invNavAdd')).toHaveText('+ 보틀·캡 입고');

  // 박스 + 낱개 입고
  await page.selectOption('#bt_key', 'b2000');
  await page.fill('#bt_boxes', '3');
  await page.fill('#bt_loose', '5');
  await expect(page.locator('#btCalc')).toContainText('197개');          // 3 × 64 + 5
  await page.click('#btSaveBtn');
  await expect(page.locator('#toast')).toContainText('입고 등록');
  await expect(page.locator('#btSizes .inv-card[data-bt-key="b2000"]')).toContainText('197');

  // 품목 설정: 박스당 입수 바꾸기
  await page.locator('#btSizes .inv-card[data-bt-key="b2000"]').click();
  await expect(page.locator('#btSetPanel')).toBeVisible();
  await page.fill('#bt_set_perBox', '50');
  await page.fill('#bt_set_safety', '300');
  await page.click('#btSetSaveBtn');
  await expect(page.locator('#toast')).toContainText('품목 설정');
  await expect(page.locator('#btSizes .inv-card[data-bt-key="b2000"]')).toContainText('3박스 + 47개');
  await expect(page.locator('#btSizes .inv-card[data-bt-key="b2000"]')).toContainText('발주필요');

  // 실사 조정
  await page.fill('#bt_adj_actual', '190');
  await page.fill('#bt_adj_reason', '월말 실사');
  await page.click('#btAdjBtn');
  await expect(page.locator('#toast')).toContainText('실사 조정');
  expect(item(app.gas, 'b2000').stock).toBe(190);

  // 불량 등록 (사유 필수)
  await page.click('#btEntryPanel [data-bt-kind="불량"]');
  await page.selectOption('#bt_key', 'b500');
  await page.fill('#bt_loose', '6');
  await page.click('#btSaveBtn');
  await expect(page.locator('#toast')).toContainText('불량 사유');
  await page.click('#btReasonSw [data-bt-reason="찌그러짐·파손"]');
  await page.click('#btSaveBtn');
  await expect(page.locator('#toast')).toContainText('불량 등록');
  await expect(page.locator('#btSummary .inv-sum-big.bad')).toContainText('6');
  await expect(page.locator('#btHistTbody tr').first()).toContainText('불량');
  await expect(page.locator('#btHistTbody tr').first()).toContainText('찌그러짐·파손');
  expect(item(app.gas, 'b500').stock).toBe(2514);
  expect(app.errors).toEqual([]);
});

test('일반창고: 보틀 투입 완료 → 보틀·캡 함께 차감, 취소 알림, 카드의 불량 버튼으로 불량 등록', async ({ page, app }) => {
  seedBottles(app.gas);
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'warehouse' });
  await page.evaluate(() => switchMode('warehouse'));
  const card = page.locator('#wh_bottleGrid .bottle-card.size-500');
  await expect(card.locator('.wh-bt-line')).toContainText('재고 보틀 2,520 · 캡 700');
  await expect(page.locator('#wh_bottleGrid .bottle-card.size-1000 .wh-bt-line')).toContainText('부족');

  await card.click();
  await expect(page.locator('#beanToast')).toContainText('500ml 보틀 −480개 · 남은 2,040');
  await expect(page.locator('#beanToast')).toContainText('500ml 캡 −480개 · 남은 220');
  await expect(card.locator('.wh-bt-line')).toContainText('보틀 −480 · 캡 −480');
  expect(item(app.gas, 'c500').stock).toBe(220);
  await page.click('#beanToast .bt-undo');
  await expect.poll(() => item(app.gas, 'c500').stock).toBe(700);

  // 불량 버튼은 카드 투입 완료를 건드리지 않음
  await card.locator('.wh-bt-defect').click();
  await expect(page.locator('#btDlg')).toBeVisible();
  await page.locator('#btDlgKey button', { hasText: '500ml 캡' }).click();
  await page.fill('#btDlgQty', '4');
  await page.locator('#btDlgReason button', { hasText: '오염·이물' }).click();
  await page.click('#btDlgSave');
  await expect(page.locator('#toast')).toContainText('500ml 캡 불량 4개');
  await expect(page.locator('#btDlg')).toHaveCount(0);
  expect(item(app.gas, 'c500').stock).toBe(696);
  expect(item(app.gas, 'b500').stock).toBe(2520);
  await expect(card.locator('.wh-bt-line')).toContainText('캡 696');
  const tl = await page.evaluate(() => warehouseData.todayInput.doneList);
  expect(tl).not.toContain('b500');
  expect(app.errors).toEqual([]);
});

test('기존 보틀 재고 옮기기: 이름으로 품목을 짐작하고, 입수·안전재고와 현재고를 한 번만 옮긴다', async ({ page, app }) => {
  app.gas.post({ action: 'invReplaceTab', tab: 'bottle', items: [
    { id: 'B1', category: '용기', name: '500ml 보틀', perBox: 130, stockQty: 2600, safetyQty: 1300, supplier: '갑' },
    { id: 'B2', category: '부자재', name: '500ml/1L 공용 캡', perBox: 1000, stockQty: 5000, safetyQty: 2000 }] });
  app.gas.clearCache();
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('bottle'); });
  const panel = page.locator('#btLegacyPanel');
  await expect(panel).toBeVisible();
  await expect(panel.locator('.bt-legacy-row[data-id="B1"] select')).toHaveValue('b500');
  await expect(panel.locator('.bt-legacy-row[data-id="B2"] select')).toHaveValue('');
  await page.click('#btLegacyBtn');
  await expect(page.locator('#toast')).toContainText('기초 재고 1줄');
  await expect(panel).toBeHidden();
  const it = item(app.gas, 'b500');
  expect([it.stock, it.perBox, it.safety, it.supplier]).toEqual([2600, 130, 1300, '갑']);
  expect(app.gas.post({ action: 'bottleImportLegacy', payload: { entries: [{ key: 'c500', qty: 5 }] } }).ok).toBe(false);
  expect(app.errors).toEqual([]);
});

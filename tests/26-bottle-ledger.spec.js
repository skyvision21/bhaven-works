// v7.12.0 보틀·캡 재고 장부: 보틀마다 쓰는 캡 지정(500ml·1L 공용 캡), 기타보틀·캡 종류 만들기, 박스당 입수, 불량,
// 스케줄 기타보틀 여러 줄, 일반창고 투입 완료 때 보틀 1 + 쓰는 캡 1 차감
const { test, expect, todayStr, sameMonthDay } = require('./harness');

const btRows = gas => {
  const s = gas.sheet('보틀_입출고');
  return s ? s.rows.slice(1).filter(r => r && r[0]) : [];
};
const item = (gas, key) => gas.get({ action: 'inventory' }).bottle.items.find(x => x.key === key);
const itemByName = (gas, name) => gas.get({ action: 'inventory' }).bottle.items.find(x => x.name === name);
const ok = r => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };

/* 오늘 보틀 지시 500ml 480개, 1L 240개 + 500ml 보틀 20박스 · 공용 캡 700개 */
function seedBottles(gas, memo) {
  const t = todayStr(0);
  ok(gas.post({ action: 'saveDaySchedule', payload: { date: t, summary: '오늘 생산', slots: { large1: { bean: '콜드브루 블렌드 25kg', vol: '1L', qty: '240' } }, notice: '', bottles: { b500: 480, b1000: 240, memo: memo || '' } } }));
  ok(gas.post({ action: 'bottleInbound', payload: { key: 'b500', kind: '입고', boxes: 20, loose: 0, supplier: '보틀공급사' } }));
  ok(gas.post({ action: 'bottleInbound', payload: { key: 'cShared', kind: '기초재고', boxes: 0, loose: 700 } }));
  gas.clearCache();
}
/* 사각 캡 + 250ml 사각보틀(박스당 120, 사각 캡 사용) */
function seedEtc(gas) {
  const cap = ok(gas.post({ action: 'bottleCreateItem', payload: { type: 'cap', name: '사각 캡', perBox: 1000 } })).result.key;
  const bx = ok(gas.post({ action: 'bottleCreateItem', payload: { type: 'bottle', name: '250ml 사각보틀', perBox: 120, cap, ml: 250 } })).result.key;
  ok(gas.post({ action: 'bottleInbound', payload: { key: bx, kind: '기초재고', boxes: 3, loose: 60 } }));
  ok(gas.post({ action: 'bottleInbound', payload: { key: cap, kind: '기초재고', loose: 500 } }));
  gas.clearCache();
  return { cap, bx };
}

test('서버: 500ml·1L은 공용 캡에서 같이 빠지고, 두 번 와도 한 번만, 취소하면 원래 캡으로 되돌린다', async ({ gas }) => {
  seedBottles(gas);
  const t = todayStr(0);
  expect(item(gas, 'b500').stock).toBe(2520);           // 20박스 × 기본 126개
  expect(item(gas, 'cShared').planned).toBe(720);       // 500ml 480 + 1L 240
  expect(item(gas, 'cShared').usedBy).toEqual(['500ml 보틀', '1L 보틀']);
  const r = gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'b500', done: true });
  expect(r.bottle.changes.map(c => [c.key, c.qty, c.left])).toEqual([['b500', -480, 2040], ['cShared', -480, 220]]);
  expect(gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'b500', done: true }).bottle.already).toBe(true);
  gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'b1000', done: true });
  expect(item(gas, 'cShared').stock).toBe(-20);
  expect(item(gas, 'cShared').planned).toBe(0);          // 투입 완료한 것은 예정에서 빠짐
  // 1L이 2L 캡을 쓰도록 바꿔도, 취소는 그때 뺀 공용 캡으로 되돌림
  ok(gas.post({ action: 'bottleSaveSetting', payload: { key: 'b1000', cap: 'c2000' } }));
  gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'b1000', done: false });
  expect(item(gas, 'cShared').stock).toBe(220);
  expect(item(gas, 'c2000').stock).toBe(0);
  expect(item(gas, 'c2000').usedBy).toEqual(['1L 보틀', '2L 보틀']);
  // 원두 칸 투입 완료는 보틀에 영향 없음
  expect(gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'bean_대1', done: true }).bottle).toBeUndefined();
});

test('서버: 기타보틀 종류 만들기 · 스케줄 여러 줄 · 이름 바꿔도 품목키로 연결 · 목록에 없는 이름은 빼지 않음 · 숨기기', async ({ gas }) => {
  const { cap, bx } = seedEtc(gas);
  expect(gas.post({ action: 'bottleCreateItem', payload: { type: 'bottle', name: '250ml사각보틀' } }).error).toContain('같은 이름');
  expect(gas.post({ action: 'bottleCreateItem', payload: { type: 'bottle', name: '용량 없는 병' } }).error).toContain('용량(ml)');
  expect(item(gas, bx).ml).toBe(250);
  expect(gas.get({ action: 'bottleCatalog' }).etc.map(x => x.name)).toEqual(['250ml 사각보틀']);
  const t = todayStr(0);
  ok(gas.post({ action: 'saveDaySchedule', payload: { date: t, summary: '', slots: {}, notice: '', bottles: { memo: `캡 확인 [기타보틀:250ml 사각보틀|300|${bx}] [기타보틀:옛 보틀|50]` } } }));
  gas.clearCache();
  expect([item(gas, bx).stock, item(gas, bx).planned, item(gas, cap).planned]).toEqual([420, 300, 300]);
  ok(gas.post({ action: 'bottleSaveSetting', payload: { key: bx, name: '250ml 사각보틀 B', perBox: 100 } }));
  const r = gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: bx, done: true });
  expect(r.bottle.changes.map(c => [c.name, c.qty, c.left])).toEqual([['250ml 사각보틀 B', -300, 120], ['사각 캡', -300, 200]]);
  expect(gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'bEtc', done: true }).bottle).toEqual({ changes: [], unmatched: '옛 보틀' });
  expect(gas.post({ action: 'bottleSaveSetting', payload: { key: cap, hidden: true } }).error).toContain('쓰는 보틀');
  expect(gas.post({ action: 'bottleSaveSetting', payload: { key: 'b500', hidden: true } }).error).toContain('기본 보틀');
  ok(gas.post({ action: 'bottleSaveSetting', payload: { key: bx, hidden: true } }));
  ok(gas.post({ action: 'bottleSaveSetting', payload: { key: cap, hidden: true } }));
  expect(gas.get({ action: 'bottleCatalog' }).etc).toEqual([]);
  expect(item(gas, bx).hidden).toBe(true);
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

test('재고 > 보틀: 보틀·캡 두 칸, 박스 + 낱개 입고, 품목 설정·실사 조정, 불량 등록', async ({ page, app }) => {
  seedBottles(app.gas);
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('bottle'); });
  await expect(page.locator('#btColBottle .inv-card')).toHaveCount(3);
  await expect(page.locator('#btColCap .inv-card')).toHaveCount(2);
  const b500 = page.locator('#btSizes .inv-card[data-bt-key="b500"]');
  await expect(b500).toContainText('2,520');
  await expect(b500).toContainText('20박스 + 0개');
  await expect(b500).toContainText('캡: 500ml·1L 공용 캡');
  const shared = page.locator('#btSizes .inv-card.cap[data-bt-key="cShared"]');
  await expect(shared).toContainText('700');
  await expect(shared).toContainText('쓰는 보틀: 500ml 보틀 · 1L 보틀');
  await expect(page.locator('#invNavAdd')).toHaveText('+ 보틀·캡 입고');

  // 박스 + 낱개 입고
  await page.selectOption('#bt_key', 'b2000');
  await page.fill('#bt_boxes', '3');
  await page.fill('#bt_loose', '5');
  await expect(page.locator('#btCalc')).toContainText('197개');          // 3 × 64 + 5
  await page.click('#btSaveBtn');
  await expect(page.locator('#toast')).toContainText('입고 등록');
  await expect(page.locator('#btSizes .inv-card[data-bt-key="b2000"]')).toContainText('197');

  // 품목 설정: 박스당 입수 바꾸기 (기본 보틀은 이름 칸 없음)
  await page.locator('#btSizes .inv-card[data-bt-key="b2000"]').click();
  await expect(page.locator('#btSetPanel')).toBeVisible();
  await expect(page.locator('#bt_set_name')).toHaveCount(0);
  await expect(page.locator('#bt_set_cap')).toHaveValue('c2000');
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

test('재고 > 보틀: 캡·기타보틀 종류 만들기, 쓰는 캡 고르기, 숨기기·다시 보기', async ({ page, app }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('bottle'); });
  await page.click('#btAddCap');
  await page.fill('#bt_set_name', '미니 캡');
  await page.click('#btSetSaveBtn');
  await expect(page.locator('#toast')).toContainText("'미니 캡' 종류를 만들었습니다");
  await expect(page.locator('#btColCap .inv-card', { hasText: '미니 캡' })).toContainText('박스당 1,000개');

  await page.click('#btAddBottle');
  await page.fill('#bt_set_name', '180ml 미니보틀');
  await page.fill('#bt_set_ml', '180');
  await page.selectOption('#bt_set_cap', { label: '미니 캡' });
  await page.fill('#bt_set_perBox', '96');
  await page.click('#btSetSaveBtn');
  await expect(page.locator('#toast')).toContainText('180ml 미니보틀');
  const card = page.locator('#btColBottle .inv-card', { hasText: '180ml 미니보틀' });
  await expect(card).toContainText('캡: 미니 캡');
  await expect(page.locator('#btColCap .inv-card', { hasText: '미니 캡' })).toContainText('쓰는 보틀: 180ml 미니보틀');
  const mini = itemByName(app.gas, '180ml 미니보틀');
  expect([mini.perBox, mini.capName]).toEqual([96, '미니 캡']);
  await expect(page.locator('#bt_key optgroup[label="보틀"] option', { hasText: '180ml 미니보틀' })).toHaveCount(1);

  // 쓰는 보틀이 있는 캡은 숨길 수 없음 → 보틀 먼저 숨김
  await card.click();
  await page.click('#btHideBtn');
  await expect(page.locator('#toast')).toContainText('숨겼습니다');
  await expect(page.locator('#btColBottle .inv-card', { hasText: '180ml 미니보틀' })).toHaveCount(0);
  await expect(page.locator('#bt_key option', { hasText: '180ml 미니보틀' })).toHaveCount(0);
  await page.click('#btHiddenToggle');
  await expect(page.locator('#btColBottle .inv-card.bt-hidden', { hasText: '180ml 미니보틀' })).toBeVisible();
  expect(itemByName(app.gas, '180ml 미니보틀').hidden).toBe(true);
  expect(app.errors).toEqual([]);
});

test('생산스케줄 편집: 기타보틀을 만든 종류에서 여러 줄 골라 저장, 예전 이름 줄은 그대로 보인다', async ({ page, app }) => {
  const { bx } = seedEtc(app.gas);
  const mini = ok(app.gas.post({ action: 'bottleCreateItem', payload: { type: 'bottle', name: '180ml 미니보틀', perBox: 96, ml: 180 } })).result.key;
  const t = sameMonthDay();
  ok(app.gas.post({ action: 'saveDaySchedule', payload: { date: t, summary: '내일', slots: {}, notice: '', bottles: { b500: 120, memo: '라벨 확인 [기타보틀:옛 보틀|40]' } } }));
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'calendar' });
  await page.evaluate(d => openCalModal(d), t);
  await expect(page.locator('#f_etcRows .etc-row')).toHaveCount(1);
  await expect(page.locator('#f_etcRows .etc-row .etc-sel option:checked')).toContainText('옛 보틀 (재고 목록에 없음)');
  await expect(page.locator('#f_bottleMemo')).toHaveValue('라벨 확인');
  await page.locator('#f_etcRows .etc-row .etc-x').click();
  await page.click('#f_etcAdd');
  await page.click('#f_etcAdd');
  const rows = page.locator('#f_etcRows .etc-row');
  await expect(rows.nth(0).locator('.etc-sel option', { hasText: '250ml 사각보틀' })).toHaveCount(1);
  await rows.nth(0).locator('.etc-sel').selectOption(bx);
  await rows.nth(0).locator('.etc-qty').fill('300');
  await rows.nth(1).locator('.etc-sel').selectOption(mini);
  await rows.nth(1).locator('.etc-qty').fill('96');
  await page.evaluate(() => { const c = document.getElementById('f_bottleAutoSync'); if (c) c.checked = false; });
  await page.click('#calSaveBtn');
  await expect.poll(() => {
    const m = app.gas.get({ action: 'month', year: Number(t.slice(0, 4)), month: Number(t.slice(5, 7)) })[t];
    return m && m.bottles.memo;
  }).toBe(`라벨 확인 [기타보틀:250ml 사각보틀|300|${bx}] [기타보틀:180ml 미니보틀|96|${mini}]`);
  expect(app.errors).toEqual([]);
});

test('일반창고: 공용 캡 함께 차감·취소 알림, 기타보틀 종류별 카드, 카드의 불량 버튼', async ({ page, app }) => {
  const { bx } = seedEtc(app.gas);
  seedBottles(app.gas, `[기타보틀:250ml 사각보틀|300|${bx}] [기타보틀:옛 보틀|50]`);
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'warehouse' });
  await page.evaluate(() => switchMode('warehouse'));
  const card = page.locator('#wh_bottleGrid .bottle-card.size-500');
  await expect(card.locator('.wh-bt-line')).toContainText('재고 보틀 2,520 · 500ml·1L 공용 캡 700');
  await expect(page.locator('#wh_bottleGrid .bottle-card.size-1000 .wh-bt-line')).toContainText('부족');
  const etc = page.locator('#wh_bottleGrid .bottle-card.size-etc');
  await expect(etc).toHaveCount(2);
  await expect(etc.nth(0)).toContainText('250ml 사각보틀');
  await expect(etc.nth(0).locator('.wh-bt-line')).toContainText('재고 보틀 420 · 사각 캡 500');
  await expect(etc.nth(0)).toContainText('3박스');                 // 300 ÷ 박스당 120 올림
  await expect(etc.nth(1).locator('.wh-bt-line')).toContainText('재고 목록에 없는 보틀');

  await card.click();
  await expect(page.locator('#beanToast')).toContainText('500ml 보틀 −480개 · 남은 2,040');
  await expect(page.locator('#beanToast')).toContainText('500ml·1L 공용 캡 −480개 · 남은 220');
  await expect(card.locator('.wh-bt-line')).toContainText('보틀 −480 · 캡 −480');
  expect(item(app.gas, 'cShared').stock).toBe(220);
  await page.click('#beanToast .bt-undo');
  await expect.poll(() => item(app.gas, 'cShared').stock).toBe(700);

  await etc.nth(0).click();
  await expect(page.locator('#beanToast')).toContainText('사각 캡 −300개 · 남은 200');
  expect(item(app.gas, bx).stock).toBe(120);

  // 불량 버튼은 카드 투입 완료를 건드리지 않음
  await card.locator('.wh-bt-defect').click();
  await expect(page.locator('#btDlg')).toBeVisible();
  await page.locator('#btDlgKey button', { hasText: '공용 캡' }).click();
  await page.fill('#btDlgQty', '4');
  await page.locator('#btDlgReason button', { hasText: '오염·이물' }).click();
  await page.click('#btDlgSave');
  await expect(page.locator('#toast')).toContainText('500ml·1L 공용 캡 불량 4개');
  await expect(page.locator('#btDlg')).toHaveCount(0);
  expect(item(app.gas, 'cShared').stock).toBe(696);
  expect(item(app.gas, 'b500').stock).toBe(2520);
  await expect(card.locator('.wh-bt-line')).toContainText('공용 캡 696');
  const tl = await page.evaluate(() => warehouseData.todayInput.doneList);
  expect(tl).not.toContain('b500');
  expect(app.errors).toEqual([]);
});

test('기존 보틀 재고 옮기기: 이름으로 품목을 짐작하고(공용 캡 포함), 입수·안전재고와 현재고를 한 번만 옮긴다', async ({ page, app }) => {
  app.gas.post({ action: 'invReplaceTab', tab: 'bottle', items: [
    { id: 'B1', category: '용기', name: '500ml 보틀', perBox: 130, stockQty: 2600, safetyQty: 1300, supplier: '갑' },
    { id: 'B2', category: '부자재', name: '500ml/1L 공용 캡', perBox: 1000, stockQty: 5000, safetyQty: 2000 },
    { id: 'B3', category: '용기', name: '사각 용기', perBox: 50, stockQty: 80, safetyQty: 0 }] });
  app.gas.clearCache();
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('bottle'); });
  const panel = page.locator('#btLegacyPanel');
  await expect(panel).toBeVisible();
  await expect(panel.locator('.bt-legacy-row[data-id="B1"] select')).toHaveValue('b500');
  await expect(panel.locator('.bt-legacy-row[data-id="B2"] select')).toHaveValue('cShared');
  await expect(panel.locator('.bt-legacy-row[data-id="B3"] select')).toHaveValue('');
  await page.click('#btLegacyBtn');
  await expect(page.locator('#toast')).toContainText('기초 재고 2줄');
  await expect(panel).toBeHidden();
  const it = item(app.gas, 'b500');
  expect([it.stock, it.perBox, it.safety, it.supplier]).toEqual([2600, 130, 1300, '갑']);
  expect(item(app.gas, 'cShared').stock).toBe(5000);
  expect(app.gas.post({ action: 'bottleImportLegacy', payload: { entries: [{ key: 'c2000', qty: 5 }] } }).ok).toBe(false);
  expect(app.errors).toEqual([]);
});

test('기초 재고는 품목마다 한 번: 두 번째는 서버가 막고(옮기기 포함), 앱은 확인을 받은 뒤에만 더한다', async ({ page, app }) => {
  expect(app.gas.post({ action: 'bottleInbound', payload: { key: 'b1000', kind: '기초재고', loose: 100 } }).ok).toBe(true);
  expect(app.gas.post({ action: 'bottleInbound', payload: { key: 'b1000', kind: '기초재고', loose: 100 } }).error).toContain('이미 기초 재고가 있습니다. 실사 조정을 쓰세요. (1L 보틀)');
  expect(app.gas.post({ action: 'bottleInbound', payload: { key: 'b1000', kind: '입고', loose: 100 } }).ok).toBe(true);
  ok(app.gas.post({ action: 'bottleImportLegacy', payload: { entries: [{ key: 'c2000', qty: 50 }] } }));
  expect(app.gas.post({ action: 'bottleInbound', payload: { key: 'c2000', kind: '기초재고', loose: 1 } }).error).toContain('이미 기초 재고');
  app.gas.clearCache();
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('bottle'); });
  await page.click('#btEntryPanel [data-bt-kind="기초재고"]');
  await page.selectOption('#bt_key', 'b1000');
  await page.fill('#bt_loose', '7');
  await page.click('#btSaveBtn');
  await expect(page.locator('#toast')).toContainText('기초 재고 등록');   // 하네스가 확인 창을 '예'로 누름
  expect(app.dialogs.filter(d => /'1L 보틀'은\(는\) 이미 기초 재고가 있습니다/.test(d.message)).length).toBe(1);
  expect(item(app.gas, 'b1000').stock).toBe(207);
  expect(app.errors).toEqual([]);
});

test('생산스케줄: 생산 칸 용량에서 기타보틀 종류를 고르면 기타보틀 줄이 그 종류로 자동 합산되어 재고와 연결된다', async ({ page, app }) => {
  const { bx } = seedEtc(app.gas);
  const t = todayStr(2);
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'calendar' });
  await page.evaluate(d => openCalModal(d), t);
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('#volOptions option')].map(o => o.value))).toContain('250ml 사각보틀');
  await page.evaluate(() => ['large1', 'large2'].forEach(id => { const s = document.getElementById('bean_' + id); s.value = [...s.options].map(o => o.value).find(Boolean); }));   // v7.14.1 제품이 있어야 보틀 합계에 들어감
  await page.fill('#vol_large1', '250ml 사각보틀');
  await page.fill('#qty_large1', '300');
  await page.fill('#vol_large2', '기타보틀');
  await page.fill('#qty_large2', '40');
  await page.evaluate(() => autoSumBottles(true));
  const rows = page.locator('#f_etcRows .etc-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0).locator('.etc-sel')).toHaveValue(bx);
  await expect(rows.nth(0).locator('.etc-qty')).toHaveValue('300');
  await expect(rows.nth(1).locator('.etc-sel')).toHaveValue('');          // 종류 없는 '기타보틀'은 직접 고르는 줄
  await expect(rows.nth(1).locator('.etc-qty')).toHaveValue('40');
  await page.click('#calSaveBtn');
  await expect.poll(() => {
    const m = app.gas.get({ action: 'month', year: Number(t.slice(0, 4)), month: Number(t.slice(5, 7)) })[t];
    return m && m.bottles.memo;
  }).toBe(`[기타보틀:250ml 사각보틀|300|${bx}] [기타보틀:40]`);
  app.gas.clearCache();
  expect(item(app.gas, bx).planned).toBe(300);
  expect(app.errors).toEqual([]);
});

test('기타보틀 종류의 용량(ml)으로 생산 칸 병 수를 계산한다 (이름에 용량이 없어도)', async ({ page, app }) => {
  const k = ok(app.gas.post({ action: 'bottleCreateItem', payload: { type: 'bottle', name: '미니 사각병', perBox: 50, ml: 200 } })).result.key;
  expect(item(app.gas, k).ml).toBe(200);
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'calendar' });
  await page.evaluate(d => openCalModal(d), todayStr(3));
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('#volOptions option')].map(o => o.value + '/' + o.label))).toContain('미니 사각병/기타보틀 · 200ml');
  await page.evaluate(() => { const s = document.getElementById('bean_large1'); s.value = [...s.options].map(o => o.value).find(Boolean); });
  await page.fill('#vol_large1', '미니 사각병');
  await page.fill('#kg_large1', '10');                  // 10kg × 배수 4 = 40L → 200ml 200병
  await expect(page.locator('#qty_large1')).toHaveValue('200');
  await expect(page.locator('#f_etcRows .etc-row .etc-sel')).toHaveValue(k);
  await expect(page.locator('#f_etcRows .etc-row .etc-qty')).toHaveValue('200');
  expect(app.errors).toEqual([]);
});

test('원두 · 보틀 재고를 목록으로도 볼 수 있고, 줄을 누르면 카드처럼 설정 · 실사 조정이 열린다 (보기 방식은 기억)', async ({ page, app }) => {
  seedBottles(app.gas);
  ok(app.gas.post({ action: 'beanInbound', payload: { product: '콜드브루 블렌드', kg: 10, roastDate: '2026-12-01', inDate: '2026-12-02' } }));
  app.gas.clearCache();
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('bottle'); });
  await expect(page.locator('#btSizes .inv-card').first()).toBeVisible();
  await page.click('#btViewT');
  await expect(page.locator('#btSizes .inv-card')).toHaveCount(0);
  const row = page.locator('#btSizes tr.inv-row[data-bt-key="b500"]');
  await expect(row).toContainText('2,520');
  await expect(page.locator('#btSizes tr.inv-grp')).toHaveCount(2);            // 기본 보틀 · 캡 (기타보틀 없음)
  await row.click();
  await expect(page.locator('#btSizes tr.inv-row.sel')).toContainText('500ml 보틀');
  await page.evaluate(() => setInvSubTab('bean'));
  await expect(page.locator('#beanViewT')).toHaveClass(/active/);              // 보기 방식 공통 · 기억
  const br = page.locator('#beanCards tr.inv-row', { hasText: '콜드브루 블렌드' });
  await expect(br).toContainText('10');
  await expect(br).toContainText('−15');                                       // 7일 소요 25kg보다 15kg 부족
  await expect(br).toContainText('로스팅 12-01');
  await page.click('#beanViewC');
  await expect(page.locator('#beanCards .inv-card').first()).toBeVisible();
  expect(app.errors).toEqual([]);
});

test('기타보틀 줄을 ✕로 빼면 다른 칸을 고쳐도 자동으로 다시 생기지 않고, 저장에도 안 들어간다 (창을 다시 열면 원래대로)', async ({ page, app }) => {
  const { bx } = seedEtc(app.gas);
  const t = todayStr(2);
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'calendar' });
  await page.evaluate(d => openCalModal(d), t);
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('#volOptions option')].map(o => o.value))).toContain('250ml 사각보틀');
  await page.evaluate(() => ['large1', 'large2'].forEach(id => { const s = document.getElementById('bean_' + id); s.value = [...s.options].map(o => o.value).find(Boolean); }));
  await page.fill('#vol_large1', '250ml 사각보틀');
  await page.fill('#qty_large1', '300');
  await page.fill('#vol_large2', '1L');
  await page.fill('#qty_large2', '100');
  await page.evaluate(() => autoSumBottles(true));
  const rows = page.locator('#f_etcRows .etc-row');
  await expect(rows).toHaveCount(1);
  await rows.nth(0).locator('.etc-x').click();
  await expect(rows).toHaveCount(0);
  await page.fill('#qty_large2', '120');                // 다른 칸을 고쳐 자동 합산이 다시 돌아도
  await page.fill('#qty_large1', '310');
  await expect(rows).toHaveCount(0);                    // 뺀 줄은 다시 생기지 않음
  await expect(page.locator('#f_b1000')).toHaveValue('120');
  await page.click('#calSaveBtn');
  await expect.poll(() => {
    const m = app.gas.get({ action: 'month', year: Number(t.slice(0, 4)), month: Number(t.slice(5, 7)) })[t];
    return m && m.bottles.b1000;
  }).toBe(120);
  const m = app.gas.get({ action: 'month', year: Number(t.slice(0, 4)), month: Number(t.slice(5, 7)) })[t];
  expect(m.bottles.memo || '').not.toContain('기타보틀');
  app.gas.clearCache();
  expect(item(app.gas, bx).planned || 0).toBe(0);
  expect(app.errors).toEqual([]);
});

test('용량 칸이 \'캔 250ml\'처럼 캔이면 기타보틀 줄로 들어가지 않는다', async ({ page, app }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'calendar' });
  await page.evaluate(d => openCalModal(d), todayStr(3));
  await page.evaluate(() => { const s = document.getElementById('bean_large1'); s.value = [...s.options].map(o => o.value).find(Boolean); });
  await page.fill('#vol_large1', '캔 250ml');
  await page.fill('#qty_large1', '500');
  await page.evaluate(() => autoSumBottles(true));
  await expect(page.locator('#f_etcRows .etc-row')).toHaveCount(0);
  expect(app.errors).toEqual([]);
});

test('v7.14.4 생산 칸 용량 목록: 그냥 \'기타보틀\'은 없고, 재고에서 만든 기타보틀 종류 이름이 나온다', async ({ page, app }) => {
  seedEtc(app.gas);
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'calendar' });
  await page.evaluate(d => openCalModal(d), todayStr(2));
  const vals = () => page.evaluate(() => [...document.querySelectorAll('#volOptions option')].map(o => o.value));
  await expect.poll(vals).toContain('250ml 사각보틀');
  const v = await vals();
  expect(v).toEqual(expect.arrayContaining(['500ml', '1L', '2L', '캔']));
  expect(v).not.toContain('기타보틀');
  expect(app.errors).toEqual([]);
});

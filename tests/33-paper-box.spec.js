// v7.19.0 종이박스 재고: 500ml·1L·2L·캔 235ml·캔 330ml·아이스박스 1~4번, 냉장 '출고' 때 고른 박스를 차감, 기록 취소하면 되돌림
const { test, expect, todayStr } = require('./harness');

const ok = r => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
const stock = gas => Object.fromEntries(gas.get({ action: 'inventory' }).paper.items.map(i => [i.key, i.stock]));
const open_ = (gas, key, qty) => ok(gas.post({ action: 'paperEntry', payload: { key, kind: '기초재고', qty } }));
const LOT = { product: '콜드브루 블렌드', vol: '1L', mfgDate: todayStr(-1), expDate: todayStr(59), location: '가용', perBox: 12 };
const out = (gas, p) => ok(gas.post({ action: 'coldOutbound', payload: Object.assign({ type: '출고', pcs: 0 }, LOT, p) }));
const seedCan = gas => ok(gas.post({ action: 'coldInboundBatch', payload: { product: '빈브 캔', mfgDate: todayStr(-1), expDate: todayStr(59), lines: [{ vol: '캔', perBox: 24, boxes: 20, pcs: 0, location: '가용' }] } }));

test('서버: 출고한 박스 수만큼 빠지고, 샘플·폐기·낱개는 안 빠지며, 출고 취소하면 한 번만 되돌린다', async ({ gas }) => {
  const r0 = out(gas, { boxes: 1 });                                   // 재고를 넣기 전: 빼지 않음
  expect(r0.result.paper.changes).toEqual([]);
  expect(r0.result.paper.skipped[0].why).toBe('notStarted');
  open_(gas, 'p1000', 100);
  expect(gas.post({ action: 'paperEntry', payload: { key: 'p1000', kind: '기초재고', qty: 5 } }).error).toContain('이미 재고 기록');
  const r = out(gas, { boxes: 3, pcs: 5, customer: '카페A' });
  expect(r.result.paper.changes).toEqual([{ key: 'p1000', name: '종이박스 1L', qty: -3, left: 97 }]);
  out(gas, { type: '샘플', boxes: 1 });
  out(gas, { type: '폐기', boxes: 1 });
  out(gas, { boxes: 0, pcs: 2 });
  expect(stock(gas).p1000).toBe(97);
  ok(gas.post({ action: 'coldDeleteTx', id: r0.result.id }));           // 안 뺐던 출고는 되돌릴 것도 없음
  expect(stock(gas).p1000).toBe(97);
  ok(gas.post({ action: 'coldDeleteTx', id: r.result.id }));
  expect(stock(gas).p1000).toBe(100);
  expect(gas.get({ action: 'cold' }).paper.items.find(i => i.key === 'p1000').stock).toBe(100);
});

test('서버: 같은 요청이 두 번 와도 한 번만 빠지고, 다중 출고는 줄마다 빠지며 한 줄만 취소할 수 있다', async ({ gas }) => {
  open_(gas, 'p1000', 100); open_(gas, 'p500', 50);
  const body = { action: 'coldOutboundBatch', requestId: 'same-1', payload: { type: '출고', items: [
    Object.assign({}, LOT, { boxes: 2, pcs: 0 }), Object.assign({}, LOT, { product: '디카페인', vol: '500ml', perBox: 24, boxes: 4, pcs: 0 })] } };
  const r = ok(gas.post(body)); ok(gas.post(body));
  expect([stock(gas).p1000, stock(gas).p500]).toEqual([98, 46]);
  ok(gas.post({ action: 'coldDeleteTx', id: r.result.ids[1] }));
  expect([stock(gas).p1000, stock(gas).p500]).toEqual([98, 50]);
});

test('서버: 캔은 고른 크기에서 빠지고, 다음에는 그 제품이 마지막에 쓴 크기를 쓴다', async ({ gas }) => {
  seedCan(gas); open_(gas, 'can235', 40); open_(gas, 'can330', 40);
  const can = { product: '빈브 캔', vol: '캔', perBox: 24, boxes: 2 };
  expect(out(gas, can).result.paper.skipped[0].why).toBe('kind');        // 크기를 모르면 빼지 않음
  out(gas, Object.assign({ box: 'can330' }, can));
  out(gas, can);
  expect([stock(gas).can235, stock(gas).can330]).toEqual([40, 36]);
  out(gas, Object.assign({}, can, { product: '라떼 235ml' }));
  expect(stock(gas).can235).toBe(38);
});

test('서버: 고른 박스를 적은 장수만큼 빼고, 박스 안 씀이면 빼지 않는다', async ({ gas }) => {
  open_(gas, 'ice2', 30); open_(gas, 'p1000', 100);
  const r = out(gas, { boxes: 3, box: 'ice2', boxCount: 1 });
  out(gas, { boxes: 0, pcs: 4, box: 'ice2', boxCount: 1 });            // 낱개만 담아도 고른 박스는 빠짐
  out(gas, { boxes: 2, box: 'none' });
  expect([stock(gas).ice2, stock(gas).p1000]).toEqual([28, 100]);
  ok(gas.post({ action: 'coldDeleteTx', id: r.result.id }));
  expect(stock(gas).ice2).toBe(29);
});

test('서버: 불량·실사 조정·안전재고', async ({ gas }) => {
  ok(gas.post({ action: 'paperEntry', payload: { key: 'p2000', kind: '입고', qty: 200, supplier: '박스공급사' } }));
  expect(gas.post({ action: 'paperEntry', payload: { key: 'p2000', kind: '불량', qty: 3 } }).error).toContain('불량 사유');
  ok(gas.post({ action: 'paperEntry', payload: { key: 'p2000', kind: '불량', qty: 3, reason: '기타' } }));
  expect(stock(gas).p2000).toBe(197);
  ok(gas.post({ action: 'paperAdjust', payload: { key: 'p2000', actual: 190, reason: '월말 실사' } }));
  ok(gas.post({ action: 'paperSaveSetting', payload: { key: 'p2000', safety: 50 } }));
  const it = gas.get({ action: 'inventory' }).paper.items.find(i => i.key === 'p2000');
  expect([it.stock, it.safety, it.supplier, it.badMonth]).toEqual([190, 50, '박스공급사', 3]);
});

test('재고 > 박스: 탭 순서, 카드 9개, 기초 재고 등록, 안전재고, 목록 보기', async ({ page, app }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('paper'); });
  await expect(page.locator('.inv-subtab')).toHaveText(['보틀', '원두', '박스', '장비 · 부품']);
  await expect(page.locator('#pbList .inv-card')).toHaveCount(9);
  await expect(page.locator('#bottleArea')).toBeHidden();
  await page.selectOption('#pb_key', 'can235');
  await page.click('[data-pb-kind="기초재고"]');
  await page.fill('#pb_qty', '80');
  await page.click('#pbSaveBtn');
  const card = page.locator('#pbList [data-pb-key="can235"]');
  await expect(card).toContainText('80');
  await card.click();
  await page.fill('#pb_set_safety', '100');
  await page.click('#pbSetSaveBtn');
  await expect(card).toContainText('발주필요');
  await page.click('#pbViewT');
  await expect(page.locator('#pbList tbody tr')).toHaveCount(9);
  await expect(page.locator('#pbHistTbody tr')).toHaveCount(1);
});

test('냉장 출고 화면: 박스 종류와 장수를 고르면 그 박스가 빠지고, 캔은 골라야 저장된다 (단일 · 다중)', async ({ page, app }) => {
  seedCan(app.gas); open_(app.gas, 'can235', 40); open_(app.gas, 'can330', 40); open_(app.gas, 'p1000', 100); open_(app.gas, 'ice3', 10);
  app.gas.clearCache();
  await app.open({ mode: 'cold' });
  await page.evaluate(() => switchMode('cold'));
  await page.waitForFunction(() => coldUnifiedLots.length === 3);
  const openOut = v => page.evaluate(vol => openColdOutModal(coldUnifiedLots.findIndex(l => l.vol === vol), '출고'), v);
  const pick = page.locator('#co_paper [data-box-pick]'), cnt = page.locator('#co_paper [data-box-count]');
  await openOut('1L');
  await expect(pick).toHaveValue('p1000');
  await page.fill('#co_boxes', '3');
  await expect(cnt).toHaveValue('3');
  await expect(page.locator('#co_paper')).toContainText('97장');
  await page.click('#coldOutModalBackdrop [data-type="샘플"]');
  await expect(page.locator('#co_paper')).toBeHidden();
  await page.click('#coldOutModalBackdrop [data-type="출고"]');
  // 아이스박스로 바꾸고 장수도 직접 고침
  await page.fill('#co_boxes', '3');
  await pick.selectOption('ice3');
  await cnt.fill('1');
  await page.click('#co_saveBtn');
  await expect(page.locator('#toast')).toContainText('아이스박스 3번 −1장');
  expect([stock(app.gas).ice3, stock(app.gas).p1000]).toEqual([9, 100]);

  await openOut('캔');
  await page.fill('#co_boxes', '2');
  await page.click('#co_saveBtn');
  expect(app.dialogs.pop().message).toContain('포장 박스를 골라');
  expect(app.postsOf('coldOutbound')).toHaveLength(1);
  await pick.selectOption('can330');
  await page.click('#co_saveBtn');
  await expect(page.locator('#toast')).toContainText('종이박스 캔 330ml −2장');
  expect(stock(app.gas).can330).toBe(38);

  // 다중 출고: 줄마다 박스를 고르고, 캔은 지난번 크기가 미리 골라져 있음
  await page.evaluate(() => { coldUnifiedLots.forEach(l => { if (l.vol !== '500ml') selectedColdLotKeys.add(l.key); }); openColdMultiOutModal(); });
  const picks = page.locator('#cmo_itemsList [data-box-pick]');
  expect((await picks.evaluateAll(els => els.map(e => e.value))).sort()).toEqual(['can330', 'p1000']);
  await page.locator('[data-cmo-boxes="0"]').fill('1');
  await page.locator('[data-cmo-boxes="1"]').fill('1');
  const i1 = await picks.evaluateAll(els => els.findIndex(e => e.value === 'p1000'));
  await picks.nth(i1).selectOption('ice3');
  await page.click('#cmo_saveBtn');
  await expect(page.locator('#toast')).toContainText('일괄 출고 완료');
  expect([stock(app.gas).can330, stock(app.gas).p1000, stock(app.gas).ice3]).toEqual([37, 100, 8]);
});

test('냉장 출고 화면: 종이박스 재고를 넣기 전이라도 캔은 한 번 고르면 다음부터 미리 골라지고, 재고 있는 캔 박스가 하나뿐이면 그것을 고른다', async ({ page, app }) => {
  seedCan(app.gas);
  app.gas.clearCache();
  await app.open({ mode: 'cold' });
  await page.evaluate(() => switchMode('cold'));
  await page.waitForFunction(() => coldUnifiedLots.length === 3);
  const openCan = () => page.evaluate(() => openColdOutModal(coldUnifiedLots.findIndex(l => l.vol === '캔'), '출고'));
  const pick = page.locator('#co_paper [data-box-pick]');
  await openCan();
  await expect(pick).toHaveValue('');
  await pick.selectOption('can235');
  await page.fill('#co_boxes', '1');
  await page.click('#co_saveBtn');
  await expect(page.locator('#coldOutModalBackdrop')).not.toHaveClass(/open/);
  await openCan();
  await expect(pick).toHaveValue('can235');
  await page.evaluate(() => { closeColdOutModal(); localStorage.removeItem('bhaven_can_box_v1'); });
  open_(app.gas, 'can330', 40);
  app.gas.clearCache();
  await page.evaluate(() => fetchCold(true));
  await page.waitForFunction(() => coldData.paper.items.some(i => i.key === 'can330' && i.started));
  await openCan();
  await expect(pick).toHaveValue('can330');
});

test('서버: 추가 박스도 종류별로 빠지고, 출고 취소하면 모두 되돌리며, 캔의 지난번 크기는 기본 박스만 기억한다', async ({ gas }) => {
  seedCan(gas); open_(gas, 'p1000', 100); open_(gas, 'p500', 50); open_(gas, 'can235', 40); open_(gas, 'can330', 40);
  const r = out(gas, { boxes: 3, pcs: 5, box: 'p1000', boxCount: 3, extraBoxes: [{ box: 'p500', boxCount: 1 }, { box: 'p1000', boxCount: 1 }] });
  expect(r.result.paper.changes.map(c => [c.key, c.qty, c.left])).toEqual([['p1000', -4, 96], ['p500', -1, 49]]);
  ok(gas.post({ action: 'coldDeleteTx', id: r.result.id }));
  expect([stock(gas).p1000, stock(gas).p500]).toEqual([100, 50]);
  out(gas, { boxes: 0, pcs: 5, box: 'none', extraBoxes: [{ box: 'p500', boxCount: 1 }] });   // 기본은 안 쓰고 추가 박스만
  expect([stock(gas).p1000, stock(gas).p500]).toEqual([100, 49]);
  out(gas, { product: '빈브 캔', vol: '캔', perBox: 24, boxes: 1, pcs: 6, box: 'can330', boxCount: 1, extraBoxes: [{ box: 'can235', boxCount: 1 }] });
  expect([stock(gas).can330, stock(gas).can235]).toEqual([39, 39]);
  expect(gas.get({ action: 'cold' }).paper.lastCan['빈브 캔']).toBe('can330');
});

test('냉장 출고 화면: 박스 추가로 남은 낱개를 작은 박스에 담으면 두 박스가 모두 빠진다 (단일 · 다중)', async ({ page, app }) => {
  open_(app.gas, 'p1000', 100); open_(app.gas, 'p500', 50); open_(app.gas, 'ice1', 20);
  app.gas.clearCache();
  await app.open({ mode: 'cold' });
  await page.evaluate(() => switchMode('cold'));
  await page.waitForFunction(() => coldUnifiedLots.length === 2);
  await page.evaluate(() => openColdOutModal(coldUnifiedLots.findIndex(l => l.vol === '1L'), '출고'));
  await page.fill('#co_boxes', '3');
  await page.fill('#co_pcs', '5');
  await page.click('#co_paper [data-box-add]');
  const extra = page.locator('#co_paper [data-box-row="0"]');
  await expect(extra.locator('[data-box-count]')).toHaveValue('1');
  await page.click('#co_saveBtn');                                     // 추가 박스를 안 고르면 저장하지 않음
  expect(app.dialogs.pop().message).toContain('포장 박스를 골라');
  expect(app.postsOf('coldOutbound')).toHaveLength(0);
  await extra.locator('[data-box-pick]').selectOption('p1000');        // 같은 박스면 남는 재고를 합쳐 보여 줌
  await expect(extra).toContainText('남는 재고 96장');
  await extra.locator('[data-box-pick]').selectOption('p500');
  await expect(extra).toContainText('남는 재고 49장');
  await page.click('#co_paper [data-box-add]');
  await page.locator('#co_paper [data-box-row="1"] [data-box-del]').click();
  await expect(page.locator('#co_paper [data-box-row]')).toHaveCount(2);
  await page.click('#co_saveBtn');
  await expect(page.locator('#toast')).toContainText('종이박스 500ml −1장');
  expect([stock(app.gas).p1000, stock(app.gas).p500]).toEqual([97, 49]);

  await page.evaluate(() => { coldUnifiedLots.forEach(l => selectedColdLotKeys.add(l.key)); openColdMultiOutModal(); });
  for (const i of [0, 1]) await page.locator(`[data-cmo-boxes="${i}"]`).fill('1');
  await page.click('#cmo_paper_1 [data-box-add]');
  await page.locator('#cmo_paper_1 [data-box-row="0"] [data-box-pick]').selectOption('ice1');
  await expect(page.locator('#cmo_paper_0 [data-box-row]')).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });              // 휴대폰에서 박스 칸이 밖으로 넘치지 않음
  expect(await page.locator('#cmo_itemsList .paper-line').evaluateAll(ls => ls.filter(l => l.scrollWidth > l.clientWidth).length)).toBe(0);
  await page.click('#cmo_saveBtn');
  await expect(page.locator('#toast')).toContainText('일괄 출고 완료');
  expect([stock(app.gas).p1000, stock(app.gas).p500, stock(app.gas).ice1]).toEqual([96, 48, 19]);
});

test('서버: 박스 종류를 직접 추가하면 입고 · 출고 · 취소가 되고, 기록이 없을 때만 삭제된다', async ({ gas }) => {
  const add = p => gas.post({ action: 'paperAddKind', payload: p });
  const a = ok(add({ group: 'paper', name: '소형 박스', qty: 50, safety: 10, supplier: '박스공급사' })).result;
  const b = ok(add({ group: 'ice', name: '아이스박스 5번' })).result;
  expect([a.key, b.key]).toEqual(['xp1', 'xi2']);
  expect(add({ name: '소형박스' }).error).toContain('같은 이름');
  expect(add({ name: ' 종이박스  500ML' }).error).toContain('같은 이름');
  expect(add({ name: ' ' }).error).toContain('이름을 입력');
  expect(add({ name: '음수', qty: -1 }).error).toContain('0 이상');
  const inv = gas.get({ action: 'inventory' }).paper;
  expect(inv.items).toHaveLength(11);
  expect(inv.items.find(i => i.key === 'xp1')).toMatchObject({ name: '소형 박스', stock: 50, started: true, safety: 10, supplier: '박스공급사', own: true, used: true });
  expect(inv.items.map(i => i.key).slice(4, 7)).toEqual(['can330', 'xp1', 'ice1']);      // 종이박스 뒤, 아이스박스 앞
  open_(gas, 'p1000', 100);
  const r = out(gas, { boxes: 2, pcs: 3, extraBoxes: [{ box: 'xp1', boxCount: 1 }, { box: 'xp99', boxCount: 1 }] });
  expect([stock(gas).p1000, stock(gas).xp1]).toEqual([98, 49]);                          // 없는 종류가 섞여도 나머지는 빠짐
  expect(r.result.paper.error).toBeUndefined();
  ok(gas.post({ action: 'paperSaveSetting', payload: { key: 'xp1', name: '합포장 박스', safety: 20 } }));
  expect(gas.get({ action: 'cold' }).paper.items.find(i => i.key === 'xp1')).toMatchObject({ name: '합포장 박스', stock: 49 });
  ok(gas.post({ action: 'paperSaveSetting', payload: { key: 'p500', name: '바꾼 이름', safety: 5 } }));
  expect(gas.get({ action: 'inventory' }).paper.items.find(i => i.key === 'p500').name).toBe('종이박스 500ml');
  ok(gas.post({ action: 'coldDeleteTx', id: r.result.id }));
  expect([stock(gas).p1000, stock(gas).xp1]).toEqual([100, 50]);
  const del = key => gas.post({ action: 'paperDeleteKind', payload: { key } });
  expect(del('xp1').error).toContain('기록이 있어');
  expect(del('ice1').error).toContain('처음부터');
  ok(del('xi2'));
  const last = gas.get({ action: 'inventory' }).paper;
  expect(last.items.some(i => i.key === 'xi2')).toBe(false);
  expect(last.items.find(i => i.key === 'p500').safety).toBe(5);
});

test('재고 > 박스: 종류를 추가하면 카드 · 입고 목록에 나오고, 냉장 출고에서 골라 뺄 수 있다', async ({ page, app }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('paper'); });
  await page.selectOption('#pb_key', 'p500');
  await page.click('#pbAddBtn');
  await expect(page.locator('#pbEntryPanel')).toBeHidden();
  await page.evaluate(() => focusInvForm());                               // '+ 박스 입고'를 누르면 입고 칸으로 돌아감
  await expect(page.locator('#pbEntryPanel')).toBeVisible();
  await expect(page.locator('#pbSetPanel')).toBeHidden();
  await page.click('#pbAddBtn');
  await page.click('#pbNewSaveBtn');
  await expect(page.locator('#toast')).toContainText('이름을 입력');
  await page.fill('#pb_new_name', '소형 <b>박스</b>');
  await page.fill('#pb_new_qty', '50');
  await page.click('#pbNewSaveBtn');
  const card = page.locator('#pbList [data-pb-key="xp1"]');
  await expect(card).toContainText('소형 <b>박스</b>');
  await expect(card).toContainText('50');
  await expect(page.locator('#pbSetPanel')).toBeHidden();
  await expect(page.locator('#pb_key')).toHaveValue('p500');               // 고르던 종류는 그대로
  await expect(page.locator('#pb_key option')).toHaveCount(11);
  await page.click('#pbAddBtn');
  await page.click('[data-pb-group="ice"]');
  await page.fill('#pb_new_name', '아이스박스 5번');
  await page.click('#pbNewSaveBtn');
  await expect(page.locator('#pbList .pb-grp')).toHaveText(['종이박스', '아이스박스']);
  await card.click();
  await expect(page.locator('#pbDelBtn')).toHaveCount(0);                  // 기록이 있으면 삭제 단추 없음
  await page.fill('#pb_set_name', '소형 박스');
  await page.click('#pbSetSaveBtn');
  await expect(card).toContainText('소형 박스');
  await page.locator('#pbList [data-pb-key="xi2"]').click();
  await page.click('#pbDelBtn');
  await expect(page.locator('#pbList .inv-card')).toHaveCount(10);

  await page.evaluate(() => switchMode('cold'));
  await page.waitForFunction(() => coldUnifiedLots.length === 2 && coldPaper().items.some(i => i.key === 'xp1'));
  await page.evaluate(() => openColdOutModal(coldUnifiedLots.findIndex(l => l.vol === '1L'), '출고'));
  await page.fill('#co_boxes', '2');
  await page.locator('#co_paper [data-box-pick]').selectOption({ label: '소형 박스 (50장)' });
  await page.click('#co_saveBtn');
  await expect(page.locator('#toast')).toContainText('소형 박스 −2장');
  expect(stock(app.gas).xp1).toBe(48);
});

test('재고 > 박스: 예전 서버(v4.21.2 이하)에 연결되면 종류 추가 단추가 없다', async ({ page, app }) => {
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('paper'); });
  await expect(page.locator('#pbAddBtn')).toBeVisible();
  await page.evaluate(() => { paperState.canAdd = false; renderPaperView(); });
  await expect(page.locator('#pbAddBtn')).toBeHidden();
});

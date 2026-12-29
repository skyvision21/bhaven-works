// v7.32.0 · 서버 v4.24.0: 일반창고 투입 완료를 연달아 눌러도 묶어서 한 번에 저장
const vm = require('vm');
const { test, expect, todayStr } = require('./harness');

const ok = r => { expect(r.ok, JSON.stringify(r)).toBe(true); return r; };
const t = todayStr(0);
const SLOTS = {
  large1: { bean: '콜드브루 블렌드 25kg', vol: '1L', qty: '240' },
  large2: { bean: '콜드브루 블렌드 20kg', vol: '1L', qty: '240' },
  large3: { bean: '디카페인 14kg', vol: '500ml', qty: '480' },
  large4: { bean: '디카페인 10kg', vol: '500ml', qty: '480' }
};
const KEYS = ['bean_대1', 'bean_대2', 'bean_대3', 'bean_대4'];
const seedDay = gas => {
  ok(gas.post({ action: 'saveDaySchedule', payload: { date: t, summary: 's', notice: '', slots: SLOTS, bottles: { b500: 480, b1000: 240 } } }));
  [['콜드브루 블렌드', 30, '2026-12-01'], ['콜드브루 블렌드', 40, '2026-12-05'], ['디카페인', 20, '2026-12-02']]
    .forEach(([product, kg, roastDate]) => ok(gas.post({ action: 'beanInbound', payload: { product, kg, roastDate } })));
  ok(gas.post({ action: 'bottleInbound', payload: { key: 'b500', boxes: 0, loose: 1000 } }));
};
/* 장부에서 번호 · 시각을 뺀 내용 */
const ledger = (gas, name) => gas.sheet(name).rows.slice(1).filter(r => r && r[0]).map(r => r.slice(2).map(v => /^B[A-Z]{2}[-_]?\d/.test(String(v)) ? 'ID' : v));
const serverDone = gas => gas.get({ action: 'warehouse', date: t }).todayInput.doneList.slice().sort();
const stock = (gas, p) => gas.get({ action: 'inventory' }).bean.products.find(x => x.product === p).stockKg;
const openWh = async (page, app) => {
  await app.open({ mode: 'warehouse' });
  await page.waitForFunction(() => warehouseData && warehouseData.todayInput.found);
};
const settled = page => page.waitForFunction(() => pendingToggleOps === 0, null, { timeout: 20000 });
const posts = app => app.postsOf('toggleWarehouseBatch');

test('서버: 한 번에 보낸 결과가 하나씩 보낸 것과 같다 (로스팅 빠른 묶음 · 부족분 · 보틀과 캡 · 취소)', async ({ gas }) => {
  const { createGas } = require('./gas-fake');
  const path = require('path');
  const one = createGas(path.join(__dirname, '..', 'server', 'Code.gs'));
  one.post({ action: 'coldSaveCoffee', payload: { name: '콜드브루 블렌드', shelfDays: 60, box500: 24, box1000: 12, box2000: 6, boxCan: 24, defaultLocation: '가용', memo: '' } });
  one.post({ action: 'coldSaveCoffee', payload: { name: '디카페인', shelfDays: 60, box500: 24, box1000: 12, box2000: 6, boxCan: 24, defaultLocation: '가용', memo: '' } });
  seedDay(gas); seedDay(one);
  const run = items => {
    const b = ok(gas.post({ action: 'toggleWarehouseBatch', extractDate: t, items }));
    items.forEach(it => ok(one.post({ action: 'toggleWarehouseDone', extractDate: t, ...it })));
    ['원두_입출고', '보틀_입출고'].forEach(n => expect(ledger(gas, n)).toEqual(ledger(one, n)));
    expect(serverDone(gas)).toEqual(serverDone(one));
    return b;
  };
  const r = run(KEYS.concat('b500').map(itemKey => ({ itemKey, done: true })));
  expect(r.results.map(x => x.itemKey)).toEqual(KEYS.concat('b500'));
  expect(r.results[1].bean.changes[0].lots.map(l => l.kg)).toEqual([5, 15]);   // 앞 건이 쓰고 남은 5kg부터
  expect(r.results[3].bean.changes[0].shortKg).toBe(4);
  expect(stock(gas, '콜드브루 블렌드')).toBe(25);
  // 같은 요청이 다시 와도 두 번 빼지 않음
  run(KEYS.map(itemKey => ({ itemKey, done: true })));
  expect(stock(gas, '콜드브루 블렌드')).toBe(25);
  run([{ itemKey: 'bean_대1', done: false }, { itemKey: 'bean_대4', done: false }, { itemKey: 'b500', done: false }]);
  expect(stock(gas, '콜드브루 블렌드')).toBe(50);
  expect(stock(gas, '디카페인')).toBe(6);
});

test('서버: 잘못된 항목이 섞이면 아무것도 저장하지 않는다', async ({ gas }) => {
  seedDay(gas);
  const before = ledger(gas, '원두_입출고');
  for (const items of [[], [{ itemKey: 'bean_대1', done: true }, { itemKey: 'a,b', done: true }], [{ itemKey: 'bean_대1' }]]) {
    expect(gas.post({ action: 'toggleWarehouseBatch', extractDate: t, items }).ok).toBe(false);
  }
  expect(serverDone(gas)).toEqual([]);
  expect(ledger(gas, '원두_입출고')).toEqual(before);
});

test('연달아 누르면 화면은 바로 완료, 저장 요청은 두 번이면 끝난다', async ({ page, app, gas, net }) => {
  seedDay(gas);
  await openWh(page, app);
  net.delayMs = 700;
  const rows = page.locator('#wh_beanSummaryList .bean-sum-row');
  await expect(rows).toHaveCount(2);
  await rows.nth(0).click();
  await rows.nth(1).click();
  await page.evaluate(() => { handleToggleWarehouse('b500'); handleToggleWarehouse('b1000'); });
  await expect(page.locator('#wh_beanSummaryList .all-done')).toHaveCount(2);
  await settled(page);
  expect(posts(app).map(p => p.body.items.map(i => i.itemKey))).toEqual([['bean_대1', 'bean_대2'], ['bean_대3', 'bean_대4', 'b500', 'b1000']]);
  expect(app.postsOf('toggleWarehouseDone')).toHaveLength(0);
  expect(serverDone(gas)).toEqual(KEYS.concat('b1000', 'b500').sort());
  expect(stock(gas, '콜드브루 블렌드')).toBe(25);
  // 알림은 제품마다 한 줄, 여러 번 누른 묶음에는 '취소' 단추가 없음
  await expect(page.locator('#beanToast .bt-msg')).toContainText('디카페인 −24kg · 남은 -4kg');
  await expect(page.locator('#beanToast .bt-undo')).toHaveCount(0);
  await expect(page.locator('#wh_beanSummaryList')).toContainText('남은 25kg');
});

test('한 번만 누르면 알림의 취소로 되돌리고, 기다리는 중 다시 누르면 마지막 상태로 저장된다', async ({ page, app, gas, net }) => {
  seedDay(gas);
  await openWh(page, app);
  await page.evaluate(k => handleToggleWarehouseKeys(k), ['bean_대1', 'bean_대2']);
  await settled(page);
  await expect(page.locator('#beanToast .bt-msg')).toContainText('콜드브루 블렌드 −45kg · 남은 25kg');
  await page.locator('#beanToast .bt-undo').click();
  await settled(page);
  expect(serverDone(gas)).toEqual([]);
  expect(stock(gas, '콜드브루 블렌드')).toBe(70);
  net.delayMs = 300;
  await page.evaluate(() => { ['bean_대1', 'bean_대3', 'bean_대4', 'bean_대3', 'bean_대1'].forEach(k => handleToggleWarehouse(k)); });
  await settled(page);
  expect(serverDone(gas)).toEqual(['bean_대4']);
  expect(await page.evaluate(() => warehouseData.todayInput.doneList)).toEqual(['bean_대4']);
  expect(stock(gas, '콜드브루 블렌드')).toBe(70);
});

test('뒤 묶음 저장이 실패하면 저장된 앞 묶음은 두고 나머지만 되돌린다', async ({ page, app, gas, net }) => {
  seedDay(gas);
  await openWh(page, app);
  net.delayMs = 500;
  net.failNth.toggleWarehouseBatch = 2;
  await page.evaluate(() => handleToggleWarehouse('bean_대1'));
  await expect.poll(() => posts(app).length).toBe(1);
  await page.evaluate(() => { handleToggleWarehouse('bean_대2'); handleToggleWarehouse('bean_대3'); });
  await settled(page);
  expect(await page.evaluate(() => warehouseData.todayInput.doneList)).toEqual(['bean_대1']);
  expect(serverDone(gas)).toEqual(['bean_대1']);
  await expect(page.locator('#toast')).toContainText('저장 실패');
});

test('서버가 예전 버전이면 하나씩 보내서 저장한다', async ({ page, app, gas }) => {
  seedDay(gas);
  vm.runInContext('delete WRITE_HANDLERS_.toggleWarehouseBatch', gas.ctx);
  await openWh(page, app);
  await page.evaluate(k => handleToggleWarehouseKeys(k), KEYS);
  await settled(page);
  expect(posts(app)).toHaveLength(1);
  expect(app.postsOf('toggleWarehouseDone')).toHaveLength(4);
  expect(serverDone(gas)).toEqual(KEYS);
  await page.evaluate(() => handleToggleWarehouse('bean_대1'));
  await settled(page);
  expect(posts(app)).toHaveLength(1);
  expect(serverDone(gas)).toEqual(KEYS.slice(1));
});

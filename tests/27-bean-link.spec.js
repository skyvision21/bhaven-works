// v7.13.0 제품 → 쓰는 원두 연결: 같은 제품이라도 주입용기(500ml·1L)마다 다른 원두를 쓸 수 있다
const { test, expect, todayStr } = require('./harness');

const ok = r => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
const coffee = (name, ct, bean) => ({ name, containerType: ct, box500: 20, box1000: 12, box2000: 6, shelfDays: 90, defaultLocation: '가용', memo: `[용기:${ct}] [캔입수:24]`, bean });
const stockOf = (gas, product) => {
  gas.clearCache();
  const p = gas.get({ action: 'inventory' }).bean.products.find(x => x.product === product);
  return p ? p.stockKg : null;
};
const plannedOf = (gas, product) => {
  gas.clearCache();
  const p = gas.get({ action: 'inventory' }).bean.products.find(x => x.product === product);
  return p ? p.plannedKg : null;
};

/* 빈브 디카: 500ml → 디카 강배전, 1L → 디카 약배전 / 빈브 블랙: 500ml·1L 같은 원두(비움) */
function seed(gas) {
  ok(gas.post({ action: 'coldSaveCoffee', payload: coffee('[500ml] 빈브 디카', '500ml', '디카 강배전') }));
  ok(gas.post({ action: 'coldSaveCoffee', payload: coffee('[1L] 빈브 디카', '1L', '디카 약배전') }));
  ok(gas.post({ action: 'coldSaveCoffee', payload: coffee('[500ml] 빈브 블랙', '500ml', '') }));
  ok(gas.post({ action: 'coldSaveCoffee', payload: coffee('[1L] 빈브 블랙', '1L', '') }));
  const t = todayStr(0);
  ok(gas.post({ action: 'saveDaySchedule', payload: {
    date: t, summary: '',
    slots: {
      large1: { bean: '빈브 디카 10kg', vol: '500ml', qty: '80' },
      large2: { bean: '빈브 디카 12kg', vol: '1L', qty: '48' },
      large3: { bean: '빈브 블랙 5kg', vol: '500ml', qty: '40' },
      large4: { bean: '빈브 블랙 6kg', vol: '1L', qty: '24' }
    },
    notice: ''
  } }));
  ok(gas.post({ action: 'beanInbound', payload: { product: '디카 강배전', kg: 20, roastDate: '2026-12-01', inDate: '2026-12-02' } }));
  ok(gas.post({ action: 'beanInbound', payload: { product: '디카 약배전', kg: 30, roastDate: '2026-12-01', inDate: '2026-12-02' } }));
  ok(gas.post({ action: 'beanInbound', payload: { product: '빈브 블랙', kg: 40, roastDate: '2026-12-01', inDate: '2026-12-02' } }));
  gas.clearCache();
}

test('서버: 원두 목록은 쓰는 원두 이름, 7일 소요량과 투입 완료 차감이 용기별 원두로 나뉜다', async ({ gas }) => {
  seed(gas);
  const st = gas.get({ action: 'inventory' }).bean;
  expect(st.registered).toEqual(expect.arrayContaining(['디카 강배전', '디카 약배전', '빈브 블랙']));
  expect(st.registered).not.toContain('빈브 디카');
  expect(plannedOf(gas, '디카 강배전')).toBe(10);
  expect(plannedOf(gas, '디카 약배전')).toBe(12);
  expect(plannedOf(gas, '빈브 블랙')).toBe(11);              // 같은 원두는 합쳐짐
  expect(gas.post({ action: 'beanInbound', payload: { product: '빈브 디카', kg: 5 } }).error).toContain('등록된 원두만');

  const t = todayStr(0);
  const r1 = ok(gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'bean_대1', done: true }));
  expect(r1.bean.changes[0].product).toBe('디카 강배전');
  ok(gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'bean_대2', done: true }));
  ok(gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'bean_대4', done: true }));
  expect(stockOf(gas, '디카 강배전')).toBe(10);
  expect(stockOf(gas, '디카 약배전')).toBe(18);
  expect(stockOf(gas, '빈브 블랙')).toBe(34);
  ok(gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'bean_대2', done: false }));
  expect(stockOf(gas, '디카 약배전')).toBe(30);

  // 시트에 '쓰는 원두' 열, 예전 앱처럼 bean 없이 저장하면 연결은 그대로
  const sh = gas.sheet('냉장_커피마스터');
  expect(sh.rows[0][7]).toBe('쓰는 원두');
  const p = coffee('[1L] 빈브 디카', '1L'); delete p.bean;
  ok(gas.post({ action: 'coldSaveCoffee', payload: p }));
  expect(gas.sheet('냉장_커피마스터').rows.find(r => r && r[0] === '[1L] 빈브 디카')[7]).toBe('디카 약배전');
});

test('일반창고는 원두별로 묶고, 칸의 제품+용량에 맞는 원두에서 뺀다 (서버의 쓰는 원두 열)', async ({ page, app }) => {
  seed(app.gas);
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'warehouse' });
  await page.evaluate(() => switchMode('warehouse'));
  const rowA = page.locator('#wh_beanSummaryList .bean-sum-row', { hasText: '디카 강배전' });
  const rowB = page.locator('#wh_beanSummaryList .bean-sum-row', { hasText: '디카 약배전' });
  await expect(rowA.locator('.wh-bean-line')).toContainText('재고 20kg 있음');
  await expect(rowB.locator('.wh-bean-line')).toContainText('재고 30kg 있음');
  await expect(page.locator('#wh_beanSummaryList .bean-sum-row', { hasText: '빈브 블랙' })).toContainText('11kg');
  await rowB.click();
  await expect(page.locator('#beanToast')).toContainText('남은 18kg');

  expect(app.errors).toEqual([]);
});

test('v7.13.1 원두 이름 = 제품 이름: 빈브디카500 · 빈브디카1처럼 제품을 나눠 등록하면 입고 목록도 같고, 저장하면 예전 쓰는 원두 값은 지워진다', async ({ page, app }) => {
  const g = app.gas;
  ok(g.post({ action: 'coldSaveCoffee', payload: coffee('[500ml] 빈브디카500', '500ml', '') }));
  ok(g.post({ action: 'coldSaveCoffee', payload: coffee('[1L] 빈브디카1', '1L', '') }));
  ok(g.post({ action: 'coldSaveCoffee', payload: coffee('[1L] 빈브 라떼', '1L', '옛 원두 이름') }));   // v7.13.0 때 적어 둔 값
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'cold' });
  await page.evaluate(() => openColdMasterModal('coffee'));
  await expect(page.locator('#cm_bean')).toHaveCount(0);                  // 쓰는 원두 칸 없음
  await page.evaluate(() => editColdCoffee((coldData.coffees.find(c => c.name === '[1L] 빈브 라떼') || {}).rowIndex));
  await page.click('#cm_saveCoffeeBtn');
  await expect.poll(() => (g.sheet('냉장_커피마스터').rows.find(r => r && r[0] === '[1L] 빈브 라떼') || [])[7]).toBe('');
  g.clearCache();
  const reg = g.get({ action: 'inventory' }).bean.registered;
  expect(reg).toEqual(expect.arrayContaining(['빈브디카500', '빈브디카1', '빈브 라떼']));
  expect(reg).not.toContain('옛 원두 이름');
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('bean'); });
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('#bn_product option')].map(o => o.value))).toEqual(expect.arrayContaining(['빈브디카500', '빈브디카1']));
  expect(app.errors).toEqual([]);
});

test('v7.14.3 실사 조정 제품 목록 = 원두 입고 목록(제품 기준)과 같은 순서, 기준에 없는데 묶음이 남은 이름은 맨 아래 따로', async ({ page, app }) => {
  const g = app.gas;
  ok(g.post({ action: 'coldSaveCoffee', payload: coffee('[500ml] 빈브디카500', '500ml', '') }));
  ok(g.post({ action: 'coldSaveCoffee', payload: coffee('[1L] 빈브디카1', '1L', '') }));
  ok(g.post({ action: 'coldSaveCoffee', payload: coffee('[1L] 빈브 라떼', '1L', '') }));
  ok(g.post({ action: 'beanInbound', payload: { product: '빈브디카1', kg: 20, roastDate: '2026-12-01', inDate: '2026-12-02' } }));
  ok(g.post({ action: 'coldSaveCoffee', payload: coffee('[1L] 옛 원두', '1L', '') }));
  ok(g.post({ action: 'beanInbound', payload: { product: '옛 원두', kg: 5, roastDate: '2026-11-01', inDate: '2026-11-02' } }));
  { const rows = g.sheet('냉장_커피마스터').rows; rows.splice(rows.findIndex(r => r && r[0] === '[1L] 옛 원두'), 1); }   // 묶음은 남았는데 제품 기준에서 지운 경우
  g.clearCache();
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('bean'); });
  const inbound = () => page.evaluate(() => [...document.querySelectorAll('#bn_product option')].map(o => o.value).filter(Boolean));
  await expect.poll(inbound).toEqual(expect.arrayContaining(['빈브디카500', '빈브디카1', '빈브 라떼']));
  await page.evaluate(() => openBeanAdjust(''));
  const adj = () => page.evaluate(() => [...document.querySelectorAll('#bn_adj_product > option')].map(o => o.textContent.replace(/ \(묶음 없음\)$/, '')));
  expect(await adj()).toEqual(await inbound());                                // 같은 목록 · 같은 순서
  await expect(page.locator('#bn_adj_product')).toHaveValue(await page.evaluate(() => beanKeyOf('빈브디카1')));   // 묶음 있는 첫 원두
  await expect(page.locator('#bn_adj_product optgroup option')).toHaveText(['옛 원두']);
  await page.selectOption('#bn_adj_product', { label: '빈브 라떼 (묶음 없음)' });
  await expect(page.locator('#beanAdjustPanel')).toContainText('남은 묶음이 없습니다');
  await expect(page.locator('#bnAdjBtn')).toBeDisabled();
  expect(app.errors).toEqual([]);
});

function seedExtra(g) {
  ok(g.post({ action: 'coldSaveCoffee', payload: coffee('[1L] 빈브디카1', '1L', '') }));
  ok(g.post({ action: 'coldSaveCoffee', payload: coffee('[1L] 옛 원두', '1L', '') }));
  ok(g.post({ action: 'beanInbound', payload: { product: '빈브디카1', kg: 20, roastDate: '2026-12-01', inDate: '2026-12-02' } }));
  ok(g.post({ action: 'beanInbound', payload: { product: '옛 원두', kg: 5, roastDate: '2026-11-01', inDate: '2026-11-02' } }));
  const rows = g.sheet('냉장_커피마스터').rows; rows.splice(rows.findIndex(r => r && r[0] === '[1L] 옛 원두'), 1);
  g.clearCache();
}
async function openExtra(page, app) {
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('bean'); });
  await expect.poll(() => page.evaluate(() => beanAdjustChoices().extra.map(p => p.product))).toEqual(['옛 원두']);
  await page.evaluate(() => openBeanAdjust(beanKeyOf('옛 원두')));
  await expect(page.locator('.bn-extra-box')).toContainText('제품 기준에 없는 이름');
}

test('v7.14.3 제품 기준에 없는 이름: 등록된 원두로 이름 바꾸면 남은 묶음이 그 원두 재고에 합쳐진다', async ({ page, app }) => {
  const g = app.gas; seedExtra(g);
  await openExtra(page, app);
  await page.selectOption('#bn_ren_to', '빈브디카1');
  await page.click('#bnRenBtn');
  await expect(page.locator('#toast')).toContainText("'옛 원두' → '빈브디카1'");
  expect(stockOf(g, '빈브디카1')).toBe(25);
  expect(g.get({ action: 'inventory' }).bean.products.some(p => p.product === '옛 원두')).toBe(false);
  await expect(page.locator('#bn_adj_product')).toHaveValue(await page.evaluate(() => beanKeyOf('빈브디카1')));
  await expect(page.locator('.bn-extra-box')).toHaveCount(0);
  await expect(page.locator('#bn_adj_product optgroup')).toHaveCount(0);
  expect(app.errors).toEqual([]);
});

test('v7.14.3 제품 기준에 없는 이름: 삭제하면 남은 묶음을 0kg으로 정리하고 목록에서 사라진다 (기록은 남음)', async ({ page, app }) => {
  const g = app.gas; seedExtra(g);
  await openExtra(page, app);
  await page.click('#bnDelBtn');
  await expect(page.locator('#toast')).toContainText("'옛 원두' 삭제");
  g.clearCache();
  expect(g.get({ action: 'inventory' }).bean.products.some(p => p.product === '옛 원두' && p.lots.length)).toBe(false);
  expect(g.sheet('원두_입출고').rows.some(r => r && r[2] === '실사조정' && r[3] === '옛 원두' && Number(r[7]) === -5)).toBe(true);
  expect(stockOf(g, '빈브디카1')).toBe(20);
  expect(app.errors).toEqual([]);
});

test('서버 v4.16.0: 등록된 이름끼리는 이름 바꾸기를 막는다', async ({ gas }) => {
  seedExtra(gas);
  ok(gas.post({ action: 'coldSaveCoffee', payload: coffee('[500ml] 빈브 블랙', '500ml', '') }));
  const r = gas.post({ action: 'beanRename', payload: { from: '빈브디카1', to: '빈브 블랙' } });
  expect(r.ok).toBe(false);
  expect(r.error).toContain('제품 기준 관리에서');
  expect(gas.post({ action: 'beanRename', payload: { from: '옛 원두', to: '없는 원두' } }).ok).toBe(false);
});

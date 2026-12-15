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

test('일반창고는 원두별로 묶고, 제품 기준 관리에서 쓰는 원두를 넣고 고친다', async ({ page, app }) => {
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

  await page.evaluate(() => openColdMasterModal('coffee'));
  await expect(page.locator('#coldCoffeeTbody')).toContainText('원두: 디카 강배전');
  expect(await page.evaluate(() => [...document.querySelectorAll('#cmBeanList option')].map(o => o.value))).toEqual(['디카 강배전', '디카 약배전']);   // 제품 이름은 목록에 없음
  await page.fill('#cm_name', '빈브 라떼');
  await page.selectOption('#cm_containerType', '1L');
  await page.fill('#cm_bean', '디카 약배전');
  await page.click('#cm_saveCoffeeBtn');
  await expect.poll(() => (app.gas.sheet('냉장_커피마스터').rows.find(r => r && r[0] === '[1L] 빈브 라떼') || [])[7]).toBe('디카 약배전');
  await expect(page.locator('#coldCoffeeTbody tr', { hasText: '빈브 라떼' })).toContainText('원두: 디카 약배전');
  expect(app.errors).toEqual([]);
});

test('서버가 예전 버전이라 쓰는 원두가 저장되지 않으면 알려 준다', async ({ page, app }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'cold' });
  await page.evaluate(() => {
    const orig = window.apiPost;   // 예전 서버 흉내: 응답의 제품 기준에 bean 값이 없음
    window.apiPost = async (b) => { const r = await orig(b); (r && r.state && r.state.coffees || []).forEach(c => delete c.bean); return r; };
    openColdMasterModal('coffee');
  });
  await page.fill('#cm_name', '빈브 디카');
  await page.selectOption('#cm_containerType', '1L');
  await page.fill('#cm_bean', '디카 약배전');
  await page.click('#cm_saveCoffeeBtn');
  await expect.poll(() => app.dialogs.filter(d => /쓰는 원두'가 저장되지 않았습니다/.test(d.message)).length).toBe(1);
  expect(app.dialogs.find(d => /v4\.14\.0/.test(d.message))).toBeTruthy();
});

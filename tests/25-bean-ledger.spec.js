// v7.11.0 원두 재고 장부: 입고 − 사용 자동 계산, 일반창고 투입 완료 시 로스팅일 빠른 묶음부터 차감, 취소 시 복구
const { test, expect, todayStr } = require('./harness');

const beanRows = gas => {
  const s = gas.sheet('원두_입출고');
  return s ? s.rows.slice(1).filter(r => r && r[0]) : [];
};
const stockOf = (gas, product) => {
  const st = gas.get({ action: 'inventory' }).bean;
  const p = st.products.find(x => x.product === product);
  return p ? p.stockKg : null;
};

/* 오늘 스케줄에 원두량(kg)을 넣고, 콜드브루 블렌드 묶음 2개(로스팅 12-01 10kg, 12-05 30kg)를 입고 */
function seedBeans(gas) {
  const t = todayStr(0);
  const ok = r => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
  ok(gas.post({ action: 'saveDaySchedule', payload: {
    date: t, summary: '오늘 생산',
    slots: {
      large1: { bean: '콜드브루 블렌드 25kg', vol: '1L', qty: '240' },
      large2: { bean: '디카페인', vol: '500ml', qty: '480' }
    },
    notice: ''
  } }));
  ok(gas.post({ action: 'beanInbound', payload: { product: '콜드브루 블렌드', kg: 30, roastDate: '2026-12-05', inDate: '2026-12-06' } }));
  ok(gas.post({ action: 'beanInbound', payload: { product: '콜드브루 블렌드', kg: 10, roastDate: '2026-12-01', inDate: '2026-12-02' } }));
  gas.clearCache();
}

test('서버: 투입 완료는 로스팅일 빠른 묶음부터 빼고, 두 번 와도 한 번만, 취소하면 같은 묶음에 되돌린다', async ({ gas }) => {
  seedBeans(gas);
  const t = todayStr(0);
  expect(stockOf(gas, '콜드브루 블렌드')).toBe(40);

  const r1 = gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'bean_대1', done: true });
  expect(r1.ok).toBe(true);
  const ch = r1.bean.changes[0];
  expect(ch.kg).toBe(-25);
  expect(ch.lots).toEqual([{ roastDate: '2026-12-01', kg: 10 }, { roastDate: '2026-12-05', kg: 15 }]);
  expect(ch.leftKg).toBe(15);

  const r2 = gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'bean_대1', done: true });
  expect(r2.bean.already).toBe(true);
  expect(stockOf(gas, '콜드브루 블렌드')).toBe(15);

  gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'bean_대1', done: false });
  expect(stockOf(gas, '콜드브루 블렌드')).toBe(40);
  const kinds = beanRows(gas).map(r => r[2]);
  expect(kinds.filter(k => k === '사용').length).toBe(2);
  expect(kinds.filter(k => k === '사용취소').length).toBe(2);

  // 원두량(kg)이 없는 칸은 빼지 않고 경고만
  const r3 = gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'bean_대2', done: true });
  expect(r3.bean.changes.length).toBe(0);
  expect(r3.bean.warnings[0]).toContain('원두량(kg)이 없어');
});

test('서버: 재고보다 많이 쓰면 부족분으로 남고(마이너스), 등록 안 된 제품은 입고할 수 없다', async ({ gas }) => {
  const t = todayStr(0);
  gas.post({ action: 'saveDaySchedule', payload: { date: t, summary: 's', slots: { large1: { bean: '디카페인 14kg', vol: '500ml', qty: '480' } }, notice: '' } });
  gas.post({ action: 'beanInbound', payload: { product: '디카페인', kg: 10, roastDate: '2026-12-02' } });
  const r = gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'bean_대1', done: true });
  expect(r.bean.changes[0].shortKg).toBe(4);
  expect(r.bean.warnings[0]).toContain('4kg 모자랍니다');
  expect(stockOf(gas, '디카페인')).toBe(-4);
  gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'bean_대1', done: false });
  expect(stockOf(gas, '디카페인')).toBe(10);

  const bad = gas.post({ action: 'beanInbound', payload: { product: '없는 원두', kg: 5 } });
  expect(bad.ok).toBe(false);
  expect(bad.error).toContain('등록된 원두만');
});

test('재고 > 원두: 묶음 카드와 7일 소요량이 보이고, 입고 등록·실사 조정이 기록에 남는다', async ({ page, app }) => {
  seedBeans(app.gas);
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('bean'); });
  const card = page.locator('#beanCards .inv-card', { hasText: '콜드브루 블렌드' });
  await expect(card).toContainText('40');
  await expect(card).toContainText('25kg');           // 오늘 스케줄 소요량
  await expect(card.locator('.bn-lot').first()).toContainText('12-01');
  await expect(card.locator('.bn-next')).toHaveCount(1);
  await expect(page.locator('#invNavAdd')).toHaveText('+ 원두 입고');

  // 입고 등록 (등록 제품만 고를 수 있음)
  const opts = await page.locator('#bn_product option').allTextContents();
  expect(opts).toContain('디카페인');
  await page.selectOption('#bn_product', '디카페인');
  await page.fill('#bn_roastDate', '2026-12-10');
  await page.fill('#bn_kg', '20');
  await page.fill('#bn_client', '빈브라더스');
  await page.click('#bnSaveBtn');
  await expect(page.locator('#toast')).toContainText('입고 등록');
  await expect(page.locator('#beanCards .inv-card', { hasText: '디카페인' })).toContainText('20');
  await expect(page.locator('#beanHistTbody tr').first()).toContainText('디카페인');
  expect(beanRows(app.gas).some(r => r[2] === '입고' && r[3] === '디카페인' && r[7] === 20)).toBe(true);

  // 실사 조정: 카드를 눌러 묶음별 실제 무게 입력
  await card.click();
  await expect(page.locator('#beanAdjustPanel')).toBeVisible();
  await page.locator('#beanAdjustPanel .bn-adj-input').first().fill('9.5');
  await page.fill('#bn_adj_reason', '계량 오차');
  await page.click('#bnAdjBtn');
  await expect(page.locator('#toast')).toContainText('실사 조정 1건');
  expect(stockOf(app.gas, '콜드브루 블렌드')).toBe(39.5);
  await expect(page.locator('#beanHistTbody')).toContainText('실사 조정');
  await expect(page.locator('#beanHistTbody')).toContainText('계량 오차');
  expect(app.errors).toEqual([]);
});

test('일반창고: 원두 투입 완료를 누르면 재고가 빠지고, 알림의 취소로 되돌린다', async ({ page, app }) => {
  seedBeans(app.gas);
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'warehouse' });
  await page.evaluate(() => switchMode('warehouse'));
  const row = page.locator('#wh_beanSummaryList .bean-sum-row', { hasText: '콜드브루 블렌드' });
  await expect(row.locator('.wh-bean-line')).toContainText('재고 40kg 있음');
  await expect(row.locator('.wh-bean-line')).toContainText('12-01');
  await expect(page.locator('#wh_beanSummaryList .bean-sum-row', { hasText: '디카페인' }).locator('.wh-bean-line')).toContainText('원두량(kg)이 없어');

  await row.click();
  await expect(page.locator('#beanToast')).toContainText('남은 15kg');
  await expect(row.locator('.wh-bean-line')).toContainText('남은 15kg');
  expect(stockOf(app.gas, '콜드브루 블렌드')).toBe(15);

  await page.click('#beanToast .bt-undo');
  await expect.poll(() => stockOf(app.gas, '콜드브루 블렌드')).toBe(40);
  await expect(row.locator('.wh-bean-line')).toContainText('재고 40kg 있음');
  expect(app.errors).toEqual([]);
});

test('기존 재고 옮기기: 예전 원두 현재고를 등록 제품에 맞춰 기초 재고 묶음으로 한 번만 옮긴다', async ({ page, app }) => {
  app.gas.post({ action: 'invImport', payload: { entries: [{ tab: 'bean', item: { id: 'INV-OLD1', client: '빈브', name: '콜드브루블렌드', roastDate: '2026-11-30', receivedDate: '2026-12-01', storage: 'A-1', stockKg: 18, plannedKg: 0, manualStatus: '자동', memo: '' } }] } });
  app.gas.clearCache();
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('bean'); });
  const panel = page.locator('#beanLegacyPanel');
  await expect(panel).toBeVisible();
  const row = panel.locator('.bn-legacy-row', { hasText: '콜드브루블렌드' });
  await expect(row.locator('select')).toHaveValue('콜드브루 블렌드');   // 띄어쓰기 달라도 같은 제품으로 맞춤
  await page.click('#bnLegacyBtn');
  await expect(page.locator('#toast')).toContainText('기초 재고');
  await expect(panel).toBeHidden();
  const op = beanRows(app.gas).filter(r => r[2] === '기초재고');
  expect(op.some(r => r[3] === '콜드브루 블렌드' && r[7] === 18 && r[5] === '2026-11-30')).toBe(true);
  const again = app.gas.post({ action: 'beanImportLegacy', payload: { entries: [{ product: '디카페인', kg: 3 }] } });
  expect(again.ok).toBe(false);
  expect(app.errors).toEqual([]);
});

test('입고 칸의 기초 재고(실사): 기록 표에 기초 재고로 남고, 기존 재고 옮기기는 그대로 할 수 있다', async ({ page, app }) => {
  app.gas.post({ action: 'invImport', payload: { entries: [{ tab: 'bean', item: { id: 'INV-OLD2', client: '-', name: '디카페인', roastDate: '', receivedDate: '', storage: '', stockKg: 7, plannedKg: 0, manualStatus: '자동', memo: '' } }] } });
  app.gas.clearCache();
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('bean'); });
  await page.click('#beanInboundPanel [data-bn-kind="기초재고"]');
  await expect(page.locator('#bnKgLbl')).toHaveText('지금 있는 무게 (kg)');
  await expect(page.locator('#bnSaveBtn')).toHaveText('⚖ 기초 재고 등록');
  await page.selectOption('#bn_product', '콜드브루 블렌드');
  await page.fill('#bn_roastDate', '2026-12-03');
  await page.fill('#bn_kg', '12.5');
  await page.click('#bnSaveBtn');
  await expect(page.locator('#toast')).toContainText('기초 재고 등록');
  await expect(page.locator('#beanHistTbody tr').first()).toContainText('기초 재고');
  await expect(page.locator('#beanCards .inv-card', { hasText: '콜드브루 블렌드' })).toContainText('12.5');
  const row = beanRows(app.gas).find(r => r[3] === '콜드브루 블렌드');
  expect(row[2]).toBe('기초재고');
  expect(row[10]).toBe('실사로 맞춘 기초 재고');
  // 직접 넣은 기초 재고가 있어도 예전 재고 옮기기 칸은 남아 있음
  await expect(page.locator('#beanLegacyPanel')).toBeVisible();
  await page.locator('#beanLegacyPanel .bn-legacy-row select').selectOption('디카페인');
  await page.click('#bnLegacyBtn');
  await expect(page.locator('#beanLegacyPanel')).toBeHidden();
  expect(beanRows(app.gas).filter(r => r[2] === '기초재고').length).toBe(2);
});

test('기초 재고는 제품마다 한 번: 두 번째는 서버가 막고, 앱은 확인을 받은 뒤에만 더한다', async ({ page, app }) => {
  const first = app.gas.post({ action: 'beanInbound', payload: { kind: '기초재고', product: '콜드브루 블렌드', kg: 10 } });
  expect(first.ok).toBe(true);
  const again = app.gas.post({ action: 'beanInbound', payload: { kind: '기초재고', product: '콜드브루 블렌드', kg: 10 } });
  expect(again.error).toContain('이미 기초 재고가 있습니다. 실사 조정을 쓰세요.');
  expect(app.gas.post({ action: 'beanInbound', payload: { kind: '입고', product: '콜드브루 블렌드', kg: 5 } }).ok).toBe(true);   // 일반 입고는 그대로
  app.gas.clearCache();
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('bean'); });
  await page.click('#beanInboundPanel [data-bn-kind="기초재고"]');
  await page.selectOption('#bn_product', '콜드브루 블렌드');
  await page.fill('#bn_kg', '2');
  await page.click('#bnSaveBtn');
  await expect(page.locator('#toast')).toContainText('기초 재고 등록');   // 하네스가 확인 창을 '예'로 누름
  expect(app.dialogs.filter(d => /이미 기초 재고가 있습니다/.test(d.message)).length).toBe(1);
  expect(beanRows(app.gas).filter(r => r[2] === '기초재고').length).toBe(2);
  expect(app.errors).toEqual([]);
});

test('서버 v4.15.0: 투입 완료한 칸을 내일로 옮기거나 바꾸면 오늘 차감을 되돌리고, 그대로면 둔다 (보틀도)', async ({ gas }) => {
  const t = todayStr(0), tm = todayStr(1);
  const ok = r => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
  const slots = { large1: { bean: '콜드브루 블렌드 25kg', vol: '1L', qty: '240' }, large2: { bean: '콜드브루 블렌드 5kg', vol: '500ml', qty: '100' } };
  ok(gas.post({ action: 'saveDaySchedule', payload: { date: t, slots, notice: '', bottles: { b500: 100, b1000: 240 } } }));
  ok(gas.post({ action: 'beanInbound', payload: { product: '콜드브루 블렌드', kg: 40, roastDate: '2026-12-05', inDate: '2026-12-06' } }));
  ok(gas.post({ action: 'bottleInbound', payload: { key: 'b1000', kind: '기초재고', boxes: 0, loose: 1000 } }));
  gas.clearCache();
  const bean = () => gas.get({ action: 'inventory' }).bean.products.find(x => x.product === '콜드브루 블렌드');
  const b1000 = () => gas.get({ action: 'inventory' }).bottle.items.find(x => x.key === 'b1000').stock;
  const doneOf = d => gas.get({ action: 'warehouse', date: d }).todayInput.doneList;

  ['bean_대1', 'bean_대2', 'b1000'].forEach(k => gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: k, done: true }));
  expect(bean().stockKg).toBe(10);
  expect(b1000()).toBe(760);

  // 특이사항만 고쳐 저장: 그대로 둠
  ok(gas.post({ action: 'saveDaySchedule', payload: { date: t, slots, notice: '메모만 수정', bottles: { b500: 100, b1000: 240 } } }));
  expect(bean().stockKg).toBe(10);
  expect(doneOf(t).sort()).toEqual(['b1000', 'bean_대1', 'bean_대2']);

  // 대형1 → 내일로 옮김, 1L 보틀 지시는 240 → 120
  const r = ok(gas.post({ action: 'saveDaySchedule', payload: { date: t, slots: { large2: slots.large2 }, notice: '', bottles: { b500: 100, b1000: 120 } } }));
  ok(gas.post({ action: 'saveDaySchedule', payload: { date: tm, slots: { large1: slots.large1 }, notice: '' } }));
  expect(r.whReset.map(x => x.key).sort()).toEqual(['b1000', 'bean_대1']);
  expect(bean().stockKg).toBe(35);          // 대1 25kg 되돌림, 대2 5kg는 그대로 차감
  expect(bean().plannedKg).toBe(25);        // 내일 대1 25kg만 예정
  expect(b1000()).toBe(1000);               // 보틀도 되돌림 (다시 투입 완료하면 120개만 빠짐)
  expect(doneOf(t)).toEqual(['bean_대2']);
});

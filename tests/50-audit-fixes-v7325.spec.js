// v7.32.5 · 서버 v4.24.1: 전체 점검(2026-12-31)에서 찾은 오류 7가지
const { test, expect, todayStr, sameMonthDay } = require('./harness');

const ok = r => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
const day = (gas, date, over = {}) => ok(gas.post({ action: 'saveDaySchedule', payload: Object.assign({
  date, summary: '', notice: '', slots: { large1: { bean: '디카페인 10kg', vol: '500ml', qty: '80' }, large2: { bean: '콜드브루 블렌드 10kg', vol: '1L', qty: '40' } }, bottles: { b500: 80, b1000: 40 }
}, over) }));
const saved = (gas, d) => gas.get({ action: 'month', year: +d.slice(0, 4), month: +d.slice(5, 7) })[d].bottles;
const whDone = (gas, d) => gas.get({ action: 'warehouse', date: d }).todayInput.doneList;
const beanOf = (gas, name) => gas.get({ action: 'inventory' }).bean.products.find(p => p.product === name);
const openDay = async (page, app, d) => {
  await app.open({ mode: 'calendar' });
  await page.evaluate(() => fetchCalendar());
  await page.evaluate(d => openCalModal(d), d);
};

test.describe('1. 투입 완료 알림의 취소', () => {
  test.beforeEach(async ({ gas }) => {
    day(gas, todayStr(0)); day(gas, todayStr(1));
    ok(gas.post({ action: 'beanInbound', payload: { product: '디카페인', kg: 100 } }));
  });
  test('날짜를 옮긴 뒤 눌러도 처음 날짜만 되돌리고, 옮긴 날짜는 그대로', async ({ page, app, gas }) => {
    await app.open({ mode: 'warehouse' });
    await page.evaluate(() => handleToggleWarehouse('bean_대1'));
    await expect(page.locator('#beanToast .bt-undo')).toBeVisible();
    expect(beanOf(gas, '디카페인').stockKg).toBe(90);
    await page.evaluate(() => shiftDate(1));
    await expect.poll(() => page.evaluate(() => warehouseData.todayInput.inputDate)).toBe(todayStr(1));
    await page.click('#beanToast .bt-undo');
    await expect.poll(() => whDone(gas, todayStr(0))).toEqual([]);
    expect(whDone(gas, todayStr(1))).toEqual([]);
    expect(beanOf(gas, '디카페인').stockKg).toBe(100);
    await expect(page.locator('#beanToast')).toContainText('↩ 취소: ');
    expect(await page.evaluate(() => warehouseData.todayInput.inputDate)).toBe(todayStr(1));
    expect(app.errors).toEqual([]);
  });
  test('같은 날짜에서 누르면 예전처럼 되돌림', async ({ page, app, gas }) => {
    await app.open({ mode: 'warehouse' });
    await page.evaluate(() => handleToggleWarehouse('bean_대1'));
    await page.click('#beanToast .bt-undo');
    await expect.poll(() => whDone(gas, todayStr(0))).toEqual([]);
    expect(beanOf(gas, '디카페인').stockKg).toBe(100);
  });
});

test.describe('2. 용량을 직접 입력할 때 가짜 기타보틀', () => {
  const d = sameMonthDay();
  test('500ml을 한 글자씩 적어도 기타보틀 줄이 생기지 않음', async ({ page, app, gas }) => {
    day(gas, d);
    await openDay(page, app, d);
    await page.locator('#vol_large1').fill('');
    await page.locator('#vol_large1').pressSequentially('500ml');
    expect(await page.evaluate(() => readEtcBottleRows())).toEqual([]);
    await expect(page.locator('#f_b500')).toHaveValue('80');
    await page.click('#calSaveBtn');
    await expect(page.locator('#calModalBackdrop')).not.toHaveClass(/open/);
    expect(saved(gas, d)).toMatchObject({ b500: 80, b1000: 40 });
    expect(saved(gas, d).memo || '').not.toContain('기타보틀');
  });
  test('숫자만 적으면 단위를 붙이고, 진짜 기타 용량은 줄이 생겼다가 제품을 지우면 없어짐', async ({ page, app, gas }) => {
    day(gas, d);
    await openDay(page, app, d);
    const vol = page.locator('#vol_large1');
    await vol.fill('500'); await vol.press('Tab');
    await expect(vol).toHaveValue('500ml');
    expect(await page.evaluate(() => readEtcBottleRows())).toEqual([]);
    await vol.fill('330ml'); await vol.press('Tab');
    expect((await page.evaluate(() => readEtcBottleRows())).map(x => x.qty)).toEqual([121]);
    await page.evaluate(() => { const s = document.getElementById('bean_large1'); s.value = ''; s.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(await page.evaluate(() => collectCalPayload(editingDate).bottles.bEtc)).toBe(0);
  });
  test('손으로 넣은 기타보틀 줄은 용량을 적는 동안에도 그대로', async ({ page, app, gas }) => {
    day(gas, d, { bottles: { b500: 80, b1000: 40, memo: '[기타보틀:옛 보틀|40]' } });
    await openDay(page, app, d);
    await page.locator('#vol_large1').fill('');
    await page.locator('#vol_large1').pressSequentially('500ml');
    await page.locator('#vol_large1').press('Tab');
    expect(await page.evaluate(() => readEtcBottleRows())).toEqual([{ key: '', name: '옛 보틀', qty: 40 }]);
  });
});

test.describe('3. 냉장 이력 200건 넘을 때', () => {
  const old = todayStr(-20);
  test.beforeEach(async ({ gas }) => {
    for (let i = 0; i < 230; i++) ok(gas.post({ action: 'coldOutbound', payload: { type: '출고', product: '디카페인', vol: '500ml', mfgDate: todayStr(-1), expDate: todayStr(59), location: '가용', perBox: 24, boxes: 0, pcs: 1, customer: '거래처' + (i % 3) } }));
    const s = gas.sheet('냉장_입출고');
    for (let r = 3; r < 43; r++) s.rows[r][1] = old + ' 10:00:00';
    gas.clearCache();
  });
  test('이력 · 출고 내역서가 예전 기록까지 보여 줌', async ({ page, app, gas }) => {
    const st = gas.get({ action: 'cold' });
    expect([st.history.length, st.historyTotal]).toEqual([200, 232]);
    await app.open({ mode: 'cold' });
    await expect.poll(() => page.evaluate(() => Boolean(coldData))).toBe(true);
    expect(app.net.calls.filter(c => JSON.stringify(c).includes('coldHistory')).length).toBe(0);   // 필요할 때만 불러옴
    await page.evaluate(d => openColdDispatchModal(d), old);
    await expect(page.locator('#cdKpiCount')).toHaveText('총 40건');
    await page.evaluate(() => { closeColdDispatchModal(); setColdSubTab('history'); });
    await expect(page.locator('#coldHistCountInfo')).toContainText('총 232건');
    await expect(page.locator('#coldHistCountInfo')).not.toContainText('불러오는');
    ok(gas.post({ action: 'coldOutbound', payload: { type: '출고', product: '디카페인', vol: '500ml', mfgDate: todayStr(-1), expDate: todayStr(59), location: '가용', perBox: 24, boxes: 0, pcs: 1, customer: '새 거래처' } }));
    await page.evaluate(() => fetchCold(true));
    await expect(page.locator('#coldHistCountInfo')).toContainText('총 233건');
    expect(app.errors).toEqual([]);
  });
  test('예전 서버면 최근 200건이라고 알려 줌', async ({ page, app }) => {
    await app.open({ mode: 'cold' });
    await expect.poll(() => page.evaluate(() => Boolean(coldData))).toBe(true);
    await page.evaluate(() => { delete coldData.historyTotal; setColdSubTab('history'); });
    await expect(page.locator('#coldHistCountInfo')).toContainText('최근 200건 안에서만');
  });
});

test('4. 부족분이 있는 원두에 기초재고를 넣으면 넣은 무게가 그대로 재고가 됨', async ({ gas }) => {
  day(gas, todayStr(0));
  ok(gas.post({ action: 'toggleWarehouseBatch', extractDate: todayStr(0), items: [{ itemKey: 'bean_대1', done: true }] }));
  expect(beanOf(gas, '디카페인').shortKg).toBe(-10);
  ok(gas.post({ action: 'beanInbound', payload: { product: '디카페인', kg: 220, kind: '기초재고' } }));
  const p = beanOf(gas, '디카페인');
  expect([p.stockKg, p.shortKg]).toEqual([220, 0]);
  /* 일반 입고는 예전처럼 부족분을 메움 */
  ok(gas.post({ action: 'toggleWarehouseBatch', extractDate: todayStr(0), items: [{ itemKey: 'bean_대2', done: true }] }));
  ok(gas.post({ action: 'beanInbound', payload: { product: '콜드브루 블렌드', kg: 50 } }));
  expect(beanOf(gas, '콜드브루 블렌드').stockKg).toBe(40);
});

for (const [mode, tap, shown] of [
  ['extract', "handleToggleExtract('large1')", 'extractData.date'],
  ['filling', "handleToggleFilling('large1')", 'fillingData.fillingDate'],
  ['warehouse', "handleToggleWarehouse('bean_대1')", 'warehouseData.todayInput.inputDate']
]) {
  test(`5. ${mode}: 저장하는 중에 날짜를 옮기면 기다리지 않고 바로 그 날짜가 나옴`, async ({ page, app, gas, net }) => {
    for (const o of [-2, -1, 0]) day(gas, todayStr(o));
    await app.open({ mode });
    await expect.poll(() => page.evaluate(shown)).toBe(todayStr(0));
    net.delayMs = 700;
    await page.evaluate(tap); await page.waitForTimeout(50); await page.evaluate(tap); await page.waitForTimeout(50); await page.evaluate(tap);
    await page.evaluate(() => shiftDate(-1));
    await expect.poll(() => page.evaluate(shown), { timeout: 6000 }).toBe(todayStr(-1));
    await expect.poll(() => page.evaluate(() => pendingToggleOps), { timeout: 8000 }).toBe(0);
    net.delayMs = 0;
    await page.evaluate(() => shiftDate(1));
    await expect.poll(() => page.evaluate(shown)).toBe(todayStr(0));
    const done = { extract: 'extractData.doneList', filling: 'fillingData.fillDoneList', warehouse: 'warehouseData.todayInput.doneList' }[mode];
    expect((await page.evaluate(done)).length).toBe(1);
    expect(app.errors).toEqual([]);
  });
}

test.describe('6. 켜 둔 채 날짜가 바뀔 때', () => {
  const start = async (page, app, mode) => {
    await page.clock.install({ time: new Date('2026-12-31T23:59:00+09:00') });
    await app.open({ mode });
    await page.clock.runFor(1500);
  };
  test('달력은 새 달로, 품질은 새 날로', async ({ page, app }) => {
    await start(page, app, 'calendar');
    await expect(page.locator('#monthTitle')).toHaveText('2026년 12월');
    await page.evaluate(() => { switchMode('quality'); switchMode('calendar'); });
    await page.clock.runFor(70000);
    await expect(page.locator('#monthTitle')).toHaveText('2027년 1월');
    expect(await page.evaluate(() => qcSchedDateStr)).toBe('2027-01-01');
    await page.evaluate(() => switchMode('quality'));
    await expect(page.locator('#qc_schedDate')).toHaveValue('2027-01-01');
    expect(app.errors).toEqual([]);
  });
  test('다른 달을 보던 중이면 그대로, 스케줄을 입력하던 중이면 닫은 뒤에 바뀜', async ({ page, app }) => {
    await start(page, app, 'calendar');
    await page.evaluate(() => openCalModal('2026-12-31'));
    await page.clock.runFor(70000);
    await expect(page.locator('#monthTitle')).toHaveText('2026년 12월');
    await expect(page.locator('#calModalBackdrop')).toHaveClass(/open/);
    await page.evaluate(() => closeCalModal(true));
    await page.clock.runFor(1500);
    await expect(page.locator('#monthTitle')).toHaveText('2027년 1월');
    await page.evaluate(() => { changeCalendarPeriod(1); lastDayStr = '2026-12-31'; checkDayRollover(); });
    await expect(page.locator('#monthTitle')).toHaveText('2027년 2월');
  });
});

test('7. 손으로 고친 보틀 수량은 다른 것만 고쳐 저장하면 남고, 생산 수량을 고치면 새 합계로', async ({ page, app, gas }) => {
  const d = sameMonthDay();
  day(gas, d, { bottles: { b500: 200, b1000: 40 } });
  await openDay(page, app, d);
  await expect(page.locator('#toast')).toContainText('500ml 200개 (제품 합계 80개)');
  await page.fill('#f_notice', '메모');
  await page.click('#calSaveBtn');
  await expect(page.locator('#calModalBackdrop')).not.toHaveClass(/open/);
  expect(saved(gas, d)).toMatchObject({ b500: 200, b1000: 40 });
  await page.evaluate(d => openCalModal(d), d);
  await page.fill('#f_b1000', '55');
  expect(await page.evaluate(() => collectCalPayload(editingDate).bottles)).toMatchObject({ b500: 200, b1000: 55 });
  await page.fill('#qty_large1', '100');
  expect(await page.evaluate(() => collectCalPayload(editingDate).bottles)).toMatchObject({ b500: 100, b1000: 55 });
  await page.evaluate(() => autoSumBottles(true));
  await expect(page.locator('#f_b1000')).toHaveValue('40');
});

test('노동절 · 제헌절: 2026년부터 공휴일, 제헌절만 대체공휴일', async ({ page, app }) => {
  await app.open({ mode: 'calendar' });
  expect(await page.evaluate(() => ['2025-07-17', '2026-05-01', '2026-07-17', '2027-05-03', '2027-07-19'].map(getKoreanHolidayName)))
    .toEqual(['', '노동절', '제헌절', '', '대체공휴일(제헌절)']);
});

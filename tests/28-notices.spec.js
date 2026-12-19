// v7.14.1 변경 알림 정리 · 다음 날 '캔 생산일' 붙이기/지우기
const { test, expect, todayStr } = require('./harness');

const ok = r => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
const dayRow = (gas, d) => gas.get({ action: 'month', year: Number(d.slice(0, 4)), month: Number(d.slice(5, 7)) })[d];

test('캔을 넣으면 다음 날 요약에 캔 생산일을 붙이고, 캔을 취소하면 그 문구만 지운다', async ({ page, app }) => {
  const t = todayStr(0), tm = todayStr(1);
  ok(app.gas.post({ action: 'saveDaySchedule', payload: { date: tm, summary: '대량 납품', slots: {}, notice: '' } }));
  await app.open({ mode: 'extract' });
  const can = { large1: { bean: '빈브 블랙 10kg', vol: '캔', qty: '480' } };
  const r1 = await page.evaluate(([d, s]) => syncNextDayCanSummaryIfNeeded(d, s), [t, can]);
  expect(r1).toEqual({ date: tm, removed: false });
  expect(dayRow(app.gas, tm).summary).toBe('대량 납품 · 캔 생산일');
  expect(await page.evaluate(([d, s]) => syncNextDayCanSummaryIfNeeded(d, s), [t, can])).toBe(false);   // 이미 있으면 그대로
  const none = { large1: { bean: '빈브 블랙 10kg', vol: '1L', qty: '240' } };
  const r2 = await page.evaluate(([d, s]) => syncNextDayCanSummaryIfNeeded(d, s), [t, none]);
  expect(r2).toEqual({ date: tm, removed: true });
  expect(dayRow(app.gas, tm).summary).toBe('대량 납품');
  expect(await page.evaluate(() => savedToastText('저장됨', { whReset: [{ key: 'bean_대1' }] }, { removed: true })))
    .toBe("저장됨 · 다음 날 '캔 생산일' 지움 · 투입 완료 1건 되돌림");
  expect(await page.evaluate(() => savedToastText('저장됨', {}, false))).toBe('저장됨');
  expect(app.errors).toEqual([]);
});

test('다른 기기가 오늘 일정을 바꾸면 추출 화면 위 한 곳에 이전 → 지금 한 줄, 되돌리면 사라지고, 내가 고친 날은 뜨지 않는다', async ({ page, app }) => {
  const t = todayStr(0);
  const base = { large1: { bean: '콜드브루 블렌드 25kg', vol: '1L', qty: '240' }, large2: { bean: '디카페인 16kg', vol: '500ml', qty: '320' } };
  ok(app.gas.post({ action: 'saveDaySchedule', payload: { date: t, slots: base, notice: '' } }));
  app.gas.clearCache();
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'extract' });
  await expect(page.locator('#ex_largeA')).toContainText('콜드브루 블렌드');
  await expect(page.locator('#modAlertBar')).not.toHaveClass(/show/);

  // 다른 기기: 대형1 원두량 변경, 대형2 내일로 옮김(비움)
  ok(app.gas.post({ action: 'saveDaySchedule', payload: { date: t, slots: { large1: { bean: '콜드브루 블렌드 30kg', vol: '1L', qty: '240' } }, notice: '' } }));
  app.gas.clearCache();
  await page.evaluate(() => fetchExtract());
  const bar = page.locator('#modAlertBar');
  await expect(bar).toHaveClass(/show/);
  await expect(bar).toContainText('대형 1: 콜드브루 블렌드 25kg 1L 240개 → 콜드브루 블렌드 30kg 1L 240개');
  await expect(bar).toContainText('대형 2: 디카페인 16kg 500ml 320개 → 비움');
  await expect(page.locator('#toast')).not.toContainText('수정 감지');
  await expect(page.locator('#ex_largeA .mod-badge').first()).toHaveText('변경');

  // 다시 고쳐도 처음 값 → 마지막 값 한 줄
  ok(app.gas.post({ action: 'saveDaySchedule', payload: { date: t, slots: { large1: { bean: '콜드브루 블렌드 28kg', vol: '1L', qty: '240' } }, notice: '' } }));
  app.gas.clearCache();
  await page.evaluate(() => fetchExtract());
  await expect(bar).toContainText('콜드브루 블렌드 25kg 1L 240개 → 콜드브루 블렌드 28kg 1L 240개');
  await expect(bar).not.toContainText('30kg');

  // 원래대로 되돌리면 알림도 사라짐
  ok(app.gas.post({ action: 'saveDaySchedule', payload: { date: t, slots: base, notice: '' } }));
  app.gas.clearCache();
  await page.evaluate(() => fetchExtract());
  await expect(bar).not.toHaveClass(/show/);

  // 이 기기에서 고친 날은 알림을 띄우지 않음 (v7.15.1 서버가 기록한 기기 id로 판단, 시간 제한 없음)
  const cid = await page.evaluate(() => myClientId());
  ok(app.gas.post({ action: 'saveDaySchedule', payload: { date: t, slots: { large1: base.large1 }, notice: '', cid } }));
  app.gas.clearCache();
  await page.evaluate(() => fetchExtract());
  await expect(bar).not.toHaveClass(/show/);
  expect(app.errors).toEqual([]);
});

test('달력에는 알림 줄 없이 날짜에 점만, 날짜를 열면 변경 기록이 이전 → 지금으로 보인다', async ({ page, app }) => {
  const t = todayStr(0);
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'calendar' });
  await page.evaluate(() => switchMode('calendar'));
  await page.waitForTimeout(500);
  ok(app.gas.post({ action: 'saveDaySchedule', payload: { date: t, slots: { large1: { bean: '하우스 블렌드 12kg', vol: '1L', qty: '100' } }, notice: '오후 점검' } }));
  app.gas.clearCache();
  await page.evaluate(() => fetchCalendar());
  await page.waitForTimeout(500);
  await expect(page.locator('#modAlertBar')).not.toHaveClass(/show/);
  await expect(page.locator(`.day-cell[data-date="${t}"] .day-mod-dot`)).toHaveCount(1);
  await page.evaluate(d => openCalModal(d), t);
  await expect(page.locator('#calModBannerText')).toContainText('대형 1:');
  await expect(page.locator('#calModBannerText')).toContainText('→ 하우스 블렌드 12kg 1L 100개');
  expect(app.errors).toEqual([]);
});

test('달력 옮기기: 고른 날에 저장하고 이 날은 비워서, 창고 오늘 목록에서 빠지고 투입 완료 차감도 되돌린다', async ({ page, app }) => {
  const t = todayStr(0), tm = todayStr(1);
  const g = app.gas;
  ok(g.post({ action: 'saveDaySchedule', payload: { date: t, summary: '대량 납품 · 캔 생산일', slots: { large1: { bean: '콜드브루 블렌드 25kg', vol: '1L', qty: '240' } }, notice: '오후 점검', bottles: { b1000: 240 } } }));
  ok(g.post({ action: 'beanInbound', payload: { product: '콜드브루 블렌드', kg: 40, roastDate: '2026-12-05', inDate: '2026-12-06' } }));
  g.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'bean_대1', done: true });
  g.clearCache();
  const stock = () => g.get({ action: 'inventory' }).bean.products.find(x => x.product === '콜드브루 블렌드').stockKg;
  expect(stock()).toBe(15);
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'calendar' });
  await page.evaluate(() => switchMode('calendar'));
  await page.waitForTimeout(600);
  await page.evaluate(d => openCalModal(d), t);
  await page.fill('#copyTargetDate', tm);
  await page.click('#calMoveBtn');
  await expect(page.locator('#toast')).toContainText(`${Number(tm.slice(5, 7))}/${Number(tm.slice(8))}로 옮김`);
  await expect(page.locator('#toast')).toContainText('투입 완료 1건 되돌림');
  const m = g.get({ action: 'month', year: Number(t.slice(0, 4)), month: Number(t.slice(5, 7)) });
  const n = tm.slice(0, 7) === t.slice(0, 7) ? m : g.get({ action: 'month', year: Number(tm.slice(0, 4)), month: Number(tm.slice(5, 7)) });
  expect(n[tm].slots.large1.bean).toBe('콜드브루 블렌드 25kg');
  expect(n[tm].summary).toBe('대량 납품');            // 전날 캔 때문인 '캔 생산일'은 옮기지 않음
  expect(n[tm].notice).toBe('오후 점검');
  expect(m[t].slots.large1.bean).toBe('');
  expect(m[t].summary).toBe('캔 생산일');             // 이 날에 남김
  expect(g.get({ action: 'warehouse', date: t }).todayInput.jobs).toEqual([]);
  expect(stock()).toBe(40);
  expect(app.errors).toEqual([]);
});

test('스케줄에서 제품만 지워도(내일로 옮김) 원두량 · 용량 · 수량까지 비워 저장해, 창고 오늘 투입과 보틀 합계에 남지 않는다', async ({ page, app }) => {
  const g = app.gas, t = todayStr(0);
  ok(g.post({ action: 'saveDaySchedule', payload: { date: t, slots: { large1: { bean: '콜드브루 블렌드 25kg', vol: '1L', qty: '240' }, large2: { bean: '디카페인 16kg', vol: '500ml', qty: '320' } }, bottles: { b500: 320, b1000: 240 } } }));
  g.clearCache();
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'calendar' });
  await page.evaluate(() => switchMode('calendar'));
  await page.waitForTimeout(600);
  await page.evaluate(d => openCalModal(d), t);
  await expect(page.locator('#kg_large2')).toHaveValue('16');
  await page.selectOption('#bean_large2', '');
  await page.evaluate(() => saveCurrentDay());
  await expect(page.locator('#toast')).toContainText('저장됨');
  const day = g.get({ action: 'month', year: Number(t.slice(0, 4)), month: Number(t.slice(5, 7)) })[t];
  expect(day.slots.large2.bean).toBe('');
  expect(day.slots.large2.qty).toBe('');
  expect(day.bottles.b500).toBe(0);                     // 보틀 자동 합계에서도 빠짐
  expect(g.get({ action: 'warehouse', date: t }).todayInput.jobs.map(j => j.name)).toEqual(['대1']);
  expect(app.errors).toEqual([]);
});

test('서버: 예전 앱이 제품 없이 원두량만 남겨 저장한 칸(16kg)은 창고 작업으로 보지 않는다', async ({ gas }) => {
  const t = todayStr(0);
  ok(gas.post({ action: 'saveDaySchedule', payload: { date: t, slots: { large1: { bean: '콜드브루 블렌드 25kg', vol: '1L', qty: '240' }, large2: { bean: '16kg', vol: '500ml', qty: '128' } } } }));
  expect(gas.get({ action: 'warehouse', date: t }).todayInput.jobs.map(j => j.name)).toEqual(['대1']);
});

test('서버 v4.17.0: 스케줄 저장 때 누가 · 언제 고쳤는지 남기고 schedule · warehouse · month에 함께 준다', async ({ gas }) => {
  const t = todayStr(0);
  ok(gas.post({ action: 'saveDaySchedule', payload: { date: t, slots: { large1: { bean: '콜드브루 블렌드 25kg', vol: '1L', qty: '240' } }, cid: 'cTEST1' } }));
  const e1 = gas.get({ action: 'schedule', date: t }).edit;
  expect(e1.at).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  expect(e1.c).toBe('cTEST1');
  expect(e1.n).toBeGreaterThanOrEqual(1);
  ok(gas.post({ action: 'saveDaySchedule', payload: { date: t, slots: {}, auto: '캔 생산일' } }));
  gas.clearCache();
  const e2 = dayRow(gas, t).edit;
  expect(e2.n).toBe(e1.n + 1);                       // 같은 초에 고쳐도 구분
  expect(e2.auto).toBe('캔 생산일');
  expect(e2.c).toBeUndefined();
  expect(gas.get({ action: 'warehouse', date: t }).todayInput.edit.n).toBe(e2.n);
});

test('v7.15.1 알림은 실제로 고친 것만: 서버 글자만 바뀐 경우 · 내가 30분 전에 고친 것은 알림 없음, 다른 기기가 고치면 고친 시각과 함께', async ({ page, app }) => {
  const g = app.gas, t = todayStr(0);
  ok(g.post({ action: 'saveDaySchedule', payload: { date: t, slots: { large1: { bean: '콜드브루 블렌드 25kg', vol: '1L', qty: '240' } }, notice: '' } }));
  g.clearCache();
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'warehouse' });
  await page.evaluate(() => fetchWarehouse());
  const bar = page.locator('#modAlertBar');
  await expect(bar).not.toHaveClass(/show/);

  // 아무도 저장하지 않았는데 시트 글자만 바뀜 (원두 이름 바꾸기 · 서버 업데이트 같은 경우)
  await page.evaluate(() => { const k = Object.keys(localStorage).find(x => x.includes('wh_')); const s = JSON.parse(localStorage.getItem(k)); s.jobs['대1'] = '예전 이름 25kg (1L 240)'; localStorage.setItem(k, JSON.stringify(s)); });
  await page.evaluate(() => fetchWarehouse());
  await page.waitForTimeout(300);
  await expect(bar).not.toHaveClass(/show/);

  // 내가 고쳤는데 30분이 지나서 처음 보는 경우도 알림 없음
  const cid = await page.evaluate(() => myClientId());
  ok(g.post({ action: 'saveDaySchedule', payload: { date: t, slots: { large1: { bean: '콜드브루 블렌드 30kg', vol: '1L', qty: '240' } }, notice: '', cid } }));
  await page.evaluate(d => localStorage.setItem('bhaven_ownsave_' + d, String(Date.now() - 2 * 60 * 60 * 1000)), t);
  g.clearCache();
  await page.evaluate(() => fetchWarehouse());
  await page.waitForTimeout(300);
  await expect(bar).not.toHaveClass(/show/);

  // 다른 기기가 고치면 알림 + 고친 시각
  ok(g.post({ action: 'saveDaySchedule', payload: { date: t, slots: { large1: { bean: '콜드브루 블렌드 30kg', vol: '1L', qty: '300' } }, notice: '' } }));
  g.clearCache();
  const at = g.get({ action: 'schedule', date: t }).edit.at;
  await page.evaluate(() => fetchWarehouse());
  await expect(bar).toHaveClass(/show/);
  await expect(bar).toContainText(at.slice(11, 16));
  expect(app.errors).toEqual([]);
});

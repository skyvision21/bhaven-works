// v7.23.2 · 서버 v4.21.2 냉장 입고 대기: 직접 입고한 것도 빠지는지, 주입 다음 근무일까지만 보이는지
const { test, expect, todayStr } = require('./harness');

const ok = r => { if (!r || r.ok === false || r.error) throw new Error(JSON.stringify(r)); return r; };
const slot = (bean, qty = '480', vol = '500ml') => ({ bean, vol, qty });

/* fillOffset 날에 주입(그 전날 추출)한 것을 넣고 완료 체크 */
const fill = (gas, fillOffset, slots, done = Object.keys(slots)) => {
  const date = todayStr(fillOffset - 1);
  ok(gas.post({ action: 'saveDaySchedule', payload: { date, summary: '', notice: '', slots } }));
  done.forEach(slotId => ok(gas.post({ action: 'toggleFillingDone', extractDate: date, slotId, done: true })));
};
const inbound = (gas, product, qty, mfgOffset = 0, vol = '500ml', extra = {}) => ok(gas.post({ action: 'coldInboundBatch', payload: {
  product, mfgDate: todayStr(mfgOffset), expDate: todayStr(120), memo: '', sourceKey: '', lines: [{ vol, boxes: 0, pcs: qty, perBox: 20 }], ...extra } }));
/* 대기에 남은 것: '며칠 전|칸' */
const left = gas => {
  gas.clearCache();
  return gas.get({ action: 'cold', force: '1' }).pending.map(p => {
    for (let d = 0; d > -10; d--) if (p.fillingDate === todayStr(d)) return `${d}|${p.slotId}` + (p.usedKeys.length ? '(' + p.usedKeys.map(k => k.split('__')[1]) + ')' : '');
  }).sort();
};

test.beforeEach(async ({ gas }) => {
  for (let d = -10; d <= 0; d++) ok(gas.post({ action: 'saveDaySchedule', payload: { date: todayStr(d), summary: '', notice: '', slots: {} } }));
});

test('화면에서 직접 입고하면 대기 목록에서 바로 사라지고, 취소하면 다시 나온다', async ({ page, app, gas }) => {
  fill(gas, 0, { large1: slot('콜드브루 블렌드 60kg'), large2: slot('디카페인 60kg') });
  gas.clearCache();
  await app.open({ mode: 'cold' });
  await expect(page.locator('.cold-pending-chip')).toHaveCount(2);
  await page.evaluate(() => openColdInModal());
  await page.evaluate(() => {
    const sel = document.getElementById('ci_product');
    sel.value = matchRegisteredCoffeeName('콜드브루 블렌드');
    setColdSingleVol('500ml', true);
    document.getElementById('ci_sTotalQty').value = 478;
    onColdSingleTotalInput();
  });
  await page.locator('#coldInModalBackdrop button', { hasText: '저장' }).last().click();
  await expect(page.locator('.cold-pending-chip')).toHaveCount(1);
  await expect(page.locator('.cold-pending-chip')).toContainText('디카페인');
  const tx = gas.get({ action: 'cold', force: '1' }).history.find(h => h.type === '입고' && h.deltaQty === 478);
  expect(tx.sourceKey).toBe('');
  ok(gas.post({ action: 'coldDeleteTx', id: tx.id }));
  expect(left(gas)).toEqual(['0|large1', '0|large2']);
});

test('일부만 입고하면 나머지는 대기에 남는다', async ({ gas }) => {
  fill(gas, 0, { large1: slot('콜드브루 블렌드 60kg'), large2: slot('콜드브루 블렌드 60kg'), large3: slot('콜드브루 블렌드 40kg', '320') });
  inbound(gas, '콜드브루 블렌드', 100);
  expect(left(gas)).toHaveLength(3);
  inbound(gas, '콜드브루 블렌드', 220);          // 나눠 넣어 320개 → 수량이 맞는 대3만
  expect(left(gas)).toEqual(['0|large1', '0|large2']);
  inbound(gas, '콜드브루 블렌드', 480);          // 합쳐 800개
  expect(left(gas)).toHaveLength(1);
  inbound(gas, '콜드브루 블렌드', 470);          // 조금 모자라도 모두 입고한 것으로 봄
  expect(left(gas)).toEqual([]);
});

test('이름 띄어쓰기와 용량 표기가 달라도 찾고, 제품 · 용량이 다르면 건드리지 않는다', async ({ gas }) => {
  fill(gas, 0, { large1: slot('콜드브루 블렌드 60kg'), large2: slot('콜드브루 블렌드 60kg', '240', '1L'), large3: slot('디카페인 60kg'), giga1: slot('빈브 토스트 2kg', '40', '토스트300') });
  inbound(gas, '콜드브루  블렌드 ', 480);
  expect(left(gas)).toEqual(['0|giga1', '0|large2', '0|large3']);
  inbound(gas, '빈브 토스트', 38, 0, '기타보틀(토스트300)');
  expect(left(gas)).toEqual(['0|large2', '0|large3']);
});

test('제조일로 날짜를 맞춘다: 주입일 · 추출일 · 입고한 날, 예전 재고는 맞추지 않는다', async ({ gas }) => {
  const s = () => ({ large1: slot('콜드브루 블렌드 60kg') });
  fill(gas, -4, s()); fill(gas, -1, s());
  inbound(gas, '콜드브루 블렌드', 480, -40);      // 예전 재고를 뒤늦게 등록
  expect(left(gas)).toEqual(['-1|large1', '-4|large1']);
  inbound(gas, '콜드브루 블렌드', 480, -4);       // 주입일
  expect(left(gas)).toEqual(['-1|large1']);
  inbound(gas, '콜드브루 블렌드', 480, -2);       // 추출일
  expect(left(gas)).toEqual([]);
  fill(gas, -3, { large2: slot('디카페인 60kg') });
  inbound(gas, '디카페인', 480, 0);               // 제조일을 오늘 그대로 두고 며칠 전 것을 입고
  expect(left(gas)).toEqual([]);
});

test('오늘 주입할 같은 제품이 있으면 오늘 제조일 입고가 며칠 전 것을 지우지 않는다', async ({ gas }) => {
  fill(gas, -3, { large1: slot('콜드브루 블렌드 30kg', '240') });
  fill(gas, 0, { large1: slot('콜드브루 블렌드 60kg') }, []);   // 아직 완료 체크 전
  inbound(gas, '콜드브루 블렌드', 480);
  expect(left(gas)).toEqual(['-3|large1']);
  ok(gas.post({ action: 'toggleFillingDone', extractDate: todayStr(-1), slotId: 'large1', done: true }));
  expect(left(gas)).toEqual(['-3|large1']);
});

test('오늘 것을 일부만 입고한 것이 다른 날 것을 지우지 않는다', async ({ gas }) => {
  fill(gas, -1, { large1: slot('콜드브루 블렌드 30kg', '240') });
  fill(gas, 0, { large1: slot('콜드브루 블렌드 60kg') });
  inbound(gas, '콜드브루 블렌드', 240);
  expect(left(gas)).toEqual(['-1|large1', '0|large1']);
});

test('여러 날 것을 첫 제조일로 한 번에 입고해도 모두 사라진다', async ({ gas }) => {
  fill(gas, -3, { large1: slot('콜드브루 블렌드 60kg') });
  fill(gas, -1, { large1: slot('콜드브루 블렌드 60kg'), large2: slot('콜드브루 블렌드 60kg') });
  inbound(gas, '콜드브루 블렌드', 960, -3);
  expect(left(gas)).toHaveLength(1);
  inbound(gas, '콜드브루 블렌드', 480, -3);
  expect(left(gas)).toEqual([]);
});

test('캔은 수량이 비어 있어도 원두량으로 어림해, 한 대분만 입고하면 한 대만 사라진다', async ({ gas }) => {
  fill(gas, 0, { large1: slot('콜드브루 블렌드 60kg', '', '캔'), large2: slot('콜드브루 블렌드 60kg', '120', '캔') });
  inbound(gas, '콜드브루 블렌드', 3900, 0, '캔');
  expect(left(gas)).toHaveLength(1);
  inbound(gas, '콜드브루 블렌드', 3900, 0, '캔');
  expect(left(gas)).toEqual([]);
});

test('여러 종 칸은 직접 입고한 종류만 빠지고, 대기에서 입고한 것과 겹쳐 세지 않는다', async ({ page, app, gas }) => {
  fill(gas, 0, {
    giga1: slot('디카페인 10kg [500ml/100개] ~2027-06-19\n빈브 벨벳 5kg [1L/20개]', '120', '500ml / 1L'),
    large1: slot('디카페인 60kg'), large2: slot('디카페인 60kg')
  });
  inbound(gas, '디카페인', 480, 0, '500ml', { sourceKey: `${todayStr(0)}|large1` });   // 대기 목록에서 입고
  inbound(gas, '디카페인', 100);
  expect(left(gas)).toEqual(['0|giga1(sub1)', '0|large2']);
  await app.open({ mode: 'cold' });
  await expect(page.locator('.cold-pending-chip')).toHaveCount(2);
  const chips = await page.evaluate(() => coldGroupedPending.map(p => [p.vol, p.plannedQty]).sort());
  expect(chips).toEqual([['1L', 20], ['500ml', 480]]);
});

test('주입 다음 근무일까지만 보인다: 금요일 → 월요일, 공휴일은 건너뜀', async ({ page, app }) => {
  await app.open({ mode: 'cold' });
  const shown = (fillingDate, today) => page.evaluate(([f, t]) => {
    const real = getTodayStr;
    getTodayStr = () => t;
    try { return buildGroupedPending([{ sourceKey: f + '|large1', fillingDate: f, product: '디카페인 60kg', vol: '500ml', rawQty: '480', equipName: '대1' }], []).length === 1; }
    finally { getTodayStr = real; }
  }, [fillingDate, today]);
  for (const [f, last, gone] of [
    ['2026-12-18', '2026-12-21', '2026-12-22'],   // 금 → 월
    ['2026-12-21', '2026-12-22', '2026-12-23'],   // 월 → 화
    ['2026-12-24', '2026-12-28', '2026-12-29'],   // 목 → (금 성탄절) → 월
    ['2026-12-31', '2027-01-04', '2027-01-05'],   // 해가 바뀔 때
    ['2027-02-05', '2027-02-10', '2027-02-11']    // 설 연휴
  ]) {
    expect([f, await shown(f, f), await shown(f, last), await shown(f, gone)]).toEqual([f, true, true, false]);
  }
});

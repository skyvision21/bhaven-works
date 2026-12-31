// v7.21.1 · 서버 v4.20.1 기록이 지워지거나 틀어지던 오류 6건
const { test, expect, todayStr, sameMonthDay } = require('./harness');

const ok = r => { if (!r || r.ok === false || r.error) throw new Error(JSON.stringify(r)); return r; };
const monthOf = (gas, d) => gas.get({ action: 'month', year: Number(d.slice(0, 4)), month: Number(d.slice(5, 7)) });
const dayOf = (gas, d) => monthOf(gas, d)[d];
const saveDay = (gas, date, bean, extra = {}) => ok(gas.post({ action: 'saveDaySchedule', payload: {
  date, summary: '', notice: '', slots: { large1: { bean, vol: '1L', qty: '240' } }, ...extra
} }));
const stockOf = (gas, product) => gas.get({ action: 'inventory' }).bean.products.find(p => p.product === product).stockKg;
const says = (app, text) => app.dialogs.filter(d => d.message.includes(text)).length;

async function openCalendar(page, app) {
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'calendar' });
  await page.waitForFunction(() => Object.keys(monthData).length > 0);
  await page.waitForTimeout(400);
}
/* 확인창에서 '취소'를 누른 것처럼 (하네스는 기본이 '확인') */
const answerCancel = page => page.evaluate(() => { window.__asked = []; window.confirm = m => { window.__asked.push(m); return false; }; });
const asked = page => page.evaluate(() => window.__asked);

test.describe('월말 캔 저장', () => {
  const t = todayStr(0);
  const last = new Date(Date.UTC(Number(t.slice(0, 4)), Number(t.slice(5, 7)), 0)).toISOString().slice(0, 10);
  const first = new Date(Date.UTC(Number(t.slice(0, 4)), Number(t.slice(5, 7)), 1)).toISOString().slice(0, 10);

  test('다음 달을 못 읽으면 다음 날 일정을 건드리지 않고 알린다', async ({ page, app, gas, net }) => {
    saveDay(gas, first, '콜드브루 블렌드 20kg', { summary: '납품', notice: '중요 메모' });
    saveDay(gas, last, '콜드브루 블렌드 20kg', { slots: { large1: { bean: '콜드브루 블렌드 20kg', vol: '캔', qty: '240', exp: first } } });
    await openCalendar(page, app);
    await page.evaluate(d => openCalModal(d), last);
    net.failActions.add('month');
    await page.evaluate(() => saveCurrentDay());
    net.failActions.clear();
    const next = dayOf(gas, first);
    expect(next.slots.large1.bean).toBe('콜드브루 블렌드 20kg');
    expect(next.notice).toBe('중요 메모');
    expect(next.summary).toBe('납품');
    expect(says(app, "'캔 생산일'을 붙이지 못했습니다")).toBe(1);
  });

  test('읽을 수 있으면 요약에만 캔 생산일을 붙인다', async ({ page, app, gas }) => {
    saveDay(gas, first, '콜드브루 블렌드 20kg', { summary: '납품', notice: '중요 메모' });
    saveDay(gas, last, '콜드브루 블렌드 20kg', { slots: { large1: { bean: '콜드브루 블렌드 20kg', vol: '캔', qty: '240', exp: first } } });
    await openCalendar(page, app);
    await page.evaluate(d => openCalModal(d), last);
    await page.evaluate(() => saveCurrentDay());
    const next = dayOf(gas, first);
    expect(next.summary).toBe('납품 · 캔 생산일');
    expect(next.slots.large1.bean).toBe('콜드브루 블렌드 20kg');
    expect(next.notice).toBe('중요 메모');
    expect(says(app, '캔 생산일')).toBe(0);
  });
});

test('같은 달이라도 다음 날 일정은 화면의 옛 내용이 아니라 서버의 지금 내용에 캔 생산일만 붙인다', async ({ page, app, gas }) => {
  const ym = todayStr(0).slice(0, 7), d = ym + '-15', n = ym + '-16';
  saveDay(gas, d, '콜드브루 블렌드 20kg');
  saveDay(gas, n, '디카페인 10kg');
  await openCalendar(page, app);
  await page.evaluate(d => openCalModal(d), d);
  saveDay(gas, n, '하우스 블렌드 30kg', { notice: 'B 메모' });   // 그 사이 다른 기기가 다음 날을 고침
  await page.evaluate(() => { document.getElementById('vol_large1').value = '캔'; return saveCurrentDay(); });
  expect(dayOf(gas, d).slots.large1.vol).toBe('캔');
  const next = dayOf(gas, n);
  expect(next.slots.large1.bean).toBe('하우스 블렌드 30kg');
  expect(next.notice).toBe('B 메모');
  expect(next.summary).toBe('캔 생산일');
});

test('응답을 못 받은 완료 체크: 해제한 뒤 다시 눌러도 서버에 반영된다', async ({ page, app, gas, net }) => {
  await app.open({ mode: 'filling' });
  await page.waitForFunction(() => fillingData && fillingData.found);
  const done = () => gas.get({ action: 'filling', date: todayStr(0) }).fillDoneList.includes('large1');
  const tap = async () => { await page.evaluate(() => handleToggleFilling('large1')); await page.waitForTimeout(600); };
  net.dropResponseActions.add('toggleFillingDone');
  await tap();
  net.dropResponseActions.clear();
  expect(done()).toBe(true);
  await page.evaluate(() => fetchFilling());
  await tap();
  expect(done()).toBe(false);
  await tap();
  expect(done()).toBe(true);
});

test('응답을 못 받은 스케줄 저장: 같은 내용을 다시 저장하면 묻지 않고, A → B → A 도 마지막 내용이 남는다', async ({ page, app, gas, net }) => {
  const d = sameMonthDay();
  await openCalendar(page, app);
  const fill = n => page.evaluate(n => { document.getElementById('f_notice').value = n; return saveCurrentDay(); }, n);
  await page.evaluate(d => openCalModal(d), d);
  net.dropResponseActions.add('saveDaySchedule');
  await fill('메모A');
  net.dropResponseActions.clear();
  await fill('메모A');   // 창이 열린 채로 다시 저장
  expect(says(app, '일정이 바뀌었습니다')).toBe(0);
  for (const n of ['메모B', '메모A']) {
    await page.evaluate(d => openCalModal(d), d);
    await fill(n);
    expect(dayOf(gas, d).notice).toBe(n);
  }
  expect(says(app, '일정이 바뀌었습니다')).toBe(0);
});

test.describe('두 기기가 같은 날을 고칠 때', () => {
  const d = todayStr(0);
  const editAfterOther = async (page, app, gas) => {
    await openCalendar(page, app);
    await page.evaluate(d => openCalModal(d), d);
    saveDay(gas, d, '하우스 블렌드 30kg', { notice: 'B 메모' });
  };
  const save = page => page.evaluate(() => { document.getElementById('f_notice').value = 'A 메모'; return saveCurrentDay(); });

  test('취소하면 다른 기기의 내용이 남고 편집창도 그대로다', async ({ page, app, gas }) => {
    await editAfterOther(page, app, gas);
    await answerCancel(page);
    await page.evaluate(() => { window.findCalMissingFields = () => []; });
    await save(page);
    expect((await asked(page)).filter(m => m.includes('일정이 바뀌었습니다'))).toHaveLength(1);
    expect(dayOf(gas, d).notice).toBe('B 메모');
    expect(dayOf(gas, d).slots.large1.bean).toBe('하우스 블렌드 30kg');
    await expect(page.locator('#calModalBackdrop')).toHaveClass(/open/);
    await expect(page.locator('#f_notice')).toHaveValue('A 메모');
  });

  test('확인하면 지금 화면 내용으로 저장한다', async ({ page, app, gas }) => {
    await editAfterOther(page, app, gas);
    await save(page);
    expect(says(app, '일정이 바뀌었습니다')).toBe(1);
    expect(dayOf(gas, d).notice).toBe('A 메모');
  });

  test('서버: 본 내용(baseRev)을 안 보내는 예전 앱은 그대로 저장된다', async ({ gas }) => {
    const rev = dayOf(gas, d).rev;
    expect(rev).toBeTruthy();
    saveDay(gas, d, '하우스 블렌드 30kg');
    const late = gas.post({ action: 'saveDaySchedule', payload: { date: d, notice: '늦음', slots: {}, baseRev: rev } });
    expect(late.error).toContain('[SCHEDULE_CONFLICT]');
    expect(dayOf(gas, d).slots.large1.bean).toBe('하우스 블렌드 30kg');
    saveDay(gas, d, '디카페인 10kg');
    expect(dayOf(gas, d).slots.large1.bean).toBe('디카페인 10kg');
  });
});

test('원두 실사: 남은 묶음을 모두 세면 부족분까지 정리되어 현재고가 센 무게와 같다', async ({ gas }) => {
  const t = todayStr(0);
  saveDay(gas, t, '콜드브루 블렌드 10kg');
  ok(gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'bean_대1', done: true }));   // 재고 없이 투입 → 부족분 10kg
  ok(gas.post({ action: 'beanInbound', payload: { product: '콜드브루 블렌드', kg: 50, roastDate: '2026-12-01' } }));
  ok(gas.post({ action: 'beanInbound', payload: { product: '콜드브루 블렌드', kg: 20, roastDate: '2026-12-05' } }));
  const lots = gas.get({ action: 'inventory' }).bean.products.find(p => p.product === '콜드브루 블렌드').lots;
  expect(stockOf(gas, '콜드브루 블렌드')).toBe(60);
  ok(gas.post({ action: 'beanAdjust', payload: { reason: '실사', lots: [{ lotId: lots[0].id, actualKg: 40 }] } }));
  expect(stockOf(gas, '콜드브루 블렌드')).toBe(50);   // 한 묶음만 세면 부족분은 그대로
  const count = () => ok(gas.post({ action: 'beanAdjust', payload: { reason: '실사', lots: [{ lotId: lots[0].id, actualKg: 40 }, { lotId: lots[1].id, actualKg: 20 }] } }));
  count();
  expect(stockOf(gas, '콜드브루 블렌드')).toBe(60);
  expect(count().result.adjusted).toBe(0);            // 다시 저장해도 더 바뀌지 않음
  expect(stockOf(gas, '콜드브루 블렌드')).toBe(60);
});

test('GiGa 여러 종: 줄마다 적힌 용량의 원두에서 빼고, 창고 카드도 원두별로 나눈다', async ({ page, app, gas }) => {
  const t = todayStr(0);
  ok(gas.post({ action: 'coldSaveCoffee', payload: { name: '[500ml] 빈브 디카', shelfDays: 60, bean: '디카 강배전' } }));
  ok(gas.post({ action: 'coldSaveCoffee', payload: { name: '[1L] 빈브 디카', shelfDays: 60, bean: '디카 약배전' } }));
  ok(gas.post({ action: 'beanInbound', payload: { product: '디카 강배전', kg: 100 } }));
  ok(gas.post({ action: 'beanInbound', payload: { product: '디카 약배전', kg: 100 } }));
  saveDay(gas, t, '', { slots: { giga1: { bean: '빈브 디카 20kg [500ml/100개]\n빈브 디카 10kg [1L/50개] ~2027-02-01', vol: '500ml / 1L', qty: '150' } } });
  gas.clearCache();
  const planned = n => gas.get({ action: 'inventory' }).bean.products.find(p => p.product === n).plannedKg;
  expect([planned('디카 강배전'), planned('디카 약배전')]).toEqual([20, 10]);

  await app.open({ mode: 'warehouse' });
  const row = n => page.locator('#wh_beanSummaryList .bean-sum-row', { hasText: n });
  await expect(row('디카 강배전').locator('.bean-sum-kg')).toHaveText('20kg');
  await expect(row('디카 약배전').locator('.bean-sum-kg')).toHaveText('10kg');
  await expect(row('디카 약배전')).toContainText('빈브 디카 1L');

  const res = ok(gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'bean_G1', done: true }));
  expect(res.bean.changes.map(c => [c.product, c.kg])).toEqual([['디카 강배전', -20], ['디카 약배전', -10]]);
  expect([stockOf(gas, '디카 강배전'), stockOf(gas, '디카 약배전')]).toEqual([80, 90]);
  ok(gas.post({ action: 'toggleWarehouseDone', extractDate: t, itemKey: 'bean_G1', done: false }));
  expect([stockOf(gas, '디카 강배전'), stockOf(gas, '디카 약배전')]).toEqual([100, 100]);
});

test.describe('복사 · 옮기기: 달력에 안 불러온 달', () => {
  const far = todayStr(70);
  const start = async (page, app, gas) => {
    saveDay(gas, far, '하우스 블렌드 20kg', { notice: '기존' });
    await openCalendar(page, app);
    await page.evaluate(d => openCalModal(d), todayStr(0));
    await page.fill('#copyTargetDate', far);
  };

  for (const [fn, word] of [['copyToDate', '이미 일정이 있습니다'], ['moveToDate', '이미 있는 일정이 이 내용으로 바뀝니다']]) {
    test(`${fn}: 이미 있는 일정을 알리고, 취소하면 그대로 둔다`, async ({ page, app, gas }) => {
      await start(page, app, gas);
      const srcBefore = dayOf(gas, todayStr(0));
      await answerCancel(page);
      await page.evaluate(f => window[f](), fn);
      const m = await asked(page);
      expect(m).toHaveLength(1);
      expect(m[0]).toContain(word);
      expect(dayOf(gas, far).notice).toBe('기존');
      expect(dayOf(gas, todayStr(0)).slots).toEqual(srcBefore.slots);
    });

    test(`${fn}: 받을 날을 확인하지 못하면 저장하지 않는다`, async ({ page, app, gas, net }) => {
      await start(page, app, gas);
      net.failActions.add('month');
      await page.evaluate(f => window[f](), fn);
      net.failActions.clear();
      expect(says(app, '확인하지 못해 멈췄습니다')).toBe(1);
      expect(app.postsOf('saveDaySchedule')).toHaveLength(0);
      expect(dayOf(gas, far).notice).toBe('기존');
    });
  }

  test('옮기기 전에 다른 기기가 이 날을 고쳤으면 먼저 묻는다', async ({ page, app, gas }) => {
    await start(page, app, gas);
    saveDay(gas, todayStr(0), '하우스 블렌드 33kg');
    await answerCancel(page);
    await page.evaluate(() => moveToDate());
    expect((await asked(page))[0]).toContain('일정이 바뀌었습니다');
    expect(dayOf(gas, todayStr(0)).slots.large1.bean).toBe('하우스 블렌드 33kg');
    expect(dayOf(gas, far).notice).toBe('기존');
  });
});

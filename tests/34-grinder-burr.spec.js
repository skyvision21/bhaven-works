// v7.20.0 그라인더 버 교체주기: 마지막 교체일 다음 날부터 스케줄 원두량을 더해 60톤(20톤 × 3대)과 비교
const { test, expect, todayStr } = require('./harness');

const ok = r => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
const day = (gas, offset, beans) => ok(gas.post({ action: 'saveDaySchedule', payload: {
  date: todayStr(offset), summary: '', notice: '',
  slots: Object.fromEntries(beans.map((b, i) => ['large' + (i + 1), { bean: b, vol: '1L', qty: '10' }]))
} }));
const save = (gas, p) => gas.post({ action: 'grinderSave', payload: p });
const state = gas => gas.get({ action: 'inventory' }).grinder;

test('서버: 교체일 다음 날부터 더하고, 오늘은 투입 완료한 칸만, 앞으로의 스케줄은 빼고 센다', async ({ gas }) => {
  day(gas, -10, ['블렌드 100kg']);
  day(gas, -5, ['블렌드 200kg', '디카페인 50kg\n에티오피아 30kg', '40kg']);   // 제품 없는 '40kg' 은 세지 않음
  day(gas, 0, ['블렌드 70kg', '디카페인 20kg']);
  day(gas, 1, ['블렌드 500kg']);
  expect(state(gas)).toMatchObject({ ok: true, started: false, usedKg: 0, limitKg: 60000, count: 3 });
  ok(save(gas, { kind: '기준', date: todayStr(-10), carryKg: 1000 }));
  expect(state(gas).usedKg).toBe(1280);
  ok(gas.post({ action: 'toggleWarehouseDone', extractDate: todayStr(0), itemKey: 'bean_대1', done: true }));
  expect(state(gas).usedKg).toBe(1350);
});

test('서버: 지난 달 합계를 기억해도 스케줄을 고치면 바로 다시 계산한다', async ({ gas }) => {
  day(gas, -40, ['블렌드 300kg']);
  ok(save(gas, { kind: '기준', date: todayStr(-45), carryKg: 0 }));
  expect(state(gas).usedKg).toBe(300);
  day(gas, -40, ['블렌드 450kg']);
  expect(state(gas).usedKg).toBe(450);
});

test('서버: 교체하면 0부터 다시 쌓이고 이전 버 사용량이 남으며, 잘못된 입력은 막는다', async ({ gas }) => {
  expect(save(gas, { kind: '교체', date: todayStr(0) }).error).toContain('먼저');
  expect(save(gas, { kind: '기준', date: todayStr(1), carryKg: 0 }).error).toContain('오늘까지만');
  expect(save(gas, { kind: '기준', date: todayStr(-9), carryKg: -5 }).error).toContain('이미 간 양');
  day(gas, -5, ['블렌드 200kg']);
  day(gas, -2, ['블렌드 80kg']);
  ok(save(gas, { kind: '기준', date: todayStr(-9), carryKg: 59000 }));
  expect(save(gas, { kind: '교체', date: todayStr(-9) }).error).toContain('뒤의 날짜');
  ok(save(gas, { kind: '교체', date: todayStr(-3), memo: '=1+1' }));
  const g = state(gas);
  expect(g.usedKg).toBe(80);
  expect(g.history[0]).toMatchObject({ kind: '교체', prevKg: 59200, memo: '=1+1' });
  expect(g.history).toHaveLength(2);
});

test('재고 > 장비·부품: 교체일 넣기 → 막대가 차오름 → 교체하면 0톤', async ({ page, app }) => {
  day(app.gas, -4, ['블렌드 400kg']);
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('bottle'); });
  await expect(page.locator('#grinderArea')).toBeHidden();
  await page.evaluate(() => setInvSubTab('equip'));
  await expect(page.locator('#grBadge')).toHaveText('교체일 입력 필요');
  await page.click('#grFixBtn');
  await page.fill('#gr_date', todayStr(-6));
  await page.fill('#gr_carry', '50');
  await page.click('#grSaveBtn');
  await expect(page.locator('#grUsed')).toHaveText('50.4');
  await expect(page.locator('#grBadge')).toHaveText('버 발주 필요');
  expect(await page.locator('.gr-tank i').evaluate(e => e.style.height)).toBe('84%');
  await page.click('#grSwapBtn');
  await page.click('#grSaveBtn');
  await expect(page.locator('#grUsed')).toHaveText('0.0');
  await expect(page.locator('#grBadge')).toHaveText('정상');
  await expect(page.locator('#grHist tbody tr')).toHaveCount(2);
});

test('보기 전용 기기는 막대만 보이고 교체 버튼이 없다', async ({ page, app }) => {
  ok(save(app.gas, { kind: '기준', date: todayStr(-6), carryKg: 61000 }));
  await app.open({ mode: 'inventory', cfg: { perms: { inventory: 'view' } } });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('equip'); });
  await expect(page.locator('#grBadge')).toHaveText('교체 필요');
  await expect(page.locator('.gr-tank')).toBeVisible();
  await expect(page.locator('.gr-acts')).toHaveCount(0);
});

test('v7.21.0 50톤 발주 알림: 홈에 뜨고, 누르면 버 화면, 발주하면 꺼지고 취소하면 다시, 60톤이면 교체 알림', async ({ page, app }) => {
  const at = kg => ok(save(app.gas, { kind: '기준', date: todayStr(-6), carryKg: kg }));
  at(49900);
  await app.open({ mode: 'home' });
  await page.waitForFunction(() => grinderState && grinderState.usedKg === 49900);
  await expect(page.locator('#hmBurr')).toBeHidden();
  at(50000);
  await page.reload();
  await expect(page.locator('#hmBurr')).toContainText('새 버를 발주해 주세요');
  await page.click('#hmBurr');
  await expect(page.locator('#grBadge')).toHaveText('버 발주 필요');
  await page.click('#grOrderBtn');
  await expect(page.locator('#grBadge')).toHaveText('발주함 · 교체 대기');
  await expect(page.locator('#grOrderBtn')).toHaveCount(0);
  await page.evaluate(() => switchMode('home'));
  await expect(page.locator('#hmBurr')).toBeHidden();
  await page.evaluate(() => openGrinderFromHome());
  await page.click('#grUnorderBtn');
  await expect(page.locator('#grBadge')).toHaveText('버 발주 필요');
  await page.click('#grOrderBtn');
  await expect(page.locator('#grBadge')).toHaveText('발주함 · 교체 대기');
  at(60500);                                                   // 교체일을 고쳐도 발주 표시는 남음
  await page.reload();
  await page.evaluate(() => switchMode('home'));
  await expect(page.locator('#hmBurr')).toContainText('버를 교체해 주세요');
  ok(save(app.gas, { kind: '교체', date: todayStr(0) }));       // 교체하면 지난 발주는 끝
  expect(state(app.gas)).toMatchObject({ usedKg: 0, orderDate: '' });
});

test('v7.21.0 재고 화면이 숨김인 기기에는 홈 발주 알림이 없다', async ({ page, app }) => {
  ok(save(app.gas, { kind: '기준', date: todayStr(-6), carryKg: 55000 }));
  await app.open({ mode: 'home', cfg: { perms: { inventory: 'none' } } });
  await page.evaluate(() => fetchHome());
  await expect(page.locator('#hmBurr')).toBeHidden();
  expect(app.net.calls.filter(c => c.action === 'grinder')).toHaveLength(0);
});

test('v7.29.0 생산한 날 평균: 쉬는 날은 빼고 나누고, 예상 교체일은 쉬는 날을 포함해 계산한다', async ({ page, app }) => {
  day(app.gas, -10, ['블렌드 300kg']);
  day(app.gas, -5, ['블렌드 100kg']);
  day(app.gas, 0, ['블렌드 900kg']);                            // 오늘은 평균에 넣지 않음
  ok(save(app.gas, { kind: '기준', date: todayStr(-1), carryKg: 59000 }));
  expect(state(app.gas)).toMatchObject({ workAvgKg: 200, workDays: 2, avgKg: 40, daysLeft: 25, dueDate: todayStr(25) });
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('equip'); });
  await expect(page.locator('.gr-facts')).toContainText('생산한 날 평균 (최근 4주)200kg생산 2일');
});

test('v7.29.0 서버가 아직 옛 버전이면 예전 하루 평균을 그대로 보여 준다', async ({ page, app }) => {
  day(app.gas, -10, ['블렌드 300kg']);
  ok(save(app.gas, { kind: '기준', date: todayStr(-1), carryKg: 0 }));
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('equip'); });
  await expect(page.locator('.gr-facts')).toContainText('생산한 날 평균');
  await page.evaluate(() => { delete grinderState.workAvgKg; renderGrinderView(); });
  await expect(page.locator('.gr-facts')).toContainText('하루 평균 (최근 4주)30kg');
});

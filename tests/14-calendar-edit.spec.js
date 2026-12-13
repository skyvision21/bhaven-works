// v7.8.2 생산스케줄: 닫기 경고, 단축키, 제품 찾기, 저장 전 빈 칸 알림
const { test, expect, todayStr } = require('./harness');

function dow(ds) { return new Date(ds + 'T12:00:00+09:00').getDay(); }
function wkInMonth(n = 0) {
  const m = todayStr(0).slice(0, 7); const out = [];
  for (let d = -31; d <= 31; d++) { const ds = todayStr(d); if (ds.slice(0, 7) === m && dow(ds) >= 1 && dow(ds) <= 4) out.push(ds); }
  return out[n];
}
function seed(gas) {
  const a = wkInMonth(0), b = wkInMonth(1);
  gas.post({ action: 'saveDaySchedule', payload: { date: a, summary: '', notice: '', slots: {
    large1: { bean: '디카페인', vol: '1L', qty: '240', exp: '2027-03-01' },
    large2: { bean: '하우스 블렌드', vol: '1L', qty: '240' } } } });          // 소비기한 빠짐
  gas.post({ action: 'saveDaySchedule', payload: { date: b, summary: '', notice: '', slots: {
    large1: { bean: '빈브 블랙', vol: '1L', qty: '240', exp: '2027-03-01' } } } });
  return { a, b };
}
async function setup(page, app) {
  const d = seed(app.gas);
  await page.setViewportSize({ width: 1366, height: 1000 });
  await app.open({ mode: 'calendar' });
  return d;
}
function useDialogs(page, answer) {
  const msgs = [];
  page.removeAllListeners('dialog');
  page.on('dialog', async dl => { msgs.push(dl.message()); answer(dl.message()) ? await dl.accept() : await dl.dismiss(); });
  return msgs;
}

test('닫기: 바꾼 게 없으면 묻지 않고, 바꾸면 경고 (취소 시 그대로 열림)', async ({ page, app }) => {
  const { b } = await setup(page, app);
  const msgs = useDialogs(page, () => false);
  await page.evaluate(d => openCalModal(d), b); await page.waitForTimeout(300);
  await page.click('#calModalBackdrop button:has-text("닫기")');
  await expect(page.locator('#calModalBackdrop')).not.toHaveClass(/open/);
  expect(msgs.length).toBe(0);
  await page.evaluate(d => openCalModal(d), b); await page.waitForTimeout(300);
  await page.fill('#qty_large1', '999');
  await page.keyboard.press('Escape');
  expect(msgs.some(m => m.includes('저장하지 않은 변경'))).toBe(true);
  await expect(page.locator('#calModalBackdrop')).toHaveClass(/open/);
  // +90일 같은 버튼 변경도 잡힘 → 이번엔 확인
  page.removeAllListeners('dialog'); page.on('dialog', dl => dl.accept());
  await page.click('#calModalBackdrop .modal-close');
  await expect(page.locator('#calModalBackdrop')).not.toHaveClass(/open/);
});

test('Ctrl+S 저장 → 경고 없이 닫히고 서버에 반영', async ({ page, app }) => {
  const { b } = await setup(page, app);
  const msgs = useDialogs(page, () => true);
  await page.evaluate(d => openCalModal(d), b); await page.waitForTimeout(300);
  await page.fill('#qty_large1', '321');
  await page.keyboard.press('Control+s');
  await expect(page.locator('#calModalBackdrop')).not.toHaveClass(/open/, { timeout: 5000 });
  expect(msgs.length).toBe(0);
  expect(app.postsOf('saveDaySchedule').length).toBeGreaterThan(0);
});

test('저장 전 빈 칸 알림: 취소하면 저장 안 됨 + 빨간 표시, 확인하면 저장', async ({ page, app }) => {
  const { a } = await setup(page, app);
  let accept = false;
  const msgs = useDialogs(page, () => accept);
  await page.evaluate(d => openCalModal(d), a); await page.waitForTimeout(300);
  const before = app.postsOf('saveDaySchedule').length;
  await page.click('#calSaveBtn'); await page.waitForTimeout(300);
  expect(msgs[0]).toContain('대형 2 — 소비기한');
  expect(msgs[0]).not.toContain('대형 1');
  await expect(page.locator('#exp_large2')).toHaveClass(/cal-missing/);
  await expect(page.locator('#calModalBackdrop')).toHaveClass(/open/);
  expect(app.postsOf('saveDaySchedule').length).toBe(before);
  accept = true;
  await page.click('#calSaveBtn');
  await expect(page.locator('#calModalBackdrop')).not.toHaveClass(/open/, { timeout: 5000 });
  expect(app.postsOf('saveDaySchedule').length).toBe(before + 1);
});

test('제품 찾기: 해당 날짜만 강조, 해제하면 원래대로, 휴대폰은 해당 날짜만', async ({ page, app }) => {
  const { a, b } = await setup(page, app);
  await page.selectOption('#calFindProduct', '디카페인');
  await expect(page.locator(`.day-cell[data-date="${a}"]`)).toHaveClass(/find-hit/);
  await expect(page.locator(`.day-cell[data-date="${b}"]`)).not.toHaveClass(/find-hit/);
  await expect(page.locator(`.day-cell[data-date="${a}"] .mini-item.find-hit`)).toHaveCount(1);
  const hits = await page.locator('.day-cell.find-hit').count();
  expect(hits).toBeGreaterThan(0);
  await expect(page.locator('#calFindCount')).toHaveText(`${hits}일`);
  await page.setViewportSize({ width: 390, height: 900 }); await page.waitForTimeout(400);
  await expect(page.locator(`.day-cell[data-date="${b}"]`)).toBeHidden();
  await expect(page.locator(`.day-cell[data-date="${a}"]`)).toBeVisible();
  await page.click('#calFindClear');
  await expect(page.locator('.day-cell.find-hit')).toHaveCount(0);
  await expect(page.locator(`.day-cell[data-date="${b}"]`)).toBeVisible();
});

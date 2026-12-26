// v7.9.2 추출·주입 화면 개선: 예비칸 제거·GiGa 왼쪽, 빈 장비 줄 얇게, 주입완료 표시, 특이사항 위로, 보틀 부족, P라인 글자 통일
const { test, expect, todayStr } = require('./harness');

function seed(gas, { notice = '', b500 = 480 } = {}) {
  for (const d of [-1, 0]) gas.post({ action: 'saveDaySchedule', payload: { date: todayStr(d), summary: '', notice, slots: {
    large1: { bean: '빈브 블랙 60kg', vol: '500ml', qty: '480', exp: '2027-03-01' },
    large5_1: { bean: '하우스 블렌드 20kg', vol: '1L', qty: '80', exp: '2027-03-01' },
    giga1: { bean: '디카페인 10kg', vol: '2L', qty: '20' } }, bottles: { b500, b1000: 80, b2000: 20 } } });
}
async function open(page, app, mode, w = 1440, h = 900) {
  await page.setViewportSize({ width: w, height: h });
  await app.open({ mode }); await page.evaluate(m => switchMode(m), mode); await page.waitForTimeout(500);
}

test('예비칸이 없고 대형 | P라인 | GiGa 세 기둥이 나란히 있다 (추출·주입, v7.28.0)', async ({ page, app }) => {
  seed(app.gas);
  for (const m of ['extract', 'filling']) {
    await open(page, app, m);
    await expect(page.locator(`#view_${m} .reserve-group`)).toHaveCount(0);
    const box = await page.evaluate(m => ['largeA', 'pline', 'giga'].map(g => { const r = document.querySelector(`#view_${m} .${g}-group`).getBoundingClientRect(); return [r.left, r.right, r.top]; }), m);
    expect(box[0][1]).toBeLessThan(box[1][0]); expect(box[1][1]).toBeLessThan(box[2][0]);
    expect(new Set(box.map(b => Math.round(b[2]))).size).toBe(1);
  }
});

test('빈 장비 줄은 작업 있는 줄보다 얇고, P라인 글자는 대형과 같은 크기', async ({ page, app }) => {
  seed(app.gas);
  await open(page, app, 'extract');
  const h = sel => page.locator(sel).first().evaluate(e => e.getBoundingClientRect().height);
  expect(await h('#ex_pline .card.empty')).toBeLessThan((await h('#ex_pline .card:not(.empty)')) * 0.7);
  const fs = sel => page.locator(sel).first().evaluate(e => getComputedStyle(e).fontSize);
  expect(await fs('#ex_pline .card:not(.empty) .card-bean')).toBe(await fs('#ex_largeA .card:not(.empty) .card-bean'));
});

test('주입 완료: 장비 칸에 "주입완료" 문구, 수량은 그대로 보이고 취소선 없음', async ({ page, app }) => {
  seed(app.gas);
  await open(page, app, 'filling');
  const card = page.locator('#fl_largeA > .card').first();
  await card.click();
  await expect(card).toHaveClass(/done/);
  await expect(card.locator('.card-label')).toContainText('주입완료');
  await expect(card.locator('.card-label')).toContainText('대형 1호기');
  await expect(card.locator('.card-qty')).toBeVisible();
  await expect(card.locator('.card-qty')).toHaveText('480개');
  expect(await card.locator('.card-bean').evaluate(e => getComputedStyle(e).textDecorationLine)).toBe('none');
  await expect(card.locator('.done-badge')).toBeHidden();
  await card.click();
  await expect(card.locator('.card-label')).not.toContainText('주입완료');
});

test('특이사항: 없으면 숨김, 있으면 보드 위에 표시', async ({ page, app }) => {
  seed(app.gas);
  await open(page, app, 'extract');
  await expect(page.locator('#ex_noticeBar')).toBeHidden();
  await open(page, app, 'filling');
  await expect(page.locator('#fl_noticeBar')).toBeHidden();
  seed(app.gas, { notice: '오후 2시 설비 점검' });
  await open(page, app, 'extract');
  await expect(page.locator('#ex_noticeBar')).toBeVisible();
  const above = await page.evaluate(() => document.getElementById('ex_noticeBar').getBoundingClientRect().bottom <= document.querySelector('#view_extract .board').getBoundingClientRect().top);
  expect(above).toBe(true);
  await open(page, app, 'filling');
  await expect(page.locator('#fl_noticeBar')).toBeVisible();
  await expect(page.locator('#fl_memoBar')).toBeHidden();
});

test('보틀 지시가 주입 합계보다 적을 때만 부족 표시', async ({ page, app }) => {
  seed(app.gas, { b500: 450 });
  await open(page, app, 'filling');
  await expect(page.locator('#fl_whStatus .wh-short')).toHaveCount(1);
  await expect(page.locator('#fl_whStatus .wh-short')).toHaveText('부족 −30');
  seed(app.gas, { b500: 480 });
  await open(page, app, 'filling');
  await expect(page.locator('#fl_whStatus .wh-short')).toHaveCount(0);
});

test('태블릿·휴대폰에서도 GiGa 묶음이 접히지 않는다', async ({ page, app }) => {
  seed(app.gas);
  for (const [w, h] of [[1024, 768], [390, 844]]) {
    await open(page, app, 'filling', w, h);
    expect(await page.locator('#fl_giga .card').first().evaluate(e => e.getBoundingClientRect().height)).toBeGreaterThan(30);
  }
});

test('주입 특이사항: 메모가 없으면 전체 폭, 둘 다 있으면 나란히', async ({ page, app }) => {
  seed(app.gas, { notice: '오후 2시 설비 점검' });
  await open(page, app, 'filling');
  const w = sel => page.locator(sel).evaluate(e => e.getBoundingClientRect().width);
  expect(await w('#fl_noticeBar')).toBeGreaterThan((await w('#view_filling .footer-bars')) - 4);
  for (const d of [-1, 0]) app.gas.post({ action: 'saveDaySchedule', payload: { date: todayStr(d), summary: '', notice: '오후 2시 설비 점검',
    slots: { large1: { bean: '빈브 블랙 60kg', vol: '500ml', qty: '480' } }, bottles: { b500: 480, memo: '라벨 새 디자인 사용' } } });
  await open(page, app, 'filling');
  await expect(page.locator('#fl_memoBar')).toBeVisible();
  const half = (await w('#view_filling .footer-bars')) / 2;
  expect(await w('#fl_noticeBar')).toBeLessThan(half + 10);
});

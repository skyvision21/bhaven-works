// v7.8.1 생산스케줄 개선 검사
const { test, expect, todayStr } = require('./harness');

function dow(ds) { return new Date(ds + 'T12:00:00+09:00').getDay(); }
function findInMonth(pred) {
  const m = todayStr(0).slice(0, 7);
  for (let d = -31; d <= 31; d++) { const ds = todayStr(d); if (ds.slice(0, 7) === m && pred(ds)) return ds; }
  return null;
}
function seed(gas) {
  const wk = findInMonth(ds => dow(ds) >= 1 && dow(ds) <= 4);
  const sat = findInMonth(ds => dow(ds) === 6);
  gas.post({ action: 'saveDaySchedule', payload: { date: wk, summary: '', notice: '',
    slots: { large1: { bean: '아주아주 긴 이름의 싱글오리진 에티오피아 예가체프', vol: '1L', qty: '240' }, plineA1: { bean: '디카페인', vol: '500ml', qty: '480' } },
    bottles: { b500: 480, b1000: 240, b2000: 60 } } });
  gas.post({ action: 'saveDaySchedule', payload: { date: sat, summary: '', notice: '',
    slots: { large1: { bean: '디카페인', vol: '1L', qty: '200' }, large2: { bean: '하우스 블렌드', vol: '1L', qty: '200' }, large3: { bean: 'X' } } } });
  return { wk, sat };
}

test('월간: 제품명은 한 줄 유지, 오늘 칸 테두리, 이동 버튼 통합', async ({ page, app }) => {
  const { wk } = seed(app.gas);
  await page.setViewportSize({ width: 1366, height: 1000 });
  await app.open({ mode: 'calendar' });
  const item = page.locator(`.day-cell[data-date="${wk}"] .mini-item`).first();
  await expect(item).toBeVisible();
  expect(await item.evaluate(el => getComputedStyle(el).whiteSpace)).toBe('nowrap');
  await expect(page.locator('.day-cell.today')).toHaveCount(1);
  expect(await page.locator('.day-cell.today').evaluate(el => getComputedStyle(el).boxShadow)).toContain('inset');
  await expect(page.locator('#monthNavArea')).not.toContainText('이동 📅');
  await expect(page.locator('.cal-title-picker #calJumpPicker')).toHaveCount(1);
});

test('보틀 스위치: 끄면 숨고, 새로 열어도 유지', async ({ page, app }) => {
  const { wk } = seed(app.gas);
  await page.setViewportSize({ width: 1366, height: 1000 });
  await app.open({ mode: 'calendar' });
  const b = page.locator(`.day-cell[data-date="${wk}"] .cell-bottles`);
  await expect(b).toContainText('500:480');
  await page.click('#calBottleToggle');
  await expect(b).toHaveCount(0);
  await page.reload(); await page.waitForTimeout(800);
  await expect(page.locator(`.day-cell[data-date="${wk}"] .cell-bottles`)).toHaveCount(0);
  await page.click('#calBottleToggle');
  await expect(page.locator(`.day-cell[data-date="${wk}"] .cell-bottles`)).toHaveCount(1);
});

test('금·토·일 생산: 건수 배지(X 제외)', async ({ page, app }) => {
  const { sat } = seed(app.gas);
  await page.setViewportSize({ width: 1366, height: 1000 });
  await app.open({ mode: 'calendar' });
  const badge = page.locator(`.day-cell[data-date="${sat}"] .wkend-prod`);
  await expect(badge).toContainText('2건');
});

test('휴대폰: 날짜 목록 보기, 가로 넘침 없음, 크기 바뀌면 전환', async ({ page, app }) => {
  seed(app.gas);
  await page.setViewportSize({ width: 390, height: 900 });
  await app.open({ mode: 'calendar' });
  await expect(page.locator('#cal_grid.is-list')).toHaveCount(1);
  await expect(page.locator('#cal_grid .other-month')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(392);
  await page.setViewportSize({ width: 1366, height: 1000 });
  await page.waitForTimeout(400);
  await expect(page.locator('#cal_grid.is-list')).toHaveCount(0);
});

test('입력 창: 제품 미선택 흐리게 + 빈 장비 접기/펼치기', async ({ page, app }) => {
  const { wk } = seed(app.gas);
  await page.setViewportSize({ width: 1366, height: 1000 });
  await app.open({ mode: 'calendar' });
  await page.evaluate(d => openCalModal(d), wk);
  await page.waitForTimeout(400);
  await expect(page.locator('#bean_large1')).not.toHaveClass(/is-empty/);
  await expect(page.locator('#bean_large4')).toHaveClass(/is-empty/);
  await page.check('#calFoldEmpty');
  await expect(page.locator('#bean_large4')).toBeHidden();
  await expect(page.locator('#bean_large1')).toBeVisible();
  const chip = page.locator('.cal-fold-chip', { hasText: '대형 4' });
  await chip.click();
  await expect(page.locator('#bean_large4')).toBeVisible();
  // 다시 열어도 접기 상태 유지
  await page.evaluate(() => closeCalModal && closeCalModal());
  await page.evaluate(d => openCalModal(d), wk);
  await page.waitForTimeout(400);
  await expect(page.locator('#calFoldEmpty')).toBeChecked();
  await expect(page.locator('#bean_large4')).toBeHidden();
});

// v7.17.1 품질 농도 화면의 '오늘 생산'·원터치 불러오기는 주입 기준(주입일 = 전날 추출분), v7.17.2 제조일(LOT)은 추출일
const { test, expect, todayStr } = require('./harness');

async function openQc(page, app) {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await app.open({ mode: 'quality' });
  await page.evaluate(() => { switchMode('quality'); setQcSubTab('conc'); });
  await page.waitForTimeout(700);
}

test('오늘 주입 = 어제 추출 스케줄, 제조일은 추출일(어제)로 채움', async ({ page, app }) => {
  const g = app.gas;
  g.post({ action: 'saveDaySchedule', payload: { date: todayStr(-1), slots: { large1: { bean: '어제 원두 20kg', vol: '1L', qty: '60' }, large2: { bean: '' }, large3: { bean: '' }, giga1: { bean: '' } } } });
  g.post({ action: 'saveDaySchedule', payload: { date: todayStr(0), slots: { large1: { bean: '오늘 원두 20kg', vol: '500ml', qty: '50' }, large2: { bean: '' }, large3: { bean: '' }, giga1: { bean: '' } } } });
  g.clearCache();
  await openQc(page, app);
  // 서버에는 추출일(어제)로 물어봄
  const box = page.locator('#qcProdCards');
  await expect(box.locator('.qc-pc-sec')).toContainText('오늘 주입');
  const y = todayStr(-1);
  await expect(box.locator('.qc-pc-sec')).toContainText(`${Number(y.slice(5, 7))}/${Number(y.slice(8))} 추출분`);
  await expect(box.locator(':scope > .qc-pc', { hasText: '어제 원두' })).toBeVisible();
  await expect(box.locator(':scope > .qc-pc', { hasText: '오늘 원두' })).toHaveCount(0);
  const chips = page.locator('#qcSchedChips .qc-sched-chip');
  await expect(chips).toHaveCount(1);
  await expect(chips.first()).toContainText('어제 원두');
  await chips.first().click();
  await expect(page.locator('#qc_mfgDate')).toHaveValue(todayStr(-1));
  // 추출일 LOT로 측정하면 '측정 완료'
  await page.fill('#qc_tds', '3.6');
  await page.locator('#qcSaveBtn').click();
  await expect(box.locator(':scope > .qc-pc', { hasText: '어제 원두' })).toContainText('측정 완료');
  const last = app.postsOf('saveQuality').slice(-1)[0].body;
  expect(last.payload.mfgDate).toBe(todayStr(-1));
  expect(last.scheduleDate).toBe(todayStr(-1));
  expect(app.errors).toEqual([]);
});

test('전일 주입 버튼 = 그저께 추출분, 추출 없으면 안내 문구', async ({ page, app }) => {
  const g = app.gas;
  g.post({ action: 'saveDaySchedule', payload: { date: todayStr(-2), slots: { large1: { bean: '그저께 원두 10kg', vol: '1L', qty: '30' }, large2: { bean: '' }, large3: { bean: '' }, giga1: { bean: '' } } } });
  g.post({ action: 'saveDaySchedule', payload: { date: todayStr(-1), slots: { large1: { bean: '' }, large2: { bean: '' }, large3: { bean: '' }, giga1: { bean: '' } } } });
  g.clearCache();
  await openQc(page, app);
  await expect(page.locator('#qcSchedChips')).toContainText('주입할 제품이 없습니다');
  await page.getByRole('button', { name: '전일 주입' }).click();
  await expect(page.locator('#qcSchedChips .qc-sched-chip').first()).toContainText('그저께 원두');
  await expect(page.locator('#qc_schedDate')).toHaveValue(todayStr(-1));
  expect(app.errors).toEqual([]);
});

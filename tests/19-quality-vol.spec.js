// v7.9.6 품질: 같은 원두라도 용량·배수(500ml=5.5배, 1L=3배)로 나눠 기록·비교
const { test, expect, todayStr } = require('./harness');

function seedVol(gas) {
  for (let d = -6; d <= 0; d++) {
    gas.post({ action: 'saveQuality', payload: { mfgDate: todayStr(d), product: '빈브 블랙', equip: '대형 1호기', vol: '500ml', ratio: '5.5', brix: 2.6, tds: d === 0 ? 2.15 : 2.2, ph: 5.1, temp: 20 } });
    gas.post({ action: 'saveQuality', payload: { mfgDate: todayStr(d), product: '빈브 블랙', equip: '대형 2호기', vol: '1L', ratio: '3', brix: 4.6, tds: d === 0 ? 3.85 : 3.8, ph: 5.0, temp: 20 } });
  }
  gas.post({ action: 'saveQuality', payload: { mfgDate: todayStr(-8), product: '빈브 블랙', equip: '대형 1호기', brix: 3.0, tds: 2.9, ph: 5.0, temp: 20 } });
  gas.post({ action: 'saveQuality', payload: { mfgDate: todayStr(0), product: '빈브 디카', equip: 'P1호기', vol: '500ml', ratio: '5.5', brix: 2.5, tds: 2.1, ph: 5.2, temp: 20 } });
}
async function openQc(page, app) {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await app.open({ mode: 'quality' });
  await page.evaluate(() => { switchMode('quality'); setQcSubTab('conc'); });
  await page.waitForTimeout(700);
}

test('서버: 용량·배수 저장/수정/읽기, 옛 기록은 빈 값', async ({ app }) => {
  seedVol(app.gas);
  const sh = app.gas.sheet('품질_농도기록');
  expect(sh.rows[0].slice(11, 13)).toEqual(['용량', '배수']);
  const withVol = sh.rows.slice(1).filter(r => r && r[3] === '빈브 블랙' && r[11] === '1L');
  expect(withVol.length).toBe(7);
  expect(String(withVol[0][12])).toBe('3');
  const old = sh.rows.slice(1).find(r => r && r[3] === '빈브 블랙' && !r[11]);
  expect(old).toBeTruthy();
});

test('제품 카드가 제품+용량으로 나뉘고, 배수 표시, 카드로 용량까지 걸러보기', async ({ page, app }) => {
  seedVol(app.gas);
  await openQc(page, app);
  await page.evaluate(() => { qcProdMoreOpen = true; renderQcProdCards(); });   // v7.14.5 오늘 스케줄에 없는 제품은 접혀 있음
  const black = page.locator('#qcProdCards .qc-pc', { hasText: '빈브 블랙' });
  await expect(black).toHaveCount(3); // 500ml, 1L, 용량 미지정
  const c500 = black.filter({ hasText: '500ml' });
  await expect(c500).toContainText('5.5배수');
  await expect(c500.locator('.qc-pc-flag')).toHaveCount(0); // 500ml끼리만 비교 → 평소와 같음
  await expect(black.filter({ hasText: '1L' })).toContainText('3배수');
  await c500.click();
  await expect(page.locator('#qc_filterVol')).toHaveValue('500ml');
  const rows = page.locator('#qcHistoryTbody tr.qc-row');
  expect(await rows.count()).toBe(7);
  await expect(page.locator('#qcHistoryTbody')).not.toContainText('3배');
});

test('입력: 용량 없으면 저장 안 함, 저장 시 용량·배수 전송, 수정 시 불러옴', async ({ page, app }) => {
  seedVol(app.gas);
  await openQc(page, app);
  await page.evaluate(() => { setQcProductValue('빈브 블랙'); });
  await page.fill('#qc_tds', '2.2');
  const before = app.postsOf('saveQuality').length;
  await page.evaluate(() => submitQcRecord());
  await page.waitForTimeout(300);
  expect(app.postsOf('saveQuality').length).toBe(before);
  await page.selectOption('#qc_vol', '1L');
  await page.evaluate(() => onQcVolOrProductChange());
  await expect(page.locator('#qc_ratio')).toHaveValue('3');
  await page.evaluate(() => submitQcRecord());
  await page.waitForTimeout(800);
  const last = app.postsOf('saveQuality').slice(-1)[0].body;
  expect(last.payload.vol).toBe('1L');
  expect(String(last.payload.ratio)).toBe('3');
  await page.locator('#qcHistoryTbody tr.qc-row').first().locator('td').nth(2).click();
  await expect(page.locator('#qc_vol')).not.toHaveValue('');
});

test('제품별 카드: 같은 날 여러 장비에서 잰 같은 제품·용량은 평균을 함께 보여 준다', async ({ page, app }) => {
  const t = todayStr(0);
  app.gas.post({ action: 'saveQuality', payload: { mfgDate: t, product: '하우스 블렌드', equip: '대형 1호기', vol: '1L', ratio: '3', brix: 4.0, tds: 3.6, ph: 5.0, temp: 20 } });
  app.gas.post({ action: 'saveQuality', payload: { mfgDate: t, product: '하우스 블렌드', equip: '대형 2호기', vol: '1L', ratio: '3', brix: 4.4, tds: 3.8, ph: 5.2, temp: 20 } });
  app.gas.post({ action: 'saveQuality', payload: { mfgDate: t, product: '하우스 블렌드', equip: 'GiGa 1호기', vol: '1L', ratio: '3', brix: 4.6, tds: 4.0, ph: 5.1, temp: 20 } });
  app.gas.post({ action: 'saveQuality', payload: { mfgDate: t, product: '싱글 오리진', equip: '대형 3호기', vol: '500ml', ratio: '5', brix: 2.5, tds: 2.1, ph: 5.2, temp: 20 } });
  await openQc(page, app);
  const card = page.locator('#qcProdCards .qc-pc', { hasText: '하우스 블렌드' });
  await expect(card.locator('.qc-pc-avg')).toContainText('같은 날 3대 평균');
  await expect(card.locator('.qc-pc-avg')).toContainText('3.80%');     // TDS (3.6 + 3.8 + 4.0) / 3
  await expect(card.locator('.qc-pc-avg')).toContainText('4.33%');     // Brix
  await expect(card.locator('.qc-pc-avg')).toContainText('5.10');      // pH
  await expect(page.locator('#qcProdCards .qc-pc', { hasText: '싱글 오리진' }).locator('.qc-pc-avg')).toHaveCount(0);   // 장비 1대면 없음
  expect(app.errors).toEqual([]);
});

test('v7.14.5 제품별 카드: 오늘 스케줄 제품만 위에(측정 전 먼저), 나머지는 \'다른 제품 N개 보기\'로 접는다', async ({ page, app }) => {
  const t = todayStr(0), g = app.gas;
  g.post({ action: 'saveDaySchedule', payload: { date: todayStr(-1), slots: { large1: { bean: '하우스 블렌드 20kg', vol: '1L', qty: '60' }, large2: { bean: '새 원두 10kg', vol: '500ml', qty: '50' }, large3: { bean: '' }, giga1: { bean: '' } } } });
  g.post({ action: 'saveQuality', payload: { mfgDate: todayStr(-1), product: '하우스 블렌드', equip: '대형 1호기', vol: '1L', ratio: '3', brix: 4.0, tds: 3.6, ph: 5.0, temp: 20 } });
  g.post({ action: 'saveQuality', payload: { mfgDate: todayStr(-3), product: '싱글 오리진', equip: '대형 3호기', vol: '500ml', ratio: '5', brix: 2.5, tds: 2.1, ph: 5.2, temp: 20 } });
  g.post({ action: 'saveQuality', payload: { mfgDate: todayStr(-2), product: '디카페인', equip: '대형 2호기', vol: '1L', ratio: '3', brix: 3.5, tds: 3.0, ph: 5.1, temp: 20 } });
  g.clearCache();
  await openQc(page, app);
  const box = page.locator('#qcProdCards');
  await expect(box.locator('.qc-pc-sec')).toContainText('오늘 주입');
  await expect(box.locator('.qc-pc-sec')).toContainText('측정 1/2');
  const top = box.locator(':scope > .qc-pc');
  await expect(top).toHaveCount(2);
  await expect(top.nth(0)).toContainText('새 원두');                 // 측정 전이 먼저
  await expect(top.nth(0)).toContainText('측정 전');
  await expect(top.nth(0)).toContainText('아직 측정 기록이 없는 제품');
  await expect(top.nth(1)).toContainText('하우스 블렌드');
  await expect(top.nth(1)).toContainText('측정 완료');
  const more = box.locator('.qc-pc-more');
  const nOther = await more.locator('.qc-pc').count();
  await expect(more.locator('summary')).toHaveText(`다른 제품 ${nOther}개 보기`);
  await expect(more.locator('.qc-pc').first()).toBeHidden();
  await more.locator('summary').click();
  await expect(more.locator('.qc-pc', { hasText: '싱글 오리진' })).toBeVisible();
  await expect(more.locator('.qc-pc', { hasText: '디카페인' })).toBeVisible();
  await expect(more.locator('summary')).toHaveText(`다른 제품 ${nOther}개 접기`);
  expect(app.errors).toEqual([]);
});

test('v7.14.5 제품별 카드: 스케줄이 없는 날은 지금처럼 전체를 보여 준다', async ({ page, app }) => {
  app.gas.post({ action: 'saveDaySchedule', payload: { date: todayStr(-1), slots: { large1: { bean: '' }, large2: { bean: '' }, large3: { bean: '' }, giga1: { bean: '' } } } });
  app.gas.post({ action: 'saveQuality', payload: { mfgDate: todayStr(-3), product: '싱글 오리진', equip: '대형 3호기', vol: '500ml', ratio: '5', brix: 2.5, tds: 2.1, ph: 5.2, temp: 20 } });
  await openQc(page, app);
  await expect(page.locator('#qcProdCards .qc-pc-sec')).toHaveCount(0);
  await expect(page.locator('#qcProdCards > .qc-pc', { hasText: '싱글 오리진' })).toBeVisible();
  await expect(page.locator('#qcProdCards .qc-pc-more')).toHaveCount(0);
  expect(app.errors).toEqual([]);
});

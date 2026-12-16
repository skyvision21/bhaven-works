// v7.9.5 품질·재고 화면: 왼쪽 현황 + 오른쪽 입력
const { test, expect, todayStr } = require('./harness');

function seedQc(gas) {
  for (let d = -6; d <= 0; d++) gas.post({ action: 'saveQuality', payload: { mfgDate: todayStr(d), product: '하우스 블렌드', equip: '대형 1', brix: 3.9, tds: d === 0 ? 3.9 : 3.3, ph: 5.0, temp: 20 } });
  gas.post({ action: 'saveQuality', payload: { mfgDate: todayStr(0), product: '디카페인', equip: '대형 2', brix: 3.4, tds: 2.9, ph: 5.1, temp: 20 } });
}
async function openQc(page, app, sub) {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await app.open({ mode: 'quality' });
  await page.evaluate(s => { switchMode('quality'); setQcSubTab(s); }, sub || 'conc');
  await page.waitForTimeout(700);
}
const box = (page, sel) => page.locator(sel).first().evaluate(e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width }; });

test('품질 농도: 입력은 오른쪽, 제품 카드(추세·평소 대비 표시), 카드로 이력 걸러보기, 줄 눌러 수정', async ({ page, app }) => {
  seedQc(app.gas);
  await openQc(page, app, 'conc');
  await page.evaluate(() => { qcProdMoreOpen = true; renderQcProdCards(); });   // v7.14.5 오늘 스케줄에 없는 제품은 접혀 있음
  const main = await box(page, '#qcConcSection .qc-main'), side = await box(page, '#qcConcSection .qc-side');
  expect(side.x).toBeGreaterThan(main.x + main.w - 2);
  const card = page.locator('#qcProdCards .qc-pc', { hasText: '하우스 블렌드' });
  await expect(card).toHaveCount(1);
  await expect(card.locator('.qc-pc-flag')).toContainText('평소보다 ↑');
  await expect(card.locator('svg.qc-spark')).toHaveCount(1);
  await card.click();
  await expect(page.locator('#qc_filterProduct')).toHaveValue('하우스 블렌드');
  await expect(page.locator('#qcHistoryTbody')).not.toContainText('디카페인');
  await page.locator('#qcHistoryTbody tr.qc-row').first().locator('td').nth(2).click();
  await expect(page.locator('#qcEditBanner')).toHaveClass(/show/);
});

test('품질 위생: 오늘 점검 카드 5개, 점검자 없으면 저장 안 함, 적합 한 번에 기록, 부적합은 오른쪽 입력으로', async ({ page, app }) => {
  await openQc(page, app, 'hygiene');
  await expect(page.locator('#hygTodayList .hyg-ti')).toHaveCount(5);
  await expect(page.locator('#hygWeekMatrix tbody tr')).toHaveCount(5);
  await expect(page.locator('#hygWeekMatrix thead th')).toHaveCount(8);
  const before = app.postsOf('saveHygiene').length;
  await page.locator('#hygTodayList .hyg-ti').nth(0).locator('button.ok').click();
  await page.waitForTimeout(300);
  expect(app.postsOf('saveHygiene').length).toBe(before);
  await page.fill('#hygTodayInspector', '김현장');
  await page.locator('#hygTodayList .hyg-ti').nth(0).locator('button.ok').click();
  await expect(page.locator('#hygTodayList .hyg-ti').nth(0)).toHaveClass(/ok/);
  expect(app.postsOf('saveHygiene').length).toBe(before + 1);
  await expect(page.locator('#hygTodaySummary')).toContainText('1개 완료');
  await page.locator('#hygTodayList .hyg-ti').nth(3).locator('button.bad').click();
  await expect(page.locator('#hyg_result')).toHaveValue('부적합');
  await expect(page.locator('#hyg_item')).toHaveValue(/냉장창고/);
  expect(app.postsOf('saveHygiene').length).toBe(before + 1);
});

test('재고: 오른쪽 입력, 게이지 카드, 발주 필요 요약·상태 거르기, 카드 눌러 수정, 카드/표 전환 기억', async ({ page, app }) => {
  // v7.12.0: 보틀은 장부 화면이라 기준 카드 화면은 장비·부품 탭으로 확인
  app.gas.post({ action: 'invReplaceTab', tab: 'equip', items: [
    { id: 'E1', category: '필터·소모품', name: '추출 필터 백', stockQty: 40, safetyQty: 20 },
    { id: 'E2', category: '예비부품', name: '실리콘 가스켓', stockQty: 4, safetyQty: 6 },
    { id: 'E3', category: '계측기', name: '굴절계', stockQty: 2, safetyQty: 1 }] });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { localStorage.removeItem('bhaven_inv_view'); invView = 'cards'; switchMode('inventory'); setInvSubTab('equip'); });
  await page.waitForTimeout(800);
  const main = await box(page, '#view_inventory .qc-main'), side = await box(page, '#view_inventory .qc-side');
  expect(side.x).toBeGreaterThan(main.x + main.w - 2);
  await expect(page.locator('#invCards .inv-card')).toHaveCount(3);
  await expect(page.locator('#invCards .inv-card').first()).toContainText('실리콘 가스켓');      // 문제 품목이 앞
  await expect(page.locator('#invSummary .inv-sum-big')).toContainText('발주 필요');
  await expect(page.locator('#invSummary .inv-sum-big b')).toContainText('1');
  await page.locator('#invSummary button', { hasText: '발주필요' }).click();
  await expect(page.locator('#invCards .inv-card')).toHaveCount(1);
  await page.locator('#invSummary button', { hasText: '전체' }).click();
  await expect(page.locator('#invCards .inv-card')).toHaveCount(3);
  await page.locator('#invCards .inv-card', { hasText: '굴절계' }).click();
  await expect(page.locator('#invEditBanner')).toHaveClass(/show/);
  await expect(page.locator('#inv_f_name')).toHaveValue('굴절계');
  await page.click('#invViewTable');
  await expect(page.locator('#invTableWrap')).toBeVisible();
  await expect(page.locator('#invCards')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('bhaven_inv_view'))).toBe('table');
});

test('좁은 화면(1100px)에서는 입력 칸이 위로 쌓인다', async ({ page, app }) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  await app.open({ mode: 'quality' });
  await page.evaluate(() => { switchMode('quality'); setQcSubTab('conc'); });
  await page.waitForTimeout(500);
  const main = await box(page, '#qcConcSection .qc-main'), side = await box(page, '#qcConcSection .qc-side');
  expect(side.y).toBeLessThan(main.y);
});

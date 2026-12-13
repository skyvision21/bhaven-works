// 품질관리(Brix · TDS · pH · 위생점검): 저장, 빈 값 차단, 제품별 조회, 삭제
const { test, expect } = require('./harness');

async function openQuality(page, app) {
  await app.open({ mode: 'quality' });
  await expect(page.locator('#qcHistoryTbody')).toContainText('콜드브루 블렌드', { timeout: 10000 });
}
async function pickProduct(page, name) {
  const sel = page.locator('#qc_product');
  const has = await sel.locator('option', { hasText: name }).count();
  if (!has) {   // 목록에 없으면(등록 제품 기준) 첫 제품 사용
    const first = await sel.locator('option:not([value=""])').first().getAttribute('value');
    await sel.selectOption(first);
    return first;
  }
  const val = await sel.locator('option', { hasText: name }).first().getAttribute('value');
  await sel.selectOption(val);
  return val;
}

test('농도를 저장하면 기록 목록과 시트에 나타난다', async ({ page, app }) => {
  await openQuality(page, app);
  const prod = await pickProduct(page, '디카페인');
  await page.fill('#qc_brix', '3.90');
  await page.fill('#qc_ph', '5.20');
  await page.selectOption('#qc_vol', '500ml'); // v7.9.6: 용량 필수
  await page.click('#qcSaveBtn');
  await expect(page.locator('#toast')).toContainText('저장되었습니다');
  expect(app.postsOf('saveQuality').length).toBe(1);
  const recs = app.gas.get({ action: 'quality', force: '1' }).records;
  expect(recs.some(r => r.product === prod && r.brix === 3.9 && r.ph === 5.2)).toBe(true);
});

test('값을 하나도 넣지 않으면 서버로 보내지 않는다', async ({ page, app }) => {
  await openQuality(page, app);
  await pickProduct(page, '콜드브루 블렌드');
  await page.click('#qcSaveBtn');
  await expect(page.locator('#toast')).toContainText(/TDS, Brix 또는 pH/);
  expect(app.postsOf('saveQuality').length).toBe(0);
});

test('제품을 고르면 그 제품 기록만 보인다', async ({ page, app }) => {
  app.gas.post({ action: 'saveQuality', payload: { product: '디카페인', brix: 3.8 } });
  await openQuality(page, app);
  await page.selectOption('#qc_filterProduct', { label: /디카페인/ }).catch(async () => {
    const v = await page.locator('#qc_filterProduct option', { hasText: '디카페인' }).first().getAttribute('value');
    await page.selectOption('#qc_filterProduct', v);
  });
  await expect(page.locator('#qcHistoryTbody')).toContainText('디카페인');
  await expect(page.locator('#qcHistoryTbody')).not.toContainText('콜드브루 블렌드');
});

test('기록을 삭제하면 시트에서도 지워진다', async ({ page, app }) => {
  await openQuality(page, app);
  const before = app.gas.get({ action: 'quality', force: '1' }).records.length;
  const id = app.gas.get({ action: 'quality', force: '1' }).records[0].id;
  await page.evaluate(i => deleteQcRecord(i), id);
  await expect(page.locator('#toast')).toContainText('삭제되었습니다');
  expect(app.gas.get({ action: 'quality', force: '1' }).records.length).toBe(before - 1);
});

test('위생점검을 저장할 수 있다', async ({ page, app }) => {
  await openQuality(page, app);
  await page.click('#qcTabHyg');
  await page.fill('#hyg_item', '작업자 손 세척 확인');
  await page.fill('#hyg_inspector', '테스트');
  await page.click('#hygSaveBtn');
  await expect.poll(() => app.gas.get({ action: 'quality', force: '1' }).hygieneRecords.length).toBe(1);
});

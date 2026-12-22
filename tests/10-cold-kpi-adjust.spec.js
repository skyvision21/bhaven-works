// 냉장창고: 총 재고 보틀/캔 분리 표시, 실사 조정에서 수량이 같아도 박스입수 수정 반영
const { test, expect, todayStr } = require('./harness');

function lotOf(gas, product, vol) {
  return (gas.get({ action: 'cold', force: '1' }).stock || []).find(l => l.product === product && l.vol === vol);
}
async function openAdjust(page, product, vol) {
  await expect(page.locator('#view_cold')).toContainText(product, { timeout: 10000 });
  await page.evaluate(([p, v]) => {
    const idx = coldUnifiedLots.findIndex(l => l.product === p && l.vol === v);
    openColdOutModal(idx, '조정');
    setColdOutType('조정');
  }, [product, vol]);
  await expect(page.locator('#coldOutModalBackdrop')).toHaveClass(/open/);
}

test('총 완제품 재고가 보틀과 캔으로 나뉘어 보인다', async ({ page, app }) => {
  app.gas.post({ action: 'coldInboundBatch', payload: { product: '콜드브루 블렌드', mfgDate: todayStr(-1), expDate: todayStr(59), lines: [{ vol: '캔', perBox: 24, boxes: 2, pcs: 5, location: '가용' }] } });
  await app.open({ mode: 'cold' });
  // 시드: 1L 12×10=120, 500ml 24×10=240 → 보틀 360 / 캔 53
  await expect(page.locator('#coldKpiTotal .is-bottle .t-qty')).toContainText('360개');
  await expect(page.locator('#coldKpiTotal .is-can .t-qty')).toContainText('53개');
  await expect(page.locator('#coldKpiTotal .is-can .t-box')).toContainText('2박스 + 5개');
  await expect(page.locator('#coldKpiTotalSub')).toContainText('총 413개');
  await expect(page.locator('#coldKpiVolBars [data-vol-filter="500ml"] .v-qty')).toContainText('240');
  await expect(page.locator('#coldKpiVolBars [data-vol-filter="1L"] .v-qty')).toContainText('120');
  await expect(page.locator('#coldKpiVolBars [data-vol-filter="캔"]')).toHaveCount(0);   // 캔은 타일 하나로만
  await expect(page.locator('#view_cold .v-track')).toHaveCount(0);                      // 그래프 없음
});

test('캔이 없으면 캔 0 으로 표시된다', async ({ page, app }) => {
  await app.open({ mode: 'cold' });
  await expect(page.locator('#coldKpiTotal .is-bottle .t-qty')).toContainText('360개');
  await expect(page.locator('#coldKpiTotal .is-can .t-qty')).toContainText('0개');
  await expect(page.locator('#coldKpiVolBars [data-vol-filter="캔"]')).toHaveCount(0);
});

test('실사 수량이 같아도 박스입수를 바꾸면 저장되고 재고 박스 환산이 바뀐다', async ({ page, app }) => {
  await app.open({ mode: 'cold' });
  expect(lotOf(app.gas, '콜드브루 블렌드', '1L').perBox).toBe(12);
  await openAdjust(page, '콜드브루 블렌드', '1L');
  await page.fill('#co_perBox', '10');
  await page.fill('#co_boxes', '12');     // 10입 × 12박스 = 120개 (현재고와 같음)
  await page.fill('#co_pcs', '0');
  await page.click('#co_saveBtn');
  await expect(page.locator('#coldOutModalBackdrop')).not.toHaveClass(/open/);
  await expect(page.locator('#toast')).toContainText('박스입수 12→10');
  expect(app.dialogs.some(d => /조정할 차이가 없습니다/.test(d.message))).toBe(false);

  const lot = lotOf(app.gas, '콜드브루 블렌드', '1L');
  expect(lot.qty).toBe(120);
  expect(lot.perBox).toBe(10);
  expect(lot.boxes).toBe(12);
  const last = app.ledgerRows().slice(-1)[0];
  expect(last[2]).toBe('조정');
  expect(last[11]).toBe(0);              // 변동수량 0
  expect(String(last[13])).toContain('박스입수 12→10');
});

test('아무것도 바꾸지 않으면 한 번 확인한 뒤 실사 확인 기록만 남긴다', async ({ page, app }) => {
  await app.open({ mode: 'cold' });
  await openAdjust(page, '디카페인', '500ml');
  const before = app.ledgerRows().length;
  await page.click('#co_saveBtn');
  await expect(page.locator('#coldOutModalBackdrop')).not.toHaveClass(/open/);
  expect(app.dialogs.some(d => /실사 확인/.test(d.message))).toBe(true);
  expect(app.ledgerRows().length).toBe(before + 1);
  expect(lotOf(app.gas, '디카페인', '500ml').qty).toBe(240);
});

test('수량이 다르면 지금처럼 증감만큼 기록된다', async ({ page, app }) => {
  await app.open({ mode: 'cold' });
  await openAdjust(page, '디카페인', '500ml');
  await page.fill('#co_boxes', '9');
  await page.fill('#co_pcs', '20');      // 24×9+20 = 236 → -4
  await page.click('#co_saveBtn');
  await expect(page.locator('#toast')).toContainText('-4');
  expect(lotOf(app.gas, '디카페인', '500ml').qty).toBe(236);
});

test('서버는 조정이 아닌 0개 기록은 계속 거부한다', async ({ app }) => {
  const r = app.gas.post({ action: 'coldOutbound', payload: { type: '출고', product: '디카페인', vol: '500ml', perBox: 24, boxes: 0, pcs: 0, allowZero: true } });
  expect(r.ok).toBe(false);
});

test('용량 타일을 누르면 그 용량 LOT만 보이고, 다시 누르면 해제된다', async ({ page, app }) => {
  await app.open({ mode: 'cold' });
  const bar = page.locator('#coldKpiVolBars [data-vol-filter="1L"]');
  await bar.click();
  await expect(bar).toHaveClass(/is-active/);
  await expect(page.locator('#coldStockGrid')).not.toContainText('디카페인');   // 디카페인은 500ml만 있음
  await expect(page.locator('#coldStockGrid')).toContainText('콜드브루 블렌드');
  await page.locator('#coldKpiVolBars [data-vol-filter="1L"]').click();
  await expect(page.locator('#coldKpiVolBars [data-vol-filter="1L"]')).not.toHaveClass(/is-active/);
});

test('오늘 입·출고는 입고/출고를 나눠 보여 주고, 출고가 없으면 0 으로 표시한다', async ({ page, app }) => {
  await app.open({ mode: 'cold' });
  await expect(page.locator('#coldKpiToday .cold-io-row.out b')).toHaveText('0');
  await expect(page.locator('#coldKpiToday .cold-io-row.in b')).toContainText('+');
});

test('캔 타일을 누르면 캔만 보이고, 다시 누르면 해제된다', async ({ page, app }) => {
  app.gas.post({ action: 'coldInboundBatch', payload: { product: '콜드브루 블렌드', mfgDate: todayStr(-1), expDate: todayStr(59), lines: [{ vol: '캔', perBox: 24, boxes: 2, pcs: 0, location: '가용' }] } });
  await app.open({ mode: 'cold' });
  await page.locator('#coldKpiTotal .is-can').click();
  await expect(page.locator('#coldKpiTotal .is-can')).toHaveClass(/is-active/);
  await expect(page.locator('#coldStockGrid .fefo-group')).toHaveCount(1);
  await page.locator('#coldKpiTotal .is-can').click();
  await expect(page.locator('#coldStockGrid .fefo-group')).toHaveCount(3);
});

// 네트워크 불안정: 시간 초과, 오프라인 캐시, 응답 유실 후 재시도
const { test, expect } = require('./harness');

test('서버가 10초 넘게 응답하지 않으면 시간 초과를 알린다', async ({ page, app }) => {
  test.setTimeout(40000);
  await app.open({ mode: 'calendar' });
  app.net.delayMs = 12000;
  await page.evaluate(() => { localStorage.clear(); });   // 캐시가 없을 때
  await page.evaluate(() => switchMode('quality'));
  await expect(page.locator('#syncText')).toContainText('시간 초과', { timeout: 16000 });
});

test('오프라인이면 마지막으로 본 화면을 캐시로 보여 준다', async ({ page, app }) => {
  await app.open({ mode: 'extract' });
  await expect(page.locator('#ex_largeA')).toContainText('콜드브루 블렌드');
  app.net.offline = true;
  await page.reload();
  await expect(page.locator('#ex_largeA')).toContainText('콜드브루 블렌드');
  await expect(page.locator('#syncText')).toContainText(/오프라인|캐시/);
});

test('완전히 처음 연 기기가 오프라인이면 오류를 표시하고 멈추지 않는다', async ({ page, app }) => {
  app.net.offline = true;
  await app.open({ mode: 'extract' });
  await expect(page.locator('#syncText')).toContainText(/오류|실패|오프라인/);
});

test('같은 requestId 로 다시 보낸 요청은 서버가 한 번만 처리한다', async ({ app }) => {
  const payload = { type: '출고', customer: '테스트상사', memo: '', items: [] };
  const before = app.ledgerRows().length;
  const state = app.gas.get({ action: 'cold', force: '1' });
  const lot = (state.stock || state.lots || []).find(l => String(l.product).includes('콜드브루')) || null;
  test.skip(!lot, '재고 데이터 구조를 찾지 못함');
  payload.items.push({ product: lot.product, vol: lot.vol, mfgDate: lot.mfgDate, expDate: lot.expDate, location: lot.location, perBox: 12, boxes: 1, pcs: 0 });
  const r1 = app.gas.post({ action: 'coldOutboundBatch', requestId: 'same-id-1', payload });
  const r2 = app.gas.post({ action: 'coldOutboundBatch', requestId: 'same-id-1', payload });
  expect(r1.ok).toBe(true);
  expect(r2.duplicate).toBe(true);
  expect(app.ledgerRows().length).toBe(before + 1);
});

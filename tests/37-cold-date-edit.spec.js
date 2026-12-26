// 냉장 재고의 제조일 · 소비기한 수정
const { test, expect, todayStr } = require('./harness');

const T = todayStr;
const inbound = (gas, loc, boxes, m = -10, e = 50) => gas.post({ action: 'coldInboundBatch', payload: { product: '시험 원액', mfgDate: T(m), expDate: T(e), lines: [{ vol: '500ml', perBox: 24, boxes, pcs: 0, location: loc }] } });
const edit = (gas, o = {}) => gas.post({ action: 'coldEditDates', payload: { product: '시험 원액', vol: '500ml', mfgDate: T(-10), expDate: T(50), newMfgDate: T(-9), newExpDate: T(51), ...o } });
const out = (gas, m, e, boxes) => gas.post({ action: 'coldOutbound', payload: { type: '출고', product: '시험 원액', vol: '500ml', mfgDate: T(m), expDate: T(e), location: '가용', perBox: 24, boxes, pcs: 0, customer: '카페A' } });
const lots = st => st.stock.filter(l => l.product === '시험 원액').map(l => [l.mfgDate, l.expDate, l.location, l.qty]).sort((a, b) => String(a).localeCompare(String(b)));
const historyOf = (r, type) => r.state.history.filter(h => h.type === type && h.product === '시험 원액');

test('서버: 일부 출고한 LOT도 남은 수량 그대로 모든 상태의 날짜가 바뀌고, 예전 기록과 수정 이력이 남는다', async ({ app }) => {
  const gas = app.gas;
  inbound(gas, '가용', 5); inbound(gas, '보류', 1);
  const before = out(gas, -10, 50, 2).state.summary;
  const r = edit(gas, { product: '시험원액', reason: '라벨 확인' });
  expect(r.ok).toBe(true);
  expect(r.result.qty).toBe(96);
  expect(lots(r.state)).toEqual([[T(-9), T(51), '가용', 72], [T(-9), T(51), '보류', 24]]);
  expect(historyOf(r, '출고')[0].mfgDate).toBe(T(-10));   // 이미 나간 기록은 그대로
  const memo = historyOf(r, '날짜수정')[0].memo;
  for (const t of [`제조일 ${T(-10)} → ${T(-9)}`, `소비기한 ${T(50)} → ${T(51)}`, '사유: 라벨 확인', '수정: ']) expect(memo).toContain(t);
  expect(r.state.summary.todayInQty).toBe(before.todayInQty);   // 오늘 입고 · 출고 합계에는 들어가지 않음
  expect(r.state.summary.todayOutQty).toBe(before.todayOutQty);
  // 취소하면 모든 상태가 한 번에 되돌아감
  const back = gas.post({ action: 'coldDeleteTx', id: historyOf(r, '날짜수정')[0].id });
  expect(back.result.deletedCount).toBe(4);
  expect(lots(back.state)).toEqual([[T(-10), T(50), '가용', 72], [T(-10), T(50), '보류', 24]]);
});

test('서버: 잘못된 날짜 · 바뀐 것 없음 · 재고 없음은 거절하고, 같은 날짜 LOT가 있으면 합쳐진다', async ({ app }) => {
  const gas = app.gas;
  inbound(gas, '가용', 5); inbound(gas, '가용', 3, -9, 51);
  expect(edit(gas, { newExpDate: T(-20) }).error).toContain('제조일보다 빠릅니다');
  expect(edit(gas, { newMfgDate: '2026-02-31' }).error).toContain('확인해 주세요');
  expect(edit(gas, { newMfgDate: T(-10), newExpDate: T(50) }).error).toContain('바뀐 날짜가 없습니다');
  expect(edit(gas, { mfgDate: T(-30) }).error).toContain('남은 재고가 없습니다');
  expect(lots(edit(gas).state)).toEqual([[T(-9), T(51), '가용', 192]]);
});

test('서버: 재고가 어긋나는 취소는 막는다', async ({ app }) => {
  const gas = app.gas;
  const inId = inbound(gas, '가용', 5).state.history[0].id;
  const r = edit(gas);
  expect(gas.post({ action: 'coldDeleteTx', id: inId }).error).toContain('날짜 수정 기록을 먼저 취소');
  const o = out(gas, -9, 51, 1);
  const editId = historyOf(r, '날짜수정')[0].id;
  expect(gas.post({ action: 'coldDeleteTx', id: editId }).error).toContain('취소할 수 없습니다');
  gas.post({ action: 'coldDeleteTx', id: o.result.id });
  expect(gas.post({ action: 'coldDeleteTx', id: editId }).ok).toBe(true);
  expect(gas.post({ action: 'coldDeleteTx', id: inId }).state.stock.filter(l => l.product === '시험 원액')).toEqual([]);
});

test('재고카드의 날짜 버튼: 제조일을 바꾸면 소비기한이 같은 일수로 따라가고, 저장하면 카드와 이력에 보인다', async ({ page, app }) => {
  inbound(app.gas, '가용', 5);
  await app.open({ mode: 'cold' });
  const row = page.locator('.fefo-group', { hasText: '시험 원액' });
  await row.locator('.cold-act-date').click();
  await expect(page.locator('#coldDateModalBackdrop')).toHaveClass(/open/);
  await expect(page.locator('#cdt_saveBtn')).toBeDisabled();
  await page.fill('#cdt_mfg', T(-8));
  await page.locator('#cdt_mfg').dispatchEvent('change');
  await expect(page.locator('#cdt_exp')).toHaveValue(T(52));
  await expect(page.locator('#cdt_days')).toHaveValue('60');
  await page.fill('#cdt_exp', T(-9));
  await page.locator('#cdt_exp').dispatchEvent('change');
  await expect(page.locator('#cdt_diff')).toContainText('제조일보다 빠릅니다');
  await expect(page.locator('#cdt_saveBtn')).toBeDisabled();
  await page.fill('#cdt_days', '45');
  await expect(page.locator('#cdt_exp')).toHaveValue(T(37));
  await page.click('#cdt_saveBtn');
  await expect(page.locator('#coldDateModalBackdrop')).not.toHaveClass(/open/);
  await expect(row.locator('.fefo-exp')).toContainText(T(37));
  await page.evaluate(() => { document.getElementById('coldTypeFilter').value = '날짜수정'; setColdSubTab('history'); });
  const hist = page.locator('#coldHistoryTbody tr');
  await expect(hist).toHaveCount(1);                       // 저장은 두 줄이지만 화면에는 한 줄
  await expect(hist).toContainText('120개 그대로');
  await expect(hist).toContainText(`제조일 ${T(-10)} → ${T(-8)}`);
});

test('목록에서도 고칠 수 있고, 휴대폰 목록은 날짜를 누르면 열린다', async ({ page, app }) => {
  inbound(app.gas, '가용', 5);
  await app.open({ mode: 'cold' });
  await page.click('#coldViewT');
  const row = page.locator('.cl-row:not(.cl-head)', { hasText: '시험 원액' });
  await row.locator('.cold-act-date').click();
  await expect(page.locator('#coldDateModalBackdrop')).toHaveClass(/open/);
  await page.keyboard.press('Escape');
  await expect(page.locator('#coldDateModalBackdrop')).not.toHaveClass(/open/);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(row.locator('.cold-act-date')).toBeHidden();
  await row.locator('.cl-date-btn').click();
  await expect(page.locator('#coldDateModalBackdrop')).toHaveClass(/open/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('보기 전용 기기는 날짜 버튼이 없고 서버도 막는다', async ({ page, app }) => {
  inbound(app.gas, '가용', 5);
  app.gas.setToken('LEGACY-T');
  const c = app.gas.post({ action: 'devicePairCreate', token: 'LEGACY-T', payload: { name: '공정 PC', role: 'viewer', mode: 'cold' } });
  const v = app.gas.post({ action: 'devicePairRedeem', code: c.code });
  await app.open({ mode: 'cold', cfg: { apiToken: v.token } });
  await expect(page.locator('body')).toHaveClass(/pv-cold/);
  await expect(page.locator('.fefo-group', { hasText: '시험 원액' })).toBeVisible();
  await expect(page.locator('.cold-act-date').first()).toBeHidden();
  const r = app.gas.post({ action: 'coldEditDates', token: v.token, payload: {} });
  expect(r.error).toContain('권한 없음');
});

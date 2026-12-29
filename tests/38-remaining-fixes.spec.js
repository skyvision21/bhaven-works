// v7.23.1 · 서버 v4.21.1 전체 오류 검사에서 남은 9건
const { test, expect, todayStr } = require('./harness');

const ok = r => { if (!r || r.ok === false || r.error) throw new Error(JSON.stringify(r)); return r; };
const saveDay = (gas, date, payload) => ok(gas.post({ action: 'saveDaySchedule', payload: { date, summary: '', notice: '', slots: {}, ...payload } }));
const fillDone = (gas, extractDate, slotId) => ok(gas.post({ action: 'toggleFillingDone', extractDate, slotId, done: true }));
const says = (app, text) => app.dialogs.filter(d => d.message.includes(text)).length;

test.describe('완료 체크 저장 실패', () => {
  const openFilling = async (page, app) => {
    await app.open({ mode: 'filling' });
    await page.waitForFunction(() => fillingData && fillingData.found);
  };
  const shown = page => page.evaluate(() => fillingData.fillDoneList.slice().sort());
  const settled = page => page.waitForFunction(() => pendingToggleOps === 0);

  test('주입: 인터넷이 끊기면 완료 표시를 되돌리고, 새로고침해도 완료로 보이지 않는다', async ({ page, app, net }) => {
    await openFilling(page, app);
    const before = await shown(page);
    net.offline = true;
    const tapped = await page.evaluate(() => { handleToggleFilling('large1'); return fillingData.fillDoneList.slice(); });
    expect(tapped).toContain('large1');                 // 누르면 바로 보임
    await settled(page);
    expect(await shown(page)).toEqual(before);
    await expect(page.locator('#toast')).toContainText('저장 실패');
    await page.waitForTimeout(300);
    expect(await shown(page)).toEqual(before);          // 저장해 둔 화면(캐시)도 되돌아감
    net.offline = false;
    await page.evaluate(() => handleToggleFilling('large1'));
    await settled(page);
    expect(app.gas.get({ action: 'filling', date: todayStr(0) }).fillDoneList).toContain('large1');
  });

  test('주입: 이어서 여러 번 눌러도 서버에 저장된 상태로 돌아온다', async ({ page, app, net }) => {
    await openFilling(page, app);
    const before = await shown(page);
    net.delayMs = 150;
    net.failActions.add('toggleFillingDone');
    await page.evaluate(() => { handleToggleFilling('large1'); handleToggleFilling('large1'); handleToggleFilling('large1'); handleToggleFilling('large2'); });
    await settled(page);
    expect(await shown(page)).toEqual(before);
  });

  test('주입: 앞의 것은 저장되고 뒤의 것만 실패하면 앞의 완료는 남는다', async ({ page, app, net }) => {
    await openFilling(page, app);
    net.failNth.toggleFillingDone = 2;
    await page.evaluate(() => { handleToggleFilling('large1'); handleToggleFilling('large2'); });
    await settled(page);
    expect(await shown(page)).toContain('large1');
    expect(await shown(page)).not.toContain('large2');
  });

  test('추출 · 일반창고도 되돌린다', async ({ page, app, gas, net }) => {
    saveDay(gas, todayStr(0), { slots: { large1: { bean: '콜드브루 블렌드 20kg', vol: '1L', qty: '240' } }, bottles: { b1000: 240 } });
    await app.open({ mode: 'extract' });
    await page.waitForFunction(() => extractData && extractData.found);
    net.failActions.add('toggleDone').add('toggleWarehouseBatch');
    await page.evaluate(() => handleToggleExtract('large1'));
    await settled(page);
    expect(await page.evaluate(() => extractData.doneList)).not.toContain('large1');
    await page.evaluate(() => switchMode('warehouse'));
    await page.waitForFunction(() => warehouseData && warehouseData.todayInput.found);
    await page.evaluate(() => handleToggleWarehouse('b1000'));
    await settled(page);
    expect(await page.evaluate(() => warehouseData.todayInput.doneList)).toEqual([]);
    await page.evaluate(() => handleToggleWarehouseKeys(['bean_대1', 'b1000']));
    await settled(page);
    expect(await page.evaluate(() => warehouseData.todayInput.doneList)).toEqual([]);
  });
});

test.describe('냉장 실사 창을 연 사이 다른 기기가 출고', () => {
  const start = async (page, app, gas) => {
    await app.open({ mode: 'cold' });
    await page.waitForFunction(() => coldUnifiedLots.length > 0);
    await page.evaluate(() => openColdOutModal(coldUnifiedLots.findIndex(l => l.product === '디카페인'), '조정'));
    const lot = await page.evaluate(() => ({ ...coldOutTargetLot }));
    ok(gas.post({ action: 'coldOutbound', payload: { type: '출고', product: lot.product, vol: lot.vol, mfgDate: lot.mfgDate, expDate: lot.expDate, location: lot.location, perBox: 24, boxes: 2, pcs: 0 } }));
    return lot;
  };
  const qtyOf = (gas, lot) => gas.get({ action: 'cold', force: '1' }).stock.find(s => s.lotKey === lot.lotKey || (s.product === lot.product && s.mfgDate === lot.mfgDate && s.location === lot.location)).qty;
  const enter = (page, boxes) => page.evaluate(b => {
    document.getElementById('co_perBox').value = 24; document.getElementById('co_boxes').value = b; document.getElementById('co_pcs').value = 0;
    return submitColdOutbound();
  }, boxes);

  test('물어본 뒤 확인하면 입력한 실제 수량과 같아진다', async ({ page, app, gas }) => {
    const lot = await start(page, app, gas);
    const now = lot.qty - 48;
    await enter(page, 7);
    expect(says(app, `지금 기록: ${now.toLocaleString()}개`)).toBe(1);
    expect(qtyOf(gas, lot)).toBe(168);
    const h = gas.get({ action: 'cold', force: '1' }).history[0];
    expect(h.memo).toContain(`${now} → 168개`);
    expect(h.deltaQty).toBe(168 - now);
    expect(h.boxes * h.perBox + h.pcs).toBe(168 - now);
  });

  test('취소하면 저장하지 않는다', async ({ page, app, gas }) => {
    const lot = await start(page, app, gas);
    await page.evaluate(() => { window.confirm = () => false; });
    await enter(page, 8);
    expect(qtyOf(gas, lot)).toBe(lot.qty - 48);
    await expect(page.locator('#coldOutModalBackdrop')).not.toHaveClass(/open/);
  });

  test('서버: 예전 앱(차이만 보냄)은 그대로 저장된다', async ({ gas }) => {
    const s = gas.get({ action: 'cold', force: '1' }).stock[0];
    ok(gas.post({ action: 'coldOutbound', payload: { type: '조정', product: s.product, vol: s.vol, mfgDate: s.mfgDate, expDate: s.expDate, location: s.location, perBox: s.perBox, boxes: 0, pcs: -3, deltaQtyOverride: -3, memo: '실사' } }));
    expect(qtyOf(gas, s)).toBe(s.qty - 3);
  });
});

test('원두 · 보틀 실사: 자동 갱신이 되어도 적던 숫자와 사유가 남고, 저장하면 새 값으로 그린다', async ({ page, app, gas }) => {
  ok(gas.post({ action: 'beanInbound', payload: { product: '디카페인', kg: 50 } }));
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => { switchMode('inventory'); setInvSubTab('bean'); });
  await page.waitForFunction(() => beanState && beanState.products.length > 0);
  await page.evaluate(() => openBeanAdjust('디카페인'));
  const refresh = async () => { await page.evaluate(() => fetchInventory()); await page.waitForTimeout(100); };
  const kg = page.locator('#beanAdjustPanel .bn-adj-input');
  await kg.fill('42');
  await refresh();
  await expect(kg).toHaveValue('42');
  await expect(kg).toBeFocused();
  await page.fill('#bn_adj_reason', '월말 실사');
  await page.evaluate(() => document.activeElement.blur());
  await refresh();
  await expect(kg).toHaveValue('42');
  await expect(page.locator('#bn_adj_reason')).toHaveValue('월말 실사');
  await page.click('#bnAdjBtn');
  await expect(page.locator('#beanAdjustPanel')).toBeHidden();
  await page.evaluate(() => openBeanAdjust('디카페인'));
  await expect(kg).toHaveValue('42');

  await page.evaluate(() => { setInvSubTab('bottle'); openBottleSetting('b500'); });
  await page.fill('#bt_adj_actual', '777');
  await page.evaluate(() => document.activeElement.blur());
  await refresh();
  await expect(page.locator('#bt_adj_actual')).toHaveValue('777');
  await page.fill('#bt_adj_reason', '실사');
  await page.click('#btAdjBtn');
  await expect(page.locator('#btSetPanel')).toContainText('기록상 777개');
  await expect(page.locator('#bt_adj_reason')).toHaveValue('');
});

test.describe('냉장 입고 대기', () => {
  const slot = (bean, qty = '240', vol = '1L') => ({ bean, vol, qty });

  test('최근 3일분은 합산, 지난 것은 주입일별로 나뉘며, 예정 수량이 보인다', async ({ page, app, gas }) => {
    for (const d of [-1, -2, -5, -7, -15]) {
      saveDay(gas, todayStr(d), { slots: { large1: slot('디카페인 20kg', String(100 - d)) } });
      fillDone(gas, todayStr(d), 'large1');
    }
    gas.clearCache();
    await app.open({ mode: 'cold' });
    await page.waitForFunction(() => coldGroupedPending.length > 0);
    await page.evaluate(() => { coldPendingUntil = () => '9999-12-31'; renderCold(coldData, false); });   // 보이는 기간은 39 에서 확인
    const list = await page.evaluate(() => coldGroupedPending.map(p => [p.fillingDates.join(','), p.plannedQty]));
    expect(list).toEqual([
      [`${todayStr(-1)},${todayStr(0)}`, 203],
      [todayStr(-4), 105],
      [todayStr(-6), 107]
    ]);
    await expect(page.locator('.cold-pending-chip').first()).toContainText('예정 203개');
    await page.locator('.cold-pending-chip').nth(1).click();
    await expect(page.locator('#ci_plannedText')).toContainText('105개');
    await expect(page.locator('#ci_mfgDate')).toHaveValue(todayStr(-4));
  });

  test('이미 입고한 것은 원장이 길어져도 다시 나오지 않는다 (합산 · 여러 종)', async ({ page, app, gas }) => {
    const ex = todayStr(-5), fill = todayStr(-4);
    saveDay(gas, ex, { slots: {
      large1: slot('콜드브루 블렌드 20kg'), large2: slot('콜드브루 블렌드 20kg'),
      giga1: { bean: '디카페인 10kg [500ml/100개]\n콜드브루 블렌드 5kg [500ml/50개]', vol: '500ml', qty: '150' }
    } });
    ['large1', 'large2', 'giga1'].forEach(k => fillDone(gas, ex, k));
    const inbound = (sourceKey, memo, vol) => ok(gas.post({ action: 'coldInboundBatch', payload: { product: '콜드브루 블렌드', mfgDate: fill, expDate: todayStr(60), memo, sourceKey, lines: [{ vol, boxes: 1, pcs: 0, perBox: 24 }] } }));
    inbound(`${fill}|large1`, `합산 [SK:${fill}|large2]`, '1L');
    inbound(`${fill}|giga1__sub2`, '', '500ml');
    const s = gas.get({ action: 'cold', force: '1' }).stock[0];
    for (let i = 0; i < 205; i++) ok(gas.post({ action: 'coldOutbound', payload: { type: '조정', product: s.product, vol: s.vol, mfgDate: s.mfgDate, expDate: s.expDate, location: s.location, perBox: s.perBox, deltaQtyOverride: i % 2 ? 1 : -1, memo: 'x' } }));
    await app.open({ mode: 'cold' });
    await page.waitForFunction(() => coldData && coldUnifiedLots.length > 0);
    await page.evaluate(() => { coldPendingUntil = () => '9999-12-31'; renderCold(coldData, false); });
    const left = await page.evaluate(() => coldGroupedPending.filter(p => p.sourceKeys.some(k => k.startsWith(addDaysStr(getTodayStr(), -4)))).map(p => [p.product, p.sourceKeys]));
    expect(left).toHaveLength(1);
    expect(left[0][1]).toEqual([`${fill}|giga1__sub1`]);
  });
});

test('버 발주: 기준일로 넣은 날에도 기록되고, 같은 날 교체하면 끝난 발주로 본다', async ({ gas }) => {
  const g = (kind, d, extra) => gas.post({ action: 'grinderSave', payload: { kind, date: todayStr(d), ...extra } });
  const orderDate = () => gas.get({ action: 'grinder' }).orderDate;
  ok(g('기준', -1, { carryKg: 52000 }));
  expect(g('발주', -2).error).toContain('마지막 교체일');
  ok(g('발주', -1));
  expect(orderDate()).toBe(todayStr(-1));
  ok(g('발주취소', 0));
  expect(orderDate()).toBe('');
  ok(g('발주', 0));
  ok(g('교체', 0));
  expect(orderDate()).toBe('');
  ok(g('발주', 0));
  expect(orderDate()).toBe(todayStr(0));
});

test('스케줄 글자: 날짜나 숫자만 적어도 그대로 저장되고, 이미 바뀐 칸은 읽을 수 있는 날짜로 보인다', async ({ gas }) => {
  const d = todayStr(1);
  const read = () => gas.get({ action: 'month', year: Number(d.slice(0, 4)), month: Number(d.slice(5, 7)) })[d];
  saveDay(gas, d, { summary: '2026-12-25', notice: '0530', bottles: { b500: 10, memo: '2026-12-26' } });
  expect([read().summary, read().notice, read().bottles.memo, read().bottles.b500]).toEqual(['2026-12-25', '0530', '2026-12-26', 10]);
  expect(gas.get({ action: 'schedule', date: d }).summary).toBe('2026-12-25');
  // 다시 저장해도 '다른 기기가 고침'으로 보지 않음
  const rev = read().rev;
  saveDay(gas, d, { summary: '2026-12-25', notice: '- 오후 점검', baseRev: rev });
  expect(gas.post({ action: 'saveDaySchedule', payload: { date: d, summary: '2026-12-25', notice: '- 오후 점검', slots: {}, baseRev: rev } }).error).toBeUndefined();
  expect(read().notice).toBe('- 오후 점검');
  // 예전에 날짜로 바뀐 칸
  const sheet = gas.sheet(d.slice(0, 7));
  const r = sheet.rows.findIndex(x => x && String(x[0]) === d) + 1;
  sheet.getRange(r, 16).setValue('2026-12-25');
  expect(read().notice).toBe('2026-12-25');
});

test.describe('화면', () => {
  test('휴대폰: 위생 7일 표가 화면 안에 들어온다', async ({ page, app }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await app.open({ mode: 'quality' });
    await page.evaluate(() => { switchMode('quality'); setQcSubTab('hygiene'); });
    const box = page.locator('#hygWeekMatrix');
    await expect(box.locator('tbody tr').first()).toBeVisible();
    expect(await box.evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    expect(await box.locator('table').evaluate(e => Math.ceil(e.getBoundingClientRect().right))).toBeLessThanOrEqual(360);
  });

  test('주간 브리핑: 어두운 화면에서 오늘 칸이 하얗지 않고, 밝은 화면은 그대로다', async ({ page, app }) => {
    await app.open({ mode: 'briefing' });
    const html = '<svg><rect fill="#eff6ff" width="10" height="10"/></svg>';
    const fill = light => page.evaluate(([html, light]) => {
      document.body.classList.toggle('theme-light', light);
      document.getElementById('bfWDayChart').innerHTML = html;
      return getComputedStyle(document.querySelector('#bfWDayChart rect')).fill;
    }, [html, light]);
    expect(await fill(false)).toBe('rgb(23, 42, 71)');
    expect(await fill(true)).toBe('rgb(239, 246, 255)');
  });
});

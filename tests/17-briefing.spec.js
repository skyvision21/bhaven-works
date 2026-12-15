// v7.9.4 생산 브리핑 (오늘 · 주간)
const { test, expect, todayStr } = require('./harness');

function dowOf(ds) { return new Date(ds + 'T12:00:00').getDay(); }
function seed(gas) {
  const slots = { large1: { bean: '빈브 블랙 60kg', vol: '500ml', qty: '480' }, large2: { bean: 'X' },
    giga1: { bean: '디카페인 10kg [2L/20개] ~2027-03-01\n하우스 블렌드 4kg [1L/16개] ~2027-03-01', vol: '2L / 1L', qty: '36' },
    large5_1: { bean: '하우스 블렌드 20kg', vol: '1L', qty: '80' } };
  for (let d = -7; d <= 9; d++) gas.post({ action: 'saveDaySchedule', payload: { date: todayStr(d), summary: d === 0 ? '대량 납품' : '', notice: d === 0 ? '오후 2시 설비 점검' : '', slots, bottles: { b500: 450, b1000: 100, b2000: 20 } } });
  gas.post({ action: 'coldInboundBatch', payload: { product: '하우스 블렌드', mfgDate: todayStr(-1), expDate: todayStr(50), lines: [{ vol: '500ml', perBox: 24, boxes: 10, pcs: 0, location: '가용' }] } });
  gas.post({ action: 'coldInboundBatch', payload: { product: '디카페인', mfgDate: todayStr(-1), expDate: todayStr(50), lines: [{ vol: '1L', perBox: 12, boxes: 5, pcs: 0, location: '가용' }] } });
  gas.post({ action: 'invReplaceTab', tab: 'bottle', items: [{ id: 'B1', category: '용기', name: '500ml 보틀', perBox: 126, stockQty: 300, safetyQty: 100 }, { id: 'B2', category: '용기', name: '1L 보틀', perBox: 115, stockQty: 5000, safetyQty: 100 }] });
}
async function open(page, app, tab) {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await app.open({ mode: 'briefing', localStorageSeed: { bhaven_bf_tab: tab } });
  await page.evaluate(t => { localStorage.setItem('bhaven_bf_tab', t); bfTab = t; switchMode('briefing'); }, tab);
  await page.waitForTimeout(800);
}

test('오늘 브리핑: 제목·특이사항·추출 원두 합계·주입 합계·보틀 부족·냉장 원형 그래프', async ({ page, app }) => {
  seed(app.gas);
  await open(page, app, 'today');
  await expect(page.locator('#bfH1')).toHaveText('오늘 생산일정 및 관리 브리핑');
  expect(await page.evaluate(() => document.body.classList.contains('theme-light') === (cfg.theme === 'light'))).toBe(true);   // 앱 테마를 따름
  await expect(page.locator('#bfNotice')).toContainText('오후 2시 설비 점검');
  const k = page.locator('#bfKpis .bf-kpi');
  await expect(k).toHaveCount(5);                        // 1 주입 · 2 추출 · 3 보틀 · 4 원두 · 5 냉장
  await expect(k.nth(0)).toContainText('596');           // 주입 480 + 20 + 16 + 80
  await expect(k.nth(1)).toContainText('94');            // 추출 60 + 10 + 4 + 20 kg
  await expect(k.nth(2)).toContainText('부족');           // 500ml 보틀 300 < 사용 480
  await expect(k.nth(3)).toContainText('원두 재고');
  await expect(k.nth(4)).toContainText('냉장 재고');
  await expect(page.locator('#bfBeanChart')).toBeVisible();
  await expect(page.locator('#bfAlerts')).toContainText('500ml 보틀 재고 부족 −180');
  await expect(page.locator('#bfColdChart svg.bf-pie')).toHaveCount(1);
  expect(await page.locator('#bfColdChart .bf-pie-legend li').count()).toBeGreaterThanOrEqual(2);
  await expect(page.locator('#bfColdChart .bf-pie-legend')).toContainText('하우스 블렌드');
  await expect(page.locator('#bfEquipChart')).toContainText('하우스 블렌드');
  expect(await page.evaluate(() => document.querySelector('#view_briefing').scrollWidth <= document.querySelector('#view_briefing').clientWidth + 2)).toBe(true);
});

test('주간 브리핑: 월~금 5일, 주 이동, 토·일에는 다음 주', async ({ page, app }) => {
  seed(app.gas);
  await open(page, app, 'week');
  await expect(page.locator('#bfH1')).toHaveText('주간 생산일정 브리핑');
  await expect(page.locator('#bfWDays .bf-wday')).toHaveCount(5);
  const range = await page.locator('#bfWRange').innerText();
  expect(range).toMatch(/\(월\) ~ .*\(금\)/);
  const t = todayStr(0), dw = dowOf(t);
  const base = dw === 6 ? todayStr(2) : (dw === 0 ? todayStr(1) : t);
  const mon = new Date(base + 'T12:00:00'); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  expect(range).toContain(`${mon.getMonth() + 1}월 ${mon.getDate()}일`);
  await page.click('#bfHeadWeek .bf-navbtn >> nth=0');   // 이전 주
  await page.waitForTimeout(600);
  expect(await page.locator('#bfWRange').innerText()).not.toBe(range);
  await page.click('#bfWThis'); await page.waitForTimeout(600);
  expect(await page.locator('#bfWRange').innerText()).toBe(range);
  await expect(page.locator('#bfWKpis .bf-kpi').nth(0)).toContainText('kg');
});

test('오늘/주간 전환은 기억되고, 브리핑도 다크 설정을 따른다 (스케줄만 화이트 고정)', async ({ page, app }) => {
  seed(app.gas);
  await open(page, app, 'today');
  await page.evaluate(() => { cfg.theme = 'dark'; persistConfig(); applyTheme('dark'); });
  await page.click('#bfTabWeek'); await page.waitForTimeout(500);
  expect(await page.evaluate(() => localStorage.getItem('bhaven_bf_tab'))).toBe('week');
  await expect(page.locator('#bfPaneWeek')).toBeVisible();
  await expect(page.locator('#bfPaneToday')).toBeHidden();
  await expect(page.locator('body')).not.toHaveClass(/theme-light/);
  await page.evaluate(() => switchMode('calendar'));
  await expect(page.locator('body')).toHaveClass(/theme-light/);
});

test('오늘 브리핑 원두 재고: 오늘 추출량보다 적으면 부족, 7일 소요량보다 적으면 입고 필요, 다크에서도 보인다', async ({ page, app }) => {
  seed(app.gas);
  app.gas.post({ action: 'coldSaveCoffee', payload: { name: '빈브 블랙', box500: 20, box1000: 12, box2000: 6, shelfDays: 90, defaultLocation: '가용', memo: '' } });
  app.gas.post({ action: 'beanInbound', payload: { product: '빈브 블랙', kg: 50, roastDate: '2026-12-01', inDate: '2026-12-02' } });       // 오늘 60kg → 부족 10kg
  app.gas.post({ action: 'beanInbound', payload: { product: '하우스 블렌드', kg: 30, roastDate: '2026-12-01', inDate: '2026-12-02' } });    // 오늘 24kg은 되지만 7일은 모자람
  app.gas.clearCache();
  await open(page, app, 'today');
  await page.evaluate(() => { cfg.theme = 'dark'; applyTheme('dark'); });
  const k = page.locator('#bfKpis .bf-kpi').nth(3);
  await expect(k).toContainText('부족');
  await expect(k).toContainText('빈브 블랙');
  await expect(page.locator('#bfAlerts')).toContainText('원두 빈브 블랙 부족 −10kg');
  await expect(page.locator('#bfAlerts')).toContainText('원두 하우스 블렌드 7일 소요량보다');
  await expect(page.locator('#bfBeanChart svg')).toContainText('하우스 블렌드');
  await expect(page.locator('#bfMetaBean')).toContainText('부족 2종');   // 빈브 블랙 · 디카페인(재고 없음)
  await expect(page.locator('body')).not.toHaveClass(/theme-light/);
  // 다크에서 카드 바탕이 어두운 색
  const bg = await page.evaluate(() => getComputedStyle(document.getElementById('bfCardBean')).backgroundColor);
  expect(bg).toBe('rgb(19, 28, 46)');
  await page.locator('#bfKpis .bf-kpi').nth(3).click();
  expect(app.errors).toEqual([]);
});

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
  await expect(k).toHaveCount(4);                        // 1 주입 · 2 추출 · 3 보틀 · 4 냉장
  await expect(k.nth(0)).toContainText('596');           // 주입 480 + 20 + 16 + 80
  await expect(k.nth(1)).toContainText('94');            // 추출 60 + 10 + 4 + 20 kg
  await expect(k.nth(2)).toContainText('부족');           // 500ml 보틀 300 < 사용 480
  await expect(k.nth(3)).toContainText('냉장 재고');
  await expect(page.locator('#bfBeanChart')).toHaveCount(0);   // 원두 재고 카드는 없음
  await expect(page.locator('#bfVolChart svg.bf-pie')).toHaveCount(1);       // 주입 도넛
  await expect(page.locator('#bfVolChart .bf-pie-legend')).toContainText('부족 −30');   // 500ml 주입 480 > 지시 450
  const fl = page.locator('#bfVolChart .bf-fill-list li');                  // 주입 제품명 목록
  await expect(fl.first()).toContainText('빈브 블랙');
  await expect(fl.first()).toContainText('480');
  await expect(page.locator('#bfVolChart .bf-fill-list')).toContainText('하우스 블렌드');
  await expect(page.locator('#bfVolChart .bf-fill-list')).toContainText('디카페인');
  await expect(page.locator('#bfBottleChart .bf-gauge')).toHaveCount(2);     // 보틀 게이지
  await expect(page.locator('#bfAlerts')).toContainText('500ml 보틀 재고 부족 −180');
  await expect(page.locator('#bfColdChart svg')).toContainText('하우스 블렌드');   // 냉장 누적 막대
  await expect(page.locator('#bfColdChart svg')).toContainText('디카페인');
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

test('v7.15.0 회의 모드: 한 화면(스크롤 없음)에 주입 · 추출 · 보틀 · 냉장 + 챙길 것 · 내일, 길면 \'외 N개\', Esc로 닫힘', async ({ page, app }) => {
  const g = app.gas, t = todayStr(0);
  const IDS = ['large1', 'large2', 'large3', 'large4', 'large5_1', 'large5_2', 'large5_3', 'large6_1', 'large6_2', 'large6_3', 'giga1', 'giga2', 'giga3'];
  g.post({ action: 'saveDaySchedule', payload: { date: t, summary: '대량 납품', slots: Object.fromEntries(IDS.map((id, i) => [id, { bean: `제품${i + 1} ${10 + i}kg`, vol: '1L', qty: '100' }])), notice: '오후 2시 설비 점검' } });
  g.clearCache();
  for (const [w, h] of [[1920, 1080], [1366, 768]]) {
    await page.setViewportSize({ width: w, height: h });
    await app.open({ mode: 'briefing' });
    await page.evaluate(() => switchMode('briefing'));
    await page.click('#bfMeetBtn');
    const m = page.locator('#bfMeet');
    await expect(m).toBeVisible();
    await expect(page.locator('#bfmNotice')).toContainText('오후 2시 설비 점검');
    await expect(page.locator('#bfmExtract .bfm-big')).toContainText('208');           // 10+11+…+22
    await expect(page.locator('#bfmExtract .bfm-more')).toContainText(/외 \d+개/);       // 13대는 한 칸에 다 안 들어감
    await expect(page.locator('#bfmFill .bfm-row').first()).toBeVisible();
    await expect(page.locator('#bfmFoot')).toContainText('챙길 것');
    await expect(page.locator('#bfmFoot')).toContainText('내일');
    const box = await page.evaluate(() => { const el = document.getElementById('bfMeet'); return { sh: el.scrollHeight, h: innerHeight, sw: el.scrollWidth, w: innerWidth, lists: [...el.querySelectorAll('.bfm-list')].every(u => u.scrollHeight <= u.clientHeight + 1) }; });
    expect(box.sh).toBeLessThanOrEqual(box.h);
    expect(box.sw).toBeLessThanOrEqual(box.w);
    expect(box.lists).toBe(true);
    await page.keyboard.press('Escape');
    await expect(m).toBeHidden();
  }
  expect(app.errors).toEqual([]);
});

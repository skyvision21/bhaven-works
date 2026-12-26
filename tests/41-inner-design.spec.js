// v7.25.0 안쪽 화면 새 디자인: 모든 기기 밝은 화면 기본(다크 전환 가능), 제품 이름 한 줄 · 같은 크기, 브리핑 보조 그래프
const { test, expect, todayStr } = require('./harness');

const S = (bean, vol, qty) => ({ bean, vol, qty, exp: '2027-06-14' });
const SLOTS = {
  large1: S('블루보틀 브라이트 60kg', '캔', '1200'), large2: S('모모스 디카 60kg', '500ml', '480'), large3: S('로와이드 블랙앤모어 25kg', '캔', '600'),
  large5_1: S('언스페셜티디카 수박 15kg', '500ml', '120'), large5_2: S('언스페셜티 핑크부케 20kg', '500ml', '160'), large6_1: S('빈브 디카(강) 20kg', '1L', '60'),
  giga1: S('빈브 블랙 4kg [500ml/44개] ~2027-06-13\n빈브 디카(강) 3kg [1L/17개] ~2027-06-13\n빈브 토스트 2.2kg [토스트300/40개] ~2027-06-12', '500ml / 1L / 토스트300', '101'),
  giga2: S('비해이븐 디카페인 10kg', '2L', '20'), giga3: S('프로퍼 우든캄 10kg', '프로퍼 우든캄', '133')
};
function seed(gas) {
  for (const d of [-1, 0]) gas.post({ action: 'saveDaySchedule', force: true, payload: { date: todayStr(d), summary: '캔 생산일', notice: '', slots: SLOTS } });
  gas.clearCache();
}
const isLight = page => page.evaluate(() => document.body.classList.contains('theme-light'));

test('밝은 화면이 기본: 예전에 다크로 저장된 기기도 처음엔 밝게, 다시 고른 다크는 새로고침 뒤에도 기억', async ({ page, app }) => {
  await app.open({ mode: 'extract', cfg: { theme: 'dark' } });          // v7.24.0까지의 저장값 (themeV 없음)
  await expect(page.locator('#view_extract')).toBeVisible();
  expect(await isLight(page)).toBe(true);
  await page.click('#toolMenuBtn');
  await page.locator('#toolMenu .tool-menu-item', { hasText: '다크 / 라이트' }).click();
  expect(await isLight(page)).toBe(false);
  await page.reload();
  await expect(page.locator('#view_extract')).toBeVisible();
  expect(await isLight(page)).toBe(false);
  await page.evaluate(() => toggleTheme());
  await page.reload();
  await expect(page.locator('#view_extract')).toBeVisible();
  expect(await isLight(page)).toBe(true);
});

for (const theme of ['light', 'dark']) {
  test(`추출 · 주입: 긴 제품 이름도 한 줄, 한 화면에서 모두 같은 크기, 장비 칸은 좁게 (${theme})`, async ({ page, app }) => {
    seed(app.gas);
    for (const [w, h] of [[1366, 768], [390, 844]]) {
      await page.setViewportSize({ width: w, height: h });
      await app.open({ mode: 'extract', cfg: { theme, themeV: 2 } });
      for (const m of ['extract', 'filling']) {
        await page.evaluate(x => switchMode(x), m);
        await expect(page.locator(`#view_${m} .card:not(.empty)`)).toHaveCount(11);
        await page.waitForTimeout(500);                                  // 갱신으로 다시 그리는 순간을 피함
        const r = await page.locator(`#view_${m} .card:not(.empty)`).evaluateAll(cs => cs.map(c => {
          const b = c.querySelector('.card-bean'), l = c.querySelector('.card-label');
          return { size: getComputedStyle(b).fontSize, wrap: getComputedStyle(b).whiteSpace, fits: b.scrollWidth <= b.clientWidth + 1, label: l.getBoundingClientRect().width / (window.innerWidth > 680 ? parseFloat(getComputedStyle(l).getPropertyValue('--s')) || 1 : 1),   // v7.27.1: 글자와 함께 커진 배율을 뺀 폭
          labelFits: l.scrollWidth <= l.clientWidth + 1 };
        }));
        expect(new Set(r.map(x => x.size)).size, `${m} ${w}px 이름 크기`).toBe(1);
        for (const x of r) { expect(x.wrap).toBe('nowrap'); expect(x.fits).toBe(true); expect(x.labelFits).toBe(true); expect(x.label).toBeLessThanOrEqual(84.5); }
      }
    }
    await expect(page.locator('#fl_giga .card-label').first()).toHaveText('GiGa 1-1');
  });
}

test('브리핑: 보틀 병 그림 · 냉장 도넛 · 소비기한 · 이번 주 추출, 제품 이름은 모두 같은 크기', async ({ page, app }) => {
  seed(app.gas);
  app.gas.post({ action: 'invReplaceTab', tab: 'bottle', items: [{ id: 'B1', category: '용기', name: '500ml 보틀', perBox: 126, stockQty: 4200, safetyQty: 1260 }, { id: 'B2', category: '용기', name: '1L 보틀', perBox: 115, stockQty: 50, safetyQty: 100 }] });
  app.gas.clearCache();
  await app.open({ mode: 'briefing' });
  await expect(page.locator('#bfmFill .bfm-big')).toContainText('2,874');
  await expect(page.locator('#bfmFill .bfm-meta .r')).toHaveText('완료 0/11');
  await expect(page.locator('#bfmBottle .bfm-bt')).toHaveCount(2);
  await expect(page.locator('#bfmBottle .bfm-bt.ok')).toContainText('3,396');        // 4200 − 804
  await expect(page.locator('#bfmBottle .bfm-bt.bad')).toContainText('부족 −27');    // 50 − 77
  await expect(page.locator('#bfmCold .bfm-donut circle:not(.bfm-track)')).toHaveCount(2);
  await expect(page.locator('#bfmExp .bfm-cbar.q3')).toContainText('360');
  await expect(page.locator('#bfmWeek .bfm-cbar.now')).toContainText('229');         // 229.2kg
  await page.setViewportSize({ width: 1024, height: 768 });               // 태블릿: 이름이 잘리지 않음
  await page.waitForTimeout(400);
  expect(await page.locator('#bfMeet .bfm-row .bfm-nm b').evaluateAll(b => b.every(e => e.scrollWidth <= e.clientWidth + 1))).toBe(true);
  const sizes = await page.locator('#bfMeet .bfm-row .bfm-nm b').evaluateAll(b => b.map(e => getComputedStyle(e).fontSize));
  expect(new Set(sizes).size).toBe(1);
});

test('브리핑 이번 주 추출: 주가 지난달 · 다음 달에 걸쳐도 그 달 스케줄까지 읽음', async ({ page, app }) => {
  await app.open({ mode: 'extract' });
  const r = await page.evaluate(async () => {
    const asked = [], realGet = apiGet, realToday = getTodayStr;
    getTodayStr = () => '2027-01-01';                                    // 금요일: 월요일은 2026-12-28
    apiGet = p => { if (p.action === 'month') asked.push(`${p.year}-${p.month}`); return Promise.resolve(p.action === 'month' && p.month === 12 ? { '2026-12-28': { slots: { large1: { bean: '빈브 블랙 60kg', vol: '1L', qty: '100' } } } } : {}); };
    activeMode = 'briefing'; bfTab = 'today';
    try { await fetchBriefing(); } finally { apiGet = realGet; getTodayStr = realToday; }
    return { asked: asked.sort(), mon: document.querySelector('#bfmWeek .bfm-cbar').textContent };
  });
  expect(r.asked).toEqual(['2026-12', '2027-1']);
  expect(r.mon).toBe('60월');
});

// v7.27.0 섹션 이름표: 추출 · 주입 두 단 배치가 스크롤 없이 한 화면에, 쉬는 장비 모아 보기, 완료 수, 모든 화면의 이름표 띠
const { test, expect, todayStr } = require('./harness');

const S = (bean, vol, qty, exp = '2027-06-14') => ({ bean, vol, qty, exp, ratio: '4' });
const giga = () => S('빈브 블랙 4kg [500ml/44개] ~2027-06-13\n빈브 디카(강) 3kg [1L/17개] ~2027-06-13\n빈브 토스트 2.2kg [토스트300/40개] ~2027-06-12', '500ml / 1L / 토스트300', '101');
const FULL = {
  large1: S('블루보틀 브라이트 60kg', '캔', '1200'), large2: S('모모스 디카 60kg', '500ml', '480'), large3: S('로와이드 블랙앤모어 25kg', '캔', '600'), large4: S('모모스 콜드 60kg', '1L', '240'),
  large5_1: S('언스페셜티디카 수박 15kg', '500ml', '120'), large5_2: S('언스페셜티 핑크부케 20kg', '500ml', '160'), large5_3: S('비해이븐 디카페인 10kg', '2L', '20'), large6_1: S('빈브 디카(강) 20kg', '1L', '60'), large6_2: S('슈퍼브 만델링 20kg', '500ml', '160'), large6_3: S('빈브 벨벳 14kg', '500ml', '154'),
  giga1: giga(), giga2: giga(), giga3: giga()
};
function seed(gas, slots) {
  for (const d of [-1, 0]) gas.post({ action: 'saveDaySchedule', force: true, scheduleDate: todayStr(d), payload: { date: todayStr(d), summary: '', notice: '설비 점검', slots, bottles: {} } });
  gas.clearCache();
}

test('모든 장비가 도는 날(19건)도 PC에서 스크롤 없이 한 화면에 들어온다', async ({ page, app }) => {
  seed(app.gas, FULL);
  for (const [w, h] of [[1366, 768], [1366, 650], [1920, 1080]]) {
    await page.setViewportSize({ width: w, height: h });
    await app.open({ mode: 'filling' });
    for (const m of ['filling', 'extract']) {
      await page.evaluate(x => switchMode(x), m);
      await expect(page.locator(`#view_${m} .card:not(.empty)`)).toHaveCount(19);
      await expect.poll(() => page.evaluate(x => Math.max(...[...document.querySelectorAll(`#view_${x} .group-box`)].map(e => e.getBoundingClientRect().bottom)) <= innerHeight && document.documentElement.scrollHeight <= innerHeight, m), { message: `${m} ${w}x${h}` }).toBe(true);
      const cut = await page.locator(`#view_${m} .card:not(.empty)`).evaluateAll(cs => cs.flatMap(c => [...c.children]).filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent.trim()));
      expect(cut).toEqual([]);
    }
  }
});

test('쉬는 장비는 이름표에 한 줄로, 주입은 완료 수와 진행 막대가 누를 때마다 바뀐다', async ({ page, app }) => {
  seed(app.gas, { large1: FULL.large1, large2: FULL.large2, large5_1: FULL.large5_1 });
  await app.open({ mode: 'filling' });
  const lg = page.locator('#view_filling .largeA-group');
  await expect(lg.locator('.go')).toHaveText('3 · 4호기 주입 없음');
  await expect(lg.locator('.gd')).toHaveText('완료 0/2');
  await expect(lg.locator('.card.empty').first()).toBeHidden();
  await lg.locator('.card:not(.empty)').first().click();
  await expect(lg.locator('.gd')).toHaveText('완료 1/2');
  await expect(page.locator('#fl_progress')).toHaveText('주입 1 / 3 완료');
  expect(parseFloat(await page.locator('#fl_progBar').evaluate(e => e.style.width))).toBeCloseTo(33.3, 0);
  await expect(page.locator('#view_filling .giga-group')).toHaveClass(/g-none/);   // 전부 쉬면 '주입 없음' 한 줄
});

test('창고 · 냉장 · 브리핑 · 품질 · 재고: 섹션마다 색 이름표 띠가 있고, 적는 곳은 주황', async ({ page, app }) => {
  seed(app.gas, FULL);
  await app.open({ mode: 'warehouse', cfg: { theme: 'light', themeV: 2 } });
  const BLUE = 'rgb(23, 132, 199)', ORANGE = 'rgb(201, 106, 0)';
  const line = q => page.locator(q).first().evaluate(e => { const s = getComputedStyle(e); return s.borderBottomWidth + ' ' + s.borderBottomColor; });
  for (const [m, q, c] of [['warehouse', '.bottle-panel .wh-panel-top', BLUE], ['warehouse', '.bean-panel .wh-panel-top', ORANGE], ['cold', '.cold-kpi-head-row', BLUE], ['briefing', '#bfmExtract .bfm-mh', BLUE], ['briefing', '#bfmFill .bfm-mh', ORANGE],
    ['quality', '.qc-prod-panel .qc-panel-head', BLUE], ['quality', '.qc-side .qc-panel-head', ORANGE], ['inventory', '#btListPanel .qc-panel-head', BLUE], ['inventory', '#btEntryPanel .qc-panel-head', ORANGE]]) {
    await page.evaluate(x => switchMode(x), m);
    await expect.poll(() => line(`#view_${m} ${q}`), { message: `${m} ${q}` }).toBe('3px ' + c);
  }
});

test('제품이 적은 날은 줄과 글자가 커져 PC 화면을 아래까지 채운다 (v7.27.1)', async ({ page, app }) => {
  const FEW = { giga1: S('제이드가든 디카페인 10kg', '1L', '40'), giga2: S('제이드가든 블랜딩 10kg', '1L', '40'), giga3: S('빈브 블랙 9kg', '500ml', '99'), large5_1: S('빈브 블랙 15kg', '500ml', '165'), large5_2: S('빈브 디카(약) 15kg', '500ml', '165') };
  seed(app.gas, FEW);
  for (const [w, h, big] of [[1366, 768, 28], [1920, 1080, 40]]) {
    await page.setViewportSize({ width: w, height: h });
    await app.open({ mode: 'filling' });
    for (const m of ['filling', 'extract']) {
      await page.evaluate(x => switchMode(x), m);
      const cards = page.locator(`#view_${m} .card:not(.empty)`);
      await expect(cards).toHaveCount(5);
      await expect.poll(() => cards.first().locator('.card-bean').evaluate(e => parseFloat(getComputedStyle(e).fontSize)), { message: `${m} ${w}` }).toBeGreaterThanOrEqual(big);
      const r = await page.evaluate(x => {
        const v = document.getElementById('view_' + x), c = [...v.querySelectorAll('.card:not(.empty)')];
        return { sides: [...v.querySelectorAll('.board-side')].map(e => innerHeight - e.getBoundingClientRect().bottom), last: innerHeight - c.filter(e => e.closest('.giga-group')).pop().getBoundingClientRect().bottom, scroll: document.documentElement.scrollHeight - innerHeight, sizes: new Set(c.map(e => getComputedStyle(e.querySelector('.card-bean')).fontSize)).size, cut: c.flatMap(e => [...e.children]).filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).length };
      }, m);
      for (const gap of r.sides) { expect(gap).toBeGreaterThanOrEqual(0); expect(gap).toBeLessThan(30); }
      expect(r.last).toBeLessThan(h * 0.08);      // 마지막 줄까지 화면 아래에 닿음
      expect(r.scroll).toBeLessThanOrEqual(0); expect(r.sizes).toBe(1); expect(r.cut).toBe(0);
    }
  }
});

test('작업이 하나도 없는 날은 빈 이름표 대신 안내 한 줄 (v7.27.1)', async ({ page, app }) => {
  seed(app.gas, {});
  await app.open({ mode: 'extract' });
  for (const [m, t] of [['extract', '이 날은 추출 작업이 없습니다'], ['filling', '이 날은 주입할 제품이 없습니다']]) {
    await page.evaluate(x => switchMode(x), m);
    await expect.poll(() => page.locator(`#view_${m} .board`).evaluate(e => getComputedStyle(e, '::before').content)).toBe(`"${t}"`);
    await expect(page.locator(`#view_${m} .group-box`).first()).toBeHidden();
  }
});

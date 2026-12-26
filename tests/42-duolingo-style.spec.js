// v7.26.0 Duolingo 느낌 디자인: 상단 메뉴, 휴대폰은 메뉴 9개가 한 줄에 다 보임, 어두운 화면도 같은 모양에 색만 바뀜
const { test, expect, todayStr } = require('./harness');

const MODES = ['calendar', 'extract', 'filling', 'warehouse', 'cold', 'briefing', 'quality', 'inventory'];

test('휴대폰: 메뉴 9개가 아이콘과 이름으로 한 줄에 모두 보이고, 어느 화면이든 옆으로 밀 필요가 없다', async ({ page, app }) => {
  for (const w of [390, 360]) {
    await page.setViewportSize({ width: w, height: 800 });
    await app.open({ mode: 'extract' });
    for (const m of MODES) {
      await page.evaluate(x => switchMode(x), m);
      const r = await page.locator('#modeTabs .mode-tab').evaluateAll(bs => bs.map(b => {
        const a = b.getBoundingClientRect(), s = b.querySelector('span').getBoundingClientRect(), i = b.querySelector('svg').getBoundingClientRect();
        return { l: a.left, r: a.right, t: Math.round(a.top), inside: s.width > 5 && s.left >= a.left - 1 && s.right <= a.right + 1 && s.bottom <= a.bottom + 1 && i.top >= a.top - 1 && s.top >= i.bottom - 2 };
      }));
      expect(r.length).toBe(9);
      expect(new Set(r.map(x => x.t)).size, `${m} ${w}px 한 줄`).toBe(1);
      for (const x of r) { expect(x.l).toBeGreaterThanOrEqual(0); expect(x.r).toBeLessThanOrEqual(w); expect(x.inside, `${m} ${w}px 글자`).toBe(true); }
      await expect(page.locator('#modeTabs .mode-tab.active')).toHaveAttribute('data-mode', m);
    }
  }
});

test('밝은 · 어두운 화면: 카드 모양은 같고 색만 다르다 (홈 포함, v7.30.0 홈은 유리 도크), 팝업은 밝게', async ({ page, app }) => {
  app.gas.post({ action: 'saveDaySchedule', force: true, payload: { date: todayStr(0), summary: '', notice: '', slots: { large1: { bean: '빈브 블랙 60kg', vol: '1L', qty: '100', exp: '2027-06-14' } } } });
  app.gas.clearCache();
  await app.open({ mode: 'extract', cfg: { theme: 'light', themeV: 2 } });
  const look = () => page.evaluate(() => {
    const g = q => { const s = getComputedStyle(document.querySelector(q)); return { bg: s.backgroundColor, shape: [s.borderTopWidth, s.borderBottomWidth, s.borderTopLeftRadius].join(' '), color: s.color }; };
    switchMode('home'); const home = g('#hmGrid .hm-tile'), hname = g('#hmGrid .hm-name');
    switchMode('extract'); return { home, hname, card: g('#view_extract .group-box'), btn: g('.tool-btn'), name: g('#view_extract .card:not(.empty) .card-bean') };
  });
  await expect(page.locator('#view_extract .card:not(.empty)')).toHaveCount(1);
  const a = await look();
  await page.evaluate(() => toggleTheme());
  const b = await look();
  for (const k of ['card', 'btn']) { expect(b[k].shape, k).toBe(a[k].shape); expect(a[k].bg, k).toBe('rgb(255, 255, 255)'); expect(b[k].bg, k).toBe('rgb(26, 41, 48)'); }
  expect(b.home.shape).toBe(a.home.shape);   // v7.30.0 홈은 유리 도크 타일: 모양은 같고 밝은 · 어두운 유리색만 다름
  expect(a.home.bg).not.toBe(b.home.bg);
  expect(a.card.shape).toBe('0px 0px 16px');   // v7.27.0: 테두리 대신 회색 바탕 위 흰 카드
  expect(a.name.color).toBe('rgb(60, 60, 60)'); expect(b.name.color).toBe('rgb(241, 247, 251)');
  expect(a.hname.color).toBe('rgb(42, 29, 20)'); expect(b.hname.color).toBe('rgb(244, 237, 230)');   // 홈 글자: 밝은 화면 짙은 갈색, 어두운 화면 밝은 크림
  await page.evaluate(() => openSettings());
  expect(await page.locator('#settingsModal .modal-header, .modal-backdrop.show .modal-header, .modal-header:visible').first().evaluate(e => getComputedStyle(e).backgroundColor)).toBe('rgb(255, 255, 255)');
});

test('스케줄은 다크를 골라도 밝은 색을 쓴다', async ({ page, app }) => {
  await app.open({ mode: 'extract', cfg: { theme: 'dark', themeV: 2 } });
  const card = () => page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--c-card').trim());
  expect(await card()).toBe('#1a2930');
  await page.evaluate(() => switchMode('calendar'));
  expect(await card()).toBe('#fff');
});

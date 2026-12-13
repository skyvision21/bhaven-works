// 기본 점검: 모든 탭이 오류 없이 열리고, 좁은 화면에서도 가로로 넘치지 않는지
const { test, expect } = require('./harness');

const MODES = ['calendar', 'extract', 'filling', 'warehouse', 'cold', 'quality', 'inventory'];

test('모든 탭이 오류 없이 열린다', async ({ page, app }) => {
  await app.open({ mode: 'extract' });
  for (const m of MODES) {
    await page.click(`.mode-tab[data-mode="${m}"]`);
    await expect(page.locator(`#view_${m}`)).toHaveClass(/active/);
    await expect(page.locator('#syncText')).not.toHaveText(/연결 오류|실패/, { timeout: 8000 });
  }
});

test('추출 화면에 오늘 일정과 특이사항이 표시된다', async ({ page, app }) => {
  await app.open({ mode: 'extract' });
  await expect(page.locator('#ex_largeA')).toContainText('콜드브루 블렌드');
  await expect(page.locator('#ex_largeA')).toContainText('디카페인');
  await expect(page.locator('#ex_noticeText')).toContainText('오후 2시 설비 점검');
});

for (const width of [390, 768]) {
  test(`폭 ${width}px 화면에서 가로로 넘치지 않는다`, async ({ page, app }) => {
    await page.setViewportSize({ width, height: 900 });
    await app.open({ mode: 'extract' });
    const overflow = [];
    for (const m of MODES) {
      await page.evaluate(mm => switchMode(mm), m);
      await page.waitForTimeout(400);
      const w = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
      if (w.sw > w.iw + 2) overflow.push(`${m}: 내용 폭 ${w.sw}px > 화면 ${w.iw}px`);
    }
    expect(overflow, '가로로 넘치는 탭').toEqual([]);
  });
}

test('라이트 테마에서도 오류 없이 열린다', async ({ page, app }) => {
  await app.open({ mode: 'extract', cfg: { theme: 'light' } });
  for (const m of MODES) await page.evaluate(mm => switchMode(mm), m);
  await expect(page.locator('body')).toHaveClass(/theme-light/);
});

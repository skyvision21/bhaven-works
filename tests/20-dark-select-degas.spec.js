// v7.9.7: 다크 화면 선택 목록 글자색, 재고 원두 상태에서 디개싱 제거
const { test, expect } = require('./harness');
test('다크 화면: 품질 제품명 목록이 밝은 글자로 보인다', async ({ page, app }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await app.open({ mode: 'quality' });
  await page.evaluate(() => { cfg.theme = 'dark'; switchMode('quality'); setQcSubTab('conc'); });
  await page.waitForTimeout(500);
  const c = await page.evaluate(() => { const o = document.querySelector('#qc_product option:nth-child(2)'); const cs = getComputedStyle(o); return [cs.color, cs.backgroundColor]; });
  expect(c[0]).toBe('rgb(241, 245, 249)');
  expect(c[1]).toBe('rgb(30, 41, 59)');
});
test('재고: 디개싱 상태·문구가 없다', async ({ page, app }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await app.open({ mode: 'inventory' });
  await page.evaluate(() => switchMode('inventory'));
  await page.waitForTimeout(500);
  const html = await page.evaluate(() => Array.from(document.querySelectorAll('#view_inventory, #view_inventory *')).filter(e => e.tagName !== 'SCRIPT').map(e => e.tagName === 'OPTION' ? e.textContent : (e.getAttribute('placeholder') || '')).join(' ') + document.body.innerText);
  expect(html.includes('디개싱')).toBe(false);
  expect(await page.evaluate(() => computeBeanStatus({ manualStatus: '디개싱중', stockKg: 40, plannedKg: 20 }).label)).toBe('투입가능');
});

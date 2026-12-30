// v7.32.1 연말 휴가 신년 페이지: 2026-12-30 ~ 2027-01-03에 홈으로 새로 열 때 한 번, 1월 4일부터는 안 보임
const { test, expect } = require('./harness');

const at = (page, iso) => page.clock.install({ time: new Date(iso) });
const ny = page => page.locator('#nyPage');

test('휴가 기간: 홈을 열면 보이고, 앱 열기로 닫으면 새로고침해도 다시 안 뜸', async ({ page, app }) => {
  await at(page, '2026-12-31T10:00:00+09:00');
  await app.open({ mode: 'home', newYear: true });
  await expect(ny(page)).toBeVisible();
  await expect(ny(page)).toContainText('새해 복 많이 받으세요');
  await expect(ny(page)).toContainText('콜드브루 한 방울까지 맡은 자리에서 수고하신 한 분 한 분 덕분에 2026년을 마무리합니다. 정말 수고 많으셨습니다.');
  await expect(ny(page)).toContainText('이제 새로운 비전의 새해를 함께 열어갑시다.');
  await expect(page.locator('#nyDays .now')).toContainText('31');
  await expect(page.locator('#nyDays .work')).toContainText('월');
  await page.keyboard.press('2');                       // 가려진 홈의 숫자키는 듣지 않음
  await expect(page.locator('#view_home')).toBeVisible();
  await expect(ny(page)).toBeVisible();
  await page.locator('#nyOpen').click();
  await expect(ny(page)).toHaveCount(0);
  await page.clock.runFor(1000);
  await expect(page.locator('.ny-page')).toHaveCount(0);
  await page.locator('.hm-tile[data-go="extract"]').click();
  await expect(page.locator('#view_extract')).toBeVisible();
  await page.evaluate(() => sessionStorage.removeItem('bw_last_mode'));
  await page.reload();
  await expect(page.locator('#view_home')).toBeVisible();
  await expect(ny(page)).toHaveCount(0);
});

test('1월 4일 0시: 열려 있던 것도 저절로 닫힘', async ({ page, app }) => {
  await at(page, '2027-01-03T23:59:30+09:00');
  await app.open({ mode: 'home', newYear: true });
  await expect(ny(page)).toBeVisible();
  await page.clock.runFor(45000);
  await expect(ny(page)).toHaveCount(0);
});

for (const [name, iso] of [['1월 4일 출근 날', '2027-01-04T00:00:10+09:00'], ['휴가 전날', '2026-12-29T23:00:00+09:00']]) {
  test(`${name}에는 안 보임`, async ({ page, app }) => {
    await at(page, iso);
    await app.open({ mode: 'home', newYear: true });
    await expect(page.locator('#hmGrid .hm-tile').first()).toBeVisible();
    await expect(ny(page)).toHaveCount(0);
  });
}

test('보던 작업 화면을 새로고침한 것이면 안 보이고, 뒤로가기 · Esc로도 닫힘', async ({ page, app }) => {
  await at(page, '2027-01-01T09:00:00+09:00');
  await app.open({ mode: 'extract', newYear: true });
  await expect(page.locator('#view_extract')).toBeVisible();
  await expect(ny(page)).toHaveCount(0);
  await page.evaluate(() => sessionStorage.removeItem('bw_last_mode'));
  await page.reload();
  await expect(ny(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(ny(page)).toHaveCount(0);
  await page.evaluate(() => { sessionStorage.removeItem('bw_ny_seen'); maybeOpenNyPage(); });
  await expect(ny(page)).toBeVisible();
  expect(await page.evaluate(() => bwHandleBack())).toBe(true);
  await expect(ny(page)).toHaveCount(0);
});

for (const [w, h] of [[1366, 768], [390, 844], [360, 640], [844, 390]]) {
  test(`${w}x${h}: 옆으로 넘치지 않고 날짜 표까지 볼 수 있음`, async ({ page, app }) => {
    await page.setViewportSize({ width: w, height: h });
    await at(page, '2026-12-30T18:00:00+09:00');
    await app.open({ mode: 'home', newYear: true });
    await expect(ny(page)).toBeVisible();
    await page.clock.runFor(3000);
    const m = await ny(page).evaluate(el => ({ over: el.scrollWidth - el.clientWidth, hy: el.scrollHeight - el.clientHeight }));
    expect(m.over).toBeLessThanOrEqual(0);
    if (h > 700) expect(m.hy).toBeLessThanOrEqual(0);     // PC · 요즘 휴대폰은 한 화면에
    await page.locator('#nyDays').scrollIntoViewIfNeeded();
    await expect(page.locator('#nyDays')).toBeInViewport({ ratio: 1 });
    if (process.env.NY_SHOT) { await ny(page).evaluate(el => { el.scrollTop = 0; }); await new Promise(r => setTimeout(r, 1800)); await page.screenshot({ path: `${process.env.NY_SHOT}/app-${w}x${h}.png` }); }
  });
}

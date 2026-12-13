// v7.9.9: 등록된 기기는 서버 주소·토큰 칸 잠금
const { test, expect } = require('./harness');

async function registered(page, app) {
  app.gas.setToken('LEGACY-T');
  const c = app.gas.post({ action: 'devicePairCreate', token: 'LEGACY-T', payload: { name: '내 스마트폰', mode: 'briefing', admin: true } });
  const r = app.gas.post({ action: 'devicePairRedeem', code: c.code });
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'calendar', cfg: { apiToken: r.token, deviceName: '내 스마트폰', deviceAdmin: true } });
  return r.token;
}

test('등록된 기기: 주소·토큰 칸 읽기 전용, 저장해도 토큰 유지', async ({ page, app }) => {
  const tok = await registered(page, app);
  await page.evaluate(() => openSettings());
  await expect(page.locator('#s_connLock')).toBeVisible();
  expect(await page.locator('#s_apiToken').evaluate(e => e.readOnly)).toBe(true);
  expect(await page.locator('#s_apiUrl').evaluate(e => e.readOnly)).toBe(true);
  await page.evaluate(() => { document.getElementById('s_apiToken').value = 'broken'; });
  await page.evaluate(() => saveSettings());
  expect(await page.evaluate(() => cfg.apiToken)).toBe(tok);
});

test('관리자 PIN으로 풀기 (틀리면 안 풀림), 예전 공용 토큰 기기는 잠기지 않음', async ({ page, app }) => {
  await registered(page, app);
  await page.evaluate(async () => { cfg.pin = await hashPin('1234'); persistConfig(); openSettings(); });
  page.removeAllListeners('dialog');
  let answer = '0000';
  page.on('dialog', d => d.accept(answer));
  await page.locator('#s_connLock button').click();
  await page.waitForTimeout(300);
  expect(await page.locator('#s_apiToken').evaluate(e => e.readOnly)).toBe(true);
  answer = '1234';
  await page.locator('#s_connLock button').click();
  await page.waitForTimeout(300);
  expect(await page.locator('#s_apiToken').evaluate(e => e.readOnly)).toBe(false);
  await expect(page.locator('#s_connLock')).toBeHidden();
});

test('공용 토큰 기기는 잠기지 않음', async ({ page, app }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'calendar', cfg: { apiToken: 'LEGACY-T' } });
  await page.evaluate(() => openSettings());
  await expect(page.locator('#s_connLock')).toBeHidden();
  expect(await page.locator('#s_apiToken').evaluate(e => e.readOnly)).toBe(false);
});

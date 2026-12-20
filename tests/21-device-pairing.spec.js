// v7.9.8: 새 기기 연결(1회용 QR·코드) · 기기 관리(차단·해제·관리자)
const { test, expect } = require('./harness');

async function makeCode(page, name, mode) {
  await page.evaluate(() => { openPairModal(); });
  await page.fill('#pair_name', name);
  await expect(page.locator('#pair_mode')).toHaveValue('home');   // v7.17.3 시작 화면은 홈 고정
  await expect(page.locator('#pair_mode')).toBeDisabled();
  await page.click('#pairMakeBtn');
  await expect(page.locator('#pair_qr svg')).toHaveCount(1);
  const code = (await page.locator('#pair_code').textContent()).replace(/\D/g, '');
  const link = await page.evaluate(() => pairState.link);
  return { code, link };
}

test('관리자: QR 만들기 → 새 기기가 QR 링크로 연결 → 기기 토큰 저장, 주소창에서 코드 지움, 관리자 화면에 연결됨', async ({ page, app }) => {
  app.gas.setToken('LEGACY-T');
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'calendar', cfg: { apiToken: 'LEGACY-T' } });
  const { code, link } = await makeCode(page, '추출실 태블릿', 'extract');
  expect(code).toMatch(/^\d{6}$/);
  expect(link).toContain('#pair=' + code);
  expect(link).not.toContain('LEGACY-T');                     // QR 안에 토큰 없음

  const hash = link.slice(link.indexOf('#'));
  const pg2 = await app.newDevice('추출실', { cfg: { apiUrl: '' }, query: hash });
  await expect(pg2.locator('#joinBackdrop')).toHaveClass(/open/);
  expect(await pg2.evaluate(() => location.hash)).toBe('');
  await pg2.click('#joinGoBtn');
  await expect(pg2.locator('#join_checks li')).toHaveCount(5);   // v7.10.0: 권한 줄 추가
  const c2 = await pg2.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /cfg|config/i.test(k)) || '') || '{}'));
  const cfg2 = await pg2.evaluate(() => cfg);
  expect(cfg2.apiToken.startsWith('dv_')).toBe(true);
  expect(cfg2.deviceName).toBe('추출실 태블릿');
  await expect(pg2.locator('#join_checks')).toContainText('시작 화면: 홈');
  // 같은 코드 다시 쓰기 → 실패
  const again = app.gas.post({ action: 'devicePairRedeem', code });
  expect(again.ok).toBe(false);
  // 관리자 화면에 연결됨 표시
  await page.evaluate(() => pollPairDone());
  await expect(page.locator('#pair_done')).toContainText('추출실 태블릿');
  // 새 기기로 데이터 읽기 가능
  const ping = await pg2.evaluate(() => apiGet({ action: 'ping' }));
  expect(ping.device.name).toBe('추출실 태블릿');
});

test('기기 관리: 목록, 차단하면 그 기기만 막힘, 해제하면 다시 됨, 일반 기기는 새 기기 연결 불가', async ({ page, app }) => {
  app.gas.setToken('LEGACY-T');
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'calendar', cfg: { apiToken: 'LEGACY-T' } });
  const { code } = await makeCode(page, '주입 라인', 'filling');
  const r = app.gas.post({ action: 'devicePairRedeem', code });
  expect(r.ok).toBe(true);
  await page.evaluate(() => closePairModal());
  await page.evaluate(() => openDevModal());
  await expect(page.locator('#dev_tbody tr')).toHaveCount(1);
  await expect(page.locator('#dev_tbody')).toContainText('주입 라인');
  await expect(page.locator('#dev_tbody tr').first().locator('td').nth(1)).toHaveText('홈');   // v7.17.3
  await page.locator('#dev_tbody button[data-dev-act="block"]').click();
  await expect(page.locator('#dev_tbody')).toContainText('차단됨');
  const blocked = app.gas.get({ action: 'ping', token: r.token });
  expect(blocked.ok).toBe(false);
  expect(blocked.deviceBlocked).toBe(true);
  expect(app.gas.get({ action: 'ping', token: 'LEGACY-T' }).ok).toBe(true);
  await page.locator('#dev_tbody button[data-dev-act="unblock"]').click();
  await expect(page.locator('#dev_tbody')).toContainText('사용 중');
  expect(app.gas.get({ action: 'ping', token: r.token }).ok).toBe(true);
  const notAdmin = app.gas.post({ action: 'devicePairCreate', token: r.token, payload: { name: 'x' } });
  expect(notAdmin.ok).toBe(false);
});

test('코드 취소·잘못된 코드·관리자 PIN', async ({ page, app }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  const pinHash = await (async () => 'x')();
  await app.open({ mode: 'calendar' });
  await page.evaluate(async () => { cfg.pin = await hashPin('1234'); persistConfig(); });
  await page.evaluate(() => openPairModal());
  await expect(page.locator('#pair_pinRow')).toBeVisible();
  await page.fill('#pair_name', '품질실 PC');
  await page.fill('#pair_pin', '0000');
  await page.click('#pairMakeBtn');
  await expect(page.locator('#pair_err')).toContainText('PIN');
  await page.fill('#pair_pin', '1234');
  await page.click('#pairMakeBtn');
  await expect(page.locator('#pair_qr svg')).toHaveCount(1);
  const code = (await page.locator('#pair_code').textContent()).replace(/\D/g, '');
  await page.evaluate(() => closePairModal());
  await page.waitForTimeout(400);
  expect(app.gas.post({ action: 'devicePairRedeem', code }).ok).toBe(false);   // 닫으면 코드 취소
  expect(app.gas.post({ action: 'devicePairRedeem', code: '12' }).error).toContain('맞지 않거나');
});

// v7.10.0: 기기 권한 (숨김/보기/완료 체크/입력·수정), 서버에서도 막음
const { test, expect, todayStr } = require('./harness');

function mkDevice(gas, name, role) {
  gas.setToken('LEGACY-T');
  const c = gas.post({ action: 'devicePairCreate', token: 'LEGACY-T', payload: { name, role, mode: 'calendar' } });
  return gas.post({ action: 'devicePairRedeem', code: c.code });
}
async function openAs(page, app, tok, mode) {
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: mode || 'calendar', cfg: { apiToken: tok } });
  await page.waitForFunction(() => cfg.perms !== null && cfg.perms !== undefined, null, { timeout: 8000 });
  await page.waitForTimeout(300);
}

test('작업자: 스케줄 보기 전용(저장 버튼 없음·저장 안 됨), 추출 완료 못 누름, 주입 완료는 가능', async ({ page, app }) => {
  const w = mkDevice(app.gas, '작업자폰', 'worker');
  await openAs(page, app, w.token);
  await expect(page.locator('#permChip')).toBeVisible();
  await expect(page.locator('#permChip')).toContainText('작업자');
  await page.evaluate(d => openCalModal(d), todayStr(0));
  await expect(page.locator('#calSaveBtn')).toBeHidden();
  const before = app.postsOf('saveDaySchedule').length;
  await page.evaluate(() => saveCurrentDay());
  await page.waitForTimeout(300);
  expect(app.postsOf('saveDaySchedule').length).toBe(before);
  await expect(page.locator('#toast')).toContainText('생산스케줄');
  await page.evaluate(() => closeCalModal());
  const t0 = app.postsOf('toggleDone').length;
  await page.evaluate(() => handleToggleExtract('x'));
  expect(app.postsOf('toggleDone').length).toBe(t0);
  await expect(page.locator('#toast')).toContainText('추출');
  expect(await page.evaluate(() => permAllows('filling', 'check'))).toBe(true);
  // 서버도 막음
  const r = app.gas.post({ action: 'saveDaySchedule', token: w.token, payload: {} });
  expect(r.error).toContain('권한 없음');
});

test('보기 전용: 품질·재고 입력칸 숨김, 숨김 권한 탭은 안 보임', async ({ page, app }) => {
  const v = mkDevice(app.gas, '공정 PC', 'viewer');
  app.gas.post({ action: 'rolesSave', token: 'LEGACY-T', payload: { roles: [{ id: 'full', name: '전체' }, { id: 'worker', name: '작업자', perms: {} }, { id: 'viewer', name: '보기 전용', perms: { briefing: 'none', calendar: 'view', extract: 'view', filling: 'view', warehouse: 'view', cold: 'view', quality: 'view', inventory: 'view' } }] } });
  await openAs(page, app, v.token, 'quality');
  await page.evaluate(() => switchMode('quality'));
  await page.waitForTimeout(400);
  await expect(page.locator('#view_quality .qc-side').first()).toBeHidden();
  await expect(page.locator('.mode-tab[data-mode="briefing"]')).toBeHidden();
  await expect(page.locator('.mode-tab[data-mode="quality"]')).toBeVisible();
});

test('관리자: 권한 설정 저장, 기기 권한 바꾸기', async ({ page, app }) => {
  const w = mkDevice(app.gas, '작업자폰', 'worker');
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'calendar', cfg: { apiToken: 'LEGACY-T' } });
  await page.evaluate(() => openRolesModal());
  await expect(page.locator('#roles_table tbody tr')).toHaveCount(3);
  await page.locator('#roles_table select[data-rl="1"][data-tab="warehouse"]').selectOption('check');
  await page.evaluate(() => saveRolesEditor());
  await page.waitForTimeout(500);
  expect(app.gas.get({ action: 'ping', token: w.token }).device.perms.warehouse).toBe('check');
  await page.evaluate(() => { closeRolesModal(); openDevModal(); });
  await expect(page.locator('select[data-dev-role]')).toHaveCount(1);
  await page.locator('select[data-dev-role]').selectOption('viewer');
  await page.waitForTimeout(500);
  expect(app.gas.get({ action: 'ping', token: w.token }).device.role).toBe('viewer');
});

test('예전 공용 토큰 기기는 제한 없음', async ({ page, app }) => {
  app.gas.setToken('LEGACY-T');
  await page.setViewportSize({ width: 1366, height: 900 });
  await app.open({ mode: 'calendar', cfg: { apiToken: 'LEGACY-T' } });
  await page.waitForTimeout(800);
  await expect(page.locator('#permChip')).toBeHidden();
  expect(await page.evaluate(() => permAllows('calendar', 'edit'))).toBe(true);
});

test('일반 기기 설정: 새 기기 연결·기기 관리 버튼 숨김, 코드 입력칸만, 추출은 완료 체크 단계 없음', async ({ page, app }) => {
  const w = mkDevice(app.gas, '작업자폰', 'worker');
  await openAs(page, app, w.token);
  await page.evaluate(() => openSettings());
  await page.waitForTimeout(500);
  await expect(page.locator('#s_devAdminBtns')).toBeHidden();
  await expect(page.locator('#s_devTitle')).toHaveText('📲 이 기기 연결 정보');
  await expect(page.locator('#s_joinCode')).toBeVisible();
  await expect(page.locator('#s_joinHint')).toContainText('관리자에게 연결 코드');
  const saved = app.gas.post({ action: 'rolesSave', token: 'LEGACY-T', payload: { roles: [{ id: 'full', name: '전체' }, { id: 'worker', name: '작업자', perms: { extract: 'check', filling: 'check' } }, { id: 'viewer', name: '보기', perms: {} }] } });
  const wk = saved.roles.find(r => r.id === 'worker');
  expect(wk.perms.extract).toBe('view');
  expect(wk.perms.filling).toBe('check');
});

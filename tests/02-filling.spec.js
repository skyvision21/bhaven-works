// 추출 화면은 보기 전용 / 주입 완료 체크: 상태 전송, 시트 반영, 실패 시 복구, 연타
const { test, expect, todayStr } = require('./harness');

const fillCard = page => page.locator('#fl_largeA .card', { hasText: '콜드브루 블렌드' }).first();
const fillDone = gas => gas.get({ action: 'filling', date: todayStr() }).fillDoneList;

test('추출 화면은 보기 전용이라 카드를 눌러도 저장 요청이 없다', async ({ page, app }) => {
  await app.open({ mode: 'extract' });
  await expect(page.locator('#ex_largeA')).toContainText('콜드브루 블렌드');
  await page.locator('#ex_largeA .card', { hasText: '콜드브루 블렌드' }).first().click();
  await page.waitForTimeout(500);
  expect(app.net.calls.filter(c => c.method === 'POST').length).toBe(0);
});

test('주입 카드를 누르면 완료로 저장되고, 다시 누르면 해제된다', async ({ page, app }) => {
  await app.open({ mode: 'filling' });
  await fillCard(page).click();
  await expect(fillCard(page)).toHaveClass(/done/);
  await expect.poll(() => app.postsOf('toggleFillingDone').length).toBe(1);
  expect(app.postsOf('toggleFillingDone')[0].body.done).toBe(true);
  expect(fillDone(app.gas)).toContain('large1');

  await fillCard(page).click();
  await expect(fillCard(page)).not.toHaveClass(/done/);
  await expect.poll(() => app.postsOf('toggleFillingDone').length).toBe(2);
  expect(fillDone(app.gas)).not.toContain('large1');
});

test('같은 "완료" 요청이 두 번 도착해도 완료 상태가 유지된다', async ({ app }) => {
  const body = { action: 'toggleFillingDone', extractDate: todayStr(-1), slotId: 'large1', done: true };
  app.gas.post(body);
  app.gas.post(body);          // 네트워크 재전송 등으로 같은 요청이 한 번 더 도착
  expect(fillDone(app.gas)).toContain('large1');
});

test('빠르게 여러 번 눌러도 마지막 상태가 서버와 같다', async ({ page, app }) => {
  await app.open({ mode: 'filling' });
  app.net.delayMs = 300;
  for (let i = 0; i < 5; i++) await fillCard(page).click();
  await expect.poll(() => app.postsOf('toggleFillingDone').length, { timeout: 10000 }).toBe(5);
  await page.waitForTimeout(800);
  const serverDone = fillDone(app.gas).includes('large1');
  const screenDone = await fillCard(page).evaluate(el => el.classList.contains('done'));
  expect(serverDone).toBe(true);
  expect(screenDone).toBe(serverDone);
});

test('저장에 실패하면 화면이 서버 상태로 돌아간다', async ({ page, app }) => {
  await app.open({ mode: 'filling' });
  app.net.failActions.add('toggleFillingDone');
  await fillCard(page).click();
  await expect(page.locator('#toast')).toContainText('실패');
  await expect(fillCard(page)).not.toHaveClass(/done/);
  expect(fillDone(app.gas)).not.toContain('large1');
});

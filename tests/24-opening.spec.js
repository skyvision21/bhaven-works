// v7.10.3: 오프닝 영상(film-wide / film-phone) — 새로 열 때만, 화면 방향별 영상, 건너뛰기, 동작 줄이기 무시(옵션), 앱 기능 그대로
// (테스트용 Chromium은 H.264 영상을 재생하지 못해 재생 자체는 확인하지 않고, 열림·영상 선택·닫힘만 확인)
const { test, expect } = require('./harness');

async function openFresh(page, app, w, h, extra) {
  await page.setViewportSize({ width: w, height: h });
  await page.addInitScript(() => {
    const orig = HTMLDialogElement.prototype.showModal;
    HTMLDialogElement.prototype.showModal = function () { window.__bwOpened = (window.__bwOpened || 0) + 1; return orig.call(this); };
  });
  if (extra) await extra();
  await app.open({ mode: 'calendar', cfg: { splash: true } });
  await page.waitForTimeout(400);
}

test('PC 가로 화면: 새로 열면 오프닝(가로 영상), 새로고침에는 안 나옴, 최신 기능 그대로', async ({ page, app }) => {
  await openFresh(page, app, 1366, 768);
  expect(await page.evaluate(() => window.__bwOpened)).toBe(1);
  expect(await page.evaluate(() => document.querySelector('#bwOpening video').getAttribute('src'))).toBe('./film-wide.mp4');
  await page.reload();
  await page.waitForFunction(() => typeof switchMode === 'function');
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__bwOpened || 0)).toBe(0);
  expect(await page.evaluate(() => typeof openPairModal === 'function' && typeof applyPerms === 'function' && typeof renderBriefing === 'function')).toBe(true);
  expect(await page.evaluate(() => APP_VERSION)).toMatch(/^v7\.(1\d|[2-9]\d)\./);   // v7.10 이후(최신 기능) 그대로
});

test('스마트폰 세로 화면: 세로 영상, 건너뛰기, 설정 미리보기', async ({ page, app }) => {
  await openFresh(page, app, 390, 844);
  expect(await page.evaluate(() => document.querySelector('#bwOpening video').getAttribute('src'))).toBe('./film-phone.mp4');
  await page.evaluate(() => { const m = document.getElementById('bwOpening'); if (m.open) document.getElementById('bwSkip').click(); });
  await expect(page.locator('#bwOpening')).not.toHaveAttribute('open', '');
  await page.evaluate(() => openSettings());
  await expect(page.locator('#bwOpeningSettings')).toBeVisible();
  await expect(page.locator('#bwFollowReduce')).not.toBeChecked();
  await page.click('#bwReplay');
  expect(await page.evaluate(() => window.__bwOpened)).toBe(2);
});

test("PC '애니메이션 효과 끄기'(동작 줄이기)여도 로고만 잠깐이 아니라 영상으로 재생", async ({ page, app }) => {
  await openFresh(page, app, 1366, 768, () => page.emulateMedia({ reducedMotion: 'reduce' }));
  expect(await page.evaluate(() => document.getElementById('bwOpening').classList.contains('still'))).toBe(false);
  expect(await page.evaluate(() => document.querySelector('#bwOpening video').getAttribute('src'))).toBe('./film-wide.mp4');
});

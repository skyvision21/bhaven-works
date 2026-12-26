// v7.24.0 새 홈(라이트): 사진 카드 안에 날짜 · 캔 생산일 · 시계 · 특이사항, 흰 바로가기 카드, 숫자키 1~8
const { test, expect } = require('./harness');

test('새 홈: 사진 카드 안에 날짜 · 시계 · 특이사항, \'TODAY · 오늘 생산\' 문구 없음 (v7.24.0)', async ({ page, app }) => {
  await app.open({ mode: 'home' });
  const hero = page.locator('.hm-hero');
  await expect(hero).toBeVisible();
  for (const s of ['#hmDate', '#hmClock', '#hmNotice', '.hm-brand']) await expect(hero.locator(s)).toBeVisible();
  await expect(page.locator('#view_home')).not.toContainText('TODAY');
  await expect(page.locator('.hm-head .hm-logo img')).toBeVisible();     // 비웍스 로고는 맨 위 머리줄
  await expect(page.locator('#hmUpd')).toContainText('30초마다 자동');
  await expect(page.locator('#hmVer')).toContainText(/v7\.\d+\.\d+/);
  // 카드: 색 아이콘 · 한글 이름 · 영어 · 화살표, 바탕은 흰색
  const t = page.locator('.hm-tile').first();
  await expect(t.locator('.hm-go svg')).toHaveCount(1);
  expect(await t.evaluate(e => getComputedStyle(e).backgroundColor)).toBe('rgb(255, 255, 255)');
});

test('새 홈: 숫자키 1~8로 카드 순서대로 열기, 입력칸 · 조합키 · 다른 화면에서는 무시 (v7.24.0)', async ({ page, app }) => {
  await app.open({ mode: 'home' });
  await expect(page.locator('.hm-tile .hm-kb')).toHaveText(['1', '2', '3', '4', '5', '6', '7', '8']);
  await page.keyboard.press('Control+3');
  await expect(page.locator('#view_home')).toBeVisible();                 // 조합키는 무시
  await page.keyboard.press('3');
  await expect(page.locator('#view_filling')).toBeVisible();              // 3 = 주입
  await page.evaluate(() => switchMode('home'));
  await expect(page.locator('#view_home')).toBeVisible();
  await page.keyboard.press('8');
  await expect(page.locator('#view_inventory')).toBeVisible();            // 8 = 재고
  await page.evaluate(() => switchMode('home'));
  // 입력칸에서 숫자를 쳐도 화면이 안 바뀜
  await page.evaluate(() => { const i = document.createElement('input'); i.id = 'zzIn'; document.querySelector('#view_home').appendChild(i); });
  await page.locator('#zzIn').focus();
  await page.keyboard.press('2');
  await expect(page.locator('#view_home')).toBeVisible();
  // 다른 화면에서는 숫자키가 홈 바로가기로 쓰이지 않음
  await page.evaluate(() => switchMode('cold'));
  await page.locator('body').press('1');
  await expect(page.locator('#view_cold')).toBeVisible();
});

test('새 홈: 휴대폰은 카드 2줄, 사진 카드 아래쪽에 시계, 글자 넘침 없음 (v7.24.0)', async ({ page, app }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await app.open({ mode: 'home' });
  const boxes = await page.locator('.hm-tile').evaluateAll(bs => bs.map(b => b.getBoundingClientRect().x));
  expect(new Set(boxes.map(x => Math.round(x))).size).toBe(2);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(sw).toBeLessThanOrEqual(390);
});

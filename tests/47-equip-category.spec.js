// v7.31.0 스케줄 소비기한은 추출일이 1일째, 장비 재고 분류 직접 추가 · 적용 라인 삭제, 그라인더 버 옆에 항목 입력
const { test, expect, todayStr } = require('./harness');

const ok = r => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
const equip = gas => gas.get({ action: 'inventory' }).items.equip;
const item = { id: 'INV-E-T1', category: '예비부품', name: '가스켓', line: 'P라인', model: '1.5인치', stockQty: 4, safetyQty: 6, cycle: '3개월', location: '공구함', memo: '' };
const openEquip = page => page.evaluate(() => { switchMode('inventory'); setInvSubTab('equip'); });

test('스케줄 소비기한: 일괄 버튼과 제품 선택 자동 입력 모두 추출일을 1일째로 센다', async ({ page, app }) => {
  await app.open({ mode: 'calendar' });
  await page.evaluate(() => openCalModal('2026-12-28'));
  const names = await page.evaluate(() => [...document.getElementById('bean_large1').options].map(o => o.value));
  expect(names).toContain('콜드브루 블렌드');
  await page.selectOption('#bean_large1', '콜드브루 블렌드');
  await expect(page.locator('#exp_large1')).toHaveValue('2027-02-25');   // 제품 기준 60일
  await page.evaluate(() => bulkFillCalExp(180));
  await expect(page.locator('#exp_large1')).toHaveValue('2027-06-25');
  await page.evaluate(() => bulkFillCalExp(90));
  await expect(page.locator('#exp_large1')).toHaveValue('2027-03-27');
});

test('장비 분류를 추가해 저장하면 다른 기기 목록에도 나온다', async ({ page, app }) => {
  ok(app.gas.post({ action: 'invReplaceTab', tab: 'equip', items: [item] }));
  await app.open({ mode: 'inventory' });
  await openEquip(page);
  await page.click('#invCatAddBtn');
  await page.fill('#inv_f_categoryNew', ' 청소  용품 ');
  await page.press('#inv_f_categoryNew', 'Enter');
  await expect(page.locator('#inv_f_category')).toHaveValue('청소 용품');
  await page.click('#invCatAddBtn');                               // 띄어쓰기만 다른 이름은 새로 만들지 않음
  await page.fill('#inv_f_categoryNew', '청소용품');
  await page.click('.inv-newcat .btn');
  await expect(page.locator('#inv_f_category')).toHaveValue('청소 용품');
  await page.fill('#inv_f_name', '세척솔');
  await page.click('#invSaveBtn');
  await expect.poll(() => equip(app.gas).find(x => x.name === '세척솔')).toMatchObject({ category: '청소 용품' });

  await page.click('#invCatAddBtn');                               // '추가'를 안 누르고 바로 저장
  await page.fill('#inv_f_categoryNew', '안전용품');
  await page.fill('#inv_f_name', '장갑');
  await page.click('#invSaveBtn');
  await expect.poll(() => equip(app.gas).find(x => x.name === '장갑')).toMatchObject({ category: '안전용품' });

  const dev = await app.newDevice();
  await openEquip(dev);
  await expect.poll(() => dev.locator('#inv_f_category option').allTextContents()).toEqual(expect.arrayContaining(['청소 용품', '안전용품', '기타']));
});

test('적용 라인은 화면 · 표에 없고, 수정해도 예전 값은 시트에 남는다', async ({ page, app }) => {
  ok(app.gas.post({ action: 'invReplaceTab', tab: 'equip', items: [item] }));
  await app.open({ mode: 'inventory' });
  await openEquip(page);
  await expect(page.locator('#inv_f_line')).toHaveCount(0);
  await expect(page.locator('#invCards')).toContainText('예비부품 · 1.5인치');
  await page.click('#invViewTable');
  await expect(page.locator('#invTableThead th')).toHaveCount(10);
  await expect(page.locator('#invTableTbody td')).toHaveCount(10);
  await expect(page.locator('#invTableWrap')).not.toContainText('P라인');
  await page.click('[data-inv-edit="INV-E-T1"]');
  await page.fill('#inv_f_stockQty', '9');
  await page.click('#invSaveBtn');
  await expect.poll(() => equip(app.gas)[0]).toMatchObject({ stockQty: 9, line: 'P라인', category: '예비부품' });
});

test('PC는 그라인더 버 오른쪽에 항목 입력, 휴대폰은 그라인더 → 입력 → 목록 순서', async ({ page, app }) => {
  ok(app.gas.post({ action: 'grinderSave', payload: { kind: '기준', date: todayStr(-6), carryKg: 10000 } }));
  await app.open({ mode: 'inventory' });
  await openEquip(page);
  await expect(page.locator('.gr-facts > div')).toHaveCount(3);
  const box = s => page.locator(s).boundingBox();
  let [g, f, l] = await Promise.all(['#grinderArea', '#invFormPanel', '#invListPanel'].map(box));
  expect(Math.abs(g.y - f.y)).toBeLessThan(2);
  expect(f.x).toBeGreaterThan(g.x + g.width);
  expect(l.y).toBeGreaterThan(g.y + g.height);
  const ys = await page.locator('.gr-facts > div').evaluateAll(ds => ds.map(d => Math.round(d.getBoundingClientRect().y)));
  expect(new Set(ys).size).toBe(1);
  await page.setViewportSize({ width: 390, height: 844 });
  [g, f, l] = await Promise.all(['#grinderArea', '#invFormPanel', '#invListPanel'].map(box));
  expect(f.y).toBeGreaterThan(g.y + g.height);
  expect(l.y).toBeGreaterThan(f.y + f.height);
});

// 재고관리(보틀·원두·장비 기준): 서버 시트 저장, 여러 기기 공유, 예전 기기 저장분 이전
const { test, expect } = require('./harness');

const invRows = gas => {
  const s = gas.sheet('재고_기준');
  return s ? s.rows.slice(1).filter(r => r && r[0]) : [];
};
async function addBottle(page, name, stock = '100', safety = '50') {
  await page.fill('#inv_f_name', name);
  await page.fill('#inv_f_stockQty', stock);
  await page.fill('#inv_f_safetyQty', safety);
  await page.click('#invSaveBtn');
  await expect(page.locator('#toast')).toContainText(/추가되었습니다|수정되었습니다/);
}

test('처음 열면 샘플 기준이 서버에 한 번만 만들어진다 (두 기기가 동시에 열어도)', async ({ page, app }) => {
  await app.open({ mode: 'inventory' });
  const b = await app.newDevice('기기B', { mode: 'inventory' });
  await expect(page.locator('#invTableTbody')).toContainText('500ml 보틀');
  await expect(b.locator('#invTableTbody')).toContainText('500ml 보틀');
  const ids = invRows(app.gas).map(r => r[0]);
  expect(new Set(ids).size, '같은 항목이 두 번 만들어지면 안 됨').toBe(ids.length);
  expect(ids).toContain('INV-B1');
});

test('한 기기에서 추가한 기준이 다른 기기에서도 보인다', async ({ page, app }) => {
  await app.open({ mode: 'inventory' });
  await expect(page.locator('#invTableTbody')).toContainText('500ml 보틀');
  await addBottle(page, '테스트 330ml 보틀', '777', '300');
  expect(invRows(app.gas).some(r => r[2] === '테스트 330ml 보틀' && r[3] === 777)).toBe(true);

  const b = await app.newDevice('기기B', { mode: 'inventory' });
  await expect(b.locator('#invTableTbody')).toContainText('테스트 330ml 보틀');
});

test('수정과 삭제가 시트와 다른 기기에 반영된다', async ({ page, app }) => {
  await app.open({ mode: 'inventory' });
  await expect(page.locator('#invTableTbody')).toContainText('500ml 보틀');
  await page.evaluate(() => editInvRecord('INV-B1'));
  await page.fill('#inv_f_stockQty', '1234');
  await page.click('#invSaveBtn');
  await expect(page.locator('#toast')).toContainText('수정되었습니다');
  expect(invRows(app.gas).find(r => r[0] === 'INV-B1')[3]).toBe(1234);

  await page.evaluate(() => deleteInvRecord('INV-B2'));
  await expect(page.locator('#toast')).toContainText('삭제되었습니다');
  expect(invRows(app.gas).some(r => r[0] === 'INV-B2')).toBe(false);

  const b = await app.newDevice('기기B', { mode: 'inventory' });
  await expect(b.locator('#invTableTbody')).toContainText('1,234');
  await expect(b.locator('#invTableTbody')).not.toContainText('1L 보틀');
});

test('예전에 기기에만 저장했던 기준은 확인 후 서버로 옮기고, 다시 묻지 않는다', async ({ page, app }) => {
  const legacy = {
    bottle: [{ id: 'INV-B-LOCAL1', category: '용기', name: '기기A 전용 보틀', perBox: 10, stockQty: 55, safetyQty: 20, orderUnit: '-', supplier: '-', memo: '' }],
    bean: [], equip: []
  };
  await app.open({ mode: 'inventory', localStorageSeed: { bhaven_inv_standards_v1: JSON.stringify(legacy) } });
  await expect(page.locator('#invTableTbody')).toContainText('기기A 전용 보틀');
  expect(app.dialogs.filter(d => /재고 기준 1건/.test(d.message)).length).toBe(1);
  expect(invRows(app.gas).some(r => r[0] === 'INV-B-LOCAL1')).toBe(true);

  await page.evaluate(() => switchMode('extract'));
  await page.evaluate(() => switchMode('inventory'));
  await page.waitForTimeout(800);
  expect(app.dialogs.filter(d => /재고 기준 1건/.test(d.message)).length, '두 번 묻지 않음').toBe(1);
});

test('오프라인이면 마지막 목록을 보여 주고, 저장은 실패를 알린다', async ({ page, app }) => {
  await app.open({ mode: 'inventory' });
  await expect(page.locator('#invTableTbody')).toContainText('500ml 보틀');
  app.net.offline = true;
  await page.reload();
  await expect(page.locator('#invTableTbody')).toContainText('500ml 보틀');
  await expect(page.locator('#syncText')).toContainText(/오프라인|오류/);
  await page.fill('#inv_f_name', '오프라인 보틀');
  await page.click('#invSaveBtn');
  await expect.poll(() => app.dialogs.some(d => /저장 실패/.test(d.message))).toBe(true);
  expect(invRows(app.gas).some(r => r[2] === '오프라인 보틀')).toBe(false);
});

test('샘플 복원은 그 구분만 바꾸고 다른 구분은 그대로 둔다', async ({ page, app }) => {
  await app.open({ mode: 'inventory' });
  await expect(page.locator('#invTableTbody')).toContainText('500ml 보틀');
  await addBottle(page, '지워질 보틀');
  const beanBefore = invRows(app.gas).filter(r => r[1] === '원두').length;
  await page.evaluate(() => resetActiveInventorySamples());
  await expect(page.locator('#toast')).toContainText('복원');
  expect(invRows(app.gas).some(r => r[2] === '지워질 보틀')).toBe(false);
  expect(invRows(app.gas).filter(r => r[1] === '원두').length).toBe(beanBefore);
});

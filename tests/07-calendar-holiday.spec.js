// 공휴일·대체공휴일 계산과 월간 스케줄 저장
const { test, expect, todayStr } = require('./harness');

const EXPECT = {
  '2025-05-06': /대체공휴일/,      // 어린이날·부처님오신날 겹침
  '2026-03-02': /대체공휴일/,      // 삼일절(일)
  '2026-05-25': /대체공휴일/,      // 부처님오신날(일)
  '2026-08-17': /대체공휴일/,      // 광복절(토)
  '2026-10-05': /대체공휴일/,      // 개천절(토)
  '2027-10-11': /대체공휴일/,      // 한글날(토)
  '2027-12-27': /대체공휴일/       // 성탄절(토)
};

test('대체공휴일이 정확한 날짜에 한 번씩만 생긴다', async ({ page, app }) => {
  await app.open({ mode: 'calendar' });
  const res = await page.evaluate(() => [2025, 2026, 2027].map(y => getKoreanHolidaysForYear(y)));
  const all = Object.assign({}, ...res);
  for (const [d, re] of Object.entries(EXPECT)) expect(all[d] || '', d).toMatch(re);
  expect(all['2025-05-07'] || '', '2025-05-07 에 중복 대체공휴일이 생기면 안 됨').toBe('');
  for (const y of res) {
    const subs = Object.entries(y).filter(([, n]) => /대체공휴일/.test(n)).map(([, n]) => n);
    expect(new Set(subs).size, '같은 이름의 대체공휴일 중복').toBe(subs.length);
  }
});

test('서버는 범위를 벗어난 날짜·잘못된 날짜 저장을 거부한다', async ({ app }) => {
  expect(app.gas.post({ action: 'saveDaySchedule', payload: { date: '2026-13-01', slots: {} } }).ok).toBe(false);
  expect(app.gas.post({ action: 'saveDaySchedule', payload: { date: '1999-01-01', slots: {} } }).ok).toBe(false);
  expect(app.gas.post({ action: 'saveDaySchedule', payload: { date: todayStr(30), slots: {} } }).ok).toBe(true);
});

test('다음 달 일정을 처음 저장하면 월 시트가 자동으로 만들어진다', async ({ app }) => {
  const d = todayStr(35);
  const r = app.gas.post({ action: 'saveDaySchedule', payload: { date: d, slots: { large1: { bean: '테스트', vol: '1L', qty: '1' } } } });
  expect(r.ok).toBe(true);
  expect(app.gas.sheet(d.slice(0, 7))).not.toBeNull();
  expect(app.gas.get({ action: 'schedule', date: d }).found).toBe(true);
});

test('시트 행이 꽉 찬 상태에서도 기록이 계속 추가된다', async ({ app }) => {
  for (let i = 0; i < 260; i++) {
    const r = app.gas.post({ action: 'saveQuality', payload: { product: '콜드브루 블렌드', brix: 4 + (i % 5) / 10 } });
    if (!r.ok) throw new Error(`${i + 1}번째 저장 실패: ${r.error}`);
  }
  expect(app.gas.get({ action: 'quality', force: '1' }).records.length).toBe(261);
});

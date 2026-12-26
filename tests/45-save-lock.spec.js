// 서버 v4.22.1: 저장 요청이 실제로 잠금(LockService)을 얻고 푸는지
const { test, expect } = require('./harness');

const LOCKED = ['wait 25000', 'flush', 'release'];
const BUSY = '서버가 다른 저장 작업을 처리 중입니다. 잠시 후 다시 시도해 주세요.';
const quality = (memo, requestId) => ({ action: 'saveQuality', requestId, payload: { product: '디카페인', brix: 3.8, memo } });
const memos = gas => gas.sheet('품질_농도기록').rows.flat().filter(v => /^잠금/.test(String(v)));

/* 저장 함수(name)가 도는 동안 inside 를 실행 */
const during = (gas, name, inside) => {
  const orig = gas.ctx[name];
  gas.ctx[name] = (...args) => { inside(); return orig(...args); };
};

test.beforeEach(async ({ gas }) => { gas.lockLog.length = 0; });

test('저장하는 동안 잠그고, 시트에 다 쓴 뒤 푼다', async ({ gas }) => {
  let locked = null;
  during(gas, 'saveQualityRecord_', () => { locked = gas.isLocked(); });
  expect(gas.post(quality('잠금1')).ok).toBe(true);
  expect(locked).toBe(true);
  expect(gas.lockLog).toEqual(LOCKED);
  expect(gas.isLocked()).toBe(false);
});

test('저장 중 오류가 나도 잠금이 풀려 다음 저장이 된다', async ({ gas }) => {
  const orig = gas.ctx.saveQualityRecord_;
  gas.ctx.saveQualityRecord_ = () => { throw new Error('시험용 오류'); };
  expect(gas.post(quality('잠금1'))).toMatchObject({ ok: false, error: '시험용 오류' });
  expect(gas.lockLog).toEqual(LOCKED);
  expect(gas.isLocked()).toBe(false);
  gas.ctx.saveQualityRecord_ = orig;
  expect(gas.post(quality('잠금2')).ok).toBe(true);
  expect(memos(gas)).toEqual(['잠금2']);
});

test('한 기기가 저장하는 중에는 다른 기기 저장이 끼어들지 못하고, 끝난 뒤 다시 보내면 저장된다', async ({ gas }) => {
  let sent = false, other = null;
  during(gas, 'saveQualityRecord_', () => { if (sent) return; sent = true; other = gas.post(quality('잠금B', 'rid-b')); });
  expect(gas.post(quality('잠금A', 'rid-a')).ok).toBe(true);
  expect(other).toMatchObject({ ok: false, error: BUSY });
  expect(memos(gas)).toEqual(['잠금A']);
  const again = gas.post(quality('잠금B', 'rid-b'));
  expect(again.ok).toBe(true);
  expect(again.duplicate).toBe(false);
  expect(memos(gas).sort()).toEqual(['잠금A', '잠금B']);
});

test('차례가 오지 않으면 저장하지 않고, 남이 건 잠금을 풀지 않는다', async ({ gas }) => {
  gas.holdLock(true);
  expect(gas.post(quality('잠금1'))).toMatchObject({ ok: false, error: BUSY });
  expect(gas.isLocked()).toBe(true);
  expect(gas.lockLog).toEqual([]);
  expect(memos(gas)).toEqual([]);
});

test('스케줄 · 기기 연결 · 기기 수정 · 권한 저장도 잠그고, 조회는 잠그지 않는다', async ({ gas }) => {
  const actions = [
    { action: 'saveDaySchedule', payload: { date: '2026-12-10', summary: '', notice: '', slots: {} } },
    { action: 'devicePairRedeem', code: '000000' },
    { action: 'deviceUpdate', payload: {} },
    { action: 'rolesSave', payload: {} }
  ];
  for (const a of actions) {
    gas.lockLog.length = 0;
    gas.post(a);
    expect(gas.lockLog, a.action).toEqual(LOCKED);
  }
  gas.lockLog.length = 0;
  gas.get({ action: 'cold', force: '1' });
  gas.get({ action: 'inventory' });
  expect(gas.lockLog).toEqual([]);
});

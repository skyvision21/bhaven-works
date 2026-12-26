// 서버 v4.23.0: 매일 자동 백업 (날짜별 사본, 최근 30개 + 매달 첫 사본, 다른 파일은 건드리지 않음)
const { test, expect } = require('./harness');

const live = gas => [...gas.drive.files.values()].filter(f => f.folderId && !f.trashed).map(f => f.name.replace('비웍스 백업 ', '')).sort();
const fileOf = (gas, date) => [...gas.drive.files.values()].find(f => f.name === '비웍스 백업 ' + date && !f.trashed);
const dayStr = (from, n) => new Date(Date.parse(from) + n * 86400000).toISOString().slice(0, 10);
const backupOn = (gas, date) => { gas.ctx.nowStr_ = () => date + ' 23:30:00'; return gas.ctx.dailyBackup(); };
const runDays = (gas, from, n) => { for (let i = 0; i < n; i++) backupOn(gas, dayStr(from, i)); };

test('켜면 바로 사본 1개를 만들고 매일 밤 예약이 하나만 생긴다, 끄면 사라진다', async ({ gas }) => {
  gas.ctx.nowStr_ = () => '2026-12-26 14:00:00';
  gas.ctx.ScriptApp.newTrigger('다른예약').timeBased().create();
  gas.ctx.setupDailyBackup();
  gas.ctx.setupDailyBackup();
  expect(live(gas)).toEqual(['2026-12-26']);
  expect([...gas.drive.folders.values()].map(f => f.name)).toEqual(['비웍스 백업']);
  const mine = () => gas.drive.triggers.filter(t => t.getHandlerFunction() === 'dailyBackup');
  expect(mine().map(t => t.when)).toEqual([{ everyDays: 1, atHour: 23, nearMinute: 30, inTimezone: 'Asia/Seoul' }]);
  gas.ctx.stopDailyBackup();
  expect(mine()).toEqual([]);
  expect(gas.drive.triggers).toHaveLength(1);
  expect(live(gas)).toEqual(['2026-12-26']);
});

test('최근 30개는 모두 남기고, 그 전은 매달 첫 사본만 남긴다', async ({ gas }) => {
  runDays(gas, '2026-12-26', 100);   // 2026-12-26 ~ 2027-04-04
  const recent = Array.from({ length: 30 }, (_, i) => dayStr('2027-03-06', i));
  expect(live(gas)).toEqual(['2026-12-26', '2027-01-01', '2027-02-01', '2027-03-01', ...recent]);
  expect(gas.props.get('BACKUP_V1').length).toBeLessThan(9000);   // 스크립트 속성 한 칸 한도 9KB
});

test('같은 날 다시 만들면 새 사본으로 바뀌고, 매달 첫 사본 표시는 이어진다', async ({ gas }) => {
  backupOn(gas, '2026-12-01');
  const first = fileOf(gas, '2026-12-01');
  backupOn(gas, '2026-12-01');
  expect(first.trashed).toBe(true);
  expect(live(gas)).toEqual(['2026-12-01']);
  runDays(gas, '2026-12-02', 40);
  expect(live(gas)[0]).toBe('2026-12-01');
  expect(live(gas)).toHaveLength(31);
});

test('원본, 이름을 바꾼 사본, 옮긴 사본, 폴더 안의 다른 파일은 지우지 않는다', async ({ gas }) => {
  runDays(gas, '2026-12-01', 5);
  const folderId = [...gas.drive.folders.keys()][0];
  const renamed = fileOf(gas, '2026-12-02'); renamed.name = '사고 난 날 보관';
  const moved = fileOf(gas, '2026-12-03'); moved.folderId = gas.ctx.DriveApp.createFolder('내 폴더').getId();
  const other = gas.ctx.DriveApp.getFileById('SOURCE').makeCopy('비웍스 백업 2020-01-01', gas.ctx.DriveApp.getFolderById(folderId));
  const gone = fileOf(gas, '2026-12-04'); gas.drive.files.delete(gone.id);   // 사용자가 완전히 지운 사본
  runDays(gas, '2026-12-06', 40);
  expect([renamed.trashed, moved.trashed, other.trashed, gas.drive.files.get('SOURCE').trashed]).toEqual([false, false, false, false]);
  expect(fileOf(gas, '2026-12-05')).toBeUndefined();
});

test('복사하는 동안만 저장을 잠그고, 실패하면 오류를 내며 예전 사본은 그대로 둔다', async ({ gas }) => {
  runDays(gas, '2026-12-01', 30);
  expect(gas.drive.lockedAtCopy.every(Boolean)).toBe(true);
  const before = live(gas);
  gas.drive.failCopy = true;
  expect(() => backupOn(gas, '2026-12-31')).toThrow('저장 공간');
  expect(gas.isLocked()).toBe(false);
  expect(live(gas)).toEqual(before);
  gas.drive.failCopy = false;
  backupOn(gas, '2027-01-01');
  expect(live(gas)).toContain('2027-01-01');
});

test('백업 폴더를 지웠으면 새로 만들어 이어 간다', async ({ gas }) => {
  backupOn(gas, '2026-12-01');
  [...gas.drive.folders.values()][0].trashed = true;
  backupOn(gas, '2026-12-02');
  expect(gas.drive.folders.size).toBe(2);
  expect(fileOf(gas, '2026-12-02').folderId).toBe('folder1');
});

/* =====================================================================
   B-Haven 통합 생산 스케줄 & 냉장창고 · 품질관리 · 재고관리 API (v4.24.1)
- 6대 모듈 통합: 달력 · 추출 · 주입 · 일반창고 · 냉장창고 · 품질관리(Brix/TDS/pH · 위생점검)
- 대형추출기 5·6라인 → P라인(P1~P6호기) 통합 (기존 A~W 23열 · 내부 ID 100% 유지)
- 품질관리 시트('품질_농도기록' pH열 확장 + '품질_위생점검' 자동 생성)
- 연도-월(YYYY-MM) 시트 자동 생성 + A~W열 헤더 복제
- 냉장창고: 단일 원액 분할 입고(500ml·1L·2L 동시), 커피마스터·거래처 자동학습
- 속도 최적화: CacheService 메모리 캐시 + 저장 시 최신 상태 1회 응답

   v4.24.1 변경 사항 (오류 수정)
   - 냉장 이력 전체 조회(GET coldHistory): 냉장 상태에는 지금처럼 최근 200건만 담고 전체 건수(historyTotal)를 함께 보냄
     앱이 더 예전 이력 · 출고 내역서가 필요할 때만 전체를 따로 불러옴
   - 원두 기초재고: 남은 묶음 없이 '부족분'만 있던 원두에 기초재고를 넣으면 부족분을 0으로 정리 (실사 조정과 같은 방식)

   v4.24.0 변경 사항
   - 일반창고 투입 완료 묶음 저장(toggleWarehouseBatch): 연달아 누른 원두 · 보틀 여러 건을 요청 한 번으로 처리
     장부 읽기 · 쓰기와 재고 다시 계산을 건마다 하지 않고 한 번만 함. 예전 앱이 쓰는 toggleWarehouseDone 도 그대로 받음

   v4.23.0 변경 사항
   - 매일 자동 백업: 매일 밤 11시 30분쯤 구글 드라이브 '비웍스 백업' 폴더에 '비웍스 백업 2026-12-26' 처럼 새 사본을 만듦
     최근 30개는 모두 남기고, 그보다 오래되면 매달 첫 사본만 남기고 휴지통으로 보냄 (이 기능이 만든 파일만)
     편집기에서 setupDailyBackup 을 한 번 실행하면 켜짐 (끄기: stopDailyBackup)

   v4.22.1 변경 사항 (오류 수정)
   - 동시 저장 잠금이 실제로는 걸리지 않던 문제: withLock_ 이 LockService 의 스크립트 잠금을 쓰도록 수정
     저장 요청은 한 번에 하나씩 처리하고, 시트에 다 쓴 뒤(flush) 잠금을 풂. 25초 안에 차례가 오지 않으면 저장하지 않고 '잠시 후 다시' 안내

   v4.22.0 변경 사항
   - 박스 종류 직접 추가(paperAddKind) · 삭제(paperDeleteKind, 기록이 없을 때만) · 이름 수정(paperSaveSetting 의 name)
     '박스_기준' 시트에 한 줄로 저장 (품목키 xp번호 = 종이박스, xi번호 = 아이스박스). 냉장 출고 · 출고 취소에도 그대로 쓰임
   - 그라인더 버: 생산한 날만의 평균(workAvgKg · workDays) 추가. 예상 교체일은 지금처럼 쉬는 날을 포함해 계산

   v4.21.2 변경 사항 (오류 수정)
   - 냉장 입고 대기: 대기 목록을 누르지 않고 '완제품 입고'로 직접 넣은 것도 제품 · 용량 · 제조일 · 수량을 맞춰 보고 대기에서 뺌
     수량이 모자라면 그만큼만 빼고 나머지는 남김. 직접 입고를 취소하면 대기에 다시 나옴
   - 냉장 입고 대기: 11일치를 보냄. 앱(v7.23.2)이 주말 · 공휴일을 보고 주입 다음 근무일까지만 보여 줌

   v4.21.1 변경 사항 (오류 수정)
   - 냉장 실사 조정: 센 수량(actualQty)과 지금 재고의 차이를 서버에서 계산. 창을 연 뒤 재고가 바뀌었으면 저장하지 않고 [COLD_CHANGED] 오류로 알림 (예전 앱은 그대로)
   - 냉장 입고 대기: 최근 3일 → 7일. 합산 · 여러 종 입고로 이미 처리한 항목(usedKeys)을 원장 전체에서 확인
   - 버 발주: 기준일(마지막 교체일) 당일도 기록 가능
   - 스케줄 요약 · 특이사항 · 보틀 메모: 날짜나 숫자로 시작해도 글자 그대로 저장. 이미 날짜로 바뀐 칸은 2026-12-25 형식으로 읽음

   v4.21.0 변경 사항
   - 냉장 재고 날짜 수정(coldEditDates): 남은 재고를 새 제조일 · 소비기한으로 옮겨 적음 (구분 '날짜수정', 수정 전·후 날짜 · 사유 · 기기 이름을 비고에 기록)
     예전 입고 · 출고 기록은 그대로 두고, 취소하면 재고가 어긋나는 경우는 취소를 막음
   - 냉장 출고: 제품 한 줄에 포장 박스를 더 추가할 수 있음 (고른 종류별로 차감, 출고를 취소하면 모두 되돌림)

   v4.20.1 변경 사항 (오류 수정)
   - 스케줄 저장: 앱이 편집창을 열 때 본 내용(baseRev)과 지금 시트 내용이 다르면 저장하지 않고 [SCHEDULE_CONFLICT] 오류로 알림 (예전 앱은 그대로 저장)
     month 응답의 날짜마다 rev(그 줄 내용의 지문) 추가
   - 원두 실사 조정: 남은 묶음을 모두 세면 묶음 없는 '재고 부족분'도 함께 0으로 맞춤
   - 한 칸에 여러 종(GiGa)일 때 줄마다 적힌 용량으로 쓰는 원두를 찾음 (투입 완료 차감 · 7일 소요량 · 일반창고 카드)

   v4.20.0 변경 사항
   - 버 교체 발주 알림: 누적 50톤부터. '발주' · '발주취소' 기록, 홈 화면용 가벼운 조회 GET grinder

   v4.19.0 변경 사항
   - 그라인더 버 교체주기: 마지막 교체일 다음 날부터 스케줄 원두량을 더해 60톤(버 1개 20톤 × 3대)과 비교 ('그라인더_버' 시트)

   v4.18.0 변경 사항
   - 종이박스 재고 장부: '박스_기준'(안전재고·공급처) · '박스_입출고' 시트 자동 생성 (500ml · 1L · 2L · 캔 235ml · 캔 330ml · 아이스박스 1~4번, 단위: 장)
   - 냉장 '출고' 때 고른 박스(box)를 장수(boxCount)만큼 차감, 출고 기록을 취소하면 되돌림 (샘플·폐기는 차감 없음)
     박스를 고르지 않으면 용량에 맞는 종이박스를 박스 수만큼 차감
   - 처음 재고(기초 재고 또는 입고)를 넣은 종류부터 차감 시작
   - 냉장 상태에 paper(종류별 남은 장수, 캔 제품이 마지막에 쓴 박스) 추가

   v4.17.0 변경 사항
   - 스케줄 저장 때 '누가 · 언제' 고쳤는지 날짜별로 기록 (스크립트 속성 SCHED_EDITS, 오늘 ±45일만 보관)
   - schedule · warehouse · month 응답에 edit { at, by, c, auto } → 앱이 실제로 사람이 고친 것만 '변경'으로 알림

   v4.16.0 변경 사항
   - 원두 이름 바꾸기(beanRename): 제품 기준에 없는 이름으로 남은 원두 기록을 등록된 원두 이름으로 옮김 (장부의 원두 이름 칸만 바꿈, 메모에 예전 이름)

   v4.15.0 변경 사항
   - 스케줄 저장 때 일반창고 '투입 완료' 칸이 바뀌었으면(내일로 옮김 · 다른 제품 · 원두량 · 용량 · 보틀 수량) 그 칸의 원두 · 보틀 차감을 자동으로 되돌리고 완료 표시를 지움
   - 다른 날짜로 복사 저장(완료 초기화)할 때도 그날 차감을 되돌림
   - 이미 칸이 비었는데 차감만 남은 날은 그날 스케줄을 한 번 저장하면 정리됨
   - 제품 없이 원두량만 남은 칸('16kg')은 창고 작업으로 보지 않음 (예전 앱에서 제품만 지우고 저장한 경우)

   v4.14.0 변경 사항
   - 원두 재고: 제품마다 '쓰는 원두' 연결 ('냉장_커피마스터' 맨 끝 '쓰는 원두' 열 자동 추가)
     같은 제품도 주입용기(500ml·1L…)마다 다른 원두 가능, 비우면 제품 이름 = 원두 이름
   - 원두 목록 · 7일 소요량 · 일반창고 투입 완료 차감이 스케줄 칸의 제품+용량 → 쓰는 원두 기준 (readBeanLinks_, resolveBeanName_)
   - 일반창고 원두 정보에 칸별 쓰는 원두(slotBean)
   - coldSaveCoffee: bean 값이 있을 때만 '쓰는 원두' 열을 씀 (예전 앱 저장은 연결을 지우지 않음)

   v4.13.0 변경 사항
   - 보틀·캡 재고 장부: '보틀_기준'(품목 목록: 쓰는 캡·박스당 입수·안전재고·공급처·상태) · '보틀_입출고' 시트 자동 생성
   - 기본 500ml·1L·2L 보틀 + '500ml·1L 공용 캡'·'2L 캡', 기타보틀(용량 ml 필수)·캡 종류 만들기(bottleCreateItem)·숨기기
   - 스케줄 기타보틀 여러 줄 [기타보틀:이름|개수|품목키], 스케줄 편집용 목록 GET action=bottleCatalog
   - 입고·기초재고·불량(사유)·실사 조정, 예전 '재고_기준' 보틀 숫자 옮기기
   - 일반창고 보틀 투입 완료 시 그 보틀 N개 + 쓰는 캡 N개 차감, 취소 시 그때 뺀 품목으로 복구
   - 일반창고 불량 등록(bottleDefect, 창고 완료 체크 권한)
   - 원두·보틀 기초 재고는 품목마다 한 번: 이미 있으면 '이미 기초 재고가 있습니다' 오류 (앱에서 확인 후 force 로 더하기)

   v4.12.1 변경 사항
   - 원두 입고에 '기초재고'(실사로 맞춘 처음 재고) 구분 추가
   - '기존 재고 옮기기'는 옮긴 줄에 연동키 LEGACY 를 달아, 직접 넣은 기초 재고와 따로 셈

   v4.12.0 변경 사항
   - 원두 재고 장부: '원두_입출고' 시트 자동 생성. 입고(묶음 단위)·실사 조정·기존 재고 옮기기
   - 일반창고 원두 투입 완료 시 로스팅일이 빠른 묶음부터 재고 차감, 완료 취소 시 같은 묶음에 되돌림
   - 원두 생산예정 소요량을 스케줄(오늘부터 7일)에서 자동 계산
   - 저장 요청 처리 함수에 기기 정보 전달(기록 기기 이름 남김)

   v4.11.0 변경 사항
   - 기기 권한: 화면(탭)마다 숨김/보기/완료 체크/입력·수정, 권한 묶음(작업자·보기 전용 등)을 기기에 지정
   - 저장 요청을 서버에서 권한 확인 후 처리 (관리자 기기·공용 토큰은 전체)
   - '기기목록' 시트에 K열 '권한' 추가 (기존 기기는 '전체'로 동작)

   v4.10.0 변경 사항
   - 새 기기 연결: 관리자 기기에서 1회용 연결 코드(6자리·10분)를 만들고 새 기기가 QR로 연결
   - 기기별 토큰 발급('기기목록' 시트, 토큰은 해시로만 저장) · 기기 이름/시작화면/관리자/차단 관리
   - 기존 공용 토큰(API_TOKEN)은 그대로 사용 가능(관리자 권한)

   v4.9.2 변경 사항
   - 품질_농도기록에 '용량', '배수' 열(L·M열) 추가 — 같은 원두라도 500ml용(예: 5.5배수)과
     1L용(예: 3배수)을 구분해 기록. 기존 시트는 열이 자동으로 늘어나고 기존 행은 그대로.
   - 품질 스케줄 칩에 용량·배수 정보 포함

   v4.9.1 변경 사항
   - 냉장 실사 조정: 수량이 같아도(변동 0개) 기록 가능 → 박스입수 수정이 반영됨

   v4.9 변경 사항
   - 재고관리 기준(보틀·원두·장비)을 '재고_기준' 시트에 저장해 모든 기기가 함께 사용

   v4.8 변경 사항 (v4.7 기능 100% 유지 + 안정성·보안 보강)
   - 시트 행이 모자라면 자동으로 늘림 (기존: 새 시트 100행에서 저장 오류)
   - 모든 쓰기를 doPost 단일 잠금 안에서 처리 + requestId 로 중복 요청 무시
   - 완료 체크는 앱이 보낸 상태(done: true/false)대로 저장 (구버전 앱은 기존처럼 뒤집기)
   - 냉장 다중 출고 coldOutboundBatch: 전부 저장 또는 전부 취소
   - 위치 이동 기록 삭제 시 OUT/IN 두 줄 함께 삭제
   - 커피·거래처 삭제 시 이름 확인(행 번호가 밀려 다른 행이 지워지는 것 방지)
   - API 토큰(스크립트 속성 API_TOKEN, 미설정이면 기존처럼 동작)
   - = + - @ 로 시작하는 입력은 시트 수식이 아닌 글자로 저장
   - 날짜 형식·범위 검증, 캐시 크기를 바이트 기준으로 계산
   ===================================================================== */

const API_VERSION = 'v4.24.1';
const REQUEST_ID_TTL_SEC = 21600;      // 중복 요청 기억 시간(6시간)
const SCHEDULE_DATE_RANGE_DAYS = 400;  // 오늘 기준 ±400일 밖의 날짜는 저장 거부
const CACHE_MAX_BYTES = 98000;         // CacheService 한 항목 한도(100KB)보다 조금 작게
const COL = { EXTRACT_DONE: 17, WH_DONE: 22, FILL_DONE: 23 };

/* 재고보다 많은 출고를 서버에서 막으려면 true (앱은 확인창 통과 시 allowOver:true 를 보냄) */
const STRICT_STOCK_CHECK = false;
const COLD_PENDING_DAYS = 11;   // 앱이 이 가운데 '주입 다음 근무일까지'만 보여 줌 (명절 연휴에도 남아 있도록 넉넉하게 보냄)
const COLD_CAN_PER_KG = 60;   // 캔은 스케줄에 수량을 안 적는 일이 많아 원두 1kg에 약 60캔으로 어림
const STOCK_CHECK_TYPES = ['출고', '샘플', '폐기'];

const EQUIPMENT_DEFS = [
  { id: 'giga1',    group: 'giga',   name: 'GiGa 1호기', short: 'G1', colIdx: 2 },
  { id: 'giga2',    group: 'giga',   name: 'GiGa 2호기', short: 'G2', colIdx: 3 },
  { id: 'giga3',    group: 'giga',   name: 'GiGa 3호기', short: 'G3', colIdx: 4 },
  { id: 'large1',   group: 'largeA', name: '대형 1호기', short: '대1', colIdx: 5 },
  { id: 'large2',   group: 'largeA', name: '대형 2호기', short: '대2', colIdx: 6 },
  { id: 'large3',   group: 'largeA', name: '대형 3호기', short: '대3', colIdx: 7 },
  { id: 'large4',   group: 'largeA', name: '대형 4호기', short: '대4', colIdx: 8 },
  { id: 'large5_1', group: 'pline',  name: 'P1호기',     short: 'P1', colIdx: 9 },
  { id: 'large5_2', group: 'pline',  name: 'P2호기',     short: 'P2', colIdx: 10 },
  { id: 'large5_3', group: 'pline',  name: 'P3호기',     short: 'P3', colIdx: 11 },
  { id: 'large6_1', group: 'pline',  name: 'P4호기',     short: 'P4', colIdx: 12 },
  { id: 'large6_2', group: 'pline',  name: 'P5호기',     short: 'P5', colIdx: 13 },
  { id: 'large6_3', group: 'pline',  name: 'P6호기',     short: 'P6', colIdx: 14 }
];

const SHEET_HEADERS = [
  '날짜', '요약',
  'GiGa 1호기', 'GiGa 2호기', 'GiGa 3호기',
  '대형 1호기', '대형 2호기', '대형 3호기', '대형 4호기',
  'P1호기', 'P2호기', 'P3호기',
  'P4호기', 'P5호기', 'P6호기',
  '특이사항', '추출완료',
  '500ml', '1L', '2L', '창고메모', '창고완료', '주입완료'
];

/* 냉장창고 전용 시트 설정 (v3의 '냉장_입출고' 15열 구조와 100% 호환) */
const COLD_LEDGER_SHEET   = '냉장_입출고';
const COLD_COFFEE_SHEET   = '냉장_커피마스터';
const COLD_CUSTOMER_SHEET = '냉장_거래처';

const COLD_LEDGER_HEADERS = [
  '기록ID', '일시', '구분', '커피종류', '용량',
  '제조일', '소비기한', '보관구역',
  '박스입수', '박스수', '낱개수', '변동수량(개)',
  '거래처', '비고', '연동키'
];

const COLD_COFFEE_HEADERS = [
  '커피종류', '500ml입수', '1L입수', '2L입수', '소비기한(일)', '기본구역', '비고', '쓰는 원두'
];

const COLD_CUSTOMER_HEADERS = [
  '거래처명', '출고횟수', '최근출고일', '비고'
];

const DEFAULT_BOX_MAP    = { '500ml': 20, '1L': 12, '2L': 6, '기타': 12 };
const DEFAULT_SHELF_DAYS = 90;
const DEFAULT_LOCATIONS  = ['A-1', 'A-2', 'B-1', 'B-2', '출하대기'];
const CACHE_KEY_COLD     = 'BHAVEN_COLD_STATE_V4';
const QUALITY_SHEET      = '품질_농도기록';
const QUALITY_HEADERS    = [
  '기록ID', '측정일시', '제조일(LOT)', '제품명', '장비',
  'Brix(%)', 'TDS(%)', '온도(℃)', '비고', '연동키', 'pH', '용량', '배수'
];
const HYGIENE_SHEET      = '품질_위생점검';
const HYGIENE_HEADERS    = [
  '점검ID', '점검일시', '점검일', '점검구분', '점검구역',
  '점검항목', '판정결과', '점검자', '비고'
];
const CACHE_KEY_QUALITY  = 'BHAVEN_QUALITY_STATE_V2';

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function invalidateColdCache_() {
  try { CacheService.getScriptCache().remove(CACHE_KEY_COLD); } catch (e) {}
}

function invalidateQualityCache_() {
  try { CacheService.getScriptCache().remove(CACHE_KEY_QUALITY); } catch (e) {}
}


/* =====================================================================
   보안 · 공통 헬퍼 (v4.8)
   ===================================================================== */

/* 편집기에서 setupApiToken 을 한 번 실행하면 토큰이 만들어져 실행 로그에 표시됩니다.
   (또는 프로젝트 설정 > 스크립트 속성 에 API_TOKEN 을 직접 추가) */
function setupApiToken() {
  const token = Utilities.getUuid().replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('API_TOKEN', token);
  Logger.log('API_TOKEN 설정 완료. 앱 설정 화면의 "API 토큰"에 입력하세요: ' + token);
  return token;
}

function clearApiToken() {
  PropertiesService.getScriptProperties().deleteProperty('API_TOKEN');
  Logger.log('API_TOKEN 삭제됨 — 인증 없이 동작합니다.');
}

function getApiToken_() {
  return PropertiesService.getScriptProperties().getProperty('API_TOKEN') || '';
}

function checkAuth_(token) {
  const expected = getApiToken_();
  if (!expected) return true;            // 미설정이면 기존처럼 동작 (이행 기간용)
  return String(token || '') === expected;
}

/* 시트가 수식으로 해석할 문자열을 글자로 저장 (앞의 ' 는 시트에 보이지 않음) */
function safeText_(v) {
  const s = String(v == null ? '' : v);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

/* v4.21.1 사람이 쓴 짧은 글: '2026-12-25' · '12/25' · '0530'처럼 숫자로 시작하면 시트가 날짜 · 숫자로 바꾸므로 글자로 고정 */
function plainText_(v) {
  const s = String(v == null ? '' : v);
  return /^\s*(\d|(true|false)\s*$)/i.test(s) ? "'" + s : safeText_(s);
}
/* 이미 날짜로 바뀐 글자 칸도 사람이 읽는 형식으로 */
function textCell_(v) { return formatDateCell_(v, getSheetTz_()); }

function safeRow_(arr) {
  return arr.map(v => (typeof v === 'string' ? safeText_(v) : v));
}

/* 저장 요청을 한 번에 하나씩 처리 (모든 기기 공통 잠금). ms 안에 차례가 오지 않으면 waitLock 이 오류를 냄 */
function withLock_(ms, fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(ms);
  try {
    return fn();
  } finally {
    /* 시트에 쓴 내용이 반영된 뒤 풀어야 다음 저장이 최신 값을 읽음 */
    try { SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
  }
}

/* 각 함수 안의 개별 잠금은 doPost 의 단일 잠금으로 대체되었습니다 (형태만 유지) */
function innerLock_() {
  return { waitLock: function () {}, releaseLock: function () {} };
}

function isRequestSeen_(rid) {
  try { return CacheService.getScriptCache().get('REQ_' + rid) !== null; } catch (e) { return false; }
}

function markRequestSeen_(rid) {
  try { CacheService.getScriptCache().put('REQ_' + rid, '1', REQUEST_ID_TTL_SEC); } catch (e) {}
}

/* 쓰려는 마지막 행이 시트 끝을 넘으면 행을 늘림 */
function ensureRows_(sheet, lastNeededRow) {
  const max = sheet.getMaxRows();
  if (lastNeededRow > max) sheet.insertRowsAfter(max, lastNeededRow - max + 50);
}

function assertValidDateStr_(s, label) {
  const str = String(s || '');
  const m = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12 || Number(m[3]) < 1 || Number(m[3]) > 31) {
    throw new Error((label || '날짜') + ' 형식이 올바르지 않습니다: ' + str);
  }
}

function putCacheIfSmall_(cache, key, obj, ttl) {
  try {
    const serialized = JSON.stringify(obj);
    if (Utilities.newBlob(serialized).getBytes().length < CACHE_MAX_BYTES) cache.put(key, serialized, ttl);
  } catch (e) {}
}

function assertRowName_(sheet, idx, expectedName) {
  if (expectedName === undefined || expectedName === null || String(expectedName).trim() === '') return;
  const cur = String(sheet.getRange(idx, 1).getValue() || '').trim();
  if (cur.toLowerCase() !== String(expectedName).trim().toLowerCase()) {
    throw new Error('목록이 변경되었습니다. 새로고침 후 다시 시도해 주세요.');
  }
}

/* =====================================================================
   새 기기 연결 · 기기 관리 (v4.10.0)
   - 관리자 기기에서 1회용 연결 코드(6자리, 10분)를 만들고, 새 기기가 그 코드로
     기기별 토큰을 받아 갑니다. 토큰은 시트에 해시로만 저장됩니다.
   - 기존 공용 토큰(API_TOKEN)도 계속 쓸 수 있습니다(관리자 권한).
   ===================================================================== */
const DEVICE_SHEET   = '기기목록';
const DEVICE_HEADERS = ['기기ID', '기기이름', '시작화면', '관리자', '상태', '등록일시', '마지막접속', '등록한기기', '토큰해시', '비고', '권한'];
const DEVICE_CACHE_KEY = 'BHAVEN_DEVICES_V1';
const PAIR_TTL_SEC = 600;
const DEVICE_MODES_ = ['briefing', 'calendar', 'extract', 'filling', 'warehouse', 'cold', 'quality', 'inventory'];

function sha256Hex_(s) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8);
  return bytes.map(b => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join('');
}

function nowStr_() {
  return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
}

function getOrCreateDeviceSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(DEVICE_SHEET);
  if (!sh) {
    sh = ss.insertSheet(DEVICE_SHEET);
    sh.getRange(1, 1, 1, DEVICE_HEADERS.length).setValues([DEVICE_HEADERS])
      .setBackground('#0f766e').setFontColor('#ffffff').setFontWeight('bold');
    sh.setFrozenRows(1);
  } else if (sh.getLastColumn() < DEVICE_HEADERS.length) {
    for (let c = sh.getLastColumn() + 1; c <= DEVICE_HEADERS.length; c++) {
      sh.getRange(1, c).setValue(DEVICE_HEADERS[c - 1]).setBackground('#0f766e').setFontColor('#ffffff').setFontWeight('bold');
    }
  }
  return sh;
}

function readDevices_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get(DEVICE_CACHE_KEY);
  if (hit) { try { return JSON.parse(hit); } catch (e) {} }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(DEVICE_SHEET);
  const list = [];
  if (sh && sh.getLastRow() >= 2) {
    const vals = sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(1, Math.min(DEVICE_HEADERS.length, sh.getLastColumn()))).getValues();
    vals.forEach((r, i) => {
      if (!r[0]) return;
      list.push({
        row: i + 2,
        id: String(r[0]), name: String(r[1] || ''), mode: String(r[2] || ''),
        admin: String(r[3]) === 'Y', status: String(r[4] || '사용'),
        createdAt: formatDateTimeCell_(r[5], 'Asia/Seoul'), lastSeen: formatDateTimeCell_(r[6], 'Asia/Seoul'),
        createdBy: String(r[7] || ''), hash: String(r[8] || ''), memo: String(r[9] || ''),
        role: String((r.length > 10 && r[10]) || 'full')
      });
    });
  }
  try { cache.put(DEVICE_CACHE_KEY, JSON.stringify(list), 300); } catch (e) {}
  return list;
}

function invalidateDeviceCache_() {
  try { CacheService.getScriptCache().remove(DEVICE_CACHE_KEY); } catch (e) {}
}

/* 토큰 → 인증 정보 {ok, admin, deviceId, deviceName, legacy, open, blocked} */
function resolveAuth_(token) {
  const t = String(token || '');
  const legacy = getApiToken_();
  if (legacy && t && t === legacy) return { ok: true, admin: true, legacy: true, deviceId: '', deviceName: '공용 토큰' };
  if (t && t.indexOf('dv_') === 0) {
    const h = sha256Hex_(t);
    const dev = readDevices_().find(d => d.hash === h);
    if (dev) {
      if (dev.status === '차단') return { ok: false, blocked: true, deviceName: dev.name };
      touchDevice_(dev);
      return { ok: true, admin: dev.admin, deviceId: dev.id, deviceName: dev.name, mode: dev.mode, role: dev.role || 'full' };
    }
  }
  if (!legacy) return { ok: true, admin: true, open: true, deviceId: '', deviceName: '' };
  return { ok: false };
}

function touchDevice_(dev) {
  try {
    const cache = CacheService.getScriptCache();
    const k = 'dev_seen_' + dev.id;
    if (cache.get(k)) return;
    cache.put(k, '1', 600);
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(DEVICE_SHEET);
    if (!sh) return;
    const row = findDeviceRow_(sh, dev.id);
    if (row) sh.getRange(row, 7).setValue(nowStr_());
  } catch (e) {}
}

function findDeviceRow_(sh, id) {
  const last = sh.getLastRow();
  if (last < 2) return 0;
  const ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return 0;
}

function authFailOut_(auth) {
  if (auth && auth.blocked) {
    return jsonOut_({ ok: false, error: '이 기기는 관리자가 사용을 막았습니다. 관리자에게 문의하세요.', authRequired: true, deviceBlocked: true });
  }
  return jsonOut_({ ok: false, error: '인증 실패: 이 기기가 등록되지 않았거나 토큰이 맞지 않습니다. 관리자 기기에서 "새 기기 연결"로 다시 연결하세요.', authRequired: true });
}

function requireAdmin_(auth) {
  if (!auth || !auth.admin) throw new Error('관리자 기기에서만 할 수 있습니다.');
}

function cleanDeviceName_(v) {
  return String(v || '').replace(/[\r\n\t]/g, ' ').trim().slice(0, 30);
}

function cleanMode_(v) {
  const m = String(v || '').trim();
  return DEVICE_MODES_.indexOf(m) >= 0 ? m : 'calendar';
}

/* 관리자: 1회용 연결 코드 만들기 */
function createPairCode_(auth, payload) {
  requireAdmin_(auth);
  const p = payload || {};
  const name = cleanDeviceName_(p.name);
  if (!name) throw new Error('기기 이름을 입력해 주세요.');
  const cache = CacheService.getScriptCache();
  let code = '';
  for (let i = 0; i < 20; i++) {
    const hex = Utilities.getUuid().replace(/-/g, '');
    const c = String(parseInt(hex.slice(0, 8), 16) % 1000000).padStart(6, '0');
    if (!cache.get('pair_' + c)) { code = c; break; }
  }
  if (!code) throw new Error('연결 코드를 만들지 못했습니다. 잠시 후 다시 시도해 주세요.');
  const info = {
    name: name, mode: cleanMode_(p.mode), admin: p.admin === true,
    role: (p.admin === true) ? 'full' : (readRoles_().some(r => r.id === p.role) ? String(p.role) : 'worker'),
    createdBy: auth.deviceName || (auth.legacy ? '공용 토큰' : '관리자'),
    exp: Date.now() + PAIR_TTL_SEC * 1000
  };
  cache.put('pair_' + code, JSON.stringify(info), PAIR_TTL_SEC);
  return { ok: true, code: code, expiresIn: PAIR_TTL_SEC, expiresAt: info.exp, name: info.name, mode: info.mode, admin: info.admin };
}

/* 관리자: 만든 코드 취소 */
function cancelPairCode_(auth, code) {
  requireAdmin_(auth);
  CacheService.getScriptCache().remove('pair_' + String(code || '').replace(/\D/g, ''));
  return { ok: true };
}

/* 새 기기: 코드로 기기 토큰 받기 (인증 없이 호출됨) */
function redeemPairCode_(codeRaw) {
  const cache = CacheService.getScriptCache();
  const failKey = 'pair_fail_count';
  const fails = Number(cache.get(failKey) || 0);
  if (fails >= 20) throw new Error('잘못된 코드가 너무 많이 입력되었습니다. 10분 뒤 다시 시도해 주세요.');
  const code = String(codeRaw || '').replace(/\D/g, '');
  const raw = code.length === 6 ? cache.get('pair_' + code) : null;
  if (!raw) {
    cache.put(failKey, String(fails + 1), 600);
    throw new Error('연결 코드가 맞지 않거나 시간이 지났습니다. 관리자 기기에서 새 코드를 만들어 주세요.');
  }
  cache.remove('pair_' + code);                      // 한 번만 사용
  const info = JSON.parse(raw);
  if (info.exp && Date.now() > info.exp) throw new Error('연결 코드 시간이 지났습니다. 새 코드를 만들어 주세요.');

  const token = 'dv_' + Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  const id = 'DEV-' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd').slice(2) + '-' + Utilities.getUuid().slice(0, 4).toUpperCase();
  const sh = getOrCreateDeviceSheet_();
  const row = sh.getLastRow() + 1;
  const now = nowStr_();
  sh.getRange(row, 1, 1, DEVICE_HEADERS.length).setNumberFormat('@');
  sh.getRange(row, 1, 1, DEVICE_HEADERS.length).setValues([safeRow_([
    id, info.name, info.mode, info.admin ? 'Y' : 'N', '사용', now, now, info.createdBy, sha256Hex_(token), '', info.role || 'full'
  ])]);
  invalidateDeviceCache_();
  const rl = roleById_(info.role || 'full');
  return { ok: true, token: token, device: { id: id, name: info.name, mode: info.mode, admin: info.admin, role: rl.id, roleName: rl.name } };
}

function listDevices_(auth) {
  requireAdmin_(auth);
  return {
    ok: true,
    legacyTokenOn: Boolean(getApiToken_()),
    me: auth.deviceId || '',
    devices: readDevices_().map(d => ({
      id: d.id, name: d.name, mode: d.mode, admin: d.admin, status: d.status, role: d.role || 'full',
      createdAt: d.createdAt, lastSeen: d.lastSeen, createdBy: d.createdBy
    }))
  };
}

/* 관리자: 이름·시작화면·관리자·상태(사용/차단) 변경 */
function updateDevice_(auth, payload) {
  requireAdmin_(auth);
  const p = payload || {};
  const sh = getOrCreateDeviceSheet_();
  const row = findDeviceRow_(sh, p.id);
  if (!row) throw new Error('기기를 찾을 수 없습니다.');
  if (auth.deviceId && auth.deviceId === p.id && (p.status === '차단' || p.admin === false)) {
    throw new Error('지금 쓰고 있는 이 기기는 차단하거나 관리자 권한을 뺄 수 없습니다.');
  }
  if (p.name !== undefined) {
    const nm = cleanDeviceName_(p.name);
    if (!nm) throw new Error('기기 이름을 입력해 주세요.');
    sh.getRange(row, 2).setValue(safeText_(nm));
  }
  if (p.mode !== undefined) sh.getRange(row, 3).setValue(cleanMode_(p.mode));
  if (p.admin !== undefined) sh.getRange(row, 4).setValue(p.admin ? 'Y' : 'N');
  if (p.status !== undefined) sh.getRange(row, 5).setValue(p.status === '차단' ? '차단' : '사용');
  if (p.role !== undefined) {
    if (!readRoles_().some(r => r.id === p.role)) throw new Error('없는 권한입니다.');
    if (sh.getLastColumn() < 11) getOrCreateDeviceSheet_();
    sh.getRange(row, 11).setValue(String(p.role));
  }
  invalidateDeviceCache_();
  return listDevices_(auth);
}


/* =====================================================================
   기기 권한 (v4.11.0)
   - 화면(탭)마다 숨김 / 보기 / 완료 체크 / 입력·수정 4단계
   - 권한 묶음(작업자·보기 전용 등)을 만들어 기기에 지정. 관리자 기기·공용 토큰은 항상 전체
   - 저장(쓰기) 요청은 서버에서 막음. 읽기는 등록된 기기면 모두 가능(숨김은 화면에서만)
   ===================================================================== */
const PERM_TABS_ = ['briefing', 'calendar', 'extract', 'filling', 'warehouse', 'cold', 'quality', 'inventory'];
const PERM_LEVELS_ = ['none', 'view', 'check', 'edit'];
const PERM_RANK_ = { none: 0, view: 1, check: 2, edit: 3 };
const CHECK_TABS_ = ['filling', 'warehouse'];   /* 추출은 완료 체크 단계 없음 */
const ROLES_PROP_ = 'ROLES_V1';

/* 저장 요청 → [화면, 필요한 단계] */
const ACTION_PERMS_ = {
  saveDaySchedule: ['calendar', 'edit'],
  toggleDone: ['extract', 'check'],
  toggleFillingDone: ['filling', 'check'],
  toggleWarehouseDone: ['warehouse', 'check'], toggleWarehouseBatch: ['warehouse', 'check'],
  coldInboundBatch: ['cold', 'edit'], coldOutbound: ['cold', 'edit'], coldOutboundBatch: ['cold', 'edit'],
  coldMoveLocation: ['cold', 'edit'], coldEditDates: ['cold', 'edit'], coldDeleteTx: ['cold', 'edit'], coldSaveCoffee: ['cold', 'edit'],
  coldDeleteCoffee: ['cold', 'edit'], coldSaveCustomer: ['cold', 'edit'], coldDeleteCustomer: ['cold', 'edit'],
  saveQuality: ['quality', 'edit'], deleteQuality: ['quality', 'edit'], saveHygiene: ['quality', 'edit'],
  saveHygieneBatch: ['quality', 'edit'], deleteHygiene: ['quality', 'edit'],
  invSave: ['inventory', 'edit'], invDelete: ['inventory', 'edit'], invReplaceTab: ['inventory', 'edit'], invImport: ['inventory', 'edit'],
  beanInbound: ['inventory', 'edit'], beanAdjust: ['inventory', 'edit'], beanImportLegacy: ['inventory', 'edit'], beanRename: ['inventory', 'edit'],
  bottleInbound: ['inventory', 'edit'], bottleAdjust: ['inventory', 'edit'], bottleSaveSetting: ['inventory', 'edit'], bottleCreateItem: ['inventory', 'edit'], bottleImportLegacy: ['inventory', 'edit'],
  paperEntry: ['inventory', 'edit'], paperAdjust: ['inventory', 'edit'], paperSaveSetting: ['inventory', 'edit'], paperAddKind: ['inventory', 'edit'], paperDeleteKind: ['inventory', 'edit'],
  grinderSave: ['inventory', 'edit'],
  bottleDefect: ['warehouse', 'check']
};
const TAB_LABEL_ = { briefing: '브리핑', calendar: '생산스케줄', extract: '추출', filling: '주입', warehouse: '일반창고', cold: '냉장', quality: '품질', inventory: '재고' };

function allPerms_(level) {
  const p = {};
  PERM_TABS_.forEach(t => { p[t] = level; });
  return p;
}

function defaultRoles_() {
  return [
    { id: 'full', name: '전체 (입력·수정)', locked: true, perms: allPerms_('edit') },
    { id: 'worker', name: '작업자', perms: { briefing: 'view', calendar: 'view', extract: 'view', filling: 'check', warehouse: 'view', cold: 'view', quality: 'edit', inventory: 'edit' } },
    { id: 'viewer', name: '보기 전용 (공정 PC 화면)', perms: allPerms_('view') }
  ];
}

function cleanPerms_(p) {
  const out = {};
  PERM_TABS_.forEach(t => {
    let lv = String((p && p[t]) || 'view');
    if (PERM_LEVELS_.indexOf(lv) < 0) lv = 'view';
    if (lv === 'check' && CHECK_TABS_.indexOf(t) < 0) lv = 'view';
    out[t] = lv;
  });
  return out;
}

function readRoles_() {
  const raw = PropertiesService.getScriptProperties().getProperty(ROLES_PROP_);
  if (!raw) return defaultRoles_();
  try {
    const list = JSON.parse(raw);
    if (!Array.isArray(list) || !list.length) return defaultRoles_();
    const hasFull = list.some(r => r.id === 'full');
    const fixed = list.map(r => ({ id: String(r.id), name: String(r.name || r.id), locked: r.id === 'full', perms: r.id === 'full' ? allPerms_('edit') : cleanPerms_(r.perms) }));
    return hasFull ? fixed : [defaultRoles_()[0]].concat(fixed);
  } catch (e) { return defaultRoles_(); }
}

function roleById_(id) {
  const roles = readRoles_();
  return roles.find(r => r.id === id) || roles.find(r => r.id === 'full');
}

function permsForAuth_(auth) {
  if (!auth || auth.admin || auth.legacy || auth.open) return { roleId: 'full', roleName: auth && auth.admin ? '관리자' : '전체', perms: allPerms_('edit') };
  const r = roleById_(auth.role || 'full');
  return { roleId: r.id, roleName: r.name, perms: r.perms };
}

function checkActionPerm_(auth, action) {
  const need = ACTION_PERMS_[action];
  if (!need) return;
  const pm = permsForAuth_(auth);
  const have = pm.perms[need[0]] || 'none';
  if (PERM_RANK_[have] < PERM_RANK_[need[1]]) {
    const what = need[1] === 'check' ? '완료 체크를' : '입력·수정을';
    throw new Error(`권한 없음: 이 기기(${auth.deviceName || '-'} · ${pm.roleName})는 '${TAB_LABEL_[need[0]]}' 화면에서 ${what} 할 수 없습니다.`);
  }
}

function listRoles_(auth) {
  const roles = readRoles_();
  const used = {};
  readDevices_().forEach(d => { used[d.role || 'full'] = (used[d.role || 'full'] || 0) + 1; });
  return { ok: true, tabs: PERM_TABS_, checkTabs: CHECK_TABS_, roles: roles.map(r => Object.assign({}, r, { deviceCount: used[r.id] || 0 })) };
}

function saveRoles_(auth, payload) {
  requireAdmin_(auth);
  const list = (payload && Array.isArray(payload.roles)) ? payload.roles : null;
  if (!list) throw new Error('권한 목록이 비어 있습니다.');
  const seen = {};
  const clean = [];
  list.forEach(r => {
    let id = String(r.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
    if (!id) id = 'r' + Utilities.getUuid().slice(0, 6);
    if (seen[id]) return;
    seen[id] = true;
    const name = String(r.name || '').replace(/[\r\n\t]/g, ' ').trim().slice(0, 30);
    if (!name) throw new Error('권한 이름을 입력해 주세요.');
    clean.push({ id: id, name: name, perms: id === 'full' ? allPerms_('edit') : cleanPerms_(r.perms) });
  });
  if (!seen.full) clean.unshift(defaultRoles_()[0]);
  if (clean.length > 20) throw new Error('권한은 20개까지 만들 수 있습니다.');
  const inUse = {};
  readDevices_().forEach(d => { if (d.role) inUse[d.role] = true; });
  Object.keys(inUse).forEach(id => {
    if (!seen[id] && id !== 'full') throw new Error('기기에 지정된 권한은 지울 수 없습니다. 먼저 그 기기들의 권한을 바꿔 주세요.');
  });
  PropertiesService.getScriptProperties().setProperty(ROLES_PROP_, JSON.stringify(clean));
  return listRoles_(auth);
}


/* =====================================================================
   GET / POST 라우터
   ===================================================================== */
function doGet(e) {
  const p = (e && e.parameter) ? e.parameter : {};
  if (p.action) {
    try {
      const auth = resolveAuth_(p.token);
      if (!auth.ok) return authFailOut_(auth);
      if (p.action === 'devices') return jsonOut_(listDevices_(auth));
      if (p.action === 'roles') return jsonOut_(listRoles_(auth));
      if (p.action === 'ping') {
        const today = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
        const ym = parseYearMonth_(today);
        const s = findSheetForRead_(ym.year, ym.month) || findTemplateSheet_(SpreadsheetApp.getActiveSpreadsheet());
        return jsonOut_({
          ok: true,
          app: 'B-Haven Unified API ' + API_VERSION,
          version: API_VERSION,
          authRequired: Boolean(getApiToken_()),
          device: (function () { const pm = permsForAuth_(auth); return { id: auth.deviceId || '', name: auth.deviceName || '', admin: Boolean(auth.admin), legacy: Boolean(auth.legacy), open: Boolean(auth.open), role: pm.roleId, roleName: pm.roleName, perms: pm.perms }; })(),
          sheet: s ? s.getName() : SpreadsheetApp.getActiveSpreadsheet().getName(),
          serverTime: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss')
        });
      }
      if (p.action === 'schedule')  return jsonOut_(getScheduleData(p.date || ''));
      if (p.action === 'filling')   return jsonOut_(getFillingData(p.date || ''));
      if (p.action === 'warehouse') return jsonOut_(getWarehouseData(p.date || ''));
      if (p.action === 'cold')      return jsonOut_(getColdState_(p.force === '1'));
      if (p.action === 'coldHistory') return jsonOut_(getColdHistory_());
      if (p.action === 'quality')   return jsonOut_(getQualityState_(p.force === '1', p.date || ''));
      if (p.action === 'grinder')   return jsonOut_(getGrinderState_());
      if (p.action === 'inventory') return jsonOut_(getInventoryState_());
      if (p.action === 'bottleCatalog') return jsonOut_(getBottleCatalogPublic_());
      if (p.action === 'month') {
        const now = new Date();
        const y = Number(p.year)  || now.getFullYear();
        const m = Number(p.month) || (now.getMonth() + 1);
        return jsonOut_(getMonthSchedule(y, m));
      }
      return jsonOut_({ ok: false, error: '알 수 없는 GET action: ' + p.action });
    } catch (err) {
      return jsonOut_({ ok: false, error: err.message });
    }
  }
  return jsonOut_({ ok: true, message: 'B-Haven Unified API ' + API_VERSION + ' 정상 작동 중 (PWA 앱에서 접속하세요)' });
}

/* 쓰기 액션 표: run(body) 는 doPost 의 잠금 안에서만 호출됩니다.
   kind: 'cold' → {ok, result, state: 냉장 상태}, 'quality' → {ok, result, state: 품질 상태}, 없으면 run 결과 그대로 */
const WRITE_HANDLERS_ = {
  toggleDone: {
    run: b => ({ ok: true, doneList: setCsvFlag_(b.date, COL.EXTRACT_DONE, b.slotId, b.done) })
  },
  toggleFillingDone: {
    run: b => ({ ok: true, fillDoneList: setCsvFlag_(b.extractDate, COL.FILL_DONE, b.slotId, b.done) }),
    after: () => invalidateColdCache_()
  },
  toggleWarehouseDone: {
    run: (b, auth) => {
      const r = toggleWarehouseItems_(b.extractDate, [{ itemKey: b.itemKey, done: b.done }], auth);
      const out = { ok: true, doneList: r.doneList };
      if (r.results[0].bean) out.bean = r.results[0].bean;
      if (r.results[0].bottle) out.bottle = r.results[0].bottle;
      return out;
    }
  },
  toggleWarehouseBatch: {
    run: (b, auth) => {
      const items = Array.isArray(b.items) ? b.items : [];
      if (!items.length || items.length > 100) throw new Error('투입 완료 항목 수가 올바르지 않습니다.');
      if (items.some(it => !it || typeof it.done !== 'boolean')) throw new Error('투입 완료 항목이 올바르지 않습니다.');
      const r = toggleWarehouseItems_(b.extractDate, items, auth);
      return { ok: true, doneList: r.doneList, results: r.results };
    }
  },
  saveDaySchedule: {
    run: (b, auth) => saveDaySchedule(b.payload, auth),
    after: () => { invalidateColdCache_(); invalidateQualityCache_(); invalidateBeanCache_(); invalidateBottleCache_(); }
  },

  coldInboundBatch:   { run: b => saveColdInboundBatch_(b.payload),       kind: 'cold' },
  coldOutbound:       { run: (b, auth) => saveColdOutboundOrAdjust_(b.payload, auth), kind: 'cold' },
  coldOutboundBatch:  { run: (b, auth) => saveColdOutboundBatch_(b.payload, auth), kind: 'cold' },
  coldMoveLocation:   { run: b => moveColdLocation_(b.payload),           kind: 'cold' },
  coldEditDates:      { run: (b, auth) => editColdLotDates_(b.payload, auth), kind: 'cold' },
  coldDeleteTx:       { run: (b, auth) => deleteColdTransaction_(b.id, auth), kind: 'cold' },
  coldSaveCoffee:     { run: b => saveColdCoffeeMaster_(b.payload),       kind: 'cold', after: () => invalidateBeanCache_() },
  coldDeleteCoffee:   { run: b => deleteColdCoffeeMaster_(b.rowIndex, b.name), kind: 'cold', after: () => invalidateBeanCache_() },
  coldSaveCustomer:   { run: b => saveColdCustomerMaster_(b.payload),     kind: 'cold' },
  coldDeleteCustomer: { run: b => deleteColdCustomerMaster_(b.rowIndex, b.name), kind: 'cold' },

  saveQuality:        { run: b => saveQualityRecord_(b.payload),          kind: 'quality' },
  deleteQuality:      { run: b => deleteQualityRecord_(b.id),             kind: 'quality' },
  saveHygiene:        { run: b => saveHygieneRecord_(b.payload),          kind: 'quality' },
  saveHygieneBatch:   { run: b => saveHygieneBatch_(b.payload),           kind: 'quality' },
  deleteHygiene:      { run: b => deleteHygieneRecord_(b.id),             kind: 'quality' },

  invSave:            { run: b => saveInventoryItem_(b.tab, b.item),      kind: 'inventory' },
  invDelete:          { run: b => deleteInventoryItem_(b.id),             kind: 'inventory' },
  invReplaceTab:      { run: b => replaceInventoryTab_(b.tab, b.items),   kind: 'inventory' },
  invImport:          { run: b => importInventory_(b.payload),            kind: 'inventory' },

  beanInbound:        { run: (b, auth) => saveBeanInbound_(b.payload, auth),  kind: 'inventory' },
  beanAdjust:         { run: (b, auth) => saveBeanAdjust_(b.payload, auth),   kind: 'inventory' },
  beanRename:         { run: (b, auth) => renameBeanProduct_(b.payload, auth), kind: 'inventory' },
  beanImportLegacy:   { run: (b, auth) => importBeanLegacy_(b.payload, auth), kind: 'inventory' },

  bottleInbound:      { run: (b, auth) => saveBottleEntry_(b.payload, auth),   kind: 'inventory' },
  bottleAdjust:       { run: (b, auth) => saveBottleAdjust_(b.payload, auth),  kind: 'inventory' },
  bottleSaveSetting:  { run: b => saveBottleSetting_(b.payload),            kind: 'inventory' },
  bottleCreateItem:   { run: b => createBottleItem_(b.payload),            kind: 'inventory' },
  bottleImportLegacy: { run: (b, auth) => importBottleLegacy_(b.payload, auth), kind: 'inventory' },
  paperEntry:         { run: (b, auth) => savePaperEntry_(b.payload, auth),    kind: 'inventory', after: () => invalidateColdCache_() },
  paperAdjust:        { run: (b, auth) => savePaperAdjust_(b.payload, auth),   kind: 'inventory', after: () => invalidateColdCache_() },
  paperSaveSetting:   { run: b => savePaperSetting_(b.payload),                kind: 'inventory', after: () => invalidateColdCache_() },
  paperAddKind:       { run: (b, auth) => addPaperKind_(b.payload, auth),      kind: 'inventory', after: () => invalidateColdCache_() },
  paperDeleteKind:    { run: b => deletePaperKind_(b.payload),                 kind: 'inventory', after: () => invalidateColdCache_() },
  grinderSave:        { run: (b, auth) => saveGrinderRecord_(b.payload, auth), kind: 'inventory' },
  bottleDefect: {      // 일반창고에서 불량 등록 (창고 완료 체크 권한)
    run: (b, auth) => {
      const r = saveBottleEntry_(Object.assign({}, b.payload, { kind: '불량', where: '일반창고' }), auth);
      return { ok: true, result: r, bottleInfo: bottleWarehouseInfo_(String((b.payload && b.payload.date) || '')) };
    }
  }
};

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    if (raw.length > 400000) throw new Error('요청 데이터가 너무 큽니다.');
    const body = JSON.parse(raw);

    const action = String(body.action || '');

    /* 새 기기 연결: 코드 자체가 인증이므로 토큰 없이 받음 */
    if (action === 'devicePairRedeem') {
      return jsonOut_(withLock_(25000, () => redeemPairCode_(body.code)));
    }

    const auth = resolveAuth_(body.token);
    if (!auth.ok) return authFailOut_(auth);

    if (action === 'devicePairCreate') return jsonOut_(createPairCode_(auth, body.payload));
    if (action === 'devicePairCancel') return jsonOut_(cancelPairCode_(auth, body.code));
    if (action === 'deviceUpdate') return jsonOut_(withLock_(25000, () => updateDevice_(auth, body.payload)));
    if (action === 'rolesSave') return jsonOut_(withLock_(25000, () => saveRoles_(auth, body.payload)));
    checkActionPerm_(auth, action);

    const handler = WRITE_HANDLERS_[action];
    if (!handler) return jsonOut_({ ok: false, error: '알 수 없는 POST action: ' + action });

    const rid = String(body.requestId || '').trim().slice(0, 100);
    const out = withLock_(25000, () => {
      if (rid && isRequestSeen_(rid)) return { duplicate: true };
      const resp = handler.run(body, auth);
      if (rid) markRequestSeen_(rid);       // 성공한 요청만 기억 (실패한 요청은 다시 보내면 처리됨)
      if (handler.after) handler.after();
      return { resp: resp };
    });

    if (handler.kind === 'cold') {
      return jsonOut_({
        ok: true, duplicate: out.duplicate === true,
        result: out.duplicate ? { duplicate: true } : out.resp,
        state: getColdState_(true)
      });
    }
    if (handler.kind === 'quality') {
      return jsonOut_({
        ok: true, duplicate: out.duplicate === true,
        result: out.duplicate ? { duplicate: true } : out.resp,
        state: getQualityState_(true, body.scheduleDate || '')
      });
    }
    if (handler.kind === 'inventory') {
      return jsonOut_({
        ok: true, duplicate: out.duplicate === true,
        result: out.duplicate ? { duplicate: true } : out.resp,
        state: getInventoryState_()
      });
    }
    if (out.duplicate) return jsonOut_({ ok: true, duplicate: true });
    return jsonOut_(out.resp);
  } catch (err) {
    const msg = /Lock timeout|잠금|lock/i.test(String(err.message))
      ? '서버가 다른 저장 작업을 처리 중입니다. 잠시 후 다시 시도해 주세요.'
      : err.message;
    return jsonOut_({ ok: false, error: msg });
  }
}

/* =====================================================================
   연도-월(YYYY-MM) 시트 자동 매칭 및 자동 생성
   ===================================================================== */
function getSheetTz_() {
  return SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone() || 'Asia/Seoul';
}

function formatDateCell_(cellValue, tz) {
  if (cellValue instanceof Date) return Utilities.formatDate(cellValue, tz, 'yyyy-MM-dd');
  return String(cellValue || '').trim();
}

function formatDateTimeCell_(cellValue, tz) {
  if (cellValue instanceof Date) return Utilities.formatDate(cellValue, tz, 'yyyy-MM-dd HH:mm:ss');
  return String(cellValue || '').trim();
}

function parseYearMonth_(dateStr) {
  const m = String(dateStr || '').match(/^(\d{4})-(\d{2})/);
  if (!m) {
    const now = new Date();
    const y = now.getFullYear(), mo = now.getMonth() + 1;
    return { year: y, month: mo, ym: `${y}-${String(mo).padStart(2, '0')}` };
  }
  return { year: Number(m[1]), month: Number(m[2]), ym: `${m[1]}-${m[2]}` };
}

function formatYearMonthName_(year, month) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

function isLegacyMonthSheetCompatible_(sheet, targetYear) {
  const tz = getSheetTz_();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return true;
  const colA = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < colA.length; i++) {
    const val = formatDateCell_(colA[i][0], tz);
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
      return Number(val.slice(0, 4)) === Number(targetYear);
    }
  }
  return true;
}

function findSheetForRead_(year, month) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const exact = ss.getSheetByName(formatYearMonthName_(year, month));
  if (exact) return exact;
  const legacy = ss.getSheetByName(month + '월');
  if (legacy && isLegacyMonthSheetCompatible_(legacy, year)) return legacy;
  return null;
}

function findTemplateSheet_(ss) {
  const sheets = ss.getSheets();
  const ymSheets = sheets
    .filter(s => /^\d{4}-\d{2}$/.test(s.getName()))
    .sort((a, b) => b.getName().localeCompare(a.getName()));
  if (ymSheets.length > 0) return ymSheets[0];

  const excludeNames = new Set([COLD_LEDGER_SHEET, COLD_COFFEE_SHEET, COLD_CUSTOMER_SHEET, QUALITY_SHEET, HYGIENE_SHEET, INV_SHEET, '냉장_품목마스터']);
  return ss.getSheetByName('12월') ||
         ss.getSheetByName('스케줄') ||
         sheets.find(s => !excludeNames.has(s.getName())) ||
         null;
}

function getOrCreateMonthSheet_(year, month) {
  const existing = findSheetForRead_(year, month);
  if (existing) return { sheet: existing, created: false };

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ymName = formatYearMonthName_(year, month);
  const templateSheet = findTemplateSheet_(ss);
  const newSheet = ss.insertSheet(ymName, ss.getSheets().length);
  setupNewMonthSheetHeaders_(newSheet, templateSheet);
  return { sheet: newSheet, created: true };
}

function setupNewMonthSheetHeaders_(newSheet, templateSheet) {
  const totalCols = SHEET_HEADERS.length;
  const targetHeaderRange = newSheet.getRange(1, 1, 1, totalCols);
  let headerValues = SHEET_HEADERS.slice();
  let copied = false;

  if (templateSheet && templateSheet.getLastRow() >= 1) {
    const srcCols = Math.min(templateSheet.getLastColumn(), totalCols);
    if (srcCols > 0) {
      const srcRange = templateSheet.getRange(1, 1, 1, srcCols);
      const srcVals = srcRange.getValues()[0];
      for (let i = 0; i < srcCols; i++) {
        const v = String(srcVals[i] || '').trim();
        if (v) headerValues[i] = v;
      }
      targetHeaderRange.setValues([headerValues]);

      const dstCopied = newSheet.getRange(1, 1, 1, srcCols);
      dstCopied.setBackgrounds(srcRange.getBackgrounds());
      dstCopied.setFontColors(srcRange.getFontColors());
      dstCopied.setFontWeights(srcRange.getFontWeights());
      dstCopied.setFontSizes(srcRange.getFontSizes());
      dstCopied.setHorizontalAlignments(srcRange.getHorizontalAlignments());
      dstCopied.setVerticalAlignments(srcRange.getVerticalAlignments());
      newSheet.setRowHeight(1, templateSheet.getRowHeight(1));
      for (let c = 1; c <= srcCols; c++) newSheet.setColumnWidth(c, templateSheet.getColumnWidth(c));

      if (srcCols < totalCols) {
        newSheet.getRange(1, srcCols + 1, 1, totalCols - srcCols)
          .setBackground('#1e293b').setFontColor('#ffffff').setFontWeight('bold')
          .setHorizontalAlignment('center').setVerticalAlignment('middle');
      }
      copied = true;
    }
  }

  if (!copied) {
    targetHeaderRange.setValues([headerValues])
      .setBackground('#1e293b').setFontColor('#ffffff').setFontWeight('bold')
      .setHorizontalAlignment('center').setVerticalAlignment('middle');
    newSheet.setRowHeight(1, 32);
    newSheet.setColumnWidth(1, 110);
    newSheet.setColumnWidth(2, 120);
    for (let c = 3; c <= 15; c++) newSheet.setColumnWidth(c, 150);
    newSheet.setColumnWidth(16, 200);
    newSheet.setColumnWidth(21, 180);
  }

  newSheet.setFrozenRows(1);
  if (newSheet.getMaxRows() > 60) {
    newSheet.deleteRows(61, newSheet.getMaxRows() - 60);
  }
  if (newSheet.getMaxRows() >= 2) {
    newSheet.getRange(2, 1, newSheet.getMaxRows() - 1, 1).setNumberFormat('@');
  }
}

function findRowInSheet_(sheet, dateStr) {
  if (!sheet) return null;
  const tz = getSheetTz_();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  const readCols = Math.min(sheet.getMaxColumns(), Math.max(sheet.getLastColumn(), SHEET_HEADERS.length));
  const data = sheet.getRange(2, 1, lastRow - 1, readCols).getValues();
  for (let i = 0; i < data.length; i++) {
    if (formatDateCell_(data[i][0], tz) === dateStr) {
      return { sheet: sheet, rowIndex: i + 2, row: data[i] };
    }
  }
  return null;
}

/* 여러 날을 이어서 찾을 때: 달 시트를 한 번만 읽음 */
function makeRowFinder_() {
  const tz = getSheetTz_();
  const months = {};
  return function (dateStr) {
    const ym = parseYearMonth_(dateStr);
    const k = ym.year + '-' + ym.month;
    if (months[k] === undefined) {
      const sheet = findSheetForRead_(ym.year, ym.month);
      months[k] = null;
      if (sheet) {
        const map = months[k] = {};
        const last = sheet.getLastRow();
        if (last >= 2) {
          const readCols = Math.min(sheet.getMaxColumns(), Math.max(sheet.getLastColumn(), SHEET_HEADERS.length));
          sheet.getRange(2, 1, last - 1, readCols).getValues().forEach(r => {
            const d = formatDateCell_(r[0], tz);
            if (d && !map[d]) map[d] = r;
          });
        }
      }
    }
    return months[k] ? (months[k][dateStr] || null) : findRowByDate_(dateStr).row;
  };
}

function findRowByDate_(dateStr) {
  const ym = parseYearMonth_(dateStr);
  const primary = findSheetForRead_(ym.year, ym.month);
  const hit = findRowInSheet_(primary, dateStr);
  if (hit) return hit;

  if (!primary) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const fallback = ss.getSheetByName('12월') || ss.getSheetByName('스케줄');
    const fbHit = findRowInSheet_(fallback, dateStr);
    if (fbHit) return fbHit;
  }
  return { sheet: primary, rowIndex: -1, row: null };
}

/* --- 공통 파싱 유틸 --- */
function shiftDateStr_(dateStr, deltaDays) {
  const parts = dateStr.split('-').map(Number);
  const d = new Date(parts[0], parts[1] - 1, parts[2] + deltaDays, 12, 0, 0);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function diffDaysStr_(fromStr, toStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromStr) || !/^\d{4}-\d{2}-\d{2}$/.test(toStr)) return null;
  const a = fromStr.split('-').map(Number);
  const b = toStr.split('-').map(Number);
  return Math.round((new Date(b[0], b[1] - 1, b[2], 12) - new Date(a[0], a[1] - 1, a[2], 12)) / 86400000);
}

function parseSlotCell_(rawVal) {
  const str = String(rawVal || '').trim();
  if (!str) return { bean: '', vol: '', qty: '', exp: '', ratio: '' };
  const parts = str.split('|').map(s => s.trim());
  return {
    bean:  parts[0] || '',
    vol:   parts[1] || '',
    qty:   parts[2] || '',
    exp:   parts[3] || '',
    ratio: parts[4] || ''
  };
}

function formatSlotCell_(slotObj) {
  if (!slotObj) return '';
  const bean  = String(slotObj.bean  || '').replace(/\|/g, '/').trim();
  const vol   = String(slotObj.vol   || '').replace(/\|/g, '/').trim();
  const qty   = String(slotObj.qty   || '').replace(/\|/g, '/').trim();
  const exp   = String(slotObj.exp   || '').replace(/\|/g, '/').trim();
  const ratio = String(slotObj.ratio || '').replace(/\|/g, '/').trim();
  if (!bean && !vol && !qty && !exp) return '';
  if (!vol && !qty && !exp && (!ratio || ratio === '4')) return bean;
  if (ratio && ratio !== '4') return `${bean} | ${vol} | ${qty} | ${exp} | ${ratio}`;
  if (exp) return `${bean} | ${vol} | ${qty} | ${exp}`;
  return `${bean} | ${vol} | ${qty}`;
}

function buildEquipmentList_(row) {
  return EQUIPMENT_DEFS.map(def => {
    const parsed = row ? parseSlotCell_(row[def.colIdx]) : { bean: '', vol: '', qty: '', exp: '', ratio: '' };
    return {
      id: def.id, group: def.group, name: def.name, short: def.short,
      bean: parsed.bean, vol: parsed.vol, qty: parsed.qty, exp: parsed.exp, ratio: parsed.ratio
    };
  });
}

function parseRowJobs_(row) {
  const jobs = [];
  EQUIPMENT_DEFS.forEach(def => {
    const parsed = parseSlotCell_(row[def.colIdx]);
    /* v4.15.0 제품 없이 원두량만 남은 칸('16kg')은 작업으로 보지 않음 (예전 앱에서 제품만 지우고 저장한 경우) */
    if (parsed.bean && parsed.bean.toUpperCase() !== 'X' && parsed.bean !== '휴무' && !/^\d+(?:\.\d+)?\s*(?:kg|g|키로|킬로)$/i.test(parsed.bean.trim())) {
      const extra = [parsed.vol, parsed.qty].filter(Boolean).join(' ');
      jobs.push({ name: def.short, text: extra ? `${parsed.bean} (${extra})` : parsed.bean });
    }
  });
  return jobs;
}

function parseCsvList_(rawVal) {
  const s = String(rawVal || '').trim();
  return s ? s.split(',').map(x => x.trim()).filter(Boolean) : [];
}

/* =====================================================================
1. 추출 / 2. 주입 / 3. 일반창고 / 4. 월간 달력 API
   ===================================================================== */
function getScheduleData(targetDateStr) {
  const queryDate = targetDateStr || Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  const updatedAt = Utilities.formatDate(new Date(), 'Asia/Seoul', 'HH:mm:ss');
  const hit = findRowByDate_(queryDate);

  if (hit.row) {
    return {
      found: true, date: queryDate,
      summary: textCell_(hit.row[1]),
      items: buildEquipmentList_(hit.row),
      notice: textCell_(hit.row[15]),
      doneList: parseCsvList_(hit.row[16]),
      edit: scheduleEditOf_(queryDate),
      updatedAt: updatedAt
    };
  }
  return {
    found: false, date: queryDate, summary: '',
    items: buildEquipmentList_(null), notice: '', doneList: [], updatedAt: updatedAt
  };
}

function toggleDone(targetDateStr, slotId, done) {
  return setCsvFlag_(targetDateStr, COL.EXTRACT_DONE, slotId, done);
}

/* done 이 true/false 면 그 상태로 저장(여러 번 와도 결과 같음), 없으면 구버전처럼 뒤집기 */
function setCsvFlag_(dateStr, col1, key, done) {
  return setCsvFlags_(dateStr, col1, [{ itemKey: key, done: done }]);
}
/* 같은 칸의 완료 표시 여러 개를 한 번에 저장 (하나라도 잘못되면 아무것도 저장하지 않음) */
function setCsvFlags_(dateStr, col1, items) {
  const keys = items.map(it => String(it.itemKey || '').trim());
  if (keys.some(k => !k || /[,|]/.test(k))) throw new Error('올바르지 않은 항목 키입니다.');
  const hit = findRowByDate_(dateStr);
  if (hit.rowIndex < 0 || !hit.sheet) throw new Error('해당 날짜의 스케줄 행이 없습니다: ' + dateStr);

  const set = new Set(parseCsvList_(hit.row[col1 - 1]));
  items.forEach((it, i) => {
    const k = keys[i];
    const next = (typeof it.done === 'boolean') ? it.done : !set.has(k);
    if (next) set.add(k); else set.delete(k);
  });
  const list = Array.from(set);
  hit.sheet.getRange(hit.rowIndex, col1).setValue(list.join(','));
  return list;
}

function getFillingData(fillingDateStr) {
  const targetFillingDate = fillingDateStr || Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  const extractDate = shiftDateStr_(targetFillingDate, -1);
  const updatedAt = Utilities.formatDate(new Date(), 'Asia/Seoul', 'HH:mm:ss');
  const hit = findRowByDate_(extractDate);
  const targetRow = hit.row;
  const hasActiveJobs = (row) => row ? parseRowJobs_(row).length > 0 : false;

  let fallbackExtractDate = null, fallbackFillingDate = null;
  if (!hasActiveJobs(targetRow)) {
    for (let d = 2; d <= 4; d++) {
      const candEx = shiftDateStr_(targetFillingDate, -d);
      const candHit = findRowByDate_(candEx);
      if (hasActiveJobs(candHit.row)) {
        fallbackExtractDate = candEx;
        fallbackFillingDate = shiftDateStr_(candEx, 1);
        break;
      }
    }
  }

  if (targetRow) {
    return {
      found: true, fillingDate: targetFillingDate, extractDate: extractDate,
      summary: textCell_(targetRow[1]),
      items: buildEquipmentList_(targetRow),
      notice: textCell_(targetRow[15]),
      extractDoneList: parseCsvList_(targetRow[16]),
      bottles: {
        b500: Number(targetRow[17]) || 0,
        b1000: Number(targetRow[18]) || 0,
        b2000: Number(targetRow[19]) || 0,
        memo: textCell_(targetRow[20])
      },
      whDoneList: parseCsvList_(targetRow[21]),
      fillDoneList: parseCsvList_(targetRow[22]),
      fallbackExtractDate, fallbackFillingDate, updatedAt
    };
  }
  return {
    found: false, fillingDate: targetFillingDate, extractDate: extractDate,
    summary: '', items: buildEquipmentList_(null), notice: '', extractDoneList: [],
    bottles: { b500: 0, b1000: 0, b2000: 0, memo: '' },
    whDoneList: [], fillDoneList: [],
    fallbackExtractDate, fallbackFillingDate, updatedAt
  };
}

function toggleFillingDone(extractDateStr, slotId, done) {
  return setCsvFlag_(extractDateStr, COL.FILL_DONE, slotId, done);
}

function getWarehouseData(inputDateStr) {
  const targetInputDate = inputDateStr || Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  const updatedAt = Utilities.formatDate(new Date(), 'Asia/Seoul', 'HH:mm:ss');

  const buildEntry = (inDate) => {
    const exDate = inDate, useDate = shiftDateStr_(inDate, 1);
    const hit = findRowByDate_(exDate);
    if (!hit.row) {
      return {
        found: false, inputDate: inDate, extractDate: exDate, useDate: useDate,
        summary: '', bottles: { b500: 0, b1000: 0, b2000: 0, memo: '' }, doneList: [], jobs: []
      };
    }
    return {
      found: true, inputDate: inDate, extractDate: exDate, useDate: useDate,
      summary: textCell_(hit.row[1]),
      bottles: {
        b500: Number(hit.row[17]) || 0,
        b1000: Number(hit.row[18]) || 0,
        b2000: Number(hit.row[19]) || 0,
        memo: textCell_(hit.row[20])
      },
      doneList: parseCsvList_(hit.row[21]),
      jobs: parseRowJobs_(hit.row),
      edit: scheduleEditOf_(exDate)
    };
  };

  return {
    todayInput: buildEntry(targetInputDate),
    tomorrowPrep: buildEntry(shiftDateStr_(targetInputDate, 1)),
    beanInfo: beanWarehouseInfo_(targetInputDate),
    bottleInfo: bottleWarehouseInfo_(targetInputDate),
    updatedAt: updatedAt
  };
}

/* 일반창고 투입 완료/취소 여러 건: 완료 표시 → 원두 차감 → 보틀·캡 차감 */
function toggleWarehouseItems_(extractDate, items, auth) {
  const list = setCsvFlags_(extractDate, COL.WH_DONE, items);
  const beans = applyBeanWarehouseUsage_(extractDate, items, auth);
  const bottles = applyBottleWarehouseUsage_(extractDate, items, auth);
  return {
    doneList: list,
    results: items.map((it, i) => ({ itemKey: String(it.itemKey), done: it.done, bean: beans[i], bottle: bottles[i] }))
  };
}

function toggleWarehouseDone(extractDateStr, itemKey, done) {
  return setCsvFlag_(extractDateStr, COL.WH_DONE, itemKey, done);
}

function getMonthSchedule(year, month) {
  const y = Number(year), m = Number(month);
  let sheet = findSheetForRead_(y, m);
  if (!sheet) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    sheet = ss.getSheetByName('12월') || ss.getSheetByName('스케줄');
  }
  if (!sheet || sheet.getLastRow() < 2) return {};

  const tz = getSheetTz_();
  const readCols = Math.min(sheet.getMaxColumns(), Math.max(sheet.getLastColumn(), SHEET_HEADERS.length));
  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, readCols).getValues();
  const prefix = formatYearMonthName_(y, m);
  const result = {};
  const edits = readScheduleEdits_();

  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    const dateStr = formatDateCell_(row[0], tz);
    if (dateStr.startsWith(prefix)) {
      const slots = {};
      EQUIPMENT_DEFS.forEach(def => { slots[def.id] = parseSlotCell_(row[def.colIdx]); });
      result[dateStr] = {
        date: dateStr,
        summary: textCell_(row[1]),
        slots: slots,
        notice: textCell_(row[15]),
        bottles: {
          b500: Number(row[17]) || 0,
          b1000: Number(row[18]) || 0,
          b2000: Number(row[19]) || 0,
          memo: textCell_(row[20])
        },
        edit: edits[dateStr] || null,
        rev: scheduleRev_(row)
      };
    }
  }
  return result;
}

/* v4.20.1 스케줄 한 줄의 내용 지문 (요약 · 장비 칸 · 특이사항 · 보틀). 빈 줄은 '' → 줄이 아직 없는 날과 같게 봄 */
function scheduleRev_(row) {
  return scheduleRevOfCells_(row.slice(1, 16).concat(row.slice(17, 21)));
}
function scheduleRevOfCells_(cells) {
  const vals = cells.map(v => String(v === null || v === undefined ? '' : v).replace(/^'/, '').trim());   // 맨 앞 ' 는 글자로 고정하는 표시
  if (!vals.some(Boolean)) return '';
  const text = JSON.stringify(vals);
  let a = 5381, b = 52711;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = ((a * 33) ^ c) >>> 0;
    b = ((b * 31) ^ c) >>> 0;
  }
  return a.toString(36) + '-' + b.toString(36);
}
/* 앱이 보고 있던 내용과 지금 내용이 다르면 저장을 멈춤. 지금 내용이 저장할 내용과 같으면(응답만 못 받은 재시도) 그냥 통과 */
function assertScheduleUnchanged_(payload, row, newCells) {
  if (typeof payload.baseRev !== 'string') return;
  const cur = scheduleRev_(row);
  if (cur === payload.baseRev || cur === scheduleRevOfCells_(newCells)) return;
  const edit = scheduleEditOf_(payload.date);
  let last = '';
  if (edit && edit.at) {
    const who = (edit.c && edit.c === payload.cid) ? '이 기기' : (edit.by || '다른 기기');
    last = ' (마지막 저장: ' + who + ' · ' + String(edit.at).slice(5, 16) + ')';
  }
  throw new Error('[SCHEDULE_CONFLICT] 편집창을 연 뒤에 이 날짜의 일정이 바뀌었습니다.' + last);
}

function saveDaySchedule(payload, auth) {
  const lock = innerLock_();
  lock.waitLock(10000);
  try {
    if (!payload) throw new Error('저장할 스케줄 데이터가 없습니다.');
    assertValidDateStr_(payload.date, '날짜');
    const todayStr = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
    const dd = diffDaysStr_(todayStr, payload.date);
    if (dd === null || Math.abs(dd) > SCHEDULE_DATE_RANGE_DAYS) {
      throw new Error('허용 범위(오늘 기준 ±' + SCHEDULE_DATE_RANGE_DAYS + '일)를 벗어난 날짜입니다: ' + payload.date);
    }
    const ym = parseYearMonth_(payload.date);
    const target = getOrCreateMonthSheet_(ym.year, ym.month);
    const sheet = target.sheet;
    const hit = findRowInSheet_(sheet, payload.date);

    const slots = payload.slots || {};
    const equipCells = EQUIPMENT_DEFS.map(def => formatSlotCell_(slots[def.id]));
    const mainValues = [plainText_(payload.summary)].concat(safeRow_(equipCells), [plainText_(payload.notice)]);
    const b = payload.bottles || {};
    const bottleValues = [
      Number(b.b500) > 0 ? Number(b.b500) : '',
      Number(b.b1000) > 0 ? Number(b.b1000) : '',
      Number(b.b2000) > 0 ? Number(b.b2000) : '',
      plainText_(String(b.memo || '').trim())
    ];

    if (hit && hit.rowIndex > 0) assertScheduleUnchanged_(payload, hit.row, mainValues.concat(bottleValues));
    recordScheduleEdit_(payload.date, payload, auth);
    if (hit && hit.rowIndex > 0) {
      sheet.getRange(hit.rowIndex, 2, 1, 15).setValues([mainValues]);
      sheet.getRange(hit.rowIndex, 18, 1, 4).setValues([bottleValues]);
      /* v4.15.0 투입 완료한 칸의 내용이 바뀌거나(내일로 옮김 등) 비면, 그 칸의 원두·보틀 차감을 자동으로 되돌림 */
      const whReset = reconcileWarehouseDoneAfterSave_(payload.date, hit.row, sheet, hit.rowIndex, !!payload.resetDone, auth);
      if (payload.resetDone) {
        sheet.getRange(hit.rowIndex, 17).setValue('');
        sheet.getRange(hit.rowIndex, 22).setValue('');
        sheet.getRange(hit.rowIndex, 23).setValue('');
      }
      return { ok: true, date: payload.date, sheet: sheet.getName(), createdSheet: target.created, mode: 'updated', whReset: whReset };
    }

    const nextRow = Math.max(sheet.getLastRow() + 1, 2);
    ensureRows_(sheet, nextRow);
    const dateCell = sheet.getRange(nextRow, 1);
    dateCell.setNumberFormat('@');
    dateCell.setValue(payload.date);
    sheet.getRange(nextRow, 2, 1, 15).setValues([mainValues]);
    sheet.getRange(nextRow, 17).setValue('');
    sheet.getRange(nextRow, 18, 1, 4).setValues([bottleValues]);
    sheet.getRange(nextRow, 22).setValue('');
    sheet.getRange(nextRow, 23).setValue('');
    return { ok: true, date: payload.date, sheet: sheet.getName(), createdSheet: target.created, mode: 'created' };
  } finally { if (payload && payload.date) invalidateGrindMonth_(payload.date); lock.releaseLock(); }
}

/* v4.17.0 스케줄 수정 기록: 날짜 → { at: 'yyyy-MM-dd HH:mm:ss', n: 저장 횟수, by: 기기 이름, c: 앱 기기 id, auto: 앱이 대신 고친 이유 }
   - 스크립트 속성 하나(9KB 한도)에 오늘 ±45일만 남김 → 서명 · 토큰과 무관한 표시용 정보 */
const SCHED_EDITS_PROP_ = 'SCHED_EDITS';
function readScheduleEdits_() {
  try { const o = JSON.parse(PropertiesService.getScriptProperties().getProperty(SCHED_EDITS_PROP_) || '{}'); return (o && typeof o === 'object') ? o : {}; } catch (e) { return {}; }
}
function scheduleEditOf_(dateStr) { return readScheduleEdits_()[dateStr] || null; }
function recordScheduleEdit_(dateStr, payload, auth) {
  try {
    const all = readScheduleEdits_();
    const today = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
    const prev = all[dateStr] || {};
    const rec = { at: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'), n: (Number(prev.n) || 0) + 1, by: deviceLabel_(auth) || '' };   // n: 같은 초에 두 번 고쳐도 구분
    const c = String((payload && payload.cid) || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24);
    if (c) rec.c = c;
    const auto = String((payload && payload.auto) || '').trim().slice(0, 20);
    if (auto) rec.auto = auto;
    all[dateStr] = rec;
    Object.keys(all).forEach(d => { const dd = diffDaysStr_(today, d); if (dd === null || Math.abs(dd) > 45) delete all[d]; });
    let out = JSON.stringify(all);
    const keys = Object.keys(all).sort();
    while (out.length > 8000 && keys.length) { delete all[keys.shift()]; out = JSON.stringify(all); }
    PropertiesService.getScriptProperties().setProperty(SCHED_EDITS_PROP_, out);
  } catch (e) { /* 기록 실패해도 저장은 계속 */ }
}

/* v4.15.0 스케줄 저장 뒤: 일반창고 '투입 완료' 표시가 있는 칸이 바뀌었으면 차감을 되돌리고 완료 표시를 지움
   - 원두(bean_칸): 그 칸의 원두 줄 · 용량이 달라졌거나 비었으면
   - 보틀(b500 · b1000 · b2000 · 기타보틀 줄): 수량 · 종류가 달라졌거나 없어졌으면
   - resetAll(다른 날짜로 복사 저장): 그날의 투입 완료를 모두 되돌림
   이미 칸이 비어 있는데 완료 표시와 차감만 남은 날도, 그날 스케줄을 한 번 저장하면 정리됨 */
function reconcileWarehouseDoneAfterSave_(dateStr, oldRow, sheet, rowIndex, resetAll, auth) {
  const done = parseCsvList_(oldRow && oldRow[COL.WH_DONE - 1]);
  if (!done.length) return [];
  const readCols = Math.min(sheet.getMaxColumns(), Math.max(sheet.getLastColumn(), SHEET_HEADERS.length));
  const newRow = sheet.getRange(rowIndex, 1, 1, readCols).getValues()[0];
  const norm = v => String(v || '').replace(/\s+/g, '').toLowerCase();
  const sig = (row, def) => { const sl = parseSlotCell_(row[def.colIdx]); return { bean: norm(sl.bean), vol: norm(sl.vol) }; };
  const cat = readBottleCatalog_();
  const oldB = bottleLinesOfRow_(oldRow, cat), newB = bottleLinesOfRow_(newRow, cat);
  const stale = [];
  done.forEach(k => {
    if (k.indexOf('bean_') === 0) {
      const def = EQUIPMENT_DEFS.find(d => 'bean_' + d.short === k);
      if (!def) return;
      const o = sig(oldRow, def), n = sig(newRow, def);
      const emptyNow = !n.bean || n.bean === 'x' || n.bean === '휴무';
      if (resetAll || emptyNow || o.bean !== n.bean || o.vol !== n.vol) stale.push(k);
    } else if (isBottleWhKey_(k)) {
      const o = oldB.find(l => l.wkey === k), n = newB.find(l => l.wkey === k);
      if (resetAll || !o || !n || o.qty !== n.qty || o.key !== n.key) stale.push(k);
    }
  });
  if (!stale.length) return [];
  const items = stale.map(k => ({ itemKey: k, done: false }));
  const beans = applyBeanWarehouseUsage_(dateStr, items, auth);
  const bottles = applyBottleWarehouseUsage_(dateStr, items, auth);
  const out = stale.map((k, i) => {
    const bean = beans[i], bottle = bottles[i];
    return { key: k, bean: (bean && bean.changes) || [], bottle: (bottle && bottle.changes) || [] };
  });
  sheet.getRange(rowIndex, COL.WH_DONE).setValue(done.filter(k => stale.indexOf(k) < 0).join(','));
  return out;
}

/* =====================================================================
5. 냉장창고 완제품 입출고 관리 (분할 입고 · 커피마스터 · 거래처 자동학습)
   ===================================================================== */
function getOrCreateColdLedgerSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(COLD_LEDGER_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(COLD_LEDGER_SHEET, ss.getSheets().length);
    sheet.getRange(1, 1, 1, COLD_LEDGER_HEADERS.length)
      .setValues([COLD_LEDGER_HEADERS])
      .setBackground('#0e7490').setFontColor('#ffffff').setFontWeight('bold')
      .setHorizontalAlignment('center').setVerticalAlignment('middle');
    sheet.setRowHeight(1, 32);
    sheet.setFrozenRows(1);
    const widths = [150, 148, 68, 175, 72, 100, 100, 90, 70, 66, 66, 92, 150, 180, 130];
    widths.forEach((w, idx) => sheet.setColumnWidth(idx + 1, w));
    if (sheet.getMaxRows() > 100) sheet.deleteRows(101, sheet.getMaxRows() - 100);
  }
  return sheet;
}

function getOrCreateColdCoffeeSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(COLD_COFFEE_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(COLD_COFFEE_SHEET, ss.getSheets().length);
    sheet.getRange(1, 1, 1, COLD_COFFEE_HEADERS.length)
      .setValues([COLD_COFFEE_HEADERS])
      .setBackground('#155e75').setFontColor('#ffffff').setFontWeight('bold')
      .setHorizontalAlignment('center').setVerticalAlignment('middle');
    sheet.setRowHeight(1, 30);
    sheet.setFrozenRows(1);
    const widths = [180, 82, 82, 82, 92, 90, 200, 140];
    widths.forEach((w, idx) => sheet.setColumnWidth(idx + 1, w));
    sheet.getRange(2, 1, 1, COLD_COFFEE_HEADERS.length).setValues([
      ['*기본*', 20, 12, 6, 90, 'A-1', '모든 커피 공통 기본 입수량·소비기한', '']
    ]);
    if (sheet.getMaxRows() > 100) sheet.deleteRows(101, sheet.getMaxRows() - 100);
  }
  /* v4.14.0 '쓰는 원두' 열이 없던 시트에는 제목만 채움 */
  const lastCol = COLD_COFFEE_HEADERS.length;
  if (String(sheet.getRange(1, lastCol).getValue() || '') !== COLD_COFFEE_HEADERS[lastCol - 1]) {
    sheet.getRange(1, lastCol).setValue(COLD_COFFEE_HEADERS[lastCol - 1])
      .setBackground('#155e75').setFontColor('#ffffff').setFontWeight('bold').setHorizontalAlignment('center');
  }
  return sheet;
}

function getOrCreateColdCustomerSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(COLD_CUSTOMER_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(COLD_CUSTOMER_SHEET, ss.getSheets().length);
    sheet.getRange(1, 1, 1, COLD_CUSTOMER_HEADERS.length)
      .setValues([COLD_CUSTOMER_HEADERS])
      .setBackground('#1e3a5f').setFontColor('#ffffff').setFontWeight('bold')
      .setHorizontalAlignment('center').setVerticalAlignment('middle');
    sheet.setRowHeight(1, 30);
    sheet.setFrozenRows(1);
    const widths = [190, 80, 110, 220];
    widths.forEach((w, idx) => sheet.setColumnWidth(idx + 1, w));
    if (sheet.getMaxRows() > 100) sheet.deleteRows(101, sheet.getMaxRows() - 100);
  }
  return sheet;
}

function normalizeVol_(vol) {
  const v = String(vol || '').trim();
  if (!v) return '기타';
  const low = v.toLowerCase().replace(/\s+/g, '');
  if (low === '500' || low === '500ml') return '500ml';
  if (low === '1l' || low === '1000' || low === '1000ml') return '1L';
  if (low === '2l' || low === '2000' || low === '2000ml') return '2L';
  return v;
}

function genColdTxId_() {
  const ts = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMddHHmmss');
  const rnd = Math.floor(Math.random() * 900 + 100);
  return `CLD-${ts}-${rnd}`;
}

/* 냉장 원장 한 줄 → 이력 한 건 (빈 줄이면 null) */
function coldTxFromRow_(r, tz) {
  const id = String(r[0] || '').trim();
  const product = String(r[3] || '').trim();
  if (!id && !product) return null;
  const vol = normalizeVol_(r[4]);
  return {
    id, timestamp: formatDateTimeCell_(r[1], tz), type: String(r[2] || '').trim(), product, vol,
    mfgDate: formatDateCell_(r[5], tz), expDate: formatDateCell_(r[6], tz),
    location: String(r[7] || '').trim() || '미지정',
    perBox: Math.max(1, Number(r[8]) || DEFAULT_BOX_MAP[vol] || 12),
    boxes: Number(r[9]) || 0, pcs: Number(r[10]) || 0, deltaQty: Number(r[11]) || 0,
    customer: String(r[12] || '').trim(), memo: String(r[13] || '').trim(), sourceKey: String(r[14] || '').trim()
  };
}

/* v4.24.1 냉장 입출고 이력 전체 (최신순). 상태 응답의 history 는 최근 200건뿐임 */
function getColdHistory_() {
  const tz = getSheetTz_();
  const sheet = getOrCreateColdLedgerSheet_();
  const last = sheet.getLastRow();
  const rows = last >= 2 ? sheet.getRange(2, 1, last - 1, COLD_LEDGER_HEADERS.length).getValues() : [];
  const history = rows.map(r => coldTxFromRow_(r, tz)).filter(Boolean).reverse();
  return { ok: true, history: history, historyTotal: history.length };
}

function getColdState_(forceRefresh) {
  const cache = CacheService.getScriptCache();
  if (!forceRefresh) {
    try {
      const hit = cache.get(CACHE_KEY_COLD);
      if (hit) return JSON.parse(hit);
    } catch (e) {}
  }

  const tz = getSheetTz_();
  const todayStr = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  const updatedAt = Utilities.formatDate(new Date(), 'Asia/Seoul', 'HH:mm:ss');

  const ledgerSheet   = getOrCreateColdLedgerSheet_();
  const coffeeSheet   = getOrCreateColdCoffeeSheet_();
  const customerSheet = getOrCreateColdCustomerSheet_();

  /* 1. 커피 마스터 */
  const coffeeRows = coffeeSheet.getLastRow() >= 2
    ? coffeeSheet.getRange(2, 1, coffeeSheet.getLastRow() - 1, COLD_COFFEE_HEADERS.length).getValues()
    : [];
  const coffees = [];
  const coffeeNameSet = new Set();
  const locationSet = new Set(DEFAULT_LOCATIONS);

  coffeeRows.forEach((r, idx) => {
    const name = String(r[0] || '').trim();
    if (!name) return;
    const item = {
      rowIndex: idx + 2,
      name: name,
      box500: Math.max(1, Number(r[1]) || 20),
      box1000: Math.max(1, Number(r[2]) || 12),
      box2000: Math.max(1, Number(r[3]) || 6),
      shelfDays: Math.max(1, Number(r[4]) || DEFAULT_SHELF_DAYS),
      defaultLocation: String(r[5] || '').trim() || 'A-1',
      memo: String(r[6] || '').trim(),
      bean: String(r[7] || '').trim()
    };
    coffees.push(item);
    if (name !== '*기본*') coffeeNameSet.add(name);
    if (item.defaultLocation) locationSet.add(item.defaultLocation);
  });

  /* 2. 거래처 마스터 */
  const custRows = customerSheet.getLastRow() >= 2
    ? customerSheet.getRange(2, 1, customerSheet.getLastRow() - 1, COLD_CUSTOMER_HEADERS.length).getValues()
    : [];
  const customers = [];
  const custMap = {};
  custRows.forEach((r, idx) => {
    const name = String(r[0] || '').trim();
    if (!name) return;
    const obj = {
      rowIndex: idx + 2,
      name: name,
      count: Number(r[1]) || 0,
      lastDate: formatDateCell_(r[2], tz),
      memo: String(r[3] || '').trim()
    };
    customers.push(obj);
    custMap[name] = obj;
  });

  /* 3. 입출고 원장 집계 */
  const ledgerRows = ledgerSheet.getLastRow() >= 2
    ? ledgerSheet.getRange(2, 1, ledgerSheet.getLastRow() - 1, COLD_LEDGER_HEADERS.length).getValues()
    : [];

  const lotMap = {};
  const historyAll = [];
  const usedSourceKeys = new Set();
  const directInbounds = [];   // 대기 목록을 거치지 않은 입고
  const custFreq = {};
  let todayInQty = 0, todayOutQty = 0;

  for (let i = 0; i < ledgerRows.length; i++) {
    const r = ledgerRows[i];
    const tx = coldTxFromRow_(r, tz);
    if (!tx) continue;
    const { timestamp: ts, type, product, vol, mfgDate, expDate, location, perBox, deltaQty, customer, memo, sourceKey } = tx;

    if (sourceKey) usedSourceKeys.add(sourceKey);
    if (type === '입고') {   // 합산 입고: 첫 키는 출처 열, 나머지는 메모의 [SK:…]
      const more = memo.match(/\[SK:([^\]]+)\]/);
      sourceKey.split(',').concat(more ? more[1].split(',') : []).forEach(k => { if (k.trim()) usedSourceKeys.add(k.trim()); });
      if (!sourceKey && !more && deltaQty > 0) directInbounds.push({ product, vol, mfgDate, inDate: ts.slice(0, 10), qty: deltaQty });
    }
    if (product) coffeeNameSet.add(product);
    if (location && location !== '미지정') locationSet.add(location);
    if (customer) {
      custFreq[customer] = (custFreq[customer] || 0) + 1;
      if (!custMap[customer]) {
        const autoCust = { rowIndex: 0, name: customer, count: 1, lastDate: ts.slice(0, 10), memo: '' };
        customers.push(autoCust);
        custMap[customer] = autoCust;
      }
    }

    if (ts.startsWith(todayStr)) {
      if (type === '입고' && deltaQty > 0) todayInQty += deltaQty;
      if ((type === '출고' || type === '샘플' || type === '폐기') && deltaQty < 0) todayOutQty += Math.abs(deltaQty);
    }

    historyAll.push(tx);

    const lotKey = [product, vol, mfgDate, expDate, location].join('||');
    if (!lotMap[lotKey]) {
      lotMap[lotKey] = { lotKey, product, vol, mfgDate, expDate, location, perBox, qty: 0 };
    }
    lotMap[lotKey].qty += deltaQty;
    if (perBox > 0) lotMap[lotKey].perBox = perBox;
  }

  /* 활성 재고 생성 및 FEFO(소비기한 임박순) 정렬 */
  const stock = [];
  let totalQty = 0, totalBoxes = 0, totalPcs = 0, expiringCount = 0;
  const activeCoffeeSet = new Set();

  Object.keys(lotMap).forEach(k => {
    const item = lotMap[k];
    if (item.qty <= 0) return;
    const pb = Math.max(1, Number(item.perBox) || 1);
    const boxes = Math.floor(item.qty / pb);
    const pcs = item.qty % pb;
    const dDay = diffDaysStr_(todayStr, item.expDate);

    let status = 'ok';
    if (dDay !== null) {
      if (dDay < 0) status = 'expired';
      else if (dDay <= 7) status = 'danger';
      else if (dDay <= 14) status = 'warn';
    }
    if (status !== 'ok') expiringCount++;

    totalQty += item.qty;
    totalBoxes += boxes;
    totalPcs += pcs;
    activeCoffeeSet.add(item.product);

    stock.push({
      lotKey: item.lotKey, product: item.product, vol: item.vol,
      mfgDate: item.mfgDate, expDate: item.expDate, location: item.location,
      perBox: pb, qty: item.qty, boxes, pcs, dDay, status
    });
  });

  stock.sort((a, b) => {
    const ea = a.expDate || '9999-12-31', eb = b.expDate || '9999-12-31';
    if (ea !== eb) return ea.localeCompare(eb);
    if (a.mfgDate !== b.mfgDate) return (a.mfgDate || '').localeCompare(b.mfgDate || '');
    return a.product.localeCompare(b.product);
  });

  customers.sort((a, b) => {
    const ca = Math.max(a.count || 0, custFreq[a.name] || 0);
    const cb = Math.max(b.count || 0, custFreq[b.name] || 0);
    if (cb !== ca) return cb - ca;
    return (b.lastDate || '').localeCompare(a.lastDate || '') || a.name.localeCompare(b.name);
  });

  /* 주입 완료(W열) → 냉장창고 입고 대기 자동 연동 (최근 COLD_PENDING_DAYS 일 주입분) */
  const pending = [];
  const findRow = makeRowFinder_();
  const fillItems = [];   // 직접 입고와 맞춰 볼 주입분. 완료 체크 전인 것과 목록 기간 며칠 전 것도 넣어야 그 몫이 다른 날 주입분을 지우지 않음
  for (let offset = 0; offset < COLD_PENDING_DAYS + 3; offset++) {
    const fillingDate = shiftDateStr_(todayStr, -offset);
    const extractDate = shiftDateStr_(fillingDate, -1);
    const row = findRow(extractDate);
    if (!row) continue;

    const fillDone = parseCsvList_(row[22]);
    EQUIPMENT_DEFS.forEach(def => {
      const parsed = parseSlotCell_(row[def.colIdx]);
      if (!parsed.bean || parsed.bean.toUpperCase() === 'X' || parsed.bean === '휴무') return;
      const sourceKey = `${fillingDate}|${def.id}`;
      if (usedSourceKeys.has(sourceKey)) return;
      coldFillItems_(sourceKey, fillingDate, extractDate, parsed).forEach(it => {
        if (!usedSourceKeys.has(it.key)) fillItems.push(it);
      });
      if (offset >= COLD_PENDING_DAYS || fillDone.indexOf(def.id) < 0) return;
      pending.push({
        sourceKey, fillingDate, extractDate, slotId: def.id,
        equipName: def.short, product: parsed.bean,
        vol: normalizeVol_(parsed.vol), rawQty: parsed.qty,
        expDate: parsed.exp || ''
      });
    });
  }
  matchDirectInbounds_(fillItems, directInbounds).forEach(k => usedSourceKeys.add(k));
  const usedKeyList = Array.from(usedSourceKeys);
  const pendingLeft = pending.filter(p => !usedSourceKeys.has(p.sourceKey));
  pendingLeft.forEach(p => {
    p.usedKeys = usedKeyList.filter(k => k.indexOf(p.sourceKey + '__sub') === 0);   // 여러 종 가운데 이미 입고한 것
  });

  const result = {
    ok: true,
    today: todayStr,
    updatedAt: updatedAt,
    summary: {
      totalQty, totalBoxes, totalPcs,
      coffeeCount: activeCoffeeSet.size,
      lotCount: stock.length,
      expiringCount, todayInQty, todayOutQty
    },
    pending: pendingLeft,
    paper: paperColdInfo_(),
    stock: stock,
    history: historyAll.slice(-200).reverse(),
    historyTotal: historyAll.length,
    coffees: coffees,
    customers: customers,
    suggestions: {
      coffees: Array.from(coffeeNameSet).sort(),
      customers: customers.map(c => c.name),
      locations: Array.from(locationSet).sort()
    }
  };

  putCacheIfSmall_(cache, CACHE_KEY_COLD, result, 30);

  return result;
}

/* 용량 비교용 키: '기타보틀(토스트300)' 과 스케줄의 '토스트300' 을 같게 봄 */
function coldVolKey_(vol) {
  const v = String(vol || '').trim();
  if (!v) return '500ml';   // 앱의 입고 창과 같은 기본값
  const m = v.match(/^기타보틀\s*\((.+)\)$/);
  const k = normalizeVol_(m ? m[1] : v).toLowerCase().replace(/\s+/g, '');
  return k === '기타' ? '기타보틀' : (k === 'can' ? '캔' : k);
}

/* 스케줄 한 칸 → 입고할 품목들. 여러 종이면 앱과 같은 키(…__sub1, …__sub2)를 씀 */
function coldFillItems_(sourceKey, fillingDate, extractDate, parsed) {
  const lines = parsed.bean.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  const out = [];
  lines.forEach((ln, idx) => {
    const b = parseBeanLine_(ln);
    if (!b) return;
    const multi = lines.length > 1;
    const lineQty = ln.match(/\/\s*([\d,]+)\s*개?\s*\]/);
    const volKey = coldVolKey_(b.vol || parsed.vol);
    let qty = Number(String(multi ? (lineQty ? lineQty[1] : '') : parsed.qty).replace(/[^0-9]/g, '')) || 0;
    if (volKey === '캔' && qty < b.kg * COLD_CAN_PER_KG / 2) qty = Math.round(b.kg * COLD_CAN_PER_KG);
    out.push({
      key: multi ? `${sourceKey}__sub${idx + 1}` : sourceKey,
      fillingDate, extractDate, qty,
      groupKey: beanProductKey_(b.name) + '|' + volKey
    });
  });
  return out;
}

/* 수량에 가장 가까운 주입분 묶음을 고름. 모자라도 되는 양은 가장 작은 것의 30% 또는 전체의 8%까지
   (모자란 입고가 아직 입고하지 않은 것까지 지우지 않도록) */
function pickFillsForQty_(items, qty) {
  const known = items.filter(it => it.qty > 0).slice(0, 13);
  let best = [], bestGap = Infinity;
  for (let mask = 1; mask < (1 << known.length); mask++) {
    let sum = 0, min = Infinity;
    const picked = known.filter((it, i) => {
      if (!(mask & (1 << i))) return false;
      sum += it.qty;
      min = Math.min(min, it.qty);
      return true;
    });
    const gap = Math.abs(sum - qty);
    if (qty >= sum - Math.max(min * 0.3, sum * 0.08) && gap < bestGap) { best = picked; bestGap = gap; }
  }
  if (best.length > 0) return best;
  return items.filter(it => !it.qty).slice(0, 1);   // 예정 수량을 모르는 것은 입고 한 번에 하나만
}

/* v4.21.2 직접 입고한 것이 어느 주입분인지 찾아 그 키를 돌려줌
   1) 제조일 = 주입일  2) 제조일 = 추출일
   3) 제조일을 입고한 날(기본값)로 둔 것 → 그 전 주입분 가운데 가까운 날부터
   4) 여러 날 것을 첫 제조일로 한 번에 넣은 것 → 남은 수량을 그 뒤 주입분에 */
function matchDirectInbounds_(fillItems, directInbounds) {
  const matched = new Set();
  const pools = {};
  directInbounds.forEach(d => {
    const groupKey = beanProductKey_(d.product) + '|' + coldVolKey_(d.vol);
    const k = groupKey + '|' + d.mfgDate;
    const p = pools[k] = pools[k] || { groupKey, mfgDate: d.mfgDate, inDate: '', sameDay: false, qty: 0, hit: false };
    p.qty += d.qty;
    if (d.inDate > p.inDate) p.inDate = d.inDate;
    if (d.inDate === d.mfgDate) p.sameDay = true;
  });
  const list = Object.keys(pools).map(k => pools[k]).sort((a, b) => a.mfgDate.localeCompare(b.mfgDate));

  const take = (p, test) => {
    if (p.qty <= 0) return;
    const picked = pickFillsForQty_(fillItems.filter(it =>
      it.groupKey === p.groupKey && !matched.has(it.key) && it.fillingDate <= p.inDate && test(it)), p.qty);
    picked.forEach(it => {
      matched.add(it.key);
      p.qty -= it.qty || p.qty;
      p.hit = true;
    });
  };
  const datesOf = (p, test, desc) => {
    const ds = Array.from(new Set(fillItems.filter(it => it.groupKey === p.groupKey && test(it.fillingDate)).map(it => it.fillingDate))).sort();
    return desc ? ds.reverse() : ds;
  };
  list.forEach(p => take(p, it => it.fillingDate === p.mfgDate));
  /* 제조일에 주입한 것이 다 채워지지 않았으면 일부만 입고한 것이므로 다른 날로 넘기지 않음 */
  const rest = list.filter(p => !fillItems.some(it => it.groupKey === p.groupKey && it.fillingDate === p.mfgDate && !matched.has(it.key)));
  rest.forEach(p => take(p, it => it.extractDate === p.mfgDate));
  rest.filter(p => p.sameDay).forEach(p =>
    datesOf(p, d => d < p.mfgDate, true).forEach(d => take(p, it => it.fillingDate === d)));
  rest.filter(p => p.hit).forEach(p =>
    datesOf(p, d => d > p.mfgDate, false).forEach(d => take(p, it => it.fillingDate === d)));
  return matched;
}

/* 분할 입고 (500ml · 1L · 2L 동시 일괄 저장) */
function saveColdInboundBatch_(payload) {
  const lock = innerLock_();
  lock.waitLock(10000);
  try {
    if (!payload) throw new Error('입고 데이터가 없습니다.');
    const product = String(payload.product || '').trim();
    const mfgDate = String(payload.mfgDate || '').trim();
    const expDate = String(payload.expDate || '').trim();
    const memo = String(payload.memo || '').trim();
    const sourceKey = String(payload.sourceKey || '').trim();
    const lines = Array.isArray(payload.lines) ? payload.lines : [];

    if (!product) throw new Error('커피 종류를 입력해 주세요.');
    if (!mfgDate || !expDate) throw new Error('제조일과 소비기한을 확인해 주세요.');

    const nowStr = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
    const baseId = genColdTxId_();
    const rowsToAdd = [];
    let totalAdded = 0;

    lines.forEach((ln, idx) => {
      const vol = normalizeVol_(ln.vol);
      const perBox = Math.max(1, Number(ln.perBox) || DEFAULT_BOX_MAP[vol] || 12);
      const boxes = Math.max(0, Number(ln.boxes) || 0);
      const pcs = Math.max(0, Number(ln.pcs) || 0);
      const qty = boxes * perBox + pcs;
      if (qty <= 0) return;

      const location = String(ln.location || payload.location || '').trim() || '미지정';
      const id = lines.length > 1 ? `${baseId}-${idx + 1}` : baseId;
      rowsToAdd.push([
        id, nowStr, '입고', product, vol,
        mfgDate, expDate, location,
        perBox, boxes, pcs, qty,
        '', memo, sourceKey
      ]);
      totalAdded += qty;
    });

    if (rowsToAdd.length === 0) throw new Error('입고 수량을 1개 이상 입력해 주세요.');

    const sheet = getOrCreateColdLedgerSheet_();
    if (sourceKey && ledgerHasSourceKey_(sheet, sourceKey)) {
      return { count: 0, totalQty: 0, duplicate: true };   // 이미 입고 처리된 주입 건
    }
    appendLedgerRows_(sheet, rowsToAdd);

    ensureColdCoffeeRegistered_(product, payload.shelfDays, lines[0] ? lines[0].location : 'A-1');
    invalidateColdCache_();
    return { count: rowsToAdd.length, totalQty: totalAdded };
  } finally { lock.releaseLock(); }
}

function ensureColdCoffeeRegistered_(product, shelfDays, defaultLoc) {
  if (!product || product === '*기본*') return;
  const sheet = getOrCreateColdCoffeeSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const names = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < names.length; i++) {
      if (String(names[i][0] || '').trim().toLowerCase() === product.toLowerCase()) return;
    }
  }
  const nextRow = Math.max(lastRow + 1, 2);
  ensureRows_(sheet, nextRow);
  sheet.getRange(nextRow, 1, 1, COLD_COFFEE_HEADERS.length).setValues([safeRow_([
    product, 20, 12, 6, Math.max(1, Number(shelfDays) || DEFAULT_SHELF_DAYS), defaultLoc || 'A-1', '자동등록', ''
  ])]);
}

function saveColdOutboundOrAdjust_(payload, auth) {
  const lock = innerLock_();
  lock.waitLock(10000);
  try {
    if (!payload) throw new Error('전달된 데이터가 없습니다.');
    const type = String(payload.type || '출고').trim();
    const product = String(payload.product || '').trim();
    if (!product) throw new Error('커피 종류 정보가 없습니다.');

    const vol = normalizeVol_(payload.vol);
    const mfgDate = String(payload.mfgDate || '').trim();
    const expDate = String(payload.expDate || '').trim();
    const location = String(payload.location || '').trim() || '미지정';
    const perBox = Math.max(1, Number(payload.perBox) || 1);
    let boxes = Number(payload.boxes) || 0;
    let pcs = Number(payload.pcs) || 0;
    const customer = String(payload.customer || '').trim();
    const memo = String(payload.memo || '').trim();

    let deltaQty = 0;
    if (type === '조정' && typeof payload.actualQty === 'number') {
      /* v4.21.1 센 수량과 '지금' 재고의 차이. 앱이 본 재고(expectedQty)와 다르면 먼저 알림 */
      const cur = getLotAvailableQty_(getOrCreateColdLedgerSheet_(), { product, vol, mfgDate, expDate, location });
      if (!(payload.actualQty >= 0)) throw new Error('실제 수량을 0개 이상으로 입력해 주세요.');
      if (cur !== Number(payload.expectedQty)) throw new Error('[COLD_CHANGED] 창을 연 뒤에 재고가 바뀌었습니다. 지금 기록상 재고: ' + cur + '개');
      deltaQty = payload.actualQty - cur;
      boxes = Math.trunc(deltaQty / perBox);
      pcs = deltaQty % perBox;
    } else if (payload.deltaQtyOverride !== undefined && payload.deltaQtyOverride !== null) {
      deltaQty = Number(payload.deltaQtyOverride) || 0;
    } else {
      const mag = boxes * perBox + pcs;
      deltaQty = (type === '입고') ? Math.abs(mag) : -Math.abs(mag);
    }
    // 실사 조정은 수량이 같아도 기록 (박스입수 수정·실사 확인 이력). 그 밖의 0개 기록은 거부
    if (deltaQty === 0 && !(type === '조정' && payload.allowZero === true)) throw new Error('수량이 0개입니다.');

    const sheet = getOrCreateColdLedgerSheet_();
    const id = genColdTxId_();
    const nowStr = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
    appendLedgerRows_(sheet, [[
      id, nowStr, type, product, vol,
      mfgDate, expDate, location,
      perBox, boxes, pcs, deltaQty,
      customer, memo, ''
    ]]);

    if (customer && (type === '출고' || type === '샘플')) {
      recordColdCustomerUsage_(customer, nowStr.slice(0, 10));
    }

    const paper = type === '출고' ? applyPaperForOutbound_([{ id, product, vol, boxes, box: payload.box, boxCount: payload.boxCount, extraBoxes: payload.extraBoxes, customer }], auth) : null;
    invalidateColdCache_();
    return paper ? { id, deltaQty, paper } : { id, deltaQty };
  } finally { lock.releaseLock(); }
}

/* 원장 행 추가: 행 확장 + 날짜·ID 열 텍스트 서식 + 수식 방지 */
function appendLedgerRows_(sheet, rows) {
  const startRow = Math.max(sheet.getLastRow() + 1, 2);
  ensureRows_(sheet, startRow + rows.length - 1);
  sheet.getRange(startRow, 1, rows.length, 2).setNumberFormat('@');
  sheet.getRange(startRow, 6, rows.length, 2).setNumberFormat('@');
  sheet.getRange(startRow, 15, rows.length, 1).setNumberFormat('@');
  sheet.getRange(startRow, 1, rows.length, COLD_LEDGER_HEADERS.length).setValues(rows.map(safeRow_));
}

function ledgerHasSourceKey_(sheet, key) {
  const last = sheet.getLastRow();
  if (last < 2) return false;
  const vals = sheet.getRange(2, 15, last - 1, 1).getValues();
  for (let i = 0; i < vals.length; i++) {
    if (String(vals[i][0] || '').trim() === key) return true;
  }
  return false;
}

function lotKeyOf_(product, vol, mfgDate, expDate, location) {
  return [String(product || '').trim(), normalizeVol_(vol), mfgDate, expDate, location || '미지정'].join('||');
}

function getLotAvailableQty_(sheet, lot) {
  const last = sheet.getLastRow();
  if (last < 2) return 0;
  const tz = getSheetTz_();
  const rows = sheet.getRange(2, 1, last - 1, 12).getValues();
  const key = lotKeyOf_(lot.product, lot.vol, lot.mfgDate, lot.expDate, lot.location);
  let sum = 0;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!String(r[3] || '').trim()) continue;
    const k = lotKeyOf_(r[3], r[4], formatDateCell_(r[5], tz), formatDateCell_(r[6], tz), String(r[7] || '').trim());
    if (k === key) sum += Number(r[11]) || 0;
  }
  return sum;
}

function assertStockAvailable_(sheet, needs, allowOver) {
  if (!STRICT_STOCK_CHECK || allowOver === true) return;
  const short = [];
  Object.keys(needs).forEach(k => {
    const n = needs[k];
    const avail = getLotAvailableQty_(sheet, n.lot);
    if (n.qty > avail) {
      short.push(`${n.lot.product}(${n.lot.vol}, ${n.lot.location}) 현재고 ${avail}개 < 요청 ${n.qty}개`);
    }
  });
  if (short.length > 0) throw new Error('재고 부족: ' + short.join(' / '));
}

function saveColdOutboundBatch_(payload, auth) {
  if (!payload) throw new Error('전달된 데이터가 없습니다.');
  const type = String(payload.type || '출고').trim();
  const items = Array.isArray(payload.items) ? payload.items : [];
  if (items.length === 0) throw new Error('출고할 품목이 없습니다.');
  if (items.length > 100) throw new Error('한 번에 처리할 수 있는 품목은 100건까지입니다.');

  const customer = String(payload.customer || '').trim();
  const memo = String(payload.memo || '').trim();
  const sheet = getOrCreateColdLedgerSheet_();
  const nowStr = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
  const baseId = genColdTxId_();

  const rows = [];
  const paperLines = [];
  const needs = {};
  let totalQty = 0;

  items.forEach((it, idx) => {
    const product = String(it.product || '').trim();
    if (!product) throw new Error((idx + 1) + '번째 품목의 커피 종류가 없습니다.');
    const vol = normalizeVol_(it.vol);
    const mfgDate = String(it.mfgDate || '').trim();
    const expDate = String(it.expDate || '').trim();
    const location = String(it.location || '').trim() || '미지정';
    const perBox = Math.max(1, Number(it.perBox) || 1);
    const boxes = Math.max(0, Number(it.boxes) || 0);
    const pcs = Math.max(0, Number(it.pcs) || 0);
    const mag = boxes * perBox + pcs;
    if (mag <= 0) return;

    const id = items.length > 1 ? `${baseId}-${idx + 1}` : baseId;
    rows.push([
      id, nowStr, type, product, vol,
      mfgDate, expDate, location,
      perBox, boxes, pcs, -mag,
      customer, memo, ''
    ]);
    paperLines.push({ id, product, vol, boxes, box: it.box, boxCount: it.boxCount, extraBoxes: it.extraBoxes, customer });
    totalQty += mag;

    const key = lotKeyOf_(product, vol, mfgDate, expDate, location);
    if (!needs[key]) needs[key] = { lot: { product, vol, mfgDate, expDate, location }, qty: 0 };
    needs[key].qty += mag;
  });

  if (rows.length === 0) throw new Error('출고 수량을 1개 이상 입력해 주세요.');

  if (STOCK_CHECK_TYPES.indexOf(type) >= 0) assertStockAvailable_(sheet, needs, payload.allowOver);

  appendLedgerRows_(sheet, rows);
  if (customer && (type === '출고' || type === '샘플')) {
    recordColdCustomerUsage_(customer, nowStr.slice(0, 10));   // 일괄 출고는 1회로 집계
  }
  const out = { count: rows.length, totalQty: totalQty, ids: rows.map(r => r[0]) };
  if (type === '출고') out.paper = applyPaperForOutbound_(paperLines, auth);
  return out;
}

function recordColdCustomerUsage_(customerName, dateStr) {
  const sheet = getOrCreateColdCustomerSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const data = sheet.getRange(2, 1, lastRow - 1, 3).getValues();
    for (let i = 0; i < data.length; i++) {
      if (String(data[i][0] || '').trim().toLowerCase() === customerName.toLowerCase()) {
        sheet.getRange(i + 2, 2, 1, 2).setValues([[(Number(data[i][1]) || 0) + 1, dateStr]]);
        return;
      }
    }
  }
  const nextRow = Math.max(lastRow + 1, 2);
  ensureRows_(sheet, nextRow);
  sheet.getRange(nextRow, 3).setNumberFormat('@');
  sheet.getRange(nextRow, 1, 1, COLD_CUSTOMER_HEADERS.length).setValues([safeRow_([customerName, 1, dateStr, ''])]);
}

function moveColdLocation_(payload) {
  const lock = innerLock_();
  lock.waitLock(10000);
  try {
    const product = String(payload.product || '').trim();
    const vol = normalizeVol_(payload.vol);
    const mfgDate = String(payload.mfgDate || '').trim();
    const expDate = String(payload.expDate || '').trim();
    const fromLoc = String(payload.fromLocation || '').trim() || '미지정';
    const toLoc = String(payload.toLocation || '').trim();
    const perBox = Math.max(1, Number(payload.perBox) || 1);
    const moveQty = Math.abs(Number(payload.qty) || 0);
    const memo = String(payload.memo || '').trim();

    if (!product) throw new Error('품목 정보가 없습니다.');
    if (!toLoc || fromLoc === toLoc) throw new Error('현재 구역과 다른 새 보관 구역을 입력해 주세요.');
    if (moveQty <= 0) throw new Error('이동 수량이 0개입니다.');

    const boxes = Math.floor(moveQty / perBox);
    const pcs = moveQty % perBox;
    const sheet = getOrCreateColdLedgerSheet_();
    const nowStr = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
    const baseId = genColdTxId_();
    const desc = `${fromLoc} → ${toLoc} 이동` + (memo ? ` (${memo})` : '');

    const rows = [
      [baseId + '-OUT', nowStr, '이동', product, vol, mfgDate, expDate, fromLoc, perBox, boxes, pcs, -moveQty, '', desc, ''],
      [baseId + '-IN',  nowStr, '이동', product, vol, mfgDate, expDate, toLoc,   perBox, boxes, pcs,  moveQty, '', desc, '']
    ];
    appendLedgerRows_(sheet, rows);

    invalidateColdCache_();
    return { movedQty: moveQty, fromLocation: fromLoc, toLocation: toLoc };
  } finally { lock.releaseLock(); }
}

/* 날짜 수정: 남은 재고를 예전 날짜 LOT에서 빼서 새 날짜 LOT로 옮겨 적음.
   원래 입고·출고 기록은 고치지 않으므로 이력이 남고, 수량 합계는 그대로 (상태별로 -OUT / -IN 한 쌍) */
const COLD_DATE_EDIT_TYPE = '날짜수정';
const COLD_DATE_EDIT_ID_RE = /^(.*)-D\d+-(OUT|IN)$/;

function isYmd_(s) {
  const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
}

function editColdLotDates_(payload, auth) {
  if (!payload) throw new Error('전달된 데이터가 없습니다.');
  const nameKey = v => String(v || '').replace(/\s+/g, '').toLowerCase();   // 앱의 LOT 묶음 기준과 같음
  const product = String(payload.product || '').trim();
  const vol = normalizeVol_(payload.vol);
  const mfgDate = String(payload.mfgDate || '').trim();
  const expDate = String(payload.expDate || '').trim();
  const newMfg = String(payload.newMfgDate || '').trim();
  const newExp = String(payload.newExpDate || '').trim();
  const reason = String(payload.reason || '').trim().slice(0, 200);

  if (!product) throw new Error('품목 정보가 없습니다.');
  if (!isYmd_(newMfg) || !isYmd_(newExp)) throw new Error('새 제조일과 소비기한을 확인해 주세요.');
  if (newExp < newMfg) throw new Error('소비기한이 제조일보다 빠릅니다.');
  if (newMfg === mfgDate && newExp === expDate) throw new Error('바뀐 날짜가 없습니다.');

  const sheet = getOrCreateColdLedgerSheet_();
  const last = sheet.getLastRow();
  const tz = getSheetTz_();
  const lots = {};
  (last >= 2 ? sheet.getRange(2, 1, last - 1, 12).getValues() : []).forEach(r => {
    if (nameKey(r[3]) !== nameKey(product) || normalizeVol_(r[4]).toLowerCase() !== vol.toLowerCase()) return;
    if (formatDateCell_(r[5], tz) !== mfgDate || formatDateCell_(r[6], tz) !== expDate) return;
    const name = String(r[3]).trim(), v = normalizeVol_(r[4]), location = String(r[7] || '').trim() || '미지정';
    const k = [name, v, location].join('||');
    if (!lots[k]) lots[k] = { name, vol: v, location, perBox: 1, qty: 0 };
    lots[k].qty += Number(r[11]) || 0;
    lots[k].perBox = Math.max(1, Number(r[8]) || DEFAULT_BOX_MAP[v] || 12);
  });
  const live = Object.keys(lots).map(k => lots[k]).filter(l => l.qty > 0);
  if (!live.length) throw new Error('이 날짜로 남은 재고가 없습니다. 새로고침한 뒤 다시 확인해 주세요.');

  const changes = [];
  if (newMfg !== mfgDate) changes.push(`제조일 ${mfgDate || '없음'} → ${newMfg}`);
  if (newExp !== expDate) changes.push(`소비기한 ${expDate || '없음'} → ${newExp}`);
  const memo = [changes.join(', '), reason ? `사유: ${reason}` : '', `수정: ${deviceLabel_(auth) || '관리자'}`].filter(Boolean).join(' · ');
  const nowStr = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
  const baseId = genColdTxId_();
  const rows = [];
  let total = 0;
  live.forEach((l, i) => {
    const boxes = Math.floor(l.qty / l.perBox), pcs = l.qty % l.perBox, id = `${baseId}-D${i + 1}`;
    rows.push([id + '-OUT', nowStr, COLD_DATE_EDIT_TYPE, l.name, l.vol, mfgDate, expDate, l.location, l.perBox, boxes, pcs, -l.qty, '', memo, '']);
    rows.push([id + '-IN', nowStr, COLD_DATE_EDIT_TYPE, l.name, l.vol, newMfg, newExp, l.location, l.perBox, boxes, pcs, l.qty, '', memo, '']);
    total += l.qty;
  });
  appendLedgerRows_(sheet, rows);
  invalidateColdCache_();
  return { qty: total, mfgDate: newMfg, expDate: newExp };
}

/* 취소하면 재고가 어긋나는 경우를 막음: 날짜를 고친 뒤 새 날짜로 출고했거나, 날짜를 고친 LOT의 입고를 지우려는 경우 */
function assertColdDateEditSafe_(sheet, rowNums) {
  const tz = getSheetTz_();
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 12).getValues();
  const keyOf = r => lotKeyOf_(r[3], r[4], formatDateCell_(r[5], tz), formatDateCell_(r[6], tz), String(r[7] || '').trim());
  const typeOf = r => String(r[2] || '').trim();
  const removing = new Set(rowNums.map(n => n - 2));
  removing.forEach(i => {
    const t = typeOf(rows[i]);
    if (!(Number(rows[i][11]) > 0) || (t !== COLD_DATE_EDIT_TYPE && t !== '입고')) return;
    const key = keyOf(rows[i]);
    let left = 0, dated = false;
    rows.forEach((r, j) => {
      if (removing.has(j) || !String(r[3] || '').trim() || keyOf(r) !== key) return;
      left += Number(r[11]) || 0;
      if (typeOf(r) === COLD_DATE_EDIT_TYPE) dated = true;
    });
    if (left >= 0) return;
    if (t === COLD_DATE_EDIT_TYPE) throw new Error('날짜를 고친 뒤에 출고·조정한 기록이 있어 취소할 수 없습니다. 재고카드에서 날짜를 다시 고쳐 주세요.');
    if (dated) throw new Error('이 입고 뒤에 날짜를 고친 기록이 있습니다. 날짜 수정 기록을 먼저 취소해 주세요.');
  });
}

function deleteColdTransaction_(txId, auth) {
  const targetId = String(txId || '').trim();
  if (!targetId) throw new Error('삭제할 기록 ID가 없습니다.');
  const sheet = getOrCreateColdLedgerSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) throw new Error('삭제할 데이터가 없습니다.');

  const wanted = new Set([targetId]);
  const pair = targetId.match(/^(.*)-(OUT|IN)$/);
  if (pair) { wanted.add(pair[1] + '-OUT'); wanted.add(pair[1] + '-IN'); }

  const dated = targetId.match(COLD_DATE_EDIT_ID_RE);   // 날짜 수정은 모든 상태를 한 번에 되돌림

  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  const rowsToDelete = [];
  for (let i = 0; i < ids.length; i++) {
    const id = String(ids[i][0] || '').trim();
    const d = dated && id.match(COLD_DATE_EDIT_ID_RE);
    if (wanted.has(id) || (d && d[1] === dated[1])) rowsToDelete.push(i + 2);
  }
  if (rowsToDelete.length === 0) throw new Error('해당 기록을 찾을 수 없습니다.');
  assertColdDateEditSafe_(sheet, rowsToDelete);

  rowsToDelete.sort((a, b) => b - a).forEach(r => sheet.deleteRow(r));   // 아래 행부터 삭제
  const paper = restorePaperForOutbound_(Array.from(wanted), auth);
  return { deletedId: targetId, deletedCount: rowsToDelete.length, paper: paper };
}

function saveColdCoffeeMaster_(payload) {
  const lock = innerLock_();
  lock.waitLock(10000);
  try {
    const name = String(payload.name || '').trim() || '*기본*';
    const vals = safeRow_([
      name,
      Math.max(1, Number(payload.box500) || 20),
      Math.max(1, Number(payload.box1000) || 12),
      Math.max(1, Number(payload.box2000) || 6),
      Math.max(1, Number(payload.shelfDays) || DEFAULT_SHELF_DAYS),
      String(payload.defaultLocation || '').trim() || 'A-1',
      String(payload.memo || '').trim()
    ].concat(payload.bean === undefined ? [] : [cleanBeanText_(payload.bean, 60)]));   // 예전 앱은 '쓰는 원두' 열을 건드리지 않음
    const sheet = getOrCreateColdCoffeeSheet_();
    const lastRow = sheet.getLastRow();
    if (lastRow >= 2) {
      const names = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      for (let i = 0; i < names.length; i++) {
        if (String(names[i][0] || '').trim().toLowerCase() === name.toLowerCase()) {
          sheet.getRange(i + 2, 1, 1, vals.length).setValues([vals]);
          invalidateColdCache_();
          return { mode: 'updated', name };
        }
      }
    }
    const nextRow = Math.max(lastRow + 1, 2);
    ensureRows_(sheet, nextRow);
    sheet.getRange(nextRow, 1, 1, vals.length).setValues([vals]);
    invalidateColdCache_();
    return { mode: 'created', name };
  } finally { lock.releaseLock(); }
}

function deleteColdCoffeeMaster_(rowIndex, expectedName) {
  const idx = Number(rowIndex) || 0;
  const sheet = getOrCreateColdCoffeeSheet_();
  if (idx < 2 || idx > sheet.getLastRow()) throw new Error('삭제할 행을 찾을 수 없습니다.');
  assertRowName_(sheet, idx, expectedName);
  sheet.deleteRow(idx);
  invalidateColdCache_();
  return { deletedRow: idx };
}

function saveColdCustomerMaster_(payload) {
  const lock = innerLock_();
  lock.waitLock(10000);
  try {
    const name = String(payload.name || '').trim();
    if (!name) throw new Error('거래처명을 입력해 주세요.');
    const memo = String(payload.memo || '').trim();
    const sheet = getOrCreateColdCustomerSheet_();
    const lastRow = sheet.getLastRow();
    if (lastRow >= 2) {
      const data = sheet.getRange(2, 1, lastRow - 1, COLD_CUSTOMER_HEADERS.length).getValues();
      for (let i = 0; i < data.length; i++) {
        if (String(data[i][0] || '').trim().toLowerCase() === name.toLowerCase()) {
          sheet.getRange(i + 2, 4).setValue(safeText_(memo));
          invalidateColdCache_();
          return { mode: 'updated', name };
        }
      }
    }
    const nextRow = Math.max(lastRow + 1, 2);
    ensureRows_(sheet, nextRow);
    sheet.getRange(nextRow, 1, 1, COLD_CUSTOMER_HEADERS.length).setValues([safeRow_([name, 0, '', memo])]);
    invalidateColdCache_();
    return { mode: 'created', name };
  } finally { lock.releaseLock(); }
}

function deleteColdCustomerMaster_(rowIndex, expectedName) {
  const idx = Number(rowIndex) || 0;
  const sheet = getOrCreateColdCustomerSheet_();
  if (idx < 2 || idx > sheet.getLastRow()) throw new Error('삭제할 거래처를 찾을 수 없습니다.');
  assertRowName_(sheet, idx, expectedName);
  sheet.deleteRow(idx);
  invalidateColdCache_();
  return { deletedRow: idx };
}


/* =====================================================================
6. 품질관리 (제품별 Brix · TDS · pH 농도 기록 & HACCP 위생·CIP 점검)
   ===================================================================== */
function getOrCreateQualitySheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(QUALITY_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(QUALITY_SHEET, ss.getSheets().length);
    sheet.getRange(1, 1, 1, QUALITY_HEADERS.length)
      .setValues([QUALITY_HEADERS])
      .setBackground('#4338ca').setFontColor('#ffffff').setFontWeight('bold')
      .setHorizontalAlignment('center').setVerticalAlignment('middle');
    sheet.setRowHeight(1, 32);
    sheet.setFrozenRows(1);
    const widths = [165, 152, 108, 190, 96, 86, 86, 86, 220, 150, 78, 78, 64];
    widths.forEach((w, idx) => sheet.setColumnWidth(idx + 1, w));
    if (sheet.getMaxRows() > 100) sheet.deleteRows(101, sheet.getMaxRows() - 100);
  } else if (sheet.getLastColumn() < QUALITY_HEADERS.length) {
    // 기존 시트에 빠진 헤더(K열 'pH', L열 '용량', M열 '배수')를 자동 확장
    const startCol = Math.max(1, sheet.getLastColumn() + 1);
    if (sheet.getMaxColumns() < QUALITY_HEADERS.length) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), QUALITY_HEADERS.length - sheet.getMaxColumns());
    }
    for (let c = startCol; c <= QUALITY_HEADERS.length; c++) {
      sheet.getRange(1, c)
        .setValue(QUALITY_HEADERS[c - 1])
        .setBackground('#4338ca').setFontColor('#ffffff').setFontWeight('bold')
        .setHorizontalAlignment('center').setVerticalAlignment('middle');
      sheet.setColumnWidth(c, 78);
    }
  }
  return sheet;
}

function getOrCreateHygieneSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(HYGIENE_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(HYGIENE_SHEET, ss.getSheets().length);
    sheet.getRange(1, 1, 1, HYGIENE_HEADERS.length)
      .setValues([HYGIENE_HEADERS])
      .setBackground('#0f766e').setFontColor('#ffffff').setFontWeight('bold')
      .setHorizontalAlignment('center').setVerticalAlignment('middle');
    sheet.setRowHeight(1, 32);
    sheet.setFrozenRows(1);
    const widths = [165, 152, 108, 130, 150, 250, 110, 96, 220];
    widths.forEach((w, idx) => sheet.setColumnWidth(idx + 1, w));
    if (sheet.getMaxRows() > 100) sheet.deleteRows(101, sheet.getMaxRows() - 100);
  }
  return sheet;
}

function genQualityId_() {
  const ts = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMddHHmmss');
  const rnd = Math.floor(Math.random() * 900 + 100);
  return `QC-${ts}-${rnd}`;
}

function genHygieneId_() {
  const ts = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMddHHmmss');
  const rnd = Math.floor(Math.random() * 900 + 100);
  return `HYG-${ts}-${rnd}`;
}

function buildQualityScheduleChips_(scheduleDate) {
  const hit = findRowByDate_(scheduleDate);
  if (!hit.row) return [];
  const list = [];
  EQUIPMENT_DEFS.forEach(def => {
    const parsed = parseSlotCell_(hit.row[def.colIdx]);
    const rawBean = String(parsed.bean || '').trim();
    if (!rawBean || rawBean.toUpperCase() === 'X' || rawBean === '휴무') return;
    const lines = rawBean.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (def.group === 'giga' && lines.length > 1) {
      lines.forEach((ln, idx) => {
        const metaM = ln.replace(/\s*~\d{4}-\d{2}-\d{2}\s*$/, '').match(/\[([^\]]*)\]\s*$/);
        const lineVol = metaM ? String(metaM[1].split('/')[0] || '').trim() : '';
        const clean = ln
          .replace(/\s*~\d{4}-\d{2}-\d{2}\s*$/, '')
          .replace(/\s*\[[^\]]*\]\s*$/, '')
          .trim();
        if (!clean || clean.toUpperCase() === 'X' || clean === '휴무') return;
        list.push({
          sourceKey: `${scheduleDate}|${def.id}__${idx + 1}`,
          date: scheduleDate,
          slotId: `${def.id}__${idx + 1}`,
          equipName: `${def.name}-${idx + 1}`,
          equipShort: `${def.short}-${idx + 1}`,
          group: def.group,
          rawProduct: clean,
          vol: lineVol || String(parsed.vol || '').split('/')[0].trim(),
          ratio: String(parsed.ratio || '').trim() || '4'
        });
      });
    } else {
      list.push({
        sourceKey: `${scheduleDate}|${def.id}`,
        date: scheduleDate,
        slotId: def.id,
        equipName: def.name,
        equipShort: def.short,
        group: def.group,
        rawProduct: rawBean,
        vol: String(parsed.vol || '').trim(),
        ratio: String(parsed.ratio || '').trim() || '4'
      });
    }
  });
  return list;
}

function getQualityState_(forceRefresh, scheduleDateStr) {
  const tz = getSheetTz_();
  const todayStr = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  const targetSchedDate = /^\d{4}-\d{2}-\d{2}$/.test(String(scheduleDateStr || '').trim())
    ? String(scheduleDateStr).trim()
    : todayStr;
  const cache = CacheService.getScriptCache();
  const cacheKey = `${CACHE_KEY_QUALITY}_${targetSchedDate}`;

  if (!forceRefresh) {
    try {
      const hit = cache.get(cacheKey);
      if (hit) return JSON.parse(hit);
    } catch (e) {}
  }

  const updatedAt = Utilities.formatDate(new Date(), 'Asia/Seoul', 'HH:mm:ss');
  const sheet = getOrCreateQualitySheet_();
  const lastRow = sheet.getLastRow();
  const readCols = Math.min(sheet.getMaxColumns(), QUALITY_HEADERS.length);
  const rows = lastRow >= 2
    ? sheet.getRange(2, 1, lastRow - 1, readCols).getValues()
    : [];

  const records = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const id = String(r[0] || '').trim();
    const product = String(r[3] || '').trim();
    if (!id && !product) continue;
    const brixVal = (r[5] === '' || r[5] === null || r[5] === undefined) ? null : Number(r[5]);
    const tdsVal  = (r[6] === '' || r[6] === null || r[6] === undefined) ? null : Number(r[6]);
    const tempVal = (r[7] === '' || r[7] === null || r[7] === undefined) ? null : Number(r[7]);
    const phVal   = (r.length > 10 && r[10] !== '' && r[10] !== null && r[10] !== undefined) ? Number(r[10]) : null;
    records.push({
      id: id,
      measuredAt: formatDateTimeCell_(r[1], tz),
      mfgDate: formatDateCell_(r[2], tz),
      product: product,
      equip: String(r[4] || '').trim(),
      brix: Number.isFinite(brixVal) ? brixVal : null,
      tds: Number.isFinite(tdsVal) ? tdsVal : null,
      temp: Number.isFinite(tempVal) ? tempVal : null,
      ph: Number.isFinite(phVal) ? phVal : null,
      memo: String(r[8] || '').trim(),
      sourceKey: String(r[9] || '').trim(),
      vol: r.length > 11 ? String(r[11] || '').trim() : '',
      ratio: r.length > 12 ? String(r[12] === null || r[12] === undefined ? '' : r[12]).trim() : ''
    });
  }

  const hygSheet = getOrCreateHygieneSheet_();
  const hygLastRow = hygSheet.getLastRow();
  const hygRows = hygLastRow >= 2
    ? hygSheet.getRange(2, 1, hygLastRow - 1, HYGIENE_HEADERS.length).getValues()
    : [];
  const hygieneRecords = [];
  for (let i = 0; i < hygRows.length; i++) {
    const r = hygRows[i];
    const id = String(r[0] || '').trim();
    const item = String(r[5] || '').trim();
    if (!id && !item) continue;
    hygieneRecords.push({
      id: id,
      checkedAt: formatDateTimeCell_(r[1], tz),
      checkDate: formatDateCell_(r[2], tz),
      category: String(r[3] || '').trim(),
      area: String(r[4] || '').trim(),
      item: item,
      result: String(r[6] || '').trim() || '적합',
      inspector: String(r[7] || '').trim(),
      memo: String(r[8] || '').trim()
    });
  }

  const result = {
    ok: true,
    today: todayStr,
    scheduleDate: targetSchedDate,
    updatedAt: updatedAt,
    records: records.slice(-500).reverse(),
    hygieneRecords: hygieneRecords.slice(-500).reverse(),
    todaySchedule: buildQualityScheduleChips_(targetSchedDate)
  };

  putCacheIfSmall_(cache, cacheKey, result, 30);

  return result;
}

function saveQualityRecord_(payload) {
  const lock = innerLock_();
  lock.waitLock(10000);
  try {
    if (!payload) throw new Error('저장할 품질 데이터가 없습니다.');
    const product = String(payload.product || '').trim();
    if (!product) throw new Error('제품명을 선택해 주세요.');

    const brixNum = (payload.brix === '' || payload.brix === null || payload.brix === undefined) ? NaN : Number(payload.brix);
    const tdsNum  = (payload.tds === ''  || payload.tds === null  || payload.tds === undefined)  ? NaN : Number(payload.tds);
    const tempNum = (payload.temp === '' || payload.temp === null || payload.temp === undefined) ? NaN : Number(payload.temp);
    const phNum   = (payload.ph === ''   || payload.ph === null   || payload.ph === undefined)   ? NaN : Number(payload.ph);
    if (!Number.isFinite(brixNum) && !Number.isFinite(tdsNum) && !Number.isFinite(phNum)) {
      throw new Error('TDS, Brix 또는 pH 값을 1개 이상 입력해 주세요.');
    }

    const sheet = getOrCreateQualitySheet_();
    const tz = getSheetTz_();
    const todayStr = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
    const nowStr = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
    const mfgDate = String(payload.mfgDate || '').trim() || todayStr;
    const equip = String(payload.equip || '').trim();
    const memo = String(payload.memo || '').trim();
    const sourceKey = String(payload.sourceKey || '').trim();
    const editId = String(payload.id || '').trim();
    const volCell = String(payload.vol || '').trim().slice(0, 20);
    const ratioRaw = String(payload.ratio === null || payload.ratio === undefined ? '' : payload.ratio).trim();
    const ratioNum = Number(ratioRaw);
    const ratioCell = ratioRaw === '' ? '' : (Number.isFinite(ratioNum) && ratioNum > 0 ? String(Math.round(ratioNum * 100) / 100) : ratioRaw.slice(0, 10));

    const brixCell = Number.isFinite(brixNum) ? Math.round(brixNum * 100) / 100 : '';
    const tdsCell  = Number.isFinite(tdsNum)  ? Math.round(tdsNum * 100) / 100  : '';
    const tempCell = Number.isFinite(tempNum) ? Math.round(tempNum * 10) / 10   : '';
    const phCell   = Number.isFinite(phNum)   ? Math.round(phNum * 100) / 100   : '';

    if (editId) {
      const lastRow = sheet.getLastRow();
      if (lastRow >= 2) {
        const ids = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
        for (let i = ids.length - 1; i >= 0; i--) {
          if (String(ids[i][0] || '').trim() === editId) {
            const origMeasured = formatDateTimeCell_(ids[i][1], tz) || nowStr;
            const rowIdx = i + 2;
            sheet.getRange(rowIdx, 1, 1, 3).setNumberFormat('@');
            sheet.getRange(rowIdx, 10, 1, 1).setNumberFormat('@');
            sheet.getRange(rowIdx, 12, 1, 2).setNumberFormat('@');
            sheet.getRange(rowIdx, 1, 1, QUALITY_HEADERS.length).setValues([safeRow_([
              editId, origMeasured, mfgDate, product, equip,
              brixCell, tdsCell, tempCell, memo, sourceKey, phCell, volCell, ratioCell
            ])]);
            invalidateQualityCache_();
            return { mode: 'updated', id: editId };
          }
        }
      }
    }

    const newId = genQualityId_();
    const nextRow = Math.max(sheet.getLastRow() + 1, 2);
    ensureRows_(sheet, nextRow);
    sheet.getRange(nextRow, 1, 1, 3).setNumberFormat('@');
    sheet.getRange(nextRow, 10, 1, 1).setNumberFormat('@');
    sheet.getRange(nextRow, 12, 1, 2).setNumberFormat('@');
    sheet.getRange(nextRow, 1, 1, QUALITY_HEADERS.length).setValues([safeRow_([
      newId, nowStr, mfgDate, product, equip,
      brixCell, tdsCell, tempCell, memo, sourceKey, phCell, volCell, ratioCell
    ])]);
    invalidateQualityCache_();
    return { mode: 'created', id: newId };
  } finally { lock.releaseLock(); }
}

function deleteQualityRecord_(recordId) {
  const lock = innerLock_();
  lock.waitLock(10000);
  try {
    const targetId = String(recordId || '').trim();
    if (!targetId) throw new Error('삭제할 품질 기록 ID가 없습니다.');
    const sheet = getOrCreateQualitySheet_();
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) throw new Error('삭제할 데이터가 없습니다.');
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = ids.length - 1; i >= 0; i--) {
      if (String(ids[i][0] || '').trim() === targetId) {
        sheet.deleteRow(i + 2);
        invalidateQualityCache_();
        return { deletedId: targetId };
      }
    }
    throw new Error('해당 품질 기록을 찾을 수 없습니다.');
  } finally { lock.releaseLock(); }
}

function saveHygieneRecord_(payload) {
  const lock = innerLock_();
  lock.waitLock(10000);
  try {
    if (!payload) throw new Error('저장할 위생점검 데이터가 없습니다.');
    const item = String(payload.item || '').trim();
    if (!item) throw new Error('세부 점검항목을 입력해 주세요.');

    const sheet = getOrCreateHygieneSheet_();
    const tz = getSheetTz_();
    const todayStr = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
    const nowStr = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
    const checkDate = String(payload.checkDate || '').trim() || todayStr;
    const category = String(payload.category || '').trim() || '작업전 위생점검';
    const area = String(payload.area || '').trim() || '전 구역';
    const result = String(payload.result || '').trim() || '적합';
    const inspector = String(payload.inspector || '').trim();
    const memo = String(payload.memo || '').trim();
    const editId = String(payload.id || '').trim();

    if (editId) {
      const lastRow = sheet.getLastRow();
      if (lastRow >= 2) {
        const ids = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
        for (let i = ids.length - 1; i >= 0; i--) {
          if (String(ids[i][0] || '').trim() === editId) {
            const origChecked = formatDateTimeCell_(ids[i][1], tz) || nowStr;
            const rowIdx = i + 2;
            sheet.getRange(rowIdx, 1, 1, 3).setNumberFormat('@');
            sheet.getRange(rowIdx, 1, 1, HYGIENE_HEADERS.length).setValues([safeRow_([
              editId, origChecked, checkDate, category, area, item, result, inspector, memo
            ])]);
            invalidateQualityCache_();
            return { mode: 'updated', id: editId };
          }
        }
      }
    }

    const newId = genHygieneId_();
    const nextRow = Math.max(sheet.getLastRow() + 1, 2);
    ensureRows_(sheet, nextRow);
    sheet.getRange(nextRow, 1, 1, 3).setNumberFormat('@');
    sheet.getRange(nextRow, 1, 1, HYGIENE_HEADERS.length).setValues([safeRow_([
      newId, nowStr, checkDate, category, area, item, result, inspector, memo
    ])]);
    invalidateQualityCache_();
    return { mode: 'created', id: newId };
  } finally { lock.releaseLock(); }
}

function saveHygieneBatch_(payload) {
  const lock = innerLock_();
  lock.waitLock(10000);
  try {
    const items = (payload && Array.isArray(payload.items)) ? payload.items : [];
    if (items.length === 0) throw new Error('일괄 등록할 위생점검 항목이 없습니다.');

    const sheet = getOrCreateHygieneSheet_();
    const todayStr = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
    const nowStr = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
    const checkDate = String((payload && payload.checkDate) || '').trim() || todayStr;
    const inspector = String((payload && payload.inspector) || '').trim();
    const baseId = genHygieneId_();

    const rowsToAdd = items.map((it, idx) => [
      `${baseId}-${idx + 1}`,
      nowStr,
      checkDate,
      String(it.category || '작업전 위생점검').trim(),
      String(it.area || '전 구역').trim(),
      String(it.item || '').trim(),
      String(it.result || '적합').trim(),
      inspector,
      String(it.memo || '이상 없음').trim()
    ]).filter(r => r[5]);

    if (rowsToAdd.length === 0) throw new Error('유효한 점검 항목이 없습니다.');
    const startRow = Math.max(sheet.getLastRow() + 1, 2);
    ensureRows_(sheet, startRow + rowsToAdd.length - 1);
    sheet.getRange(startRow, 1, rowsToAdd.length, 3).setNumberFormat('@');
    sheet.getRange(startRow, 1, rowsToAdd.length, HYGIENE_HEADERS.length).setValues(rowsToAdd.map(safeRow_));
    invalidateQualityCache_();
    return { count: rowsToAdd.length };
  } finally { lock.releaseLock(); }
}

function deleteHygieneRecord_(recordId) {
  const lock = innerLock_();
  lock.waitLock(10000);
  try {
    const targetId = String(recordId || '').trim();
    if (!targetId) throw new Error('삭제할 위생점검 ID가 없습니다.');
    const sheet = getOrCreateHygieneSheet_();
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) throw new Error('삭제할 데이터가 없습니다.');
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = ids.length - 1; i >= 0; i--) {
      if (String(ids[i][0] || '').trim() === targetId) {
        sheet.deleteRow(i + 2);
        invalidateQualityCache_();
        return { deletedId: targetId };
      }
    }
    throw new Error('해당 위생점검 기록을 찾을 수 없습니다.');
  } finally { lock.releaseLock(); }
}

/* =====================================================================
7. 재고관리 기준 (보틀 · 원두 · 장비) — 모든 기기 공유 (v4.9)
   시트 '재고_기준': 사람이 읽는 요약 열 + 앱이 쓰는 상세(JSON) 열
   ===================================================================== */
const INV_SHEET   = '재고_기준';
const INV_HEADERS = ['항목ID', '구분', '품목명', '현재고', '기준수량', '단위', '비고', '상세(JSON)', '수정일시'];
const INV_TABS    = { bottle: '보틀', bean: '원두', equip: '장비' };
const INV_TAB_BY_LABEL = { '보틀': 'bottle', '원두': 'bean', '장비': 'equip' };
const INV_MAX_ITEMS = 2000;

function getOrCreateInventorySheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(INV_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(INV_SHEET, ss.getSheets().length);
    sheet.getRange(1, 1, 1, INV_HEADERS.length)
      .setValues([INV_HEADERS])
      .setBackground('#7c2d12').setFontColor('#ffffff').setFontWeight('bold')
      .setHorizontalAlignment('center').setVerticalAlignment('middle');
    sheet.setRowHeight(1, 30);
    sheet.setFrozenRows(1);
    [140, 60, 200, 80, 80, 50, 240, 320, 145].forEach((w, i) => sheet.setColumnWidth(i + 1, w));
  }
  return sheet;
}

function normalizeInvTab_(tab) {
  const t = String(tab || '').trim();
  if (INV_TABS[t]) return t;
  if (INV_TAB_BY_LABEL[t]) return INV_TAB_BY_LABEL[t];
  throw new Error('재고 구분이 올바르지 않습니다: ' + t);
}

/* 앱이 보낸 항목을 검사하고 필요한 값만 남김 */
function cleanInvItem_(tab, item) {
  if (!item || typeof item !== 'object') throw new Error('재고 항목 데이터가 없습니다.');
  const id = String(item.id || '').trim();
  if (!id || id.length > 60 || /[\r\n]/.test(id)) throw new Error('재고 항목 ID가 올바르지 않습니다.');
  const name = String(item.name || '').trim();
  if (!name) throw new Error('품목명을 입력해 주세요.');
  const out = {};
  Object.keys(item).forEach(k => {
    if (k.length > 40) return;
    const v = item[k];
    if (typeof v === 'number') out[k] = Number.isFinite(v) ? v : 0;
    else if (typeof v === 'string') out[k] = v.slice(0, 500);
    else if (typeof v === 'boolean') out[k] = v;
  });
  out.id = id;
  out.name = name.slice(0, 120);
  const json = JSON.stringify(out);
  if (json.length > 5000) throw new Error('재고 항목 내용이 너무 깁니다.');
  return out;
}

function invRowOf_(tab, item, nowStr) {
  const isBean = tab === 'bean';
  const stock = isBean ? item.stockKg : item.stockQty;
  const base  = isBean ? item.plannedKg : item.safetyQty;
  const label = isBean ? [item.client, item.name].filter(x => x && x !== '-').join(' · ') : item.name;
  return [
    item.id, INV_TABS[tab], label,
    Number.isFinite(Number(stock)) ? Number(stock) : '',
    Number.isFinite(Number(base)) ? Number(base) : '',
    isBean ? 'kg' : '개',
    String(item.memo || ''),
    JSON.stringify(item),
    nowStr
  ];
}

function readInventoryRows_(sheet) {
  const last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2, 1, last - 1, INV_HEADERS.length).getValues()
    .map((r, i) => ({ rowIndex: i + 2, id: String(r[0] || '').trim(), tabLabel: String(r[1] || '').trim(), json: String(r[7] || ''), updatedAt: r[8] }))
    .filter(r => r.id);
}

function getInventoryState_() {
  const tz = getSheetTz_();
  const sheet = getOrCreateInventorySheet_();
  const items = { bottle: [], bean: [], equip: [] };
  const rows = readInventoryRows_(sheet);
  rows.forEach(r => {
    const tab = INV_TAB_BY_LABEL[r.tabLabel];
    if (!tab) return;
    let obj = null;
    try { obj = JSON.parse(r.json); } catch (e) { obj = null; }
    if (!obj || typeof obj !== 'object') return;
    obj.id = r.id;
    obj.updatedAt = formatDateTimeCell_(r.updatedAt, tz);
    items[tab].push(obj);
  });
  // 시트는 오래된 순서로 쌓이므로 화면에는 새 항목이 위로 오게 뒤집음
  Object.keys(items).forEach(k => items[k].reverse());
  return {
    ok: true,
    initialized: rows.length > 0,
    count: rows.length,
    items: items,
    bean: getBeanState_(false),
    bottle: getBottleState_(false),
    paper: getPaperState_(),
    grinder: getGrinderState_(),
    updatedAt: Utilities.formatDate(new Date(), 'Asia/Seoul', 'HH:mm:ss')
  };
}

function writeInvRow_(sheet, rowIndex, row) {
  ensureRows_(sheet, rowIndex);
  sheet.getRange(rowIndex, 1, 1, 2).setNumberFormat('@');
  sheet.getRange(rowIndex, 8, 1, 2).setNumberFormat('@');
  sheet.getRange(rowIndex, 1, 1, INV_HEADERS.length).setValues([safeRow_(row)]);
}

/* 추가 또는 수정 (같은 ID 가 있으면 그 행을 덮어씀) */
function saveInventoryItem_(tab, item) {
  const t = normalizeInvTab_(tab);
  const clean = cleanInvItem_(t, item);
  const sheet = getOrCreateInventorySheet_();
  const rows = readInventoryRows_(sheet);
  const nowStr = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
  const hit = rows.find(r => r.id === clean.id);
  if (!hit && rows.length >= INV_MAX_ITEMS) throw new Error('재고 기준 항목이 너무 많습니다 (최대 ' + INV_MAX_ITEMS + '건).');
  const rowIndex = hit ? hit.rowIndex : Math.max(sheet.getLastRow() + 1, 2);
  writeInvRow_(sheet, rowIndex, invRowOf_(t, clean, nowStr));
  return { mode: hit ? 'updated' : 'created', id: clean.id };
}

function deleteInventoryItem_(id) {
  const target = String(id || '').trim();
  if (!target) throw new Error('삭제할 항목 ID가 없습니다.');
  const sheet = getOrCreateInventorySheet_();
  const rows = readInventoryRows_(sheet).filter(r => r.id === target);
  if (rows.length === 0) return { deleted: 0, id: target };       // 이미 지워짐 (다시 눌러도 안전)
  rows.sort((a, b) => b.rowIndex - a.rowIndex).forEach(r => sheet.deleteRow(r.rowIndex));
  return { deleted: rows.length, id: target };
}

/* 한 구분(보틀/원두/장비) 전체를 주어진 목록으로 바꿈 (샘플 복원용). items 는 화면 순서(새 항목 먼저) */
function replaceInventoryTab_(tab, items) {
  const t = normalizeInvTab_(tab);
  const list = (Array.isArray(items) ? items : []).map(it => cleanInvItem_(t, it));
  const sheet = getOrCreateInventorySheet_();
  readInventoryRows_(sheet)
    .filter(r => INV_TAB_BY_LABEL[r.tabLabel] === t)
    .sort((a, b) => b.rowIndex - a.rowIndex)
    .forEach(r => sheet.deleteRow(r.rowIndex));
  appendInventoryItems_(sheet, list.map(it => ({ tab: t, item: it })));
  return { tab: t, count: list.length };
}

/* 여러 항목 추가 (기기에만 있던 기준을 서버로 옮길 때). 이미 있는 ID 는 건너뜀.
   onlyIfEmpty 가 true 면 시트가 비어 있을 때만 넣음 (처음 쓰는 기기 여러 대가 동시에 열어도 한 번만) */
function importInventory_(payload) {
  const entries = (payload && Array.isArray(payload.entries)) ? payload.entries : [];
  const sheet = getOrCreateInventorySheet_();
  const rows = readInventoryRows_(sheet);
  if (payload && payload.onlyIfEmpty && rows.length > 0) return { added: 0, skipped: entries.length, reason: 'not-empty' };
  const existing = new Set(rows.map(r => r.id));
  const toAdd = [];
  entries.forEach(en => {
    const t = normalizeInvTab_(en && en.tab);
    const clean = cleanInvItem_(t, en && en.item);
    if (existing.has(clean.id)) return;
    existing.add(clean.id);
    toAdd.push({ tab: t, item: clean });
  });
  if (rows.length + toAdd.length > INV_MAX_ITEMS) throw new Error('재고 기준 항목이 너무 많습니다 (최대 ' + INV_MAX_ITEMS + '건).');
  appendInventoryItems_(sheet, toAdd);
  return { added: toAdd.length, skipped: entries.length - toAdd.length };
}

/* 화면 순서(새 항목 먼저)로 받은 목록을 시트에는 오래된 순서로 추가 */
function appendInventoryItems_(sheet, entries) {
  if (!entries.length) return;
  const nowStr = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
  const rows = entries.slice().reverse().map(en => safeRow_(invRowOf_(en.tab, en.item, nowStr)));
  const start = Math.max(sheet.getLastRow() + 1, 2);
  ensureRows_(sheet, start + rows.length - 1);
  sheet.getRange(start, 1, rows.length, 2).setNumberFormat('@');
  sheet.getRange(start, 8, rows.length, 2).setNumberFormat('@');
  sheet.getRange(start, 1, rows.length, INV_HEADERS.length).setValues(rows);
}


/* =====================================================================
8. 원두 재고 장부 (v4.12.0) — 입고·사용·사용취소·실사조정·기초재고
   시트 '원두_입출고': 한 줄 = 한 번의 변동. 줄은 지우지 않고 반대 줄로 되돌림.
   - 입고/기초재고 줄의 기록ID 가 곧 묶음ID (로스팅일로 구분되는 입고 묶음)
   - 사용: 일반창고 원두 투입 완료 때 로스팅일이 빠른 묶음부터 차감
           (재고가 모자라면 묶음ID 없는 '부족분' 줄로 남겨 현재고가 마이너스로 보이게 함)
   - 사용취소: 투입 완료를 풀면 그 투입으로 뺀 묶음에 그대로 되돌림
   ===================================================================== */
const BEAN_SHEET = '원두_입출고';
const BEAN_HEADERS = ['기록ID', '일시', '구분', '제품', '묶음ID', '로스팅일', '입고일', '변동(kg)', '의뢰처', '보관위치', '내용', '기록기기', '연동키'];
const BEAN_KINDS = ['입고', '기초재고', '사용', '사용취소', '실사조정'];
const BEAN_PLAN_DAYS = 7;
const BEAN_HISTORY_MAX = 300;
const CACHE_KEY_BEAN = 'BHAVEN_BEAN_STATE_V1';

function invalidateBeanCache_() {
  try { CacheService.getScriptCache().remove(CACHE_KEY_BEAN); } catch (e) {}
}

function getOrCreateBeanSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(BEAN_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(BEAN_SHEET, ss.getSheets().length);
    sheet.getRange(1, 1, 1, BEAN_HEADERS.length)
      .setValues([BEAN_HEADERS])
      .setBackground('#78350f').setFontColor('#ffffff').setFontWeight('bold')
      .setHorizontalAlignment('center').setVerticalAlignment('middle');
    sheet.setRowHeight(1, 30);
    sheet.setFrozenRows(1);
    [150, 140, 70, 170, 150, 90, 90, 80, 110, 110, 240, 110, 200].forEach((w, i) => sheet.setColumnWidth(i + 1, w));
  }
  return sheet;
}

/* 제품명 비교용 키: '[500ml] ' 접두사·용량 꼬리 제거, 띄어쓰기 무시, 소문자 */
function beanProductKey_(name) {
  let s = String(name || '').trim();
  s = s.replace(/^\[(?:500ml|1L|2L|캔|기타보틀|공통)\]\s*/i, '').trim();
  s = s.replace(/\s*(?:500ml|1000ml|2000ml|1l|2l|기타보틀(?:\([^)]*\))?|캔)$/i, '').trim();
  return s.replace(/\s+/g, '').toLowerCase();
}

function beanDisplayName_(name) {
  let s = String(name || '').trim();
  s = s.replace(/^\[(?:500ml|1L|2L|캔|기타보틀|공통)\]\s*/i, '').trim();
  const stripped = s.replace(/\s*(?:500ml|1000ml|2000ml|1l|2l|기타보틀(?:\([^)]*\))?|캔)$/i, '').trim();
  return stripped || s;
}

/* 여러 종 칸의 원두 줄 끝 '[500ml/240개]' → '500ml' (용량이 없으면 '') */
function beanLineVol_(line) {
  const m = String(line || '').replace(/\s*~\d{4}-\d{2}-\d{2}\s*$/, '').match(/\[([^\]]*)\]\s*$/);
  const v = m ? m[1].split('/')[0].trim() : '';
  return /^[\d,]+\s*개?$/.test(v) ? '' : v;
}

/* 스케줄 칸의 원두 줄 '제품명 25kg' → { name, kg, vol } (앱의 splitBeanAndKg 와 같은 규칙, vol 은 그 줄에 따로 적힌 용량) */
function parseBeanLine_(line) {
  const vol = beanLineVol_(line);
  const s = String(line || '').trim()
    .replace(/\s*~\d{4}-\d{2}-\d{2}\s*$/, '')
    .replace(/\s*\[[^\]]*\]\s*$/, '')
    .trim();
  if (!s || s.toUpperCase() === 'X' || s === '휴무') return null;
  const wm = s.match(/(\d+(?:\.\d+)?)\s*(kg|키로|킬로|g)(?=\s|$|[,/)\]])/i);
  if (!wm) return { name: s, kg: 0, vol: vol };
  const num = parseFloat(wm[1]);
  const kg = wm[2].toLowerCase() === 'g' ? num / 1000 : num;
  const name = s.replace(wm[0], ' ').replace(/\s+/g, ' ').replace(/^[-/:\s]+|[-/:\s]+$/g, '').trim();
  return { name: name || s, kg: Number.isFinite(kg) && kg > 0 ? roundKg_(kg) : 0, vol: vol };
}

function roundKg_(v) { return Math.round((Number(v) || 0) * 1000) / 1000; }

function cleanBeanText_(v, max) {
  return String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, max || 200);
}

function genBeanId_(prefix) {
  return (prefix || 'BN') + '-' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().slice(0, 6);
}

/* v4.14.0 제품 → 쓰는 원두 연결 (냉장_커피마스터 '쓰는 원두' 열)
   같은 제품이라도 주입용기(500ml·1L…)마다 다른 원두를 쓸 수 있음. 비우면 제품 이름 = 원두 이름 */
const BEAN_CT_LIST_ = ['500ml', '1L', '2L', '캔', '기타보틀', '공통'];
function beanCtOf_(raw, memo) {
  const m = String(raw || '').match(/^\[(500ml|1L|2L|캔|기타보틀|공통)\]/i);
  if (m) return BEAN_CT_LIST_.find(x => x.toLowerCase() === m[1].toLowerCase());
  const mm = String(memo || '').match(/\[용기:([^\]]+)\]/);
  if (mm && BEAN_CT_LIST_.indexOf(mm[1].trim()) >= 0) return mm[1].trim();
  const t = String(raw || '').match(/\s(500ml|1000ml|2000ml|1l|2l|캔)$/i);
  if (t) return beanVolKey_(t[1]);
  return '공통';
}
/* 스케줄 용량 칸 → 주입용기 (만든 기타보틀 종류 이름 등 나머지는 기타보틀) */
function beanVolKey_(vol) {
  const v = String(vol || '').toLowerCase().replace(/\s+/g, '');
  if (!v) return '';
  if (v === '500ml' || v === '500') return '500ml';
  if (v === '1l' || v === '1000ml' || v === '1000') return '1L';
  if (v === '2l' || v === '2000ml' || v === '2000') return '2L';
  if (v.indexOf('캔') >= 0 || v === 'can') return '캔';
  return '기타보틀';
}
function readBeanLinks_() {
  const sheet = getOrCreateColdCoffeeSheet_();
  const last = sheet.getLastRow();
  const byPkey = {};   // 제품키 → { 용기: 원두 이름 }
  const beans = [];
  const seen = {};
  if (last >= 2) {
    sheet.getRange(2, 1, last - 1, COLD_COFFEE_HEADERS.length).getValues().forEach(r => {
      const raw = String(r[0] || '').trim();
      if (!raw || raw === '*기본*') return;
      const pkey = beanProductKey_(raw);
      if (!pkey) return;
      const bean = cleanBeanText_(r[7], 60) || beanDisplayName_(raw);
      const ct = beanCtOf_(raw, r[6]);
      if (!byPkey[pkey]) byPkey[pkey] = {};
      if (!byPkey[pkey][ct]) byPkey[pkey][ct] = bean;
      const bk = beanProductKey_(bean);
      if (bk && !seen[bk]) { seen[bk] = true; beans.push(bean); }
    });
  }
  return { byPkey: byPkey, beans: beans.sort((a, b) => a.localeCompare(b, 'ko')) };
}
/* 스케줄 원두 줄 이름 + 그 칸 용량 → 쓰는 원두 이름 */
function resolveBeanName_(lineName, vol, links) {
  const pkey = beanProductKey_(lineName);
  const m = links && links.byPkey[pkey];
  if (!m) return beanDisplayName_(lineName);
  const pre = String(lineName || '').match(/^\[(500ml|1L|2L|캔|기타보틀|공통)\]/i);
  const ct = beanVolKey_(vol) || (pre ? beanCtOf_(lineName, '') : '');
  if (ct && m[ct]) return m[ct];
  if (m['공통']) return m['공통'];
  const all = Object.keys(m).map(k => m[k]);
  const uniq = all.filter((b, i) => all.findIndex(x => beanProductKey_(x) === beanProductKey_(b)) === i);
  return uniq.length === 1 ? uniq[0] : beanDisplayName_(lineName);
}

/* 원두 목록 (입고 등록에서 고르는 이름): 제품마다 연결한 원두, 겹치면 하나만 */
function registeredBeanProducts_() {
  return readBeanLinks_().beans;
}

/* 장부 한 줄(시트 값) → 객체 */
function beanLedgerRow_(r, tz) {
  return {
    id: String(r[0] || '').trim(),
    at: formatDateTimeCell_(r[1], tz) || String(r[1] || ''),
    kind: String(r[2] || '').trim(),
    product: String(r[3] || '').trim(),
    lotId: String(r[4] || '').trim(),
    roastDate: formatDateCell_(r[5], tz) || String(r[5] || '').trim(),
    inDate: formatDateCell_(r[6], tz) || String(r[6] || '').trim(),
    kg: roundKg_(r[7]),
    client: String(r[8] || '').trim(),
    storage: String(r[9] || '').trim(),
    memo: String(r[10] || '').trim(),
    device: String(r[11] || '').trim(),
    link: String(r[12] || '').trim()
  };
}
function readBeanLedger_(sheet) {
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const tz = getSheetTz_();
  return sheet.getRange(2, 1, last - 1, BEAN_HEADERS.length).getValues()
    .map(r => beanLedgerRow_(r, tz))
    .filter(r => r.id && BEAN_KINDS.indexOf(r.kind) >= 0);
}

function appendBeanRows_(sheet, rows) {
  if (!rows.length) return;
  const start = Math.max(sheet.getLastRow() + 1, 2);
  ensureRows_(sheet, start + rows.length - 1);
  sheet.getRange(start, 1, rows.length, 2).setNumberFormat('@');
  sheet.getRange(start, 5, rows.length, 3).setNumberFormat('@');
  sheet.getRange(start, 13, rows.length, 1).setNumberFormat('@');
  sheet.getRange(start, 1, rows.length, BEAN_HEADERS.length).setValues(rows.map(safeRow_));
}

function beanRow_(o) {
  return [
    o.id, o.at, o.kind, o.product, o.lotId || '', o.roastDate || '', o.inDate || '',
    roundKg_(o.kg), o.client || '', o.storage || '', o.memo || '', o.device || '', o.link || ''
  ];
}

/* 장부 → 묶음별 남은 양, 제품별 부족분 */
function buildBeanLots_(ledger) {
  const lots = {};
  const shortByKey = {};
  const shortNames = {};
  ledger.forEach(r => {
    if (r.kind === '입고' || r.kind === '기초재고') {
      lots[r.id] = {
        id: r.id, product: r.product, key: beanProductKey_(r.product), kind: r.kind,
        roastDate: r.roastDate, inDate: r.inDate, client: r.client, storage: r.storage,
        memo: r.memo, inKg: r.kg, leftKg: r.kg, at: r.at
      };
    }
  });
  ledger.forEach(r => {
    if (r.kind === '입고' || r.kind === '기초재고') return;
    if (r.lotId && lots[r.lotId]) lots[r.lotId].leftKg = roundKg_(lots[r.lotId].leftKg + r.kg);
    else {
      const k = beanProductKey_(r.product);
      shortByKey[k] = roundKg_((shortByKey[k] || 0) + r.kg);
      shortNames[k] = r.product;
    }
  });
  return { lots: lots, shortByKey: shortByKey, shortNames: shortNames };
}

/* 사용 순서: 로스팅일 빠른 묶음 → 입고일 → 먼저 기록된 묶음 */
function beanLotOrder_(a, b) {
  const ra = a.roastDate || '9999-99-99', rb = b.roastDate || '9999-99-99';
  if (ra !== rb) return ra < rb ? -1 : 1;
  const ia = a.inDate || '9999-99-99', ib = b.inDate || '9999-99-99';
  if (ia !== ib) return ia < ib ? -1 : 1;
  return a.at < b.at ? -1 : (a.at > b.at ? 1 : 0);
}

/* 오늘부터 7일 동안 스케줄에 잡힌 원두량 (제품 키별 합계) */
function beanPlannedByKey_(todayStr, links) {
  const out = {};
  links = links || readBeanLinks_();
  const tz = getSheetTz_();
  const endStr = shiftDateStr_(todayStr, BEAN_PLAN_DAYS - 1);
  const months = {};
  for (let i = 0; i < BEAN_PLAN_DAYS; i++) {
    const ym = parseYearMonth_(shiftDateStr_(todayStr, i));
    months[ym.year + '-' + ym.month] = ym;
  }
  Object.keys(months).forEach(k => {
    const ym = months[k];
    const sheet = findSheetForRead_(ym.year, ym.month);
    if (!sheet || sheet.getLastRow() < 2) return;
    const readCols = Math.min(sheet.getMaxColumns(), Math.max(sheet.getLastColumn(), SHEET_HEADERS.length));
    sheet.getRange(2, 1, sheet.getLastRow() - 1, readCols).getValues().forEach(row => {
      const d = formatDateCell_(row[0], tz);
      if (!d || d < todayStr || d > endStr) return;
      const whDone = parseCsvList_(row[COL.WH_DONE - 1]);   // 이미 투입 완료한 원두는 재고에서 빠졌으므로 소요량에서 제외
      EQUIPMENT_DEFS.forEach(def => {
        if (whDone.indexOf('bean_' + def.short) >= 0) return;
        const slot = parseSlotCell_(row[def.colIdx]);
        String(slot.bean || '').split(/\r?\n/).forEach(line => {
          const p = parseBeanLine_(line);
          if (!p || !p.kg) return;
          const bn = resolveBeanName_(p.name, p.vol || slot.vol, links);
          const key = beanProductKey_(bn);
          if (!out[key]) out[key] = { name: bn, kg: 0 };
          out[key].kg = roundKg_(out[key].kg + p.kg);
        });
      });
    });
  });
  return out;
}

function getBeanState_(forceRefresh) {
  const cache = CacheService.getScriptCache();
  if (!forceRefresh) {
    try { const hit = cache.get(CACHE_KEY_BEAN); if (hit) return JSON.parse(hit); } catch (e) {}
  }
  const todayStr = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  const ledger = readBeanLedger_(getOrCreateBeanSheet_());
  const built = buildBeanLots_(ledger);
  const links = readBeanLinks_();
  const planned = beanPlannedByKey_(todayStr, links);
  const registered = links.beans;

  const prodMap = {};
  const ensure = (name) => {
    const key = beanProductKey_(name);
    if (!key) return null;
    if (!prodMap[key]) prodMap[key] = { key: key, product: beanDisplayName_(name), registered: false, stockKg: 0, shortKg: 0, plannedKg: 0, lots: [], client: '', storage: '' };
    return prodMap[key];
  };
  registered.forEach(n => { const p = ensure(n); if (p) { p.registered = true; p.product = n; } });
  Object.keys(built.lots).map(id => built.lots[id]).sort(beanLotOrder_).forEach(l => {
    const p = ensure(l.product);
    if (!p) return;
    if (l.leftKg > 0.0005) {
      p.lots.push({ id: l.id, roastDate: l.roastDate, inDate: l.inDate, inKg: l.inKg, leftKg: l.leftKg, client: l.client, storage: l.storage, kind: l.kind });
      p.stockKg = roundKg_(p.stockKg + l.leftKg);
    }
    if (l.client) p.client = l.client;
    if (l.storage) p.storage = l.storage;
  });
  Object.keys(built.shortByKey).forEach(k => {
    const v = built.shortByKey[k];
    if (Math.abs(v) < 0.0005) return;
    const p = prodMap[k] || ensure(built.shortNames[k] || k);
    if (!p) return;
    p.shortKg = roundKg_(p.shortKg + v);
    p.stockKg = roundKg_(p.stockKg + v);
  });
  Object.keys(planned).forEach(k => {
    const p = prodMap[k] || ensure(planned[k].name);
    if (p) p.plannedKg = planned[k].kg;
  });

  const products = Object.keys(prodMap).map(k => prodMap[k])
    .filter(p => p.registered || p.lots.length || p.shortKg || p.plannedKg)
    .sort((a, b) => a.product.localeCompare(b.product, 'ko'));
  const history = ledger.slice(-BEAN_HISTORY_MAX).reverse().map(r => {
    const lot = r.lotId ? built.lots[r.lotId] : null;
    return {
      id: r.id, at: r.at, kind: r.kind, product: r.product, kg: r.kg,
      roastDate: r.roastDate || (lot ? lot.roastDate : ''), memo: r.memo, device: r.device,
      client: r.client, storage: r.storage, shortage: !r.lotId && (r.kind === '사용' || r.kind === '사용취소')
    };
  });
  const state = {
    ok: true,
    started: ledger.length > 0,
    opened: ledger.some(isLegacyBeanRow_),
    planDays: BEAN_PLAN_DAYS,
    today: todayStr,
    registered: registered,
    products: products,
    history: history,
    historyTotal: ledger.length,
    updatedAt: Utilities.formatDate(new Date(), 'Asia/Seoul', 'HH:mm:ss')
  };
  putCacheIfSmall_(cache, CACHE_KEY_BEAN, state, 300);
  return state;
}

function deviceLabel_(auth) {
  if (!auth) return '';
  if (auth.deviceName) return cleanBeanText_(auth.deviceName, 40);
  return auth.legacy ? '공용 토큰' : '';
}

function requireRegisteredProduct_(name) {
  const disp = beanDisplayName_(cleanBeanText_(name, 120));
  const key = beanProductKey_(disp);
  if (!key) throw new Error('제품을 골라 주세요.');
  const hit = registeredBeanProducts_().find(n => beanProductKey_(n) === key);
  if (!hit) throw new Error('등록된 원두만 고를 수 있습니다: ' + disp + ' (제품 · 거래처 기준 관리에 먼저 등록)');
  return hit;
}

function cleanOptDate_(v, label) {
  const s = String(v || '').trim();
  if (!s) return '';
  assertValidDateStr_(s, label);
  return s;
}

/* 원두 입고 (입고 1번 = 묶음 1개) */
function saveBeanInbound_(payload, auth) {
  const p = payload || {};
  const product = requireRegisteredProduct_(p.product);
  const kg = roundKg_(p.kg);
  if (!(kg > 0) || kg > 100000) throw new Error('입고량(kg)을 올바르게 입력해 주세요.');
  const inDate = cleanOptDate_(p.inDate, '입고일') || Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  const roastDate = cleanOptDate_(p.roastDate, '로스팅일');
  const isOpening = p.kind === '기초재고';   // 처음 재고를 맞출 때: 실사한 현재 무게를 기초 재고 묶음으로
  const memo = cleanBeanText_(p.memo, 200) || (isOpening ? '실사로 맞춘 기초 재고' : '');
  const id = genBeanId_(isOpening ? 'BOP' : 'BIN');
  const sheet = getOrCreateBeanSheet_();
  const ledger = isOpening ? readBeanLedger_(sheet) : [];
  if (isOpening && !p.force && ledger.some(r => r.kind === '기초재고' && r.product === product)) {
    throw new Error('이미 기초 재고가 있습니다. 실사 조정을 쓰세요. (' + product + ')');
  }
  const at = nowStr_();
  const rows = [];
  if (isOpening) {
    /* v4.24.1 기초재고 = 지금 센 실제 무게 → 그 전에 재고 없이 쓴 부족분은 0으로 (남은 다른 묶음이 있으면 그대로 두고 실사 조정에서 맞춤) */
    const built = buildBeanLots_(ledger), key = beanProductKey_(product), short = built.shortByKey[key] || 0;
    const hasOther = Object.keys(built.lots).some(k => built.lots[k].key === key && built.lots[k].leftKg > 0.0005);
    if (Math.abs(short) >= 0.0005 && !hasOther) rows.push(beanRow_({
      id: genBeanId_('BAD'), at: at, kind: '실사조정', product: product, lotId: '',
      kg: roundKg_(-short), memo: `부족분 ${short}kg 정리 · 기초재고 입력`, device: deviceLabel_(auth)
    }));
  }
  rows.push(beanRow_({
    id: id, at: at, kind: isOpening ? '기초재고' : '입고', product: product, lotId: id, roastDate: roastDate, inDate: inDate, kg: kg,
    client: cleanBeanText_(p.client, 60), storage: cleanBeanText_(p.storage, 60), memo: memo, device: deviceLabel_(auth)
  }));
  appendBeanRows_(sheet, rows);
  invalidateBeanCache_();
  return { id: id, product: product, kg: kg, kind: isOpening ? '기초재고' : '입고' };
}

/* 실사 조정: 묶음별 실제 kg 를 받아 차이만큼 기록 (사유 필수) */
function saveBeanAdjust_(payload, auth) {
  const p = payload || {};
  const reason = cleanBeanText_(p.reason, 200);
  if (!reason) throw new Error('실사 조정 사유를 입력해 주세요.');
  const counts = Array.isArray(p.lots) ? p.lots : [];
  if (!counts.length) throw new Error('조정할 묶음이 없습니다.');
  const sheet = getOrCreateBeanSheet_();
  const built = buildBeanLots_(readBeanLedger_(sheet));
  const at = nowStr_();
  const dev = deviceLabel_(auth);
  const rows = [];
  const counted = {};
  const products = {};
  counts.forEach(c => {
    const lot = built.lots[String(c && c.lotId || '').trim()];
    if (!lot) throw new Error('묶음을 찾을 수 없습니다. 새로고침 후 다시 시도해 주세요.');
    const actual = roundKg_(c.actualKg);
    if (!(actual >= 0) || actual > 100000) throw new Error('실제 kg 을 올바르게 입력해 주세요.');
    counted[lot.id] = true;
    products[lot.key] = lot.product;
    const diff = roundKg_(actual - lot.leftKg);
    if (Math.abs(diff) < 0.0005) return;
    rows.push(beanRow_({
      id: genBeanId_('BAD'), at: at, kind: '실사조정', product: lot.product, lotId: lot.id, roastDate: lot.roastDate, inDate: lot.inDate,
      kg: diff, memo: `실사 ${lot.leftKg}kg → ${actual}kg · 사유: ${reason}`, device: dev
    }));
  });
  /* v4.20.1 남은 묶음을 모두 세었으면 그 합이 실제 재고 → 묶음 없이 남은 부족분(재고보다 많이 쓴 양)도 0으로 */
  Object.keys(products).forEach(k => {
    const short = built.shortByKey[k] || 0;
    if (Math.abs(short) < 0.0005) return;
    const missed = Object.keys(built.lots).some(id => built.lots[id].key === k && built.lots[id].leftKg > 0.0005 && !counted[id]);
    if (missed) return;
    rows.push(beanRow_({
      id: genBeanId_('BAD'), at: at, kind: '실사조정', product: products[k], lotId: '',
      kg: roundKg_(-short), memo: `부족분 ${short}kg 정리 · 사유: ${reason}`, device: dev
    }));
  });
  appendBeanRows_(sheet, rows);
  invalidateBeanCache_();
  return { adjusted: rows.length };
}

/* v4.16.0 제품 기준에 없는 원두 이름 → 등록된 원두 이름으로 (그 이름의 장부 줄 전부: 입고 · 사용 · 조정)
   - 묶음 · 사용 기록은 그대로, 원두 이름 칸만 바꿈 → 남은 묶음이 새 이름 재고에 합쳐짐
   - 등록된 이름에서 다른 이름으로는 바꾸지 않음 (제품 기준 관리에서 고침) */
function renameBeanProduct_(payload, auth) {
  const p = payload || {};
  const fromKey = beanProductKey_(beanDisplayName_(cleanBeanText_(p.from, 120)));
  if (!fromKey) throw new Error('바꿀 원두를 골라 주세요.');
  const to = requireRegisteredProduct_(p.to);
  if (beanProductKey_(to) === fromKey) throw new Error('같은 이름입니다.');
  if (registeredBeanProducts_().some(n => beanProductKey_(n) === fromKey)) throw new Error('제품 기준에 등록된 이름은 여기서 바꾸지 않습니다. 제품 기준 관리에서 고쳐 주세요.');
  const sheet = getOrCreateBeanSheet_();
  const last = sheet.getLastRow();
  if (last < 2) throw new Error('바꿀 기록이 없습니다.');
  const vals = sheet.getRange(2, 1, last - 1, BEAN_HEADERS.length).getValues();
  const dev = deviceLabel_(auth);
  let n = 0, oldName = '';
  vals.forEach((r, i) => {
    const name = String(r[3] || '').trim();
    if (!String(r[0] || '').trim() || beanProductKey_(name) !== fromKey) return;
    oldName = oldName || name;
    const memo = String(r[10] || '').trim();
    sheet.getRange(i + 2, 4).setValue(to);
    sheet.getRange(i + 2, 11).setValue(cleanBeanText_((memo ? memo + ' · ' : '') + `이름 변경: ${name} → ${to} (${dev})`, 300));
    n++;
  });
  if (!n) throw new Error('바꿀 기록이 없습니다. 새로고침 후 다시 시도해 주세요.');
  invalidateBeanCache_();
  return { renamed: n, from: oldName, to: to };
}

/* 예전 재고 옮기기로 만든 줄 (입고 칸에서 직접 넣은 기초 재고와 구분) */
function isLegacyBeanRow_(r) {
  return r.kind === '기초재고' && (r.link === 'LEGACY' || r.memo.indexOf('기존 재고에서 옮김') === 0);
}

/* 기존 '재고_기준' 원두 숫자를 기초 재고 묶음으로 한 번 옮김 */
function importBeanLegacy_(payload, auth) {
  const entries = (payload && Array.isArray(payload.entries)) ? payload.entries : [];
  const sheet = getOrCreateBeanSheet_();
  const ledger = readBeanLedger_(sheet);
  if (ledger.some(isLegacyBeanRow_)) throw new Error('기존 원두 재고는 이미 옮겼습니다.');
  const at = nowStr_();
  const dev = deviceLabel_(auth);
  const rows = [];
  entries.forEach(en => {
    const kg = roundKg_(en && en.kg);
    if (!(kg > 0)) return;
    const product = requireRegisteredProduct_(en.product);
    const id = genBeanId_('BOP');
    rows.push(beanRow_({
      id: id, at: at, kind: '기초재고', product: product, lotId: id,
      roastDate: cleanOptDate_(en.roastDate, '로스팅일'), inDate: cleanOptDate_(en.inDate, '입고일'), kg: kg,
      client: cleanBeanText_(en.client, 60), storage: cleanBeanText_(en.storage, 60),
      memo: '기존 재고에서 옮김' + (en.oldName ? ' (' + cleanBeanText_(en.oldName, 80) + ')' : ''), device: dev, link: 'LEGACY'
    }));
  });
  if (!rows.length) throw new Error('옮길 원두 재고가 없습니다.');
  appendBeanRows_(sheet, rows);
  invalidateBeanCache_();
  return { imported: rows.length };
}

/* 일반창고 원두 투입 완료/취소 → 재고 차감/복구. itemKey = 'bean_<장비 short>'
   v4.24.0 items = [{itemKey, done}] 여러 건을 장부 한 번 읽기 · 한 번 쓰기로 처리. 결과는 items 와 같은 순서 (원두가 아니면 null) */
function applyBeanWarehouseUsage_(extractDate, items, auth) {
  const defOf = it => {
    const key = String((it && it.itemKey) || '');
    if (key.indexOf('bean_') !== 0 || typeof it.done !== 'boolean') return null;
    return EQUIPMENT_DEFS.find(d => d.short === key.slice(5)) || null;
  };
  if (!items.some(defOf)) return items.map(() => null);
  const sheet = getOrCreateBeanSheet_();
  const ledger = readBeanLedger_(sheet);
  const tz = getSheetTz_();
  const anyDone = items.some(it => defOf(it) && it.done);
  const ctx = { ledger: ledger, row: anyDone ? findRowByDate_(extractDate).row : null, links: anyDone ? readBeanLinks_() : null };
  const newRows = [];
  const out = items.map(it => {
    const def = defOf(it);
    if (!def) return null;
    const r = beanUsageOf_(ctx, extractDate, def, it.done, auth);
    r.rows.forEach(row => { newRows.push(row); ledger.push(beanLedgerRow_(row, tz)); });   // 다음 건이 이번 차감까지 보고 묶음을 고름
    return r.result;
  });
  if (!newRows.length) return out;
  appendBeanRows_(sheet, newRows);
  invalidateBeanCache_();
  const st = getBeanState_(true);
  out.forEach(res => ((res && res.changes) || []).forEach(c => {
    const p = st.products.find(x => x.key === beanProductKey_(c.product));
    c.leftKg = p ? p.stockKg : 0;
    c.plannedKg = p ? p.plannedKg : 0;
  }));
  return out;
}

/* 한 건의 차감/복구 줄 만들기 (시트에는 쓰지 않음) → { rows, result } */
function beanUsageOf_(ctx, extractDate, def, done, auth) {
  const link = 'WH|' + extractDate + '|bean_' + def.short;
  const ledger = ctx.ledger;
  const mine = ledger.filter(r => r.link === link);
  const net = roundKg_(mine.reduce((s, r) => s + r.kg, 0));
  const at = nowStr_();
  const dev = deviceLabel_(auth);
  const eqLabel = def.name;
  const rows = [];
  const changes = [];
  const warnings = [];

  if (done) {
    if (net < -0.0005) return { rows: [], result: { already: true, changes: [], warnings: [] } };   // 이미 차감됨 (같은 요청이 두 번 와도 한 번만)
    const slot = ctx.row ? parseSlotCell_(ctx.row[def.colIdx]) : { bean: '', vol: '' };
    const lines = String(slot.bean || '').split(/\r?\n/).map(parseBeanLine_).filter(Boolean);
    if (!lines.length) return { rows: [], result: { changes: [], warnings: [] } };
    const built = buildBeanLots_(ledger);
    lines.forEach(ln => {
      if (!ln.kg) { warnings.push(`${ln.name}: 스케줄에 원두량(kg)이 없어 재고에서 빼지 않았습니다.`); return; }
      const product = resolveBeanName_(ln.name, ln.vol || slot.vol, ctx.links);   // 제품+용량 → 쓰는 원두
      const pkey = beanProductKey_(product);
      const lots = Object.keys(built.lots).map(id => built.lots[id])
        .filter(l => l.key === pkey && l.leftKg > 0.0005).sort(beanLotOrder_);
      let need = ln.kg;
      const used = [];
      lots.forEach(l => {
        if (need <= 0.0005) return;
        const take = roundKg_(Math.min(need, l.leftKg));
        l.leftKg = roundKg_(l.leftKg - take);
        need = roundKg_(need - take);
        used.push({ roastDate: l.roastDate, kg: take });
        rows.push(beanRow_({ id: genBeanId_('BUS'), at: at, kind: '사용', product: l.product, lotId: l.id, roastDate: l.roastDate, inDate: l.inDate, kg: -take, memo: `일반창고 투입 완료 · ${eqLabel} · ${extractDate}`, device: dev, link: link }));
      });
      if (need > 0.0005) {
        rows.push(beanRow_({ id: genBeanId_('BUS'), at: at, kind: '사용', product: product, lotId: '', kg: -need, memo: `일반창고 투입 완료 · ${eqLabel} · ${extractDate} · 재고 부족분`, device: dev, link: link }));
        warnings.push(`${product}: 재고가 ${need}kg 모자랍니다. 입고 등록 또는 실사 조정이 필요합니다.`);
      }
      changes.push({ product: product, kg: -ln.kg, lots: used, shortKg: need > 0.0005 ? need : 0 });
    });
  } else {
    if (!(net < -0.0005)) return { rows: [], result: { changes: [], warnings: [] } };   // 되돌릴 것 없음
    const byLot = {};
    mine.forEach(r => {
      const k = r.lotId + '||' + r.product;
      if (!byLot[k]) byLot[k] = { lotId: r.lotId, product: r.product, roastDate: r.roastDate, inDate: r.inDate, kg: 0 };
      byLot[k].kg = roundKg_(byLot[k].kg + r.kg);
    });
    const byProduct = {};
    Object.keys(byLot).map(k => byLot[k]).filter(b => b.kg < -0.0005).forEach(b => {
      rows.push(beanRow_({ id: genBeanId_('BUN'), at: at, kind: '사용취소', product: b.product, lotId: b.lotId, roastDate: b.roastDate, inDate: b.inDate, kg: -b.kg, memo: `투입 완료 취소 · ${eqLabel} · ${extractDate}`, device: dev, link: link }));
      const pk = beanProductKey_(b.product);
      if (!byProduct[pk]) byProduct[pk] = { product: b.product, kg: 0, lots: [] };
      byProduct[pk].kg = roundKg_(byProduct[pk].kg - b.kg);
      if (b.lotId) byProduct[pk].lots.push({ roastDate: b.roastDate, kg: -b.kg });
    });
    Object.keys(byProduct).forEach(k => changes.push(byProduct[k]));
  }
  return { rows: rows, result: { changes: changes, warnings: warnings } };
}

/* 일반창고 화면용: 그날 투입 키별 사용 내역 + 제품별 현재고 */
function beanWarehouseInfo_(extractDate) {
  try {
    const st = getBeanState_(false);
    const stock = {};
    st.products.forEach(p => {
      stock[p.key] = { product: p.product, stockKg: p.stockKg, plannedKg: p.plannedKg, nextRoast: p.lots.length ? p.lots[0].roastDate : '' };
    });
    const used = {};
    const prefix = 'WH|' + extractDate + '|';
    readBeanLedger_(getOrCreateBeanSheet_()).forEach(r => {
      if (r.link.indexOf(prefix) !== 0) return;
      const k = r.link.slice(prefix.length);
      if (!used[k]) used[k] = {};
      const lk = (r.lotId || '-') + '||' + r.product;
      if (!used[k][lk]) used[k][lk] = { product: r.product, roastDate: r.roastDate, kg: 0 };
      used[k][lk].kg = roundKg_(used[k][lk].kg + r.kg);
    });
    const usedList = {};
    Object.keys(used).forEach(k => {
      const arr = Object.keys(used[k]).map(x => used[k][x]).filter(x => x.kg < -0.0005);
      if (arr.length) usedList[k] = arr;
    });
    /* 그날 칸별 원두 줄 → 쓰는 원두 (일반창고 카드를 원두별로 묶을 때 씀) */
    const slotBean = {};
    const hit = findRowByDate_(extractDate);
    if (hit.row) {
      const links = readBeanLinks_();
      EQUIPMENT_DEFS.forEach(def => {
        const slot = parseSlotCell_(hit.row[def.colIdx]);
        String(slot.bean || '').split(/\r?\n/).forEach(line => {
          const p = parseBeanLine_(line);
          if (!p || !p.name) return;
          const k = 'bean_' + def.short;
          if (!slotBean[k]) slotBean[k] = {};
          const bn = resolveBeanName_(p.name, p.vol || slot.vol, links);
          const nk = p.name.replace(/\s+/g, '').toLowerCase();
          slotBean[k][nk] = bn;
          if (p.vol) slotBean[k][nk + '|' + p.vol.replace(/\s+/g, '').toLowerCase()] = bn;   // 한 칸에 같은 제품이 용량만 달리 있을 때
        });
      });
    }
    return { started: st.started, stock: stock, used: usedList, slotBean: slotBean };
  } catch (e) {
    return null;
  }
}


/* =====================================================================
9. 보틀·캡 재고 장부 (v4.13.0) — 보틀마다 쓰는 캡 지정, 기타보틀·캡 종류 만들기
   시트 '보틀_기준': 품목 목록 (기본 500ml·1L·2L 보틀 + 캡, 만든 기타보틀·캡). 박스당 입수·안전재고·공급처·쓰는 캡·상태
   시트 '보틀_입출고': 한 줄 = 한 번의 변동 (개 단위). 줄은 지우지 않고 반대 줄로 되돌림
   - 일반창고 보틀 투입 완료 → 그 보틀 N개 + 그 보틀이 쓰는 캡 N개 차감, 취소 시 복구
   - 스케줄 메모의 기타보틀 표시: [기타보틀:이름|개수|품목키] 여러 개 (예전 [기타보틀:이름|개수], [기타보틀:개수]도 읽음)
   ===================================================================== */
const BOTTLE_SET_SHEET = '보틀_기준';
const BOTTLE_SET_HEADERS = ['품목키', '구분', '품목명', '쓰는 캡', '박스당 입수', '안전재고', '공급처', '상태', '수정일시', '용량(ml)'];
const BOTTLE_SHEET = '보틀_입출고';
const BOTTLE_HEADERS = ['기록ID', '일시', '구분', '품목키', '품목명', '변동(개)', '박스', '낱개', '공급처', '사유', '내용', '기록기기', '연동키'];
const BOTTLE_KINDS = ['입고', '기초재고', '사용', '사용취소', '불량', '실사조정'];
/* 기본 품목: 보틀 3개는 이름 고정(지우거나 숨길 수 없음), 캡 2개는 이름 바꾸기·숨기기 가능 */
const BOTTLE_DEFAULTS = [
  { key: 'b500',    type: 'bottle', name: '500ml 보틀',       perBox: 126,  cap: 'cShared', fixed: true, ml: 500 },
  { key: 'b1000',   type: 'bottle', name: '1L 보틀',          perBox: 115,  cap: 'cShared', fixed: true, ml: 1000 },
  { key: 'b2000',   type: 'bottle', name: '2L 보틀',          perBox: 64,   cap: 'c2000',   fixed: true, ml: 2000 },
  { key: 'cShared', type: 'cap',    name: '500ml·1L 공용 캡', perBox: 1000, cap: '' },
  { key: 'c2000',   type: 'cap',    name: '2L 캡',            perBox: 1000, cap: '' }
];
const BOTTLE_FIXED_KEYS = ['b500', 'b1000', 'b2000'];
const BOTTLE_DEFECT_REASONS = ['찌그러짐·파손', '오염·이물', '기타'];
const BOTTLE_PLAN_DAYS = 7;
const BOTTLE_HISTORY_MAX = 300;
const CACHE_KEY_BOTTLE = 'BHAVEN_BOTTLE_STATE_V2';

function invalidateBottleCache_() {
  try { CacheService.getScriptCache().remove(CACHE_KEY_BOTTLE); } catch (e) {}
}
function makeSheet_(name, headers, widths, color) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name, ss.getSheets().length);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers])
      .setBackground(color).setFontColor('#ffffff').setFontWeight('bold')
      .setHorizontalAlignment('center').setVerticalAlignment('middle');
    sheet.setRowHeight(1, 30);
    sheet.setFrozenRows(1);
    widths.forEach((w, i) => sheet.setColumnWidth(i + 1, w));
  }
  return sheet;
}
function getOrCreateBottleSetSheet_() {
  const sheet = makeSheet_(BOTTLE_SET_SHEET, BOTTLE_SET_HEADERS, [90, 60, 150, 90, 90, 90, 150, 60, 145, 80], '#0e7490');
  /* 용량(ml) 열이 없던 시트에는 제목만 채움 */
  if (String(sheet.getRange(1, BOTTLE_SET_HEADERS.length).getValue() || '') !== BOTTLE_SET_HEADERS[BOTTLE_SET_HEADERS.length - 1]) {
    sheet.getRange(1, BOTTLE_SET_HEADERS.length).setValue(BOTTLE_SET_HEADERS[BOTTLE_SET_HEADERS.length - 1])
      .setBackground('#0e7490').setFontColor('#ffffff').setFontWeight('bold').setHorizontalAlignment('center');
  }
  return sheet;
}
function getOrCreateBottleSheet_() { return makeSheet_(BOTTLE_SHEET, BOTTLE_HEADERS, [150, 140, 70, 90, 140, 80, 60, 60, 120, 110, 240, 110, 160], '#0e7490'); }

function normBottleName_(s) { return String(s || '').replace(/\s+/g, '').toLowerCase(); }
function cleanBottleName_(s) { return cleanBeanText_(String(s || '').replace(/[\[\]|,]/g, ' ').replace(/\s+/g, ' '), 40); }

/* 품목 목록 = 기본값 + 시트 (시트 줄이 있으면 그 값으로) */
function readBottleCatalog_() {
  const sheet = getOrCreateBottleSetSheet_();
  const byKey = {}, order = [];
  BOTTLE_DEFAULTS.forEach(d => {
    byKey[d.key] = { key: d.key, type: d.type, name: d.name, cap: d.cap, perBox: d.perBox, safety: 0, supplier: '', hidden: false, fixed: Boolean(d.fixed), ml: d.ml || 0, rowIndex: 0 };
    order.push(d.key);
  });
  const last = sheet.getLastRow();
  if (last >= 2) {
    sheet.getRange(2, 1, last - 1, BOTTLE_SET_HEADERS.length).getValues().forEach((r, i) => {
      const k = String(r[0] || '').trim();
      if (!/^[A-Za-z0-9_]+$/.test(k)) return;
      let it = byKey[k];
      if (!it) {
        const type = String(r[1] || '').trim() === '캡' ? 'cap' : 'bottle';
        it = byKey[k] = { key: k, type: type, name: '', cap: '', perBox: 1, safety: 0, supplier: '', hidden: false, fixed: false, ml: 0, rowIndex: 0 };
        order.push(k);
      }
      if (!it.fixed && String(r[2] || '').trim()) it.name = String(r[2]).trim();
      if (it.type === 'bottle') it.cap = String(r[3] || '').trim();
      it.perBox = Math.max(1, Math.round(Number(r[4]) || 0) || it.perBox);
      it.safety = Math.max(0, Math.round(Number(r[5]) || 0));
      it.supplier = String(r[6] || '').trim();
      it.hidden = !it.fixed && String(r[7] || '').trim() === '숨김';
      if (!it.fixed && it.type === 'bottle') it.ml = Math.max(0, Math.round(Number(r[9]) || 0));
      it.rowIndex = i + 2;
    });
  }
  const list = order.map(k => byKey[k]).filter(it => it.name);
  list.forEach(it => { if (it.type === 'bottle' && it.cap && !(byKey[it.cap] && byKey[it.cap].type === 'cap')) it.cap = ''; });
  /* 보틀(기본 → 기타) 다음 캡 */
  return list.filter(it => it.type === 'bottle').concat(list.filter(it => it.type === 'cap'));
}
function bottleItemOf_(key, cat) {
  const it = (cat || readBottleCatalog_()).find(x => x.key === String(key || '').trim());
  if (!it) throw new Error('보틀 품목이 올바르지 않습니다: ' + key);
  return it;
}
function writeBottleRow_(it) {
  const sheet = getOrCreateBottleSetSheet_();
  const rowIndex = it.rowIndex || Math.max(sheet.getLastRow() + 1, 2);
  ensureRows_(sheet, rowIndex);
  sheet.getRange(rowIndex, 1, 1, 4).setNumberFormat('@');
  sheet.getRange(rowIndex, 7, 1, 3).setNumberFormat('@');
  sheet.getRange(rowIndex, 1, 1, BOTTLE_SET_HEADERS.length).setValues([safeRow_([
    it.key, it.type === 'cap' ? '캡' : '보틀', it.name, it.type === 'bottle' ? (it.cap || '') : '', it.perBox, it.safety, it.supplier || '', it.hidden ? '숨김' : '사용', nowStr_(),
    it.type === 'bottle' ? (it.ml || '') : ''
  ])]);
  it.rowIndex = rowIndex;
}
/* 이름·쓰는 캡·입수·안전재고·공급처·숨김 확인 후 next 반환 */
function checkBottleItem_(cat, cur, patch) {
  const next = Object.assign({}, cur);
  if (patch.name !== undefined && !cur.fixed) next.name = cleanBottleName_(patch.name);
  if (!next.name) throw new Error('이름을 입력해 주세요.');
  if (cat.some(x => x.key !== cur.key && x.type === cur.type && normBottleName_(x.name) === normBottleName_(next.name))) {
    throw new Error('같은 이름의 ' + (cur.type === 'cap' ? '캡' : '보틀') + '이 이미 있습니다: ' + next.name);
  }
  if (patch.perBox !== undefined && patch.perBox !== '') next.perBox = Math.round(Number(patch.perBox));
  if (patch.safety !== undefined && patch.safety !== '') next.safety = Math.round(Number(patch.safety));
  if (patch.supplier !== undefined) next.supplier = cleanBeanText_(patch.supplier, 60);
  if (!(next.perBox >= 1) || next.perBox > 100000) throw new Error('박스당 입수를 1 이상으로 입력해 주세요.');
  if (!(next.safety >= 0) || next.safety > 10000000) throw new Error('안전재고를 0 이상으로 입력해 주세요.');
  if (cur.type === 'bottle' && !cur.fixed && patch.ml !== undefined && patch.ml !== '') {
    next.ml = Math.round(Number(patch.ml));
    if (!(next.ml >= 1) || next.ml > 20000) throw new Error('용량(ml)을 1 이상으로 입력해 주세요.');
  }
  if (cur.type === 'bottle' && !cur.fixed && !(next.ml >= 1)) throw new Error('기타보틀은 용량(ml)을 입력해 주세요.');
  if (cur.type === 'bottle' && patch.cap !== undefined) {
    const c = String(patch.cap || '').trim();
    if (c && !cat.some(x => x.key === c && x.type === 'cap')) throw new Error('쓰는 캡을 다시 골라 주세요.');
    next.cap = c;
  }
  if (patch.hidden !== undefined) {
    const h = Boolean(patch.hidden);
    if (h && cur.fixed) throw new Error('기본 보틀은 숨길 수 없습니다.');
    if (h && cur.type === 'cap') {
      const users = cat.filter(x => x.type === 'bottle' && !x.hidden && x.cap === cur.key);
      if (users.length) throw new Error('이 캡을 쓰는 보틀이 있어 숨길 수 없습니다: ' + users.map(x => x.name).join(', '));
    }
    next.hidden = h;
  }
  if (next.type === 'bottle' && next.cap) {
    const capIt = cat.find(x => x.key === next.cap);
    if (capIt && capIt.hidden && !next.hidden) throw new Error('숨긴 캡은 고를 수 없습니다: ' + capIt.name);
  }
  return next;
}
function writeBottleSetting_(key, patch, cat) {
  cat = cat || readBottleCatalog_();
  const cur = bottleItemOf_(key, cat);
  const next = checkBottleItem_(cat, cur, patch || {});
  writeBottleRow_(next);
  return next;
}
function createBottleItem_(payload) {
  const p = payload || {};
  const type = p.type === 'cap' ? 'cap' : 'bottle';
  const cat = readBottleCatalog_();
  const key = (type === 'cap' ? 'cx' : 'bx') + Utilities.getUuid().replace(/[^A-Za-z0-9]/g, '').slice(0, 6);
  const blank = { key: key, type: type, name: '', cap: '', perBox: 1, safety: 0, supplier: '', hidden: false, fixed: false, ml: 0, rowIndex: 0 };
  const next = checkBottleItem_(cat, blank, { name: p.name, perBox: p.perBox === undefined || p.perBox === '' ? (type === 'cap' ? 1000 : 1) : p.perBox, safety: p.safety, supplier: p.supplier, cap: type === 'bottle' ? (p.cap || '') : undefined, ml: type === 'bottle' ? p.ml : undefined });
  writeBottleRow_(next);
  invalidateBottleCache_();
  return { key: next.key, name: next.name, type: next.type };
}

/* 장부 한 줄(시트 값) → 객체 */
function bottleLedgerRow_(r, tz) {
  return {
    id: String(r[0] || '').trim(),
    at: formatDateTimeCell_(r[1], tz) || String(r[1] || ''),
    kind: String(r[2] || '').trim(),
    key: String(r[3] || '').trim(),
    name: String(r[4] || '').trim(),
    qty: Math.round(Number(r[5]) || 0),
    boxes: Number(r[6]) || 0,
    loose: Number(r[7]) || 0,
    supplier: String(r[8] || '').trim(),
    reason: String(r[9] || '').trim(),
    memo: String(r[10] || '').trim(),
    device: String(r[11] || '').trim(),
    link: String(r[12] || '').trim()
  };
}
function readBottleLedger_(sheet) {
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const tz = getSheetTz_();
  return sheet.getRange(2, 1, last - 1, BOTTLE_HEADERS.length).getValues()
    .map(r => bottleLedgerRow_(r, tz))
    .filter(r => r.id && r.key && BOTTLE_KINDS.indexOf(r.kind) >= 0);
}
function appendBottleRows_(sheet, rows) {
  if (!rows.length) return;
  const start = Math.max(sheet.getLastRow() + 1, 2);
  ensureRows_(sheet, start + rows.length - 1);
  sheet.getRange(start, 1, rows.length, 2).setNumberFormat('@');
  sheet.getRange(start, 13, rows.length, 1).setNumberFormat('@');
  sheet.getRange(start, 1, rows.length, BOTTLE_HEADERS.length).setValues(rows.map(safeRow_));
}
function bottleRow_(o, cat) {
  const it = bottleItemOf_(o.key, cat);
  return [o.id, o.at, o.kind, it.key, it.name, Math.round(o.qty), o.boxes || '', o.loose || '', o.supplier || '', o.reason || '', o.memo || '', o.device || '', o.link || ''];
}
function isLegacyBottleRow_(r) { return r.kind === '기초재고' && r.link === 'LEGACY'; }

/* 스케줄 메모의 기타보틀 표시들 → [{wkey, name, qty, key}]
   wkey = 일반창고 완료 체크 키: 품목키가 있으면 품목키, 없으면 bEtc, bEtc2, ... (예전 기록과 같은 키) */
function parseEtcBottleTags_(memo) {
  const out = [];
  const re = /\[기타보틀:([^\]]*)\]/g;
  let m, unk = 0;
  while ((m = re.exec(String(memo || '')))) {
    const parts = m[1].split('|');
    let name = '', qty = 0, key = '';
    if (parts.length === 1) qty = Number(parts[0]) || 0;
    else { name = parts[0].trim(); qty = Number(parts[1]) || 0; key = String(parts[2] || '').trim(); }
    if (!/^bx[A-Za-z0-9_]+$/.test(key)) key = '';
    qty = Math.max(0, Math.round(qty));
    let wkey = key;
    if (!wkey) { unk++; wkey = unk === 1 ? 'bEtc' : 'bEtc' + unk; }
    const ex = out.find(x => x.wkey === wkey);
    if (ex) ex.qty += qty; else out.push({ wkey: wkey, name: name, qty: qty, key: key });
  }
  return out;
}
/* 기타보틀 줄 → 품목 (품목키 우선, 없으면 이름이 같은 기타보틀) */
function resolveEtcBottle_(line, cat) {
  if (line.key) { const it = cat.find(x => x.key === line.key && x.type === 'bottle'); if (it) return it; }
  const n = normBottleName_(line.name);
  if (!n) return null;
  return cat.find(x => x.type === 'bottle' && !x.fixed && normBottleName_(x.name) === n) || null;
}
/* 그날 스케줄 줄의 보틀 지시: [{wkey, key(보틀 품목키 또는 ''), name, qty}] */
function bottleLinesOfRow_(row, cat) {
  const lines = [];
  [['b500', 17], ['b1000', 18], ['b2000', 19]].forEach(p => {
    const q = Math.max(0, Math.round(Number(row && row[p[1]]) || 0));
    if (q > 0) lines.push({ wkey: p[0], key: p[0], name: bottleItemOf_(p[0], cat).name, qty: q });
  });
  parseEtcBottleTags_(row && row[20]).forEach(l => {
    if (!(l.qty > 0)) return;
    const it = resolveEtcBottle_(l, cat);
    lines.push({ wkey: l.wkey, key: it ? it.key : '', name: it ? it.name : (l.name || '기타보틀'), qty: l.qty });
  });
  return lines;
}

/* 오늘부터 7일 스케줄의 보틀별 지시 합계 (이미 투입 완료한 줄은 제외) */
function bottlePlannedByKey_(todayStr, cat) {
  const out = {};
  const tz = getSheetTz_();
  const endStr = shiftDateStr_(todayStr, BOTTLE_PLAN_DAYS - 1);
  const months = {};
  for (let i = 0; i < BOTTLE_PLAN_DAYS; i++) {
    const ym = parseYearMonth_(shiftDateStr_(todayStr, i));
    months[ym.year + '-' + ym.month] = ym;
  }
  Object.keys(months).forEach(k => {
    const ym = months[k];
    const sheet = findSheetForRead_(ym.year, ym.month);
    if (!sheet || sheet.getLastRow() < 2) return;
    const readCols = Math.min(sheet.getMaxColumns(), Math.max(sheet.getLastColumn(), SHEET_HEADERS.length));
    sheet.getRange(2, 1, sheet.getLastRow() - 1, readCols).getValues().forEach(row => {
      const d = formatDateCell_(row[0], tz);
      if (!d || d < todayStr || d > endStr) return;
      const done = parseCsvList_(row[COL.WH_DONE - 1]);
      bottleLinesOfRow_(row, cat).forEach(l => {
        if (!l.key || done.indexOf(l.wkey) >= 0) return;
        out[l.key] = (out[l.key] || 0) + l.qty;
      });
    });
  });
  return out;
}

function getBottleState_(forceRefresh) {
  const cache = CacheService.getScriptCache();
  if (!forceRefresh) {
    try { const hit = cache.get(CACHE_KEY_BOTTLE); if (hit) return JSON.parse(hit); } catch (e) {}
  }
  const todayStr = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  const monthStr = todayStr.slice(0, 7);
  const cat = readBottleCatalog_();
  const ledger = readBottleLedger_(getOrCreateBottleSheet_()).filter(r => cat.some(it => it.key === r.key));
  const planned = bottlePlannedByKey_(todayStr, cat);
  const stock = {}, badMonth = {}, usedMonth = {};
  cat.forEach(it => { stock[it.key] = 0; badMonth[it.key] = 0; usedMonth[it.key] = 0; });
  ledger.forEach(r => {
    stock[r.key] += r.qty;
    if (r.at.slice(0, 7) !== monthStr) return;
    if (r.kind === '불량') badMonth[r.key] += -r.qty;
    if (r.kind === '사용' || r.kind === '사용취소') usedMonth[r.key] += -r.qty;
  });
  const capPlan = {};
  cat.forEach(it => { if (it.type === 'bottle' && it.cap) capPlan[it.cap] = (capPlan[it.cap] || 0) + (planned[it.key] || 0); });
  const items = cat.map(it => {
    const capIt = it.type === 'bottle' && it.cap ? cat.find(x => x.key === it.cap) : null;
    return {
      key: it.key, type: it.type, name: it.name, fixed: it.fixed, hidden: it.hidden, ml: it.type === 'bottle' ? it.ml : 0,
      cap: it.type === 'bottle' ? it.cap : '', capName: capIt ? capIt.name : '',
      usedBy: it.type === 'cap' ? cat.filter(x => x.type === 'bottle' && !x.hidden && x.cap === it.key).map(x => x.name) : [],
      perBox: it.perBox, safety: it.safety, supplier: it.supplier,
      stock: stock[it.key], planned: it.type === 'cap' ? (capPlan[it.key] || 0) : (planned[it.key] || 0),
      badMonth: badMonth[it.key], usedMonth: Math.max(0, usedMonth[it.key])
    };
  });
  const badTotal = items.reduce((s, x) => s + x.badMonth, 0);
  const usedTotal = items.reduce((s, x) => s + x.usedMonth, 0);
  const state = {
    ok: true,
    started: ledger.length > 0,
    opened: ledger.some(isLegacyBottleRow_),
    planDays: BOTTLE_PLAN_DAYS,
    month: monthStr,
    reasons: BOTTLE_DEFECT_REASONS,
    items: items,
    badMonth: badTotal,
    badRate: (badTotal + usedTotal) > 0 ? Math.round(badTotal / (badTotal + usedTotal) * 1000) / 10 : 0,
    history: ledger.slice(-BOTTLE_HISTORY_MAX).reverse().map(r => ({
      id: r.id, at: r.at, kind: r.kind, key: r.key, name: r.name, qty: r.qty, boxes: r.boxes, loose: r.loose,
      supplier: r.supplier, reason: r.reason, memo: r.memo, device: r.device
    })),
    historyTotal: ledger.length,
    updatedAt: Utilities.formatDate(new Date(), 'Asia/Seoul', 'HH:mm:ss')
  };
  putCacheIfSmall_(cache, CACHE_KEY_BOTTLE, state, 300);
  return state;
}

/* 스케줄 편집 화면용: 고를 수 있는 기타보틀 종류 (숨긴 것 제외) */
function getBottleCatalogPublic_() {
  const cat = readBottleCatalog_();
  return {
    ok: true,
    etc: cat.filter(it => it.type === 'bottle' && !it.fixed && !it.hidden).map(it => ({ key: it.key, name: it.name, perBox: it.perBox, ml: it.ml }))
  };
}

function bottleCount_(it, p) {
  const boxes = Math.max(0, Math.round(Number(p.boxes) || 0));
  const loose = Math.max(0, Math.round(Number(p.loose) || 0));
  const qty = boxes * it.perBox + loose;
  if (!(qty > 0) || qty > 10000000) throw new Error('수량(박스 · 낱개)을 입력해 주세요.');
  return { boxes: boxes, loose: loose, qty: qty };
}

/* 입고 · 기초재고 · 불량 (kind) */
function saveBottleEntry_(payload, auth) {
  const p = payload || {};
  const kind = ['입고', '기초재고', '불량'].indexOf(p.kind) >= 0 ? p.kind : '입고';
  const cat = readBottleCatalog_();
  const it = bottleItemOf_(p.key, cat);
  const c = bottleCount_(it, p);
  const reason = kind === '불량' ? cleanBeanText_(p.reason, 30) : '';
  if (kind === '불량' && !reason) throw new Error('불량 사유를 골라 주세요.');
  const date = cleanOptDate_(p.date, kind === '입고' ? '입고일' : '날짜');
  const memoParts = [];
  if (date && kind !== '불량') memoParts.push((kind === '입고' ? '입고일 ' : '실사일 ') + date);
  if (c.boxes) memoParts.push(`${c.boxes}박스 × ${it.perBox}개${c.loose ? ' + ' + c.loose + '개' : ''}`);
  if (kind === '기초재고') memoParts.push('실사로 맞춘 기초 재고');
  if (p.where) memoParts.push(cleanBeanText_(p.where, 40));
  const memo = cleanBeanText_(p.memo, 200);
  if (memo) memoParts.push(memo);
  const sheet = getOrCreateBottleSheet_();
  if (kind === '기초재고' && !p.force && readBottleLedger_(sheet).some(r => r.kind === '기초재고' && r.key === it.key)) {
    throw new Error('이미 기초 재고가 있습니다. 실사 조정을 쓰세요. (' + it.name + ')');
  }
  appendBottleRows_(sheet, [bottleRow_({
    id: genBeanId_(kind === '불량' ? 'BTD' : (kind === '기초재고' ? 'BTO' : 'BTI')), at: nowStr_(), kind: kind, key: it.key,
    qty: kind === '불량' ? -c.qty : c.qty, boxes: c.boxes, loose: c.loose,
    supplier: kind === '입고' ? cleanBeanText_(p.supplier, 60) : '', reason: reason, memo: memoParts.join(' · '), device: deviceLabel_(auth)
  }, cat)]);
  if (kind === '입고' && p.supplier && !it.supplier) writeBottleSetting_(it.key, { supplier: p.supplier }, cat);
  invalidateBottleCache_();
  return { key: it.key, name: it.name, kind: kind, qty: c.qty };
}

function saveBottleAdjust_(payload, auth) {
  const p = payload || {};
  const cat = readBottleCatalog_();
  const it = bottleItemOf_(p.key, cat);
  const reason = cleanBeanText_(p.reason, 200);
  if (!reason) throw new Error('실사 조정 사유를 입력해 주세요.');
  const actual = Math.round(Number(p.actual));
  if (!(actual >= 0) || actual > 10000000) throw new Error('실제 개수를 0 이상으로 입력해 주세요.');
  const sheet = getOrCreateBottleSheet_();
  const cur = readBottleLedger_(sheet).filter(r => r.key === it.key).reduce((s, r) => s + r.qty, 0);
  const diff = actual - cur;
  if (diff === 0) return { adjusted: 0 };
  appendBottleRows_(sheet, [bottleRow_({ id: genBeanId_('BTA'), at: nowStr_(), kind: '실사조정', key: it.key, qty: diff, memo: `실사 ${cur}개 → ${actual}개 · 사유: ${reason}`, device: deviceLabel_(auth) }, cat)]);
  invalidateBottleCache_();
  return { adjusted: 1, diff: diff };
}

function saveBottleSetting_(payload) {
  const p = payload || {};
  const next = writeBottleSetting_(p.key, { name: p.name, perBox: p.perBox, safety: p.safety, supplier: p.supplier, cap: p.cap, hidden: p.hidden, ml: p.ml });
  invalidateBottleCache_();
  return { key: next.key, name: next.name, hidden: next.hidden };
}

/* 예전 '재고_기준' 보틀 숫자를 기초 재고로 한 번 옮김 (입수·안전재고도 함께) */
function importBottleLegacy_(payload, auth) {
  const entries = (payload && Array.isArray(payload.entries)) ? payload.entries : [];
  const sheet = getOrCreateBottleSheet_();
  if (readBottleLedger_(sheet).some(isLegacyBottleRow_)) throw new Error('기존 보틀 재고는 이미 옮겼습니다.');
  const at = nowStr_(), dev = deviceLabel_(auth);
  const rows = [];
  let cat = readBottleCatalog_();
  entries.forEach(en => {
    const it = bottleItemOf_(en && en.key, cat);
    const qty = Math.round(Number(en.qty) || 0);
    const patch = {};
    if (Number(en.perBox) >= 1) patch.perBox = en.perBox;
    if (Number(en.safety) >= 0 && en.safety !== '' && en.safety !== undefined) patch.safety = en.safety;
    if (en.supplier && en.supplier !== '-') patch.supplier = en.supplier;
    if (Object.keys(patch).length) { writeBottleSetting_(it.key, patch, cat); cat = readBottleCatalog_(); }
    if (qty > 0) rows.push(bottleRow_({ id: genBeanId_('BTO'), at: at, kind: '기초재고', key: it.key, qty: qty, memo: '기존 재고에서 옮김' + (en.oldName ? ' (' + cleanBeanText_(en.oldName, 80) + ')' : ''), device: dev, link: 'LEGACY' }, cat));
  });
  if (!rows.length) throw new Error('옮길 보틀 재고가 없습니다.');
  appendBottleRows_(sheet, rows);
  invalidateBottleCache_();
  return { imported: rows.length };
}

/* 일반창고 보틀 투입 완료/취소 → 그 보틀 N개 + 쓰는 캡 N개 차감/복구 */
function isBottleWhKey_(k) { return /^(b500|b1000|b2000|bEtc\d*|bx[A-Za-z0-9_]+)$/.test(String(k || '')); }
/* v4.24.0 items = [{itemKey, done}] 여러 건을 한 번에. 결과는 items 와 같은 순서 (보틀이 아니면 null) */
function applyBottleWarehouseUsage_(extractDate, items, auth) {
  const isTarget = it => Boolean(it) && isBottleWhKey_(it.itemKey) && typeof it.done === 'boolean';
  if (!items.some(isTarget)) return items.map(() => null);
  const sheet = getOrCreateBottleSheet_();
  const cat = readBottleCatalog_();
  const ledger = readBottleLedger_(sheet);
  const tz = getSheetTz_();
  const row = items.some(it => isTarget(it) && it.done) ? findRowByDate_(extractDate).row : null;
  const ctx = { ledger: ledger, cat: cat, lines: row ? bottleLinesOfRow_(row, cat) : [] };
  const newRows = [];
  const out = items.map(it => {
    if (!isTarget(it)) return null;
    const r = bottleUsageOf_(ctx, extractDate, String(it.itemKey), it.done, auth);
    r.rows.forEach(x => { newRows.push(x); ledger.push(bottleLedgerRow_(x, tz)); });
    return r.result;
  });
  if (!newRows.length) return out;
  appendBottleRows_(sheet, newRows);
  invalidateBottleCache_();
  const st = getBottleState_(true);
  out.forEach(res => ((res && res.changes) || []).forEach(c => {
    const it = st.items.find(x => x.key === c.key);
    c.name = it.name; c.left = it.stock; c.safety = it.safety; c.type = it.type;
  }));
  return out;
}

/* 한 건의 차감/복구 줄 만들기 (시트에는 쓰지 않음) → { rows, result } */
function bottleUsageOf_(ctx, extractDate, wkey, done, auth) {
  const link = 'WHB|' + extractDate + '|' + wkey;
  const cat = ctx.cat;
  const mine = ctx.ledger.filter(r => r.link === link);
  const netBy = {};
  mine.forEach(r => { netBy[r.key] = (netBy[r.key] || 0) + r.qty; });
  const anyOut = Object.keys(netBy).some(k => netBy[k] < 0);
  const at = nowStr_(), dev = deviceLabel_(auth);
  const rows = [], changes = [];
  if (done) {
    if (anyOut) return { rows: [], result: { already: true, changes: [] } };
    const line = ctx.lines.find(l => l.wkey === wkey);
    if (!line || !(line.qty > 0)) return { rows: [], result: { changes: [] } };
    if (!line.key) return { rows: [], result: { changes: [], unmatched: line.name } };
    const bt = bottleItemOf_(line.key, cat);
    [bt.key, bt.cap].filter(k => k && cat.some(x => x.key === k)).forEach(k => {
      rows.push(bottleRow_({ id: genBeanId_('BTU'), at: at, kind: '사용', key: k, qty: -line.qty, memo: `일반창고 투입 완료 · ${bt.name} · ${extractDate}`, device: dev, link: link }, cat));
      changes.push({ key: k, qty: -line.qty });
    });
  } else {
    Object.keys(netBy).forEach(k => {
      if (!(netBy[k] < 0) || !cat.some(x => x.key === k)) return;
      rows.push(bottleRow_({ id: genBeanId_('BTN'), at: at, kind: '사용취소', key: k, qty: -netBy[k], memo: `투입 완료 취소 · ${extractDate}`, device: dev, link: link }, cat));
      changes.push({ key: k, qty: -netBy[k] });
    });
  }
  return { rows: rows, result: { changes: changes } };
}

/* 일반창고 화면용: 품목별 현재고·쓰는 캡 + 그날 보틀 줄 + 줄별 사용 내역 */
function bottleWarehouseInfo_(extractDate) {
  try {
    const st = getBottleState_(false);
    const cat = readBottleCatalog_();
    const stock = {};
    st.items.forEach(it => { stock[it.key] = { name: it.name, stock: it.stock, safety: it.safety, type: it.type, cap: it.cap, perBox: it.perBox }; });
    const used = {};
    const prefix = 'WHB|' + extractDate + '|';
    readBottleLedger_(getOrCreateBottleSheet_()).forEach(r => {
      if (r.link.indexOf(prefix) !== 0) return;
      const s = r.link.slice(prefix.length);
      if (!used[s]) used[s] = {};
      used[s][r.key] = (used[s][r.key] || 0) + r.qty;
    });
    const hit = findRowByDate_(extractDate);
    const lines = hit.row ? bottleLinesOfRow_(hit.row, cat).map(l => ({ wkey: l.wkey, key: l.key, name: l.name })) : [];
    return { started: st.started, stock: stock, used: used, lines: lines, reasons: st.reasons };
  } catch (e) {
    return null;
  }
}


/* =====================================================================
10. 종이박스 재고 장부 (v4.18.0) — 냉장창고에서 출고할 때 쓰는 포장용 종이박스 (단위: 장)
   시트 '박스_기준': 종류별 안전재고·공급처 / 시트 '박스_입출고': 한 줄 = 한 번의 변동 (지우지 않고 반대 줄로 되돌림)
   - 냉장 '출고' 때 앱에서 고른 박스(box, 'none' = 안 씀)를 boxCount 장 차감. 값이 없으면 용량에 맞는 박스를 박스 수만큼.
     남은 낱개를 다른 박스에 담으면 extraBoxes [{ box, boxCount }] 도 함께 차감. 연동키 'CO|냉장 기록ID'
   - 직접 추가한 종류는 '박스_기준' 시트의 한 줄이 곧 종류 (품목키 xp번호 = 종이박스, xi번호 = 아이스박스, 품목명 = 이름)
   - 냉장 장부는 캔을 '캔'으로만 적으므로 235ml/330ml 는 앱이 고른 박스 → 이름의 숫자 → 그 제품이 마지막에 쓴 박스 순으로 정함
   ===================================================================== */
const PAPER_SET_SHEET = '박스_기준';
const PAPER_SET_HEADERS = ['품목키', '품목명', '안전재고', '공급처', '수정일시'];
const PAPER_SHEET = '박스_입출고';
const PAPER_HEADERS = ['기록ID', '일시', '구분', '품목키', '품목명', '변동(장)', '제품', '거래처', '공급처', '사유', '내용', '기록기기', '연동키'];
const PAPER_KINDS = ['입고', '기초재고', '사용', '사용취소', '불량', '실사조정'];
const PAPER_ITEMS = [
  { key: 'p500',   name: '종이박스 500ml' },
  { key: 'p1000',  name: '종이박스 1L' },
  { key: 'p2000',  name: '종이박스 2L' },
  { key: 'can235', name: '종이박스 캔 235ml' },
  { key: 'can330', name: '종이박스 캔 330ml' },
  { key: 'ice1',   name: '아이스박스 1번' },
  { key: 'ice2',   name: '아이스박스 2번' },
  { key: 'ice3',   name: '아이스박스 3번' },
  { key: 'ice4',   name: '아이스박스 4번' }
];
const PAPER_DEFECT_REASONS = ['찢어짐·젖음', '인쇄·규격 불량', '기타'];
const PAPER_OWN_KEY = /^x[pi]\d+$/;   // 직접 추가한 종류
const PAPER_OWN_MAX = 40;
const PAPER_HISTORY_MAX = 300;
const PAPER_EXTRA_MEMO = '냉장 출고 · 추가 박스';   // 제품의 '마지막에 쓴 캔 크기'에서는 뺌

function getOrCreatePaperSetSheet_() { return makeSheet_(PAPER_SET_SHEET, PAPER_SET_HEADERS, [90, 160, 90, 160, 145], '#92400e'); }
function getOrCreatePaperSheet_() { return makeSheet_(PAPER_SHEET, PAPER_HEADERS, [150, 140, 70, 80, 140, 80, 150, 120, 120, 110, 240, 110, 180], '#92400e'); }

/* 정해진 9종 + 직접 추가한 종류 (종이박스 → 아이스박스 순서) */
function paperItems_(settings) {
  const set = settings || readPaperSettings_();
  const own = Object.keys(set).filter(k => PAPER_OWN_KEY.test(k) && set[k].name)
    .sort((a, b) => Number(a.slice(2)) - Number(b.slice(2)))
    .map(k => ({ key: k, name: set[k].name, own: true }));
  const ice = it => /^(ice|xi)/.test(it.key);
  const all = PAPER_ITEMS.concat(own);
  return all.filter(it => !ice(it)).concat(all.filter(ice));
}
function paperItemOf_(key, items) {
  const it = (items || paperItems_()).find(x => x.key === String(key || '').trim());
  if (!it) throw new Error('박스 종류가 올바르지 않습니다: ' + key);
  return it;
}
function readPaperSettings_() {
  const sheet = getOrCreatePaperSetSheet_();
  const out = {};
  const last = sheet.getLastRow();
  if (last < 2) return out;
  sheet.getRange(2, 1, last - 1, PAPER_SET_HEADERS.length).getValues().forEach((r, i) => {
    const k = String(r[0] || '').trim();
    if (k) out[k] = { name: String(r[1] || '').trim(), safety: Math.max(0, Math.round(Number(r[2]) || 0)), supplier: String(r[3] || '').trim(), rowIndex: i + 2 };
  });
  return out;
}
function writePaperSetting_(it, patch) {
  const sheet = getOrCreatePaperSetSheet_();
  const cur = readPaperSettings_()[it.key] || { safety: 0, supplier: '', rowIndex: 0 };
  const safety = patch.safety === undefined || patch.safety === '' ? cur.safety : Math.round(Number(patch.safety));
  if (!(safety >= 0) || safety > 10000000) throw new Error('안전재고를 0 이상으로 입력해 주세요.');
  const supplier = patch.supplier === undefined ? cur.supplier : cleanBeanText_(patch.supplier, 60);
  const rowIndex = cur.rowIndex || Math.max(sheet.getLastRow() + 1, 2);
  ensureRows_(sheet, rowIndex);
  sheet.getRange(rowIndex, 1, 1, 2).setNumberFormat('@');
  sheet.getRange(rowIndex, 4, 1, 2).setNumberFormat('@');
  sheet.getRange(rowIndex, 1, 1, PAPER_SET_HEADERS.length).setValues([safeRow_([it.key, it.name, safety, supplier, nowStr_()])]);
}
function readPaperLedger_(items) {
  const keys = (items || paperItems_()).map(x => x.key);
  const sheet = getOrCreatePaperSheet_();
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const tz = getSheetTz_();
  const text = v => String(v || '').trim();
  return sheet.getRange(2, 1, last - 1, PAPER_HEADERS.length).getValues()
    .map(r => ({
      id: text(r[0]), at: formatDateTimeCell_(r[1], tz), kind: text(r[2]), key: text(r[3]), name: text(r[4]),
      qty: Math.round(Number(r[5]) || 0), product: text(r[6]), customer: text(r[7]), supplier: text(r[8]),
      reason: text(r[9]), memo: text(r[10]), device: text(r[11]), link: text(r[12])
    }))
    .filter(r => r.id && PAPER_KINDS.indexOf(r.kind) >= 0 && keys.indexOf(r.key) >= 0);
}
function appendPaperRows_(list) {
  if (!list.length) return;
  const items = paperItems_();
  const sheet = getOrCreatePaperSheet_();
  const start = Math.max(sheet.getLastRow() + 1, 2);
  ensureRows_(sheet, start + list.length - 1);
  sheet.getRange(start, 1, list.length, 2).setNumberFormat('@');
  sheet.getRange(start, 7, list.length, 7).setNumberFormat('@');
  sheet.getRange(start, 1, list.length, PAPER_HEADERS.length).setValues(list.map(o => safeRow_([
    o.id, o.at, o.kind, o.key, paperItemOf_(o.key, items).name, Math.round(o.qty), o.product || '', o.customer || '',
    o.supplier || '', o.reason || '', o.memo || '', o.device || '', o.link || ''
  ])));
}
/* 종류별 남은 장수 (started: 기초 재고나 입고를 한 번이라도 넣은 종류) */
function paperStock_(ledger, items) {
  const out = {};
  (items || paperItems_()).forEach(it => { out[it.key] = { stock: 0, started: false }; });
  ledger.forEach(r => {
    out[r.key].stock += r.qty;
    if (r.kind === '입고' || r.kind === '기초재고' || r.kind === '실사조정') out[r.key].started = true;
  });
  return out;
}
function paperLastCan_(ledger) {
  const out = {};
  ledger.forEach(r => { if (r.kind === '사용' && /^can/.test(r.key) && r.product && r.memo !== PAPER_EXTRA_MEMO) out[r.product] = r.key; });
  return out;
}

function getPaperState_() {
  const month = nowStr_().slice(0, 7);
  const settings = readPaperSettings_();
  const items = paperItems_(settings);
  const ledger = readPaperLedger_(items);
  const st = paperStock_(ledger, items);
  const hasRow = {};
  ledger.forEach(r => { hasRow[r.key] = true; });
  const used = {}, bad = {};
  ledger.forEach(r => {
    if (String(r.at).slice(0, 7) !== month) return;
    if (r.kind === '사용' || r.kind === '사용취소') used[r.key] = (used[r.key] || 0) - r.qty;
    if (r.kind === '불량') bad[r.key] = (bad[r.key] || 0) - r.qty;
  });
  return {
    ok: true,
    reasons: PAPER_DEFECT_REASONS,
    canAdd: true,   // 종류를 직접 추가할 수 있는 서버
    items: items.map(it => ({
      key: it.key, name: it.name, own: Boolean(it.own), used: Boolean(hasRow[it.key]), stock: st[it.key].stock, started: st[it.key].started,
      safety: (settings[it.key] || {}).safety || 0, supplier: (settings[it.key] || {}).supplier || '',
      usedMonth: Math.max(0, used[it.key] || 0), badMonth: bad[it.key] || 0
    })),
    history: ledger.slice(-PAPER_HISTORY_MAX).reverse(),
    historyTotal: ledger.length
  };
}
/* 냉장 출고 화면용 */
function paperColdInfo_() {
  try {
    const items = paperItems_();
    const ledger = readPaperLedger_(items);
    const st = paperStock_(ledger, items);
    return {
      items: items.map(it => ({ key: it.key, name: it.name, stock: st[it.key].stock, started: st[it.key].started })),
      lastCan: paperLastCan_(ledger),
      multi: true   // 추가 박스(extraBoxes)를 받을 수 있는 서버
    };
  } catch (e) { return null; }
}

/* 입고 · 기초재고 · 불량 */
function savePaperEntry_(payload, auth) {
  const p = payload || {};
  const kind = ['입고', '기초재고', '불량'].indexOf(p.kind) >= 0 ? p.kind : '입고';
  const it = paperItemOf_(p.key);
  const qty = Math.round(Number(p.qty) || 0);
  if (!(qty > 0) || qty > 10000000) throw new Error('수량(장)을 1 이상으로 입력해 주세요.');
  const reason = kind === '불량' ? cleanBeanText_(p.reason, 30) : '';
  if (kind === '불량' && !reason) throw new Error('불량 사유를 골라 주세요.');
  if (kind === '기초재고' && paperStock_(readPaperLedger_())[it.key].started) {
    throw new Error('이미 재고 기록이 있습니다. 실사 조정을 쓰세요. (' + it.name + ')');
  }
  const date = kind === '불량' ? '' : cleanOptDate_(p.date, kind === '입고' ? '입고일' : '실사일');
  const memo = [date ? (kind === '입고' ? '입고일 ' : '실사일 ') + date : '', cleanBeanText_(p.memo, 200)].filter(Boolean).join(' · ');
  const supplier = kind === '입고' ? cleanBeanText_(p.supplier, 60) : '';
  appendPaperRows_([{
    id: genBeanId_('PB'), at: nowStr_(), kind: kind, key: it.key, qty: kind === '불량' ? -qty : qty,
    supplier: supplier, reason: reason, memo: memo, device: deviceLabel_(auth)
  }]);
  if (supplier && !(readPaperSettings_()[it.key] || {}).supplier) writePaperSetting_(it, { supplier: supplier });
  return { key: it.key, name: it.name, kind: kind, qty: qty };
}
function savePaperAdjust_(payload, auth) {
  const p = payload || {};
  const it = paperItemOf_(p.key);
  const reason = cleanBeanText_(p.reason, 200);
  if (!reason) throw new Error('실사 조정 사유를 입력해 주세요.');
  const actual = Math.round(Number(p.actual));
  if (!(actual >= 0) || actual > 10000000) throw new Error('실제 장수를 0 이상으로 입력해 주세요.');
  const cur = paperStock_(readPaperLedger_())[it.key].stock;
  if (actual === cur) return { adjusted: 0 };
  appendPaperRows_([{
    id: genBeanId_('PB'), at: nowStr_(), kind: '실사조정', key: it.key, qty: actual - cur,
    memo: `실사 ${cur}장 → ${actual}장 · 사유: ${reason}`, device: deviceLabel_(auth)
  }]);
  return { adjusted: 1, diff: actual - cur };
}
function savePaperSetting_(payload) {
  const p = payload || {};
  const it = paperItemOf_(p.key);
  const name = it.own && p.name !== undefined ? checkPaperName_(p.name, it.key) : it.name;
  writePaperSetting_({ key: it.key, name: name }, { safety: p.safety, supplier: p.supplier });
  return { key: it.key, name: name };
}

/* 박스 종류 직접 추가 · 삭제 (v4.22.0) */
function checkPaperName_(v, selfKey) {
  const name = cleanBeanText_(v, 30);
  if (!name) throw new Error('박스 이름을 입력해 주세요.');
  const flat = x => String(x).replace(/\s+/g, '').toLowerCase();
  if (paperItems_().some(x => x.key !== selfKey && flat(x.name) === flat(name))) throw new Error('같은 이름의 박스가 이미 있습니다: ' + name);
  return name;
}
function addPaperKind_(payload, auth) {
  const p = payload || {};
  const name = checkPaperName_(p.name, '');
  const given = p.qty !== undefined && p.qty !== null && String(p.qty).trim() !== '';
  const qty = given ? Math.round(Number(p.qty)) : 0;
  if (!(qty >= 0) || qty > 10000000) throw new Error('지금 있는 장수를 0 이상으로 입력해 주세요.');
  const own = Object.keys(readPaperSettings_()).filter(k => PAPER_OWN_KEY.test(k));
  if (own.length >= PAPER_OWN_MAX) throw new Error('박스 종류는 ' + PAPER_OWN_MAX + '개까지 추가할 수 있습니다.');
  const no = own.reduce((m, k) => Math.max(m, Number(k.slice(2))), 0) + 1;
  const it = { key: (p.group === 'ice' ? 'xi' : 'xp') + no, name: name };
  writePaperSetting_(it, { safety: p.safety, supplier: p.supplier });
  if (qty > 0) savePaperEntry_({ key: it.key, kind: '기초재고', qty: qty }, auth);
  return { key: it.key, name: name, qty: qty };
}
/* 기록이 한 줄이라도 있으면 지우지 않음 (장부에 이름 없는 기록이 남지 않게) */
function deletePaperKind_(payload) {
  const it = paperItemOf_((payload || {}).key);
  if (!it.own) throw new Error('처음부터 있던 박스는 삭제할 수 없습니다: ' + it.name);
  if (readPaperLedger_().some(r => r.key === it.key)) throw new Error('입고·사용 기록이 있어 삭제할 수 없습니다: ' + it.name);
  getOrCreatePaperSetSheet_().deleteRow(readPaperSettings_()[it.key].rowIndex);
  return { key: it.key, name: it.name };
}

/* 냉장 용량 → 종이박스 종류. 정할 수 없으면 '' */
function paperKeyForLine_(line, lastCan, items) {
  if (line.box) return items.some(x => x.key === line.box) ? line.box : '';   // 그사이 삭제된 종류면 '' (다른 박스 차감은 그대로)
  const vol = normalizeVol_(line.vol);
  if (vol === '500ml') return 'p500';
  if (vol === '1L') return 'p1000';
  if (vol === '2L') return 'p2000';
  if (!/캔|^can/i.test(vol)) return '';
  const m = (vol + ' ' + line.product).match(/(235|330)/);
  return m ? 'can' + m[1] : (lastCan[line.product] || '');
}
/* 출고는 이미 저장된 뒤라, 여기서 오류가 나도 출고를 실패로 만들지 않음 (다시 눌러 두 번 출고되는 것 방지) */
function applyPaperForOutbound_(lines, auth) {
  try {
    const items = paperItems_();
    const ledger = readPaperLedger_(items);
    const st = paperStock_(ledger, items);
    const lastCan = paperLastCan_(ledger);
    const at = nowStr_(), dev = deviceLabel_(auth);
    const rows = [], sum = {}, skipped = [];
    const all = [];
    lines.forEach(l => {
      all.push(l);
      (Array.isArray(l.extraBoxes) ? l.extraBoxes.slice(0, 10) : []).forEach(x => {
        if (x && x.box) all.push({ id: l.id, product: l.product, vol: l.vol, customer: l.customer, box: x.box, boxCount: x.boxCount, boxes: 0, extra: true });
      });
    });
    all.forEach(l => {
      const given = l.boxCount !== undefined && l.boxCount !== null && l.boxCount !== '';
      const n = Math.floor(Number(given ? l.boxCount : l.boxes) || 0);
      if (l.box === 'none' || !(n > 0) || n > 100000) return;
      const key = paperKeyForLine_(l, lastCan, items);
      if (!key) { skipped.push({ product: l.product, vol: l.vol, why: 'kind' }); return; }
      if (!st[key].started) { skipped.push({ product: l.product, vol: l.vol, why: 'notStarted', name: paperItemOf_(key, items).name }); return; }
      rows.push({ id: genBeanId_('PB'), at: at, kind: '사용', key: key, qty: -n, product: l.product, customer: l.customer, memo: l.extra ? PAPER_EXTRA_MEMO : '냉장 출고', device: dev, link: 'CO|' + l.id });
      sum[key] = (sum[key] || 0) + n;
    });
    appendPaperRows_(rows);
    return {
      changes: Object.keys(sum).map(k => ({ key: k, name: paperItemOf_(k, items).name, qty: -sum[k], left: st[k].stock - sum[k] })),
      skipped: skipped
    };
  } catch (e) {
    return { changes: [], skipped: [], error: e.message };
  }
}
function restorePaperForOutbound_(txIds, auth) {
  try {
    const net = {}, items = paperItems_();
    readPaperLedger_(items).forEach(r => {
      if (r.link.indexOf('CO|') !== 0 || txIds.indexOf(r.link.slice(3)) < 0) return;
      const k = r.link + '#' + r.key;
      if (!net[k]) net[k] = { link: r.link, key: r.key, product: r.product, customer: r.customer, qty: 0 };
      net[k].qty += r.qty;
    });
    const back = Object.keys(net).map(k => net[k]).filter(n => n.qty < 0);
    appendPaperRows_(back.map(n => ({
      id: genBeanId_('PB'), at: nowStr_(), kind: '사용취소', key: n.key, qty: -n.qty,
      product: n.product, customer: n.customer, memo: '냉장 출고 취소', device: deviceLabel_(auth), link: n.link
    })));
    return { changes: back.map(n => ({ key: n.key, name: paperItemOf_(n.key, items).name, qty: -n.qty })) };
  } catch (e) {
    return { changes: [], error: e.message };
  }
}


/* =====================================================================
11. 그라인더 버 교체주기 (v4.19.0)
   버 1개당 원두 20톤 × 그라인더 3대 = 60톤을 갈면 교체.
   시트 '그라인더_버': 한 줄 = 한 번의 기록. 맨 아래 기준 · 교체 줄이 지금 기준 (줄은 지우지 않음)
   - 기준: 마지막 교체일과 그때까지 이미 간 양을 맞춤 (처음 시작 · 고치기)
   - 교체: 버를 바꾼 날. 누적이 0부터 다시 시작
   - 발주 · 발주취소: 새 버를 주문했다는 표시 (알림 끄기). 누적 계산에는 영향 없음
   누적 = 이미 간 양 + 교체일 다음 날부터 스케줄 원두량 합계 (오늘은 일반창고에서 투입 완료한 칸만)
   ===================================================================== */
const GRINDER_SHEET = '그라인더_버';
const GRINDER_HEADERS = ['기록ID', '일시', '구분', '교체일', '이미 간 양(kg)', '이전 버 누적(kg)', '비고', '기록기기'];
const GRINDER_COUNT = 3;
const BURR_LIMIT_KG = 20000;
const BURR_ORDER_KG = 50000;            // 누적이 이만큼 되면 새 버 발주 알림
const GRINDER_KINDS = ['기준', '교체', '발주', '발주취소'];
const GRINDER_AVG_DAYS = 28;
const GRINDER_MAX_DAYS = 1830;         // 교체일은 최대 5년 전까지
const CACHE_KEY_GRIND = 'BHAVEN_GRIND_V1_';

function getOrCreateGrinderSheet_() { return makeSheet_(GRINDER_SHEET, GRINDER_HEADERS, [150, 140, 60, 90, 110, 120, 240, 110], '#334155'); }
function invalidateGrindMonth_(dateStr) {
  try { CacheService.getScriptCache().remove(CACHE_KEY_GRIND + String(dateStr).slice(0, 7)); } catch (e) {}
}
function readGrinderRows_() {
  const sheet = getOrCreateGrinderSheet_();
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const tz = getSheetTz_();
  return sheet.getRange(2, 1, last - 1, GRINDER_HEADERS.length).getValues()
    .map(r => ({
      id: String(r[0] || '').trim(), at: formatDateTimeCell_(r[1], tz), kind: String(r[2] || '').trim(),
      date: formatDateCell_(r[3], tz), carryKg: roundKg_(r[4]), prevKg: r[5] === '' ? null : roundKg_(r[5]),
      memo: String(r[6] || '').trim(), device: String(r[7] || '').trim()
    }))
    .filter(r => r.id && GRINDER_KINDS.indexOf(r.kind) >= 0 && /^\d{4}-\d{2}-\d{2}$/.test(r.date));
}

function grinderBase_(rows) {
  const list = rows.filter(r => r.kind === '기준' || r.kind === '교체');
  return list.length ? list[list.length - 1] : null;
}
/* 지금 버를 쓰는 동안 넣은 발주 날짜 ('' = 아직). 교체하면 지난 발주는 끝난 것으로 봄 */
function grinderOrderDate_(rows, base) {
  const list = rows.filter(r => r.kind !== '기준');
  const last = list.length ? list[list.length - 1] : null;
  return base && last && last.kind === '발주' && last.date >= base.date ? last.date : '';
}

/* 한 달치 날짜별 원두량(kg). 지난 달은 잘 안 바뀌므로 6시간 기억 (앱에서 그 달 스케줄을 저장하면 지움) */
function grindMonth_(ymStr, todayStr) {
  const past = ymStr < todayStr.slice(0, 7);
  const cache = CacheService.getScriptCache();
  if (past) {
    try { const hit = cache.get(CACHE_KEY_GRIND + ymStr); if (hit) return JSON.parse(hit); } catch (e) {}
  }
  const out = {};
  const sheet = findSheetForRead_(Number(ymStr.slice(0, 4)), Number(ymStr.slice(5, 7)));
  if (sheet && sheet.getLastRow() >= 2) {
    const tz = getSheetTz_();
    const readCols = Math.min(sheet.getMaxColumns(), Math.max(sheet.getLastColumn(), SHEET_HEADERS.length));
    sheet.getRange(2, 1, sheet.getLastRow() - 1, readCols).getValues().forEach(row => {
      const d = formatDateCell_(row[0], tz);
      if (!d || d.slice(0, 7) !== ymStr || d > todayStr || out[d] !== undefined) return;
      const whDone = d === todayStr ? parseCsvList_(row[COL.WH_DONE - 1]) : null;
      let kg = 0;
      EQUIPMENT_DEFS.forEach(def => {
        if (whDone && whDone.indexOf('bean_' + def.short) < 0) return;
        String(parseSlotCell_(row[def.colIdx]).bean || '').split(/\r?\n/).forEach(line => {
          if (/^\s*\d+(?:\.\d+)?\s*(?:kg|g|키로|킬로)\s*$/i.test(line)) return;   // 제품 없이 원두량만 남은 칸
          const p = parseBeanLine_(line);
          if (p) kg += p.kg;
        });
      });
      out[d] = roundKg_(kg);
    });
  }
  if (past) putCacheIfSmall_(cache, CACHE_KEY_GRIND + ymStr, out, 21600);
  return out;
}
function grindDaily_(fromStr, todayStr) {
  const out = {};
  let y = Number(fromStr.slice(0, 4)), m = Number(fromStr.slice(5, 7));
  for (;;) {
    const ym = formatYearMonthName_(y, m);
    if (ym > todayStr.slice(0, 7)) break;
    Object.assign(out, grindMonth_(ym, todayStr));
    if (++m > 12) { m = 1; y++; }
  }
  return out;
}
/* after < 날짜 <= until 합계 */
function sumGrind_(daily, after, until) {
  return roundKg_(Object.keys(daily).reduce((s, d) => s + (d > after && d <= until ? daily[d] : 0), 0));
}

/* 재고 화면 전체가 이 계산 때문에 멈추지 않도록 오류는 ok:false 로 돌려줌 */
function getGrinderState_() {
  try {
    const todayStr = nowStr_().slice(0, 10);
    const rows = readGrinderRows_();
    const base = grinderBase_(rows);
    const avgFrom = shiftDateStr_(todayStr, -GRINDER_AVG_DAYS);
    const daily = grindDaily_(base && base.date < avgFrom ? base.date : avgFrom, todayStr);
    const limitKg = BURR_LIMIT_KG * GRINDER_COUNT;
    const usedKg = base ? roundKg_(base.carryKg + sumGrind_(daily, base.date, todayStr)) : 0;
    /* 최근 28일, 오늘 제외. 화면에는 생산한 날 평균(workAvgKg)을 보여 주고,
       예상 교체일은 쉬는 날도 지나가므로 쉬는 날을 포함한 평균(avgKg)으로 계산. 기록이 28일보다 짧으면 첫 기록일부터 */
    const days = Object.keys(daily).filter(d => d >= avgFrom && d < todayStr && daily[d] > 0).sort();
    const recentKg = days.reduce((s, d) => s + daily[d], 0);
    const avgKg = days.length ? roundKg_(recentKg / diffDaysStr_(days[0], todayStr)) : 0;
    const workAvgKg = days.length ? roundKg_(recentKg / days.length) : 0;
    const daysLeft = base && avgKg > 0 ? Math.ceil(Math.max(0, limitKg - usedKg) / avgKg) : null;
    return {
      ok: true, count: GRINDER_COUNT, burrKg: BURR_LIMIT_KG, limitKg: limitKg, orderKg: BURR_ORDER_KG,
      orderDate: grinderOrderDate_(rows, base),
      started: Boolean(base), date: base ? base.date : '', usedKg: usedKg, avgKg: avgKg, workAvgKg: workAvgKg, workDays: days.length,
      daysLeft: daysLeft, dueDate: daysLeft !== null && daysLeft <= 3650 ? shiftDateStr_(todayStr, daysLeft) : '',
      history: rows.slice(-20).reverse()
    };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function saveGrinderRecord_(payload, auth) {
  const p = payload || {};
  const kind = GRINDER_KINDS.indexOf(p.kind) >= 0 ? p.kind : '기준';
  const todayStr = nowStr_().slice(0, 10);
  assertValidDateStr_(p.date, '교체일');
  if (p.date > todayStr) throw new Error('교체일은 오늘까지만 넣을 수 있습니다.');
  if (diffDaysStr_(p.date, todayStr) > GRINDER_MAX_DAYS) throw new Error('교체일이 너무 오래되었습니다 (5년 이내).');
  const rows = readGrinderRows_();
  const base = grinderBase_(rows);
  let carryKg = 0, prevKg = '';
  if (kind === '발주' || kind === '발주취소') {
    if (!base) throw new Error('먼저 마지막 교체일을 넣어 주세요.');
    if (kind === '발주' && p.date < base.date) throw new Error('마지막 교체일(' + base.date + ')부터 넣을 수 있습니다.');
    if (Boolean(grinderOrderDate_(rows, base)) === (kind === '발주')) return { kind: kind, date: p.date, already: true };
  } else if (kind === '교체') {
    if (!base) throw new Error('먼저 마지막 교체일을 넣어 주세요.');
    if (p.date <= base.date) throw new Error('마지막 교체일(' + base.date + ') 뒤의 날짜를 골라 주세요.');
    prevKg = roundKg_(base.carryKg + sumGrind_(grindDaily_(base.date, todayStr), base.date, p.date));
  } else {
    carryKg = roundKg_(p.carryKg);
    if (!(carryKg >= 0) || carryKg > 1000000) throw new Error('이미 간 양을 0톤 이상 1,000톤 이하로 입력해 주세요.');
  }
  const sheet = getOrCreateGrinderSheet_();
  const row = Math.max(sheet.getLastRow() + 1, 2);
  ensureRows_(sheet, row);
  sheet.getRange(row, 1, 1, 4).setNumberFormat('@');
  sheet.getRange(row, 7, 1, 2).setNumberFormat('@');
  sheet.getRange(row, 1, 1, GRINDER_HEADERS.length).setValues([safeRow_([
    genBeanId_('GR'), nowStr_(), kind, p.date, carryKg, prevKg, cleanBeanText_(p.memo, 200), deviceLabel_(auth)
  ])]);
  return { kind: kind, date: p.date, prevKg: prevKg };
}


/* =====================================================================
   매일 자동 백업 (v4.23.0)
   - 편집기에서 setupDailyBackup 을 한 번 실행하면 바로 사본 1개를 만들고, 매일 밤 예약을 켭니다. (끄기: stopDailyBackup)
   - 실패하면 오류를 그대로 내보내, 구글이 스크립트 주인에게 실패 알림 메일을 보내게 합니다.
   ===================================================================== */
const BACKUP_NAME = '비웍스 백업';
const BACKUP_KEEP = 30;                       // 매일 사본을 남기는 개수 (하루 1개 = 30일)
const BACKUP_PROP_ = 'BACKUP_V1';             // { folderId, month, list: [{ id, d, m }] } 최신순. m = 그달 첫 사본
const BACKUP_LOCK_MS = 120000;

function setupDailyBackup() {
  const name = dailyBackup();
  removeBackupTriggers_();
  ScriptApp.newTrigger('dailyBackup').timeBased().everyDays(1).atHour(23).nearMinute(30).inTimezone('Asia/Seoul').create();
  Logger.log("자동 백업이 켜졌습니다. 방금 만든 사본: '" + name + "' · 앞으로 매일 밤 11시 30분쯤 구글 드라이브 '" + BACKUP_NAME + "' 폴더에 만들어집니다.");
}

function stopDailyBackup() {
  removeBackupTriggers_();
  Logger.log('자동 백업을 껐습니다. 이미 만든 사본은 그대로 있습니다.');
}

function removeBackupTriggers_() {
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === 'dailyBackup') ScriptApp.deleteTrigger(t);
  });
}

/* 예약이 매일 부르는 함수 */
function dailyBackup() {
  const today = nowStr_().slice(0, 10);
  const name = backupFileName_(today);
  const state = readBackupState_();
  const folder = getOrCreateBackupFolder_(state);
  const source = DriveApp.getFileById(SpreadsheetApp.getActiveSpreadsheet().getId());
  /* 저장 도중의 반쪽 상태가 복사되지 않도록 잠그고 복사 */
  const copy = withLock_(BACKUP_LOCK_MS, () => source.makeCopy(name, folder));

  /* 같은 날 다시 만들면 새 사본으로 바꿈 */
  const replaced = state.list.filter(b => b.d === today);
  const month = today.slice(0, 7);
  const isFirst = state.month !== month || replaced.some(b => b.m);
  state.month = month;
  state.list = [{ id: copy.getId(), d: today, m: isFirst ? 1 : 0 }].concat(state.list.filter(b => b.d !== today));
  const expired = state.list.splice(BACKUP_KEEP);
  writeBackupState_(state);

  replaced.concat(expired.filter(b => !b.m)).forEach(b => trashBackup_(b, state.folderId));
  return name;
}

function backupFileName_(dateStr) { return BACKUP_NAME + ' ' + dateStr; }

function readBackupState_() {
  const raw = PropertiesService.getScriptProperties().getProperty(BACKUP_PROP_);
  const s = raw ? JSON.parse(raw) : {};
  return { folderId: s.folderId || '', month: s.month || '', list: s.list || [] };
}

function writeBackupState_(state) {
  PropertiesService.getScriptProperties().setProperty(BACKUP_PROP_, JSON.stringify(state));
}

/* 처음이거나 폴더를 지웠으면 새로 만듦 */
function getOrCreateBackupFolder_(state) {
  if (state.folderId) {
    try {
      const folder = DriveApp.getFolderById(state.folderId);
      if (!folder.isTrashed()) return folder;
    } catch (e) { Logger.log('백업 폴더를 찾지 못해 새로 만듭니다: ' + e.message); }
  }
  const created = DriveApp.createFolder(BACKUP_NAME);
  state.folderId = created.getId();
  writeBackupState_(state);
  return created;
}

/* 이 기능이 만든 파일이고, 이름과 폴더가 그대로일 때만 휴지통으로 보냄.
   사용자가 이름을 바꾸거나 다른 폴더로 옮긴 사본은 일부러 남긴 것으로 보고 건드리지 않음 */
function trashBackup_(b, folderId) {
  try {
    const file = DriveApp.getFileById(b.id);
    if (b.id === SpreadsheetApp.getActiveSpreadsheet().getId() || file.getName() !== backupFileName_(b.d)) return;
    const parents = file.getParents();
    while (parents.hasNext()) {
      if (parents.next().getId() === folderId) { file.setTrashed(true); return; }
    }
  } catch (e) {
    Logger.log('오래된 사본을 정리하지 못했습니다 (' + b.d + '): ' + e.message);
  }
}

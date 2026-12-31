# B-Haven Works — Claude Code 작업 안내

이 파일은 Claude Code가 세션을 시작할 때마다 읽는 프로젝트 규칙입니다. 사람이 읽어도 되도록 한국어로 적었습니다.

## 1. 프로젝트 한눈에

- **무엇**: 비해이븐(콜드브루 생산·HACCP 적용 업체)의 생산 운영 웹앱(PWA).
  탭: 홈(v7.16.0, v7.16.1부터 모든 기기의 시작 화면), 생산스케줄, 추출, 주입, 일반창고, 냉장 + 관리 묶음(브리핑, 품질, 재고).
- **사용자**: 헤세드(관리·개발 담당, 비개발자에 가까움), 대표님, 현장 작업자(스마트폰·공정 PC).
- **현재 버전**: 앱 **v7.32.5** / 서버 Code.gs **v4.24.1** (자동 테스트 300개 통과).
- **운영 형태**: 테스트 운영 중. 헤세드 개인 구글 계정 + 개인 Cloudflare 계정. 정식 전환 계획은 `docs/DEPLOY.md`.

## 2. 폴더 구조

| 폴더 | 내용 | 어디로 배포 |
|---|---|---|
| `app/` | `index.html`(앱 전체, 한 파일), `sw.js`, `manifest.json`, 아이콘·로고 (오프닝 영상은 v7.16.1에서 삭제) | Cloudflare 워커 (`index.html`과 같은 위치) |
| `server/Code.gs` | Google Apps Script 서버 (구글 시트가 데이터베이스) | Apps Script 편집기 → **배포 관리 → 기존 배포 수정 → 새 버전** |
| `tests/` | Playwright 자동 테스트 + 가짜 Apps Script(`gas-fake.js`가 실제 Code.gs를 메모리 시트로 실행) | 배포하지 않음 |
| `docs/` | `CHANGELOG.md`(버전별 안내), `TESTS.md`(테스트 목록·실행법), `DEPLOY.md`, `ROADMAP.md` | 배포하지 않음 |

## 3. 반드시 지킬 규칙

1. **응답은 한국어로.** 사용자는 쉬운 말과 단계별 안내를 선호합니다.
2. **화면이 바뀌는 작업은 시안 먼저.** 실제 앱 스크린샷(테스트 하네스로 촬영)을 보여 주고 확인을 받은 뒤 배포본을 만듭니다. 단순 버그 수정은 바로 진행해도 됩니다.
3. **`server/Code.gs`는 절대 워커(app/)에 올리지 않습니다.** 서버 코드가 공개됩니다.
4. **비밀값을 커밋하지 않습니다.** 공용 토큰(API_TOKEN), 기기 토큰(`dv_...`), Apps Script 웹앱 주소(`/exec`), 연결 코드 등. 공용 토큰은 관리자급 권한입니다.
5. **Apps Script는 "새 배포"를 만들지 않습니다.** 새 배포는 `/exec` 주소를 바꿔 모든 기기를 끊습니다. 항상 기존 배포를 수정해 버전만 올립니다.
6. **배포 전 테스트 전체 통과.** `npm test` 실패 상태로 배포본을 만들지 않습니다. 새 기능에는 `tests/NN-이름.spec.js`를 추가하고 `docs/TESTS.md` 표에 한 줄을 적습니다.
7. **서버 배포는 사용자 확인 후.** 자동 배포 도구(clasp, wrangler)를 설정하더라도 운영 서버 반영은 사용자가 승인한 뒤에만 합니다.
8. 예전 방식의 원본 보존 대신 **git 커밋·태그**로 버전을 남깁니다(`v7.10.3` 형식 태그).
9. **워커 배포본은 `app/` 파일 9개 전부**(index.html, sw.js, manifest.json, logo.png, 아이콘 3개, PretendardVariable.woff2, 스케줄용 NanumGothic-ExtraBold.ttf)를 묶어 줍니다. 워커는 새로 올리면 올린 파일만 남아서, 바뀐 파일만 주면 로고·아이콘이 사라집니다. 예전 배포본들도 로고를 빠뜨려 사용자가 직접 채워 올렸습니다.

## 4. 버전 올릴 때 바꾸는 곳 (빠뜨리기 쉬움)

- `app/index.html`: `const APP_VERSION = 'vX.Y.Z';` (설정 화면 아래에 표시됨)
- `app/sw.js`: `CACHE_NAME = 'bhaven-works-vX.Y.Z'` (안 바꾸면 기기들이 옛 파일을 계속 씀)
- 서버를 바꿨다면 `server/Code.gs`: 맨 위 주석 `API (vA.B.C)`, `const API_VERSION`, 주석의 "vA.B.C 변경 사항" 블록
- `docs/CHANGELOG.md` 맨 위에 새 버전 안내 추가 (배포 순서 포함: 서버 필요 여부, 올릴 파일)
- 버전 규칙: 앱만 바뀌면 패치(7.10.3 → 7.10.4), 큰 기능은 마이너(7.10 → 7.11). 서버는 4.x 따로.

## 5. 테스트

```
npm install
npm run setup      # 테스트용 크롬 설치 (처음 한 번)
npm test           # 전체 약 2.5분
npx playwright test tests/23-device-perms.spec.js   # 한 파일만
```

- 하네스(`tests/harness.js`): `app.open({mode, cfg})`, `app.newDevice()`, `app.gas.post/get/sheet()`, `app.postsOf(action)`, `todayStr(offset)`.
- `app.open` 뒤 화면 전환이 안정적이지 않으면 `page.evaluate(m => switchMode(m), 'quality')`를 직접 부릅니다.
- 앱은 홈에서 시작합니다. 하네스 `app.open({mode})`는 sessionStorage `bw_last_mode`를 미리 넣어 그 화면에서 시작합니다(`mode:'home'`이면 홈).
- 브라우저 대화상자(confirm/prompt)는 하네스가 자동 수락합니다.

## 6. 코드 구조 요점

**서버 (`server/Code.gs`)**
- 쓰기 요청: `WRITE_HANDLERS_` 표 → 각 저장 함수. 시트 쓰기는 `safeRow_`(수식 주입 방지), 텍스트 열은 `setNumberFormat('@')`.
- 인증: `resolveAuth_(token)` → 공용 토큰(관리자) / `dv_` 기기 토큰(해시를 '기기목록' 시트와 비교, 5분 캐시) / 공용 토큰 미설정이면 통과(이행용).
- 기기 연결: `createPairCode_`(6자리, 캐시 10분), `redeemPairCode_`(1회 사용, 20회 실패 시 10분 잠금), `listDevices_`, `updateDevice_`.
- 권한: `ACTION_PERMS_`(저장 요청 → [화면, 필요 단계]), `checkActionPerm_`, 권한 묶음은 스크립트 속성 `ROLES_V1`. 단계: none/view/check/edit, `check`는 주입·창고만(추출은 완료 체크 단계 없음).
- 일반창고 투입 완료(v4.24.0): `toggleWarehouseBatch`(여러 건) · `toggleWarehouseDone`(예전 앱) 모두 `toggleWarehouseItems_` → 원두 · 보틀 장부를 한 번 읽고 한 번 씀. 앱은 `handleToggleWarehouseKeys`가 저장을 기다리는 동안 누른 것을 `whBatch`에 모아 보내고, 서버가 예전 버전이면 하나씩 보냄.
- 냉장 이력(v4.24.1): 냉장 상태에는 최근 200건 + `historyTotal`만, 전체는 GET `coldHistory`. 앱은 `coldHistRows()` · `ensureColdHist(시작일)`로 필요할 때만 불러옴.
- 품질 시트 `품질_농도기록`: L열 용량, M열 배수.

**앱 (`app/index.html`)**
- 설정 `cfg`(localStorage `bhaven_pwa_cfg_v1`), `apiGet`/`apiPost`, `switchMode`, `refreshActiveView`, `applyTheme`(v7.25.0부터 밝은 화면이 기본, `cfg.themeV` = 2일 때만 저장된 다크를 따름. 스케줄은 화이트 고정). v7.26.0 듀오링고 스타일은 밝음·다크가 같은 `body.ui` 규칙 묶음(style 맨 아래)을 쓰고 색만 `--c-*` 변수로 바뀜, 팝업은 항상 밝은 색, 제품 이름 크기는 `fitProductNames()`. v7.28.0 추출·주입(PC)은 대형 | P라인 | GiGa 세 기둥이고 `fitBoardRows()`가 폭에 맞춰 글자를 키우되 한가한 날은 위로 붙여 쌓고, 많은 날은 스크롤 없게 줄 높이를 줄임(전부 쉬는 기둥은 좁게). 이름표 색은 추출·주입 = 장비 색, 나머지는 파랑 = 보는 곳, 주황 = 적거나 누르는 곳, 회색 = 참고, 냉장 카드 = 용량 색.
- 글꼴·머리줄(v7.30.3): 스케줄은 터치 기기만 나눔고딕 ExtraBold, 마우스 PC(`(hover: hover) and (pointer: fine)`)는 프리텐다드 700 · 12px(Windows에서 나눔 힌팅이 거칠어서). 위 메뉴 줄 `#topbar`는 홈 외 화면에서 sticky, 높이는 JS가 `--tbh`(scroll-padding-top) · 휴대폰 로고 줄 `--tb-top` · 바탕색 `--tb-bg`로 기록(v7.30.4부터 배경은 연한 하늘색 #e3f1fb 고정, 다크 #173444).
- 권한: `ACTION_PERMS`(서버와 같은 표), `PERM_GUARDS`(화면 진입 함수 감싸기), `applyPerms()`, body 클래스 `pv-<탭>`/`pc-<탭>`/`pn-<탭>`.
- 기기 연결: `openPairModal`, `checkPairHash`(`#pair=코드&api=주소`), `redeemJoin`, `openDevModal`, `openRolesModal`, 등록 기기는 서버 주소·토큰 칸 잠금(`setConnFieldsLocked`).
- 시작 화면: `startModeOf()` = 같은 탭 세션에서 보던 화면(sessionStorage `bw_last_mode`, 새로고침 유지) 없으면 홈. 고정 모드는 `#lockHomeBtn`으로 홈 복귀. 홈 아이콘 `HOME_TILES`(색 · 영문 제목) + 타일 전용 그림 `HOME_ICO` + `homeVisibleTiles()`(권한 none 제외). v7.16.5부터 컬러 네모 타일.
- 스케줄 보틀 수량(v7.32.5): `autoSumBottles`는 손으로 고친 값(`bottleManual`)을 제품 합계가 바뀌기 전까지 지킴. 날짜가 바뀌면 `checkDayRollover()`(1초 시계)가 달력 · 품질을 새 날로 옮김.
- 자주 쓰는 도우미: `getVolKey`, `splitBeanAndKg`, `buildUnifiedLots`, `computeInvStatus`, `computeBeanStatus`, `stripVolSuffixFromProduct`, `formatDisplayDate`.

## 7. 업무 지식 (현장에서 확인된 사실)

- 빈브 블랙·빈브 디카는 같은 원두라도 **500ml 원액은 5.5배수, 1L 원액은 3배수**로 추출 → 품질 기록은 제품+용량으로 구분.
- 스케줄 소비기한은 **추출일(달력 날짜)을 1일째로** 셈: 12/28 + 180일 = 6/25 (`calExpDate`, v7.31.0 사용자 결정).
- 추출 담당자는 **원두량(kg)** 만 보면 됨. 추출 화면에는 완료 체크 단계가 없음.
- 원두 공정에 **디개싱 없음**.
- 스케줄(달력) 화면은 화이트 고정이 사용자 선호. 달력 본문 디자인은 예전 것을 유지.
- 권한 이름 후보: 생산OP(작업자), 품질QC, 현황MON(보기 전용), 생산LD(전체), 최고 관리자(대표: CEO 또는 OWNER, 상무: VP).
- HACCP 적용 업체. 전산 기록은 「식품 및 축산물 안전관리인증기준」 제8조(작성일시·이름·서명 동일성 보증 시 전산 유지 가능, 2년 보관)를 만족해야 함 → 수정 이력, 결재 후 잠금 필요.

## 8. 할 일

`docs/ROADMAP.md`를 보세요.

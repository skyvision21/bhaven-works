# 앱에 넣은 글꼴 (v7.17.0부터)

| 파일 (app/) | 글꼴 | 쓰는 곳 | 라이선스 |
|---|---|---|---|
| `PretendardVariable.woff2` | 프리텐다드 Variable 1.3.9 (orioncactus, 모든 굵기 한 파일) | 스케줄 외 모든 화면 (홈은 v7.23.3, 다른 화면은 v7.25.0부터) | SIL Open Font License 1.1 — 상업 사용 가능, 글꼴 자체 판매 금지 |
| `NanumGothic-ExtraBold.ttf` | 나눔고딕 ExtraBold (NAVER, Google Fonts 배포본). v7.30.1은 Regular · Bold도 썼으나 가늘다는 의견으로 v7.30.2부터 모든 굵기를 ExtraBold 하나로 | 스케줄(달력) 화면 · 위 달력 도구 줄 · 편집창 · 소요량 창, v7.30.1부터 | SIL Open Font License 1.1 (`NanumGothic-OFL.txt`), '나눔' 이름은 예약 글꼴 이름 — 고치거나 형식을 바꾸면 이름을 바꿔야 함 |

- 모든 파일을 **원본 그대로**(자르거나 형식을 바꾸지 않음) 넣었습니다.
- 받은 곳: 프리텐다드 = npm `pretendard` 1.3.9 (dist/web/variable), 나눔고딕 = github.com/google/fonts `ofl/nanumgothic`.
  (npm `@kfonts/nanum-gothic`의 woff2는 오래된 2011년판이라 크롬이 읽지 못해서 쓰지 않음)
- 홈 글꼴 이력: v7.17.0 빗썸고딕 Original → v7.18.1 나눔스퀘어라운드 → v7.23.3 프리텐다드. KoPubWorld돋움(v7.17.0~)은 v7.25.0에서 프리텐다드로 바뀜.
- 프리텐다드는 `sw.js`가 처음 열 때 미리 저장. 나눔고딕(약 2MB)은 스케줄 화면을 처음 열 때 받고, 그 뒤로는 서비스 워커 캐시로 오프라인에서도 보입니다.

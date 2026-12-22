# 앱에 넣은 글꼴 (v7.17.0부터)

| 파일 (app/) | 글꼴 | 쓰는 곳 | 라이선스 |
|---|---|---|---|
| `NanumSquareRoundB.woff2`, `NanumSquareRoundEB.woff2` | 나눔스퀘어라운드 Bold · ExtraBold (NAVER) | 홈(바탕화면), v7.18.1부터 | SIL Open Font License 1.1 — 상업 사용 가능, 글꼴 자체 판매 금지 |
| `KoPubWorld-Dotum-Medium.woff2` | KoPubWorld돋움체 Medium (문화체육관광부·한국출판인회의) | 홈 외 모든 화면 | KoPub 서체 라이선스(`KoPubWorld-LICENSE.md`) — 무료 사용, 판매 금지, 수정본에 KoPub 이름 사용 금지 |

- 모든 파일을 **원본 그대로**(자르거나 고치지 않음) 넣었습니다. 고치면 라이선스상 이름을 바꿔야 합니다.
- 받은 곳: 나눔스퀘어라운드 = npm `@kfonts/nanum-square-round` 0.2.0, KoPubWorld = npm `font-kopubworld` 1.0.3 (KOPUS 배포본).
- 홈 글씨 굵기: 700 이하 = Bold, 800 · 900 = ExtraBold.
- v7.17.0 ~ v7.18.0의 홈 글꼴은 빗썸고딕 Original이었습니다(v7.18.1에서 뺌).
- 현장 기기가 오프라인이어도 보이도록 `sw.js`가 처음 열 때 글꼴 파일을 저장해 둡니다.

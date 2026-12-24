# 앱에 넣은 글꼴 (v7.17.0부터)

| 파일 (app/) | 글꼴 | 쓰는 곳 | 라이선스 |
|---|---|---|---|
| `PretendardVariable.woff2` | 프리텐다드 Variable 1.3.9 (orioncactus, 모든 굵기 한 파일) | 홈(바탕화면), v7.23.3부터 | SIL Open Font License 1.1 — 상업 사용 가능, 글꼴 자체 판매 금지 |
| `KoPubWorld-Dotum-Medium.woff2` | KoPubWorld돋움체 Medium (문화체육관광부·한국출판인회의) | 홈 외 모든 화면 | KoPub 서체 라이선스(`KoPubWorld-LICENSE.md`) — 무료 사용, 판매 금지, 수정본에 KoPub 이름 사용 금지 |

- 모든 파일을 **원본 그대로**(자르거나 고치지 않음) 넣었습니다. 고치면 라이선스상 이름을 바꿔야 합니다.
- 받은 곳: 프리텐다드 = npm `pretendard` 1.3.9 (dist/web/variable), KoPubWorld = npm `font-kopubworld` 1.0.3 (KOPUS 배포본).
- 홈 글꼴 이력: v7.17.0 빗썸고딕 Original → v7.18.1 나눔스퀘어라운드 → v7.23.3 프리텐다드.
- 현장 기기가 오프라인이어도 보이도록 `sw.js`가 처음 열 때 글꼴 파일을 저장해 둡니다.

# 두그루 (dogroo)

화분마다 물주기와 분갈이 주기를 계산해 다음 날짜를 보여 주고, 때가 되면 푸시 알림을 보내는 식물 관리 PWA.

## 구조

```
 브라우저(PWA)
      |
 gateway Caddy (TLS, 이 저장소의 gateway/, do 시리즈 공용)
      |                     |
     /api                  나머지
      |                     |
 backend  Rust(axum, rusqlite)   frontend  Lit 3 + Vite, Caddy 정적 서빙
   |-- SQLite (식물, 기록, 사진, 식물 풀)
   '-- Web Push 스케줄러
```

| 폴더 | 내용 |
|---|---|
| `backend/` | API 서버, 주기 계산, 알림 스케줄러, 시드 |
| `frontend/` | 화면, 시트, 서비스 워커 |
| `deploy/` | docker compose, 배포 스크립트 |
| `gateway/` | do 시리즈 공용 Caddy, 배포 웹훅, DDNS |
| `assets/` | 로고와 아이콘 원본, 공용 아이콘 합성기 |

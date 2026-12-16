# <img src="assets/readme/icon.svg" width="40" align="top" alt=""> dogroo

화분마다 물줄 날을 챙겨 주는 식물 관리 앱

![dogroo 둘러보기](assets/readme/dogroo.gif)

dogroo(두그루)는 내 서버에 설치해서 쓰는 식물 관리 앱입니다. 화분을 등록하면 종류, 화분 크기, 계절에 맞춰 다음 물주기와 분갈이 날을 계산하고, 그날이 되면 알려 줍니다.

- 아이폰과 안드로이드에서는 홈 화면에 추가해 앱처럼 씁니다.
- 회원가입 없이 운영자가 만든 계정으로만 씁니다.
- 기록과 사진은 내 서버에만 저장됩니다.

이 문서는 [donote 로 쓴 페이지](https://donote.sudosoon.org/#/s/8OPfhmABSfAyCogdYghBnOOq2BoUb6tZ/p_3w1ftgyj)로도 볼 수 있습니다.

## 💧 오늘 할 일

- 오늘 물줄 화분과 분갈이할 화분을 종류별로 묶어 보여 줍니다.
- 누르면 기록되고, 다시 누르면 취소됩니다. 깜빡한 날은 5일 전까지 지난 날짜로 기록합니다.

## 🪴 화분과 주기

- 식물 풀에서 종류를 한글, 영어, 학명으로 찾아 고릅니다. 풀에 없는 식물은 이름으로 묶음을 정합니다.
- 주기는 종류의 여름, 겨울 권장값과 화분 크기로 추천하고, 직접 정할 수도 있습니다.
- 화분마다 물주기 기록 그래프와 날짜별 사진이 남습니다. 키우지 않는 화분은 보관합니다.

## 🔔 알림

정한 시각에 오늘 물줄 화분을 푸시 알림으로 보냅니다.

## 구조

```mermaid
flowchart LR
  app[브라우저, 홈 화면 앱<br/>Lit 3]

  subgraph server[내 서버 Docker]
    gw[gateway Caddy<br/>HTTPS, do 시리즈 공용]
    fe[dogroo-frontend<br/>정적 파일]
    be[dogroo-backend<br/>Rust axum]
    db[(SQLite<br/>식물, 기록, 사진, 식물 풀)]
  end

  push[브라우저 푸시 서비스]

  app --> gw
  gw -- /api --> be
  gw -- 나머지 --> fe
  be --> db
  be -- 물주기 알림 --> push
  push -.-> app
```

- `gateway/` 는 do 시리즈 앱들이 함께 쓰는 리버스 프록시, 배포 웹훅, DDNS 입니다.
- main 에 push 하면 GitHub Actions 가 검사한 뒤 서버의 배포 웹훅을 불러 바뀐 서비스만 다시 빌드합니다.

## 개발

Rust, Node.js, pnpm 이 필요합니다.

```sh
./dev.sh    # http://localhost:4747
```

```
dogroo/
├── backend/     Rust(axum) 서버, 주기 계산, 알림 스케줄러
├── frontend/    Lit 3 화면, 시트, 서비스 워커
├── deploy/      docker compose 와 배포 스크립트
├── gateway/     do 시리즈 공용 Caddy, 배포 웹훅, DDNS
├── assets/      마크와 아이콘 원본, 아이콘 생성기
└── docs/        구조, 아이콘 안내
```

## 라이선스

[MIT](LICENSE). 화면 아이콘은 [Lucide](https://lucide.dev)(ISC)의 모양을 따릅니다.

# gateway

`sudosoon.org` 홈서버의 공용 게이트웨이 (dogroo 리포 소속이지만 역할은 앱 중립). 80/443을 단독 점유하는 caddy 하나가 도메인별로 앱 컨테이너에 라우팅하고, 배포 웹훅(`adnanh/webhook`)과 Cloudflare DDNS도 이 폴더 소관이다.

```
인터넷 ── Cloudflare DNS ── iptime 공유기(80/443 포워딩)
  [gateway-caddy] ─ HTTPS 자동 인증서 (도메인별 라우팅)
    ├ <앱>.sudosoon.org  /api/* → <앱>-backend:<포트>, /* → <앱>-frontend:80
    └ */deploy/hook → host:9099 (systemd webhook → 각 리포 deploy/deploy.sh)
```

지금 운영 중인 앱의 목록은 이 문서에 적지 않는다. `caddy/Caddyfile` 의 사이트 블록과 `hooks.json` 의 훅이 정본이다.

## 규칙

- 앱 compose는 caddy를 갖지 않는다. `container_name`을 `<앱>-backend`/`<앱>-frontend`로 고정하고 external 네트워크 `gateway`에 참여한다 (서비스명은 앱끼리 겹쳐 alias가 섞이므로 Caddyfile은 컨테이너명만 참조).
- 네트워크 `gateway`는 서버에서 수동 생성(`docker network create gateway`) - compose 소유가 아니라 `down`에 휘말리지 않는다.
- 사이트 블록은 `{$<앱>_DOMAIN:<앱>.sudosoon.org}` 같은 기본값 문법을 써서 caddy.env 에 도메인을 넣기 전에도 다른 사이트가 깨지지 않게 한다.

## 앱 추가와 삭제

앱을 더하거나 뺄 때 고칠 곳은 아래뿐이다. 빼는 앱은 같은 곳에서 지운다.

| 위치 | 할 일 |
|---|---|
| `caddy/Caddyfile` | 사이트 블록 |
| `hooks.json` | 훅 (id 는 앱 이름, `DEPLOY_KEY_<앱>` 참조) |
| `cf-ddns.sh` | `RECORD_NAMES` 의 도메인 |
| 서버 `/etc/gateway/caddy.env` | `<앱>_DOMAIN` |
| 서버 `/etc/gateway/deploy.env` | `DEPLOY_KEY_<앱>` (앱 리포의 GitHub Secrets `DEPLOY_KEY` 와 같은 값) |

리포 쪽을 push 한 뒤 서버에서 `systemctl restart webhook`, caddy.env 를 바꿨으면 `docker compose up -d --force-recreate caddy` 를 한다. 앱을 뺄 때는 그 앱의 compose 를 `down` 하고, Cloudflare 의 A 레코드는 손으로 지운다.

## 배포 반영

dogroo push 시 `deploy/deploy.sh`가 앱과 함께 게이트웨이도 재적용한다 - compose 변경은 `up -d`로, Caddyfile 변경은 무중단 `caddy reload`로 반영된다. 단 `hooks.json`/`webhook.service` 변경은 예외로 수동 반영해야 한다 (webhook 재시작이 실행 중인 배포 자신을 죽일 수 있어 자동화하지 않음):

```bash
cp /root/workspace/dogroo/gateway/webhook.service /etc/systemd/system/webhook.service
systemctl daemon-reload && systemctl restart webhook
```

## 서버 파일 배치

| 경로 | 내용 |
|---|---|
| `/root/workspace/dogroo/gateway` | 이 폴더 |
| `/etc/gateway/caddy.env` | `<앱>_DOMAIN` (앱마다 한 줄) |
| `/etc/gateway/deploy.env` | `DEPLOY_KEY_<앱>` (앱마다 한 줄, webhook systemd가 로드) |
| `/etc/gateway/cf.env` | `CF_TOKEN` (Edit zone DNS 권한) |
| `/etc/cron.d/cf-ddns` | 10분마다 `cf-ddns.sh` (유동 IP 대응) |
| `/usr/local/bin/webhook` | adnanh/webhook 실행 파일 (2.8.2) |

env 파일은 root 소유 600 으로 둔다.

## 새 서버에 설치

Rocky Linux 9 + Docker(compose 플러그인) 기준, root 로:

1. dogroo 리포를 `/root/workspace/dogroo` 에 클론하고 `docker network create gateway`
2. 위 표의 env 파일 셋을 만든다 (앱 도메인, 배포 키, Cloudflare 토큰)
3. `bash /root/workspace/dogroo/gateway/cf-ddns.sh` 로 레코드를 맞추고, `/etc/cron.d/cf-ddns` 에 `*/10 * * * * root bash /root/workspace/dogroo/gateway/cf-ddns.sh >/dev/null 2>&1`
4. webhook 실행 파일을 `/usr/local/bin/webhook` 에 두고 `webhook.service` 를 `/etc/systemd/system/` 에 복사, `systemctl daemon-reload && systemctl enable --now webhook`
5. 앱들을 각 리포 안내대로 띄운 뒤 `cd /root/workspace/dogroo/gateway && docker compose up -d`
6. iptime - 서버 내부 IP 고정 + 포트포워딩 80→80, 443→443 (TCP)
7. 확인 - `docker logs gateway-caddy | grep -i cert`(인증서), 앱 접속, push 배포 테스트

서버를 옮길 때는 인증서 볼륨 `gateway_caddy-data` 를 그대로 옮기면 재발급을 피한다.

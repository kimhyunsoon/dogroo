# do 시리즈 아이콘 가이드

dogroo, docook 의 PWA 아이콘, 파비콘, 워드마크를 donote 와 같은 규칙으로 만든다. 아이콘을 고칠 때 이 문서를 따른다.

## 원칙

- **마크는 한 획 선 그림.** 바뭄 문자나 쓰기에 관한 사물의 흐름을 48 격자 위에 다시 그린 선이다. 선 굵기 6, 끝과 꺾임은 둥글게, 색 하나만 쓴다. 그라디언트, 그림자, 보조 요소는 넣지 않는다.
  - 글꼴 외곽선을 그대로 쓰지 않고 곡선으로 다시 그린다. 굵기가 일정해야 여러 앱이 한 묶음으로 보인다.
  - 16px 파비콘에서도 알아볼 만큼 단순해야 한다. 획 사이가 굵기보다 좁으면 뭉친다.
- **아이콘에는 앱 이름 글자를 넣지 않는다.** 앱 이름은 홈 화면이 아이콘 아래에 표시한다.
- **앱 안의 이름은 워드마크 이미지로 쓴다.** 로그인 화면과 헤더에는 `두그루` 같은 한글 텍스트 대신 `logo-text` 워드마크(영문 소문자, Quicksand Bold)를 쓴다.
  - 한글 이름은 `manifest.webmanifest` 의 `name`, `short_name`, `<title>`, `apple-mobile-web-app-title`, `alt` 에만 남긴다.

## 앱별 마크와 색

| 앱 | 마크 | 원래 글자 | 마크 색 | 바탕 | 워드마크 |
|---|---|---|---|---|---|
| donote | 휘갈겨 쓴 서명 | (바뭄 문자 아님) | `#111111` | `#ffffff` | (donote 저장소) |
| dogroo | 두 잎이 말린 새싹 | U+169E7 | `#3d8b46` | `#e6f2e9` | 진녹색 (webp) |
| docook | 숟가락 | U+16963 을 왼쪽으로 135도 | `#d9622b` | `#fbe9dd` | `#c4521d` |

새 앱의 바탕은 마크 색을 아주 옅게 푼 색(명도 90% 이상)으로 정한다.

## 아이콘 구성 (512 캔버스)

각 앱의 `assets/generate-mark.py` 가 마크 경로 하나로 모든 아이콘을 만든다. 마크는 획 끝의 둥근 머리까지 넣은 실제 그림 범위(`BOX`)로 맞춘다.

| 파일 | 바탕 | 마크 긴 변 | 용도 |
|---|---|---|---|
| `icon.svg` | 꽉 찬 단색 | 300px, 정중앙 | `icon-180`(iOS 홈 화면), `icon-192`, `icon-512` |
| `icon-maskable.svg` | 꽉 찬 단색 | 230px, 정중앙 | `icon-512-maskable` (안드로이드 적응형) |
| 파비콘 | 모서리 7 의 둥근 판(32 기준) | 21px | `favicon.png`(48), `favicon.ico`(16, 32, 48) |

- 마스커블 아이콘은 런처가 원, 둥근 사각형으로 잘라 낸다. 마크가 중앙 80% 원(지름 410px) 안에 들어가야 한다.
- 홈 화면 아이콘은 모서리를 깎거나 테두리를 넣지 않는다. 둥근 모양은 OS 가 만든다.
- 파비콘만 둥근 판을 그림에 넣는다. 어두운 탭에서도 마크가 보여야 해서다.

## 파일 구성 (각 앱 리포)

```
assets/
├── <앱>-mark.svg        # 마크(생성기 출력, 여백 없는 viewBox)
├── <앱>-text.svg|webp   # 워드마크 원본 (docook 은 generate-logo.mjs 가 출력)
├── icon.svg             # 생성기 출력
├── icon-maskable.svg    # 생성기 출력
└── generate-mark.py     # 마크 경로, 색, 그림 범위를 담은 생성기
frontend/public/
├── icons/icon-180.png, icon-192.png, icon-512.png, icon-512-maskable.png
├── favicon.png (48), favicon.ico (48, 32, 16)
└── logo-text.webp       # 앱 안 워드마크
```

## 재생성 명령

필요한 도구는 `rsvg-convert`(librsvg), `python3` + Pillow 이다.

```sh
python3 assets/generate-mark.py
```

- 마크를 고치면 `generate-mark.py` 의 `D`(경로)를 고치고, 그림 범위가 바뀌면 `BOX` 도 다시 잰다. 획 끝의 둥근 머리(굵기의 절반)까지 넣는다.
- docook 워드마크는 `generate-logo.mjs` 맨 위 주석대로 만든다(빈 폴더에 복사, `npm i opentype.js@1.3.4 @fontsource/quicksand@5.1.0`, `node generate-logo.mjs <출력폴더>`). 그 뒤 webp 로 바꾼다.

```sh
rsvg-convert -w 406 assets/docook-text.svg | magick - -define webp:lossless=true frontend/public/logo-text.webp
```

## 앱 안 워드마크

- 로그인 화면은 `.logo img { width: 170px; filter: var(--logo-filter); }` 로 쓴다.
- 헤더에 넣을 때는 높이 22~28px 로 쓴다.
- 다크 모드에서는 `--logo-filter: brightness(0) invert(0.85~0.9)` 로 밝은 회색으로 바꾼다. 라이트 모드 값은 `none` 이다. 토큰은 `index.html` 의 테마 토큰에 둔다.

## 새 앱 체크리스트

1. 바뭄 문자 하나를 골라 48 격자의 한 획으로 다시 그린다. 선 굵기 6.
2. 다른 앱의 `generate-mark.py` 를 복사해 `D`, `BOX`, 색, 출력 파일 이름을 바꾸고 실행한다.
3. 워드마크 SVG 를 만든다(Quicksand Bold, 영문 소문자).
4. `manifest.webmanifest` 의 `background_color`, `theme_color` 와 `index.html` 의 `apple-touch-icon`, `icon` 링크를 확인한다.
5. 앱 아이콘을 한 장에 나란히 놓고 마크의 크기와 무게감이 맞는지 본다.
   ```sh
   magick montage ../{donote,dogroo,docook}/frontend/public/icons/icon-512.png -geometry 256x256+8+8 /tmp/do-icons.png
   ```
6. 이 문서의 앱별 표에 새 앱을 더한다.

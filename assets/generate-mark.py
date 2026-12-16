#!/usr/bin/env python3
# 마크 생성기: 줄기에서 두 잎이 안으로 말려 드는 한 획 새싹(바뭄 문자 U+169E7 의 흐름)
# 48 격자, 선 굵기 6, 끝은 둥글게. 웹 아이콘과 파비콘을 한 번에 만든다
# 사용법: python3 assets/generate-mark.py   (저장소 어디서든, rsvg-convert 와 Pillow 필요)
import io
import os
import subprocess

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INK = '#3d8b46'
PAPER = '#e6f2e9'
STROKE = 6
D = ('M24,38.5 L24,22 '
     'M24,22 C24,14 20,9.5 14.5,9.5 C9.5,9.5 6.6,13.5 6.6,18 C6.6,22 9,24.6 12,24.6 C14.5,24.6 16,22.5 16,19.5 '
     'M24,22 C27,19 30,17.2 34,17.2 C38.5,17.2 41.5,21 41.5,25.5 C41.5,29.5 39.5,32.7 36.5,32.7 C34,32.7 32,30.5 32,27.5')
# 획 끝의 둥근 머리까지 넣은 실제 그림 범위(x, y, 너비, 높이)
BOX = (3.6, 6.5, 40.9, 35)


def stroke(color):
    return (f'<path d="{D}" fill="none" stroke="{color}" stroke-width="{STROKE}" '
            f'stroke-linecap="round" stroke-linejoin="round"/>')


def mark(color):
    x, y, w, h = BOX
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w:g}" height="{h:g}" '
            f'viewBox="{x:g} {y:g} {w:g} {h:g}">{stroke(color)}</svg>\n')


def placed(size, long, bg, rx=0):
    # 정사각 틀 가운데에 마크의 긴 변을 long 으로 놓는다
    x, y, w, h = BOX
    k = long / max(w, h)
    ox, oy = (size - w * k) / 2 - x * k, (size - h * k) / 2 - y * k
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {size} {size}">'
            f'<rect width="{size}" height="{size}" rx="{rx}" fill="{bg}"/>'
            f'<g transform="translate({ox:.2f} {oy:.2f}) scale({k:.4f})">{stroke(INK)}</g></svg>\n')


def png(svg, size):
    out = subprocess.run(['rsvg-convert', '-w', str(size), '-h', str(size)],
                         input=svg.encode(), capture_output=True, check=True).stdout
    return Image.open(io.BytesIO(out)).convert('RGBA')


def write(rel, text):
    with open(os.path.join(ROOT, rel), 'w') as f:
        f.write(text)


# 홈 화면 아이콘: 바탕을 꽉 채우고 iOS 와 안드로이드가 모서리를 깎는다
icon = placed(512, 300, PAPER)
# maskable 은 가운데 80% 원 안에 들어가야 잘리지 않는다
maskable = placed(512, 230, PAPER)
# 파비콘: 어두운 탭에서도 보이도록 둥근 판 위에 놓는다
favicon = placed(32, 21, PAPER, rx=7)
# README 제목 옆 아이콘: 앱 아이콘처럼 모서리를 둥글게 깎은 판
readme = placed(512, 300, PAPER, rx=114.5)

write('assets/dogroo-mark.svg', mark(INK))
write('assets/icon.svg', icon)
write('assets/icon-maskable.svg', maskable)
write('assets/readme/icon.svg', readme)

for size in (180, 192, 512):
    png(icon, size).convert('RGB').save(os.path.join(ROOT, f'frontend/public/icons/icon-{size}.png'))
png(maskable, 512).convert('RGB').save(os.path.join(ROOT, 'frontend/public/icons/icon-512-maskable.png'))
png(favicon, 48).save(os.path.join(ROOT, 'frontend/public/favicon.png'))
ico = [png(favicon, s) for s in (16, 32, 48)]
ico[2].save(os.path.join(ROOT, 'frontend/public/favicon.ico'), sizes=[(16, 16), (32, 32), (48, 48)],
            append_images=ico[:2])
print('ok')

// 화면 자판이 오르면 보이는 영역만 줄어든다. 그 위치와 높이, 자판이 떠 있는지를 문서 뿌리에 내보내 시트와 토스트가 따라가게 한다
// 시트는 Shadow DOM 안이라 클래스 대신 상속되는 CSS 변수(--vv-top, --vv-height, --safe-bottom)로 읽는다

/** 자판이 없을 때의 보이는 높이. iOS 설치 앱은 자판이 오르면 innerHeight 도 줄어 그것과 견줄 수 없다 */
let tallest = 0;
let wide = 0;

function keyboardUp(vv: VisualViewport): boolean {
  // 확대한 화면은 자판과 견줄 수 없다
  if (Math.abs(vv.scale - 1) > 0.01) return false;
  // 화면을 돌리면 다시 잰다
  if (vv.width !== wide) {
    wide = vv.width;
    tallest = 0;
  }
  tallest = Math.max(tallest, vv.height, document.documentElement.clientHeight);
  return tallest - vv.height > 120;
}

export function trackViewport(): void {
  const vv = window.visualViewport;
  if (!vv) return;
  const root = document.documentElement;
  const update = (): void => {
    root.style.setProperty('--vv-top', `${vv.offsetTop}px`);
    root.style.setProperty('--vv-height', `${vv.height}px`);
    root.classList.toggle('kb', keyboardUp(vv));
  };
  update();
  vv.addEventListener('resize', update);
  vv.addEventListener('scroll', update);
}

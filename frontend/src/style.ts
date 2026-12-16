import { css } from 'lit';

// 컴포넌트 공통 기반 - 테마 색상 변수는 index.html의 :root에서 상속받는다
export const tokens = css`
  :host {
    font-family: -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', sans-serif;
    color: var(--text);
    -webkit-tap-highlight-color: transparent;
  }
  * {
    box-sizing: border-box;
  }
`;

// 공용 컴포넌트 스타일 (버튼·입력·카드·배지·시트)
export const ui = css`
  button, .btn {
    font: inherit;
    border: none;
    cursor: pointer;
    -webkit-touch-callout: none;
    user-select: none;
  }
  .btn-primary {
    background: var(--green);
    color: #fff;
    border-radius: 12px;
    padding: 13px 18px;
    font-size: 1rem;
    font-weight: 700;
    width: 100%;
  }
  .btn-soft {
    background: var(--green-soft);
    color: var(--green);
    border-radius: 10px;
    padding: 9px 14px;
    font-weight: 700;
    font-size: 0.9rem;
  }
  .btn-ghost {
    background: none;
    color: var(--text-sub);
    padding: 8px;
    font-size: 0.88rem;
  }
  input, select, textarea {
    font: inherit;
    color: var(--text);
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 11px 12px;
    width: 100%;
  }
  input:focus, select:focus, textarea:focus {
    outline: 2px solid var(--green);
    outline-offset: -1px;
    border-color: transparent;
  }
  .card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 14px 16px;
  }
  .sub {
    color: var(--text-sub);
    font-size: 0.85rem;
  }
  a {
    color: inherit;
    text-decoration: none;
  }
  /* 애플 스타일 세그먼티드 컨트롤 */
  .segmented {
    display: flex;
    background: var(--border);
    border-radius: 10px;
    padding: 2px;
    gap: 2px;
  }
  .segmented button {
    flex: 1;
    padding: 7px 0;
    border-radius: 8px;
    background: none;
    color: var(--text-sub);
    font-size: 0.86rem;
    font-weight: 600;
  }
  .segmented button.on {
    background: var(--surface);
    color: var(--text);
    font-weight: 700;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
  }
  /* 로딩 스켈레톤 */
  .skeleton {
    background: linear-gradient(90deg, var(--border) 25%, color-mix(in srgb, var(--border) 40%, var(--surface)) 50%, var(--border) 75%);
    background-size: 200% 100%;
    animation: shimmer 1.2s infinite;
    border-radius: 8px;
  }
  @keyframes shimmer {
    from { background-position: 200% 0; }
    to { background-position: -200% 0; }
  }
`;

// 바텀시트 공통 스타일 (Lit 시트 컴포넌트용)
// 오르내림은 sheet-base.ts 가 Web Animations 로 한다
export const sheet = css`
  /* 화면 자판이 오르면 보이는 영역에 맞춰 줄어든다 (viewport.ts) */
  .overlay {
    position: fixed;
    left: 0;
    right: 0;
    top: var(--vv-top, 0px);
    height: var(--vv-height, 100dvh);
    z-index: 100;
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }
  /* 화면 자판 둘레로 비치는 뒤도 어둡게 하도록 보이는 영역이 아니라 화면 전체를 덮는다 */
  .dim {
    position: fixed;
    left: 0;
    right: 0;
    top: 0;
    height: 100lvh;
    background: rgba(0, 0, 0, 0.4);
  }
  .panel {
    position: relative;
    background: var(--bg);
    width: 100%;
    max-height: 88%;
    border-radius: 18px 18px 0 0;
    display: flex;
    flex-direction: column;
    transition: transform 0.4s cubic-bezier(0.32, 0.72, 0, 1);
  }
  .panel.held { transition: none; }
  /* 화면 자판 둘레로 시트 아래가 비치지 않게 시트 바탕을 화면 아래까지 잇는다 */
  .panel::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    top: 100%;
    height: 100lvh;
    background: var(--bg);
    pointer-events: none;
  }
  .drag-zone {
    touch-action: none;
    flex-shrink: 0;
    cursor: grab;
  }
  .grabber {
    width: 38px;
    height: 5px;
    border-radius: 999px;
    background: var(--border);
    margin: 8px auto 2px;
  }
  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 16px;
  }
  .panel-head h2 { font-size: 1.05rem; margin: 0; }
  .panel-body {
    overflow-y: auto;
    padding: 0 16px calc(20px + var(--safe-bottom, 0px));
    -webkit-overflow-scrolling: touch;
  }
`;

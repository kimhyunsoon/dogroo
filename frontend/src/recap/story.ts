import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { state } from 'lit/decorators.js';
import { parseHash } from '../router.js';

// 한 해 리캡의 넘김 틀: 오른쪽을 누르면 다음, 왼쪽은 이전, 누르고 있으면 멈춘다.
// 카드마다 주소(#/recap?year=&s=)를 두어 뒤로 스와이프하면 이전 카드로 간다
export interface Slide {
  bg: string;
  fg: string;
  hl?: string;
  card?: string;
  cardFg?: string;
  duration?: number;
  last?: boolean;
  body: TemplateResult;
}

const DURATION = 6500;
const HOME = '#/today';
const HOLD_MS = 180;
const WEEKDAYS = '일월화수목금토';

// 'YYYY-MM-DD' → '7월 12일' (요일을 붙이면 '7월 12일 일요일')
export function monthDay(s: string, withWeekday = false): string {
  const d = new Date(`${s}T00:00:00`);
  return `${d.getMonth() + 1}월 ${d.getDate()}일${withWeekday ? ` ${WEEKDAYS[d.getDay()]}요일` : ''}`;
}

export const weekdayName = (i: number): string => WEEKDAYS[i] ?? '';
export const fmt = (n: number): string => n.toLocaleString('ko-KR');

// 12월에는 올해, 1월에는 지난해 리캡을 띠로 보인다
export function bannerYear(now = new Date()): number | null {
  if (now.getMonth() === 11) return now.getFullYear();
  if (now.getMonth() === 0) return now.getFullYear() - 1;
  return null;
}

// 설정의 다시 보기: 12월이면 올해, 그 밖에는 지난해
export function latestYear(now = new Date()): number {
  return now.getMonth() === 11 ? now.getFullYear() : now.getFullYear() - 1;
}

// 막대 그래프 (가장 큰 값을 강조)
export function bars(values: number[], labels: string[], from = 0): TemplateResult {
  const max = Math.max(1, ...values);
  const top = values.indexOf(Math.max(...values));
  return html`<div class="chart">
    ${values.map((v, k) =>
      k < from
        ? nothing
        : html`<div class=${k === top ? 'top-bar' : ''} style="--d:${k - from}">
            <i style="--h:${Math.max(2, (v / max) * 100)}%"></i><small>${labels[k]}</small>
          </div>`,
    )}
  </div>`;
}

export const storyStyles = css`
  :host {
    position: fixed; inset: 0; z-index: 50; display: block; background: #000;
    -webkit-user-select: none; user-select: none;
    word-break: keep-all; overflow-wrap: anywhere;
  }
  .stage {
    position: absolute; inset: 0; margin: 0 auto; max-width: 480px; overflow: hidden;
    background: var(--bg); color: var(--fg);
    transition: background 0.5s ease, color 0.5s ease;
  }
  @media (min-width: 600px) {
    .stage {
      inset: 24px auto; left: 50%; translate: -50% 0; height: calc(100% - 48px);
      width: auto; max-width: none; aspect-ratio: 9 / 19.5; border-radius: 28px;
    }
  }
  .bars { position: absolute; z-index: 5; left: 12px; right: 12px; top: calc(env(safe-area-inset-top) + 10px); display: flex; gap: 4px; }
  .bars span { flex: 1; height: 3px; border-radius: 2px; background: color-mix(in srgb, var(--fg) 28%, transparent); overflow: hidden; }
  .bars i { display: block; height: 100%; width: 0; background: var(--fg); }
  .head {
    position: absolute; z-index: 6; left: 16px; right: 8px; top: calc(env(safe-area-inset-top) + 22px);
    display: flex; align-items: center; justify-content: space-between;
  }
  .head button { width: 40px; height: 40px; border: 0; background: none; color: inherit; font: inherit; font-size: 26px; line-height: 1; cursor: pointer; }
  .logo {
    display: block; height: var(--lh, 20px); aspect-ratio: var(--ar); background: currentColor;
    -webkit-mask: var(--src) center / contain no-repeat; mask: var(--src) center / contain no-repeat;
  }
  .slide {
    position: absolute; inset: 0;
    padding: calc(env(safe-area-inset-top) + 84px) 28px calc(env(safe-area-inset-bottom) + 40px);
    display: flex; flex-direction: column; justify-content: center; gap: 14px;
  }
  .tap { position: absolute; inset: 0; z-index: 4; display: flex; }
  .tap div { flex: 1; }
  .tap div:last-child { flex: 2; }

  .in { opacity: 0; transform: translateY(26px); }
  .on .in { animation: rise 0.7s cubic-bezier(0.2, 0.9, 0.25, 1.15) forwards; animation-delay: calc(var(--d, 0) * 140ms + 120ms); }
  @keyframes rise { to { opacity: 1; transform: none; } }
  .pop { opacity: 0; transform: scale(0.4) rotate(-8deg); }
  .on .pop { animation: pop 0.8s cubic-bezier(0.2, 1.4, 0.3, 1) forwards; animation-delay: calc(var(--d, 0) * 90ms + 200ms); }
  @keyframes pop { to { opacity: 1; transform: none; } }
  .paused * { animation-play-state: paused !important; }

  .kicker { font-size: 17px; font-weight: 700; line-height: 1.4; opacity: 0.9; margin: 0; text-wrap: balance; }
  .huge { font-size: clamp(72px, 26vw, 132px); font-weight: 900; line-height: 0.9; letter-spacing: -0.04em; margin: 0; }
  .big { font-size: clamp(40px, 12vw, 60px); font-weight: 900; line-height: 1.02; letter-spacing: -0.03em; margin: 0; text-wrap: balance; }
  .mid { font-size: 26px; font-weight: 800; line-height: 1.2; letter-spacing: -0.02em; margin: 0; text-wrap: balance; }
  .sub { font-size: 16px; font-weight: 600; line-height: 1.5; opacity: 0.85; margin: 0; text-wrap: pretty; }
  .unit { font-size: 0.38em; font-weight: 800; letter-spacing: 0; margin-left: 4px; }
  .hl { color: var(--hl); }
  .center { text-align: center; }

  .rank { display: flex; flex-direction: column; gap: 10px; margin: 8px 0 0; padding: 0; }
  .rank li { list-style: none; display: flex; align-items: baseline; gap: 14px; font-weight: 800; }
  .rank b { width: 26px; font-size: 20px; opacity: 0.6; }
  .rank span { flex: 1; font-size: 24px; letter-spacing: -0.02em; }
  .rank em { font-style: normal; font-size: 18px; opacity: 0.8; }
  .rank li:first-child span { font-size: 34px; color: var(--hl); }

  .chart { display: flex; align-items: flex-end; gap: 6px; height: 200px; margin-top: 18px; }
  .chart div { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 6px; height: 100%; }
  .chart i { display: block; width: 100%; border-radius: 6px 6px 2px 2px; background: color-mix(in srgb, var(--fg) 30%, transparent); height: 0; }
  .on .chart i { animation: grow 0.9s cubic-bezier(0.2, 0.9, 0.3, 1) forwards; animation-delay: calc(var(--d, 0) * 50ms + 300ms); }
  .chart .top-bar i { background: var(--hl); }
  .chart small { font-size: 11px; font-weight: 700; opacity: 0.7; }
  @keyframes grow { from { height: 0; } to { height: var(--h); } }

  .ph { background: color-mix(in srgb, var(--fg) 15%, transparent) center / cover no-repeat; }
  .ph.empty { display: flex; align-items: center; justify-content: center; }
  .ph.empty svg { width: 46%; opacity: 0.45; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
  .grid .ph { aspect-ratio: 1; border-radius: 12px; }
  .circle { width: 62vw; max-width: 260px; aspect-ratio: 1; border-radius: 50%; align-self: center; }

  .btns { display: flex; flex-direction: column; gap: 10px; margin-top: 10px; position: relative; z-index: 6; }
  .btns a, .btns button {
    display: block; text-align: center; padding: 16px; border-radius: 999px; border: 0;
    font: inherit; font-size: 17px; font-weight: 800; text-decoration: none; cursor: pointer;
  }
  .btns .primary { background: var(--fg); color: var(--bg); }
  .btns .ghost { background: color-mix(in srgb, var(--fg) 14%, transparent); color: var(--fg); }

  .card {
    border-radius: 24px; padding: 22px; background: var(--card); color: var(--card-fg);
    display: grid; grid-template-columns: 1fr 1fr; gap: 16px 12px; margin: 0;
  }
  .card .top { grid-column: 1 / -1; display: flex; justify-content: space-between; align-items: center; font-weight: 900; font-size: 15px; }
  .card dt { font-size: 12px; font-weight: 700; opacity: 0.7; }
  .card dd { font-size: 22px; font-weight: 900; letter-spacing: -0.02em; margin: 2px 0 0; }

  .deco { position: absolute; pointer-events: none; }
  .loading { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 700; }
`;

// 앱의 리캡 화면은 이것을 이어받아 slides() 와 logo() 만 정한다
export abstract class RecapStory extends LitElement {
  @state() protected index = 0;
  @state() private paused = false;

  private raf = 0;
  private t0 = 0;
  private left = DURATION;
  private holdTimer = 0;
  private downAt = 0;

  protected abstract slides(): Slide[];
  protected abstract logo(): TemplateResult;

  connectedCallback(): void {
    super.connectedCallback();
    addEventListener('keydown', this.onKey);
    addEventListener('hashchange', this.onHash);
  }

  disconnectedCallback(): void {
    removeEventListener('keydown', this.onKey);
    removeEventListener('hashchange', this.onHash);
    cancelAnimationFrame(this.raf);
    super.disconnectedCallback();
  }

  // 주소의 카드 번호(없으면 첫 카드)
  private slideInHash(): number | null {
    const { path, params } = parseHash(location.hash);
    if (path !== '#/recap') return null;
    return Number(params.get('s')) || 0;
  }

  // 데이터가 오면 주소의 카드부터 튼다
  protected restart(): void {
    this.show(this.slideInHash() ?? 0);
  }

  // 리캡에 들어오기 전 화면으로 (카드마다 쌓인 기록을 한 번에 건너뛴다)
  protected close(): void {
    const steps = this.index + 1;
    if (history.length > steps) history.go(-steps);
    else location.hash = HOME;
  }

  private onHash = (): void => {
    const n = this.slideInHash();
    if (n !== null && n !== this.index) this.show(n);
  };

  private onKey = (e: KeyboardEvent): void => {
    if (e.key === 'ArrowRight') this.go(this.index + 1);
    if (e.key === 'ArrowLeft') this.go(this.index - 1);
    if (e.key === 'Escape') this.close();
  };

  // 다음 카드는 새 주소로 쌓고, 이전 카드는 뒤로 가기와 같은 길로 간다
  private go(n: number): void {
    const list = this.slides();
    if (n < 0 || n >= list.length || n === this.index) return;
    if (n === this.index - 1 && history.length > 1) {
      history.back();
      return;
    }
    const { params } = parseHash(location.hash);
    params.set('s', String(n));
    location.hash = `#/recap?${params.toString()}`;
  }

  private show(n: number): void {
    const list = this.slides();
    if (list.length === 0) return;
    const i = Math.max(0, Math.min(n, list.length - 1));
    this.index = i;
    const s = list[i]!;
    this.left = s.last ? Infinity : (s.duration ?? DURATION);
    this.t0 = performance.now();
    this.tick();
  }

  private tick(): void {
    cancelAnimationFrame(this.raf);
    const step = (now: number): void => {
      const list = this.slides();
      const s = list[this.index];
      if (!s) return;
      if (!this.paused) this.left -= now - this.t0;
      this.t0 = now;
      const total = s.duration ?? DURATION;
      const fill = this.renderRoot.querySelectorAll<HTMLElement>('.bars i')[this.index];
      if (fill) fill.style.width = s.last ? '100%' : `${Math.min(100, (1 - this.left / total) * 100)}%`;
      if (this.left <= 0) return this.go(this.index + 1);
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  private onDown = (): void => {
    this.downAt = performance.now();
    this.holdTimer = window.setTimeout(() => { this.paused = true; }, HOLD_MS);
  };

  private onUp = (e: PointerEvent): void => {
    clearTimeout(this.holdTimer);
    const held = performance.now() - this.downAt > HOLD_MS;
    this.paused = false;
    if (!held) this.go(this.index + Number((e.target as HTMLElement).dataset.go ?? 1));
  };

  // 새로 그려진 카드에만 등장 움직임과 숫자 세기를 건다
  private shown: Element | null = null;

  protected updated(_changed: PropertyValues): void {
    const slide = this.renderRoot.querySelector('.slide');
    if (!slide || slide === this.shown) return;
    this.shown = slide;
    slide.classList.remove('on');
    requestAnimationFrame(() => requestAnimationFrame(() => slide.classList.add('on')));
    this.countUp(slide);
  }

  private countUp(root: Element): void {
    root.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => {
      const to = Number(el.dataset.count);
      el.textContent = '0';
      window.setTimeout(() => {
        const start = performance.now();
        const frame = (now: number): void => {
          const p = Math.min(1, (now - start) / 1200);
          el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - p, 3))));
          if (p < 1) requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }, Number(el.dataset.delay ?? 300));
    });
  }

  // 카드 몸통과 머리, 진행 막대
  protected renderStory(): TemplateResult {
    const list = this.slides();
    const s = list[this.index];
    if (!s) return html``;
    const vars = `--bg:${s.bg};--fg:${s.fg};--hl:${s.hl ?? s.fg};--card:${s.card ?? s.fg};--card-fg:${s.cardFg ?? s.bg}`;
    return html`
      <div class="stage ${this.paused ? 'paused' : ''}" style=${vars}>
        <div class="bars">${list.map((_, k) => html`<span><i style="width:${k < this.index ? '100%' : '0'}"></i></span>`)}</div>
        <div class="head">${this.logo()}<button aria-label="닫기" @click=${(): void => this.close()}>&times;</button></div>
        ${list.map((x, k) => (k === this.index ? html`<section class="slide">${x.body}</section>` : nothing))}
        ${s.last
          ? nothing
          : html`<div class="tap" @pointerdown=${this.onDown} @pointerup=${this.onUp} @pointercancel=${(): void => { clearTimeout(this.holdTimer); this.paused = false; }}>
              <div data-go="-1"></div><div data-go="1"></div>
            </div>`}
      </div>
    `;
  }

  protected renderMessage(text: string): TemplateResult {
    return html`<div class="loading">
      <div class="head"><span></span><button aria-label="닫기" @click=${(): void => this.close()}>&times;</button></div>
      ${text}
    </div>`;
  }

  protected replay(): void {
    if (this.index > 0 && history.length > this.index) history.go(-this.index);
    else this.show(0);
  }
}

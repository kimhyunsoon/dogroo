import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { state } from 'lit/decorators.js';
import { pushModal } from '../ui.js';

// 바텀시트 공통 베이스
// - 열기: openSheet() 로 히스토리 등록(pushModal)과 배경 스크롤 잠금
// - 닫기: 닫기 버튼, 배경 탭, 핸들 아래로 끌기나 튕기기, 뒤로 가기(스와이프)가 모두 같은 경로
// - 여는 것과 닫는 것은 같은 곡선과 길이로 움직이고, 닫힘 애니메이션 뒤 onClosed() 호출
/** 오르내림의 길이와 곡선. 끌다 놓았을 때 돌아오는 움직임(style.ts 의 .panel)과 같다 */
const SLIDE_MS = 400;
const SLIDE_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
/** 이만큼(px) 끌거나 이보다 빠르게(px/ms) 내리면 닫힌다 */
const FAR = 90;
const FLICK = 0.5;
/** 놓기 전에 이만큼(ms) 멈춰 있었으면 튕긴 것으로 보지 않는다 */
const STILL_MS = 100;

export abstract class SheetBase extends LitElement {
  @state() protected open = false;
  @state() protected closing = false;
  @state() private dragY = 0;
  @state() private held = false;

  private closeFn?: () => void;
  private dragStartY = -1;
  /** 빠르기를 재는 마지막 자리와 때 */
  private last = { y: 0, at: 0, speed: 0 };

  protected abstract get sheetTitle(): string;
  protected abstract renderBody(): TemplateResult;
  // 헤더와 본문 사이 고정 영역 (예: 검색창)
  protected renderBelowHead(): TemplateResult | typeof nothing {
    return nothing;
  }
  // 닫힘 애니메이션까지 끝난 뒤 호출 (Promise resolve 지점)
  protected onClosed(): void {}
  // 닫기 직전 확인이 필요하면 true 반환 (예: 저장 안 된 변경사항)
  protected async shouldBlockClose(): Promise<boolean> {
    return false;
  }
  // 서브클래스에서 패널 높이 고정이 필요하면 지정 (예: '78dvh')
  protected panelHeight: string | null = null;

  protected openSheet(): void {
    this.open = true;
    this.closing = false;
    this.dragY = 0;
    this.closeFn = pushModal(() => void this.animateOut());
    // 하위 클래스가 updated() 를 덮어도 열리게 그린 뒤에 움직인다
    void this.updateComplete.then(() => {
      if (this.open && !this.closing) void this.slide(true);
    });
  }

  protected requestClose(): void {
    this.closeFn?.();
  }

  // 시트는 투명도 없이 바닥에서 오르내리고, 뒤를 어둡게 하는 칸만 옅어진다
  private slide(open: boolean): Promise<unknown> {
    const panel = this.renderRoot.querySelector<HTMLElement>('.panel');
    const dim = this.renderRoot.querySelector<HTMLElement>('.dim');
    if (!panel || !dim) return Promise.resolve();
    const at = getComputedStyle(panel).transform;
    const shade = getComputedStyle(dim).opacity;
    for (const a of [...panel.getAnimations(), ...dim.getAnimations()]) a.cancel();
    const how = { duration: SLIDE_MS, easing: SLIDE_EASE, fill: 'forwards' as const };
    const fade = dim.animate(open ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: shade }, { opacity: 0 }], how);
    const tall = panel.offsetHeight;
    // 닫을 때는 화면 맨 아래 밖까지 내려간다. 자판이 함께 내려가 화면이 길어져도 다 숨은 뒤에 사라진다
    const gone = Math.max(tall, screen.height - panel.getBoundingClientRect().top);
    const move = panel.animate(
      open
        ? [{ transform: `translateY(${tall}px)` }, { transform: 'none' }]
        : [{ transform: at === 'none' ? 'none' : at }, { transform: `translateY(${gone}px)` }],
      how,
    );
    return Promise.all([fade.finished, move.finished]).then(
      () => {
        // 다 열린 뒤에는 움직임을 풀어야 손잡이를 끄는 자리가 보인다
        if (open) for (const a of [...panel.getAnimations(), ...dim.getAnimations()]) a.cancel();
      },
      () => {},
    );
  }

  private async animateOut(): Promise<void> {
    if (await this.shouldBlockClose()) {
      // 사용자가 닫기를 취소 - 히스토리를 복원해 모달 유지
      this.dragY = 0;
      this.closeFn = pushModal(() => void this.animateOut());
      return;
    }
    // 시트와 자판은 함께 내려간다. 자판이 내려가며 보이는 영역이 커져도 시트가 따라 튀지 않게 틀의 높이를 지금대로 둔다
    const overlay = this.renderRoot.querySelector<HTMLElement>('.overlay');
    if (overlay) overlay.style.height = `${overlay.getBoundingClientRect().height}px`;
    const active = (this.renderRoot as ShadowRoot).activeElement;
    if (active instanceof HTMLElement) active.blur();
    this.closing = true;
    await this.slide(false);
    if (overlay) overlay.style.height = '';
    // 닫히는 동안 다시 열렸으면 그대로 둔다
    if (!this.closing) return;
    this.open = false;
    this.closing = false;
    this.dragY = 0;
    this.onClosed();
  }

  // 핸들(그래버, 헤더)을 아래로 끌면 손가락을 따라 내려가고, 놓으면 닫히거나 돌아온다. 버튼 위에서는 끌기를 시작하지 않는다
  private onDragStart = (e: PointerEvent): void => {
    if ((e.target as HTMLElement).closest('button') || this.closing) return;
    this.dragStartY = e.clientY;
    this.held = true;
    this.last = { y: e.clientY, at: e.timeStamp, speed: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  private onDragMove = (e: PointerEvent): void => {
    if (this.dragStartY < 0) return;
    this.dragY = Math.max(0, e.clientY - this.dragStartY);
    const dt = e.timeStamp - this.last.at;
    if (dt > 0) this.last = { y: e.clientY, at: e.timeStamp, speed: (e.clientY - this.last.y) / dt };
  };

  private onDragEnd = (e: PointerEvent): void => {
    if (this.dragStartY < 0) return;
    this.dragStartY = -1;
    this.held = false;
    // 놓기 직전까지 빠르게 내리고 있었으면 튕긴 것으로 본다. 멈췄다 놓으면 끈 거리로만 가린다
    const flick = e.type === 'pointerup' && e.timeStamp - this.last.at < STILL_MS && this.last.speed > FLICK;
    if (this.dragY > FAR || (this.dragY > 10 && flick)) this.requestClose();
    else this.dragY = 0;
  };

  render(): TemplateResult | typeof nothing {
    if (!this.open) return nothing;
    const style =
      (this.panelHeight ? `height:${this.panelHeight};` : '') +
      (this.dragY > 0 && !this.closing ? `transform:translateY(${this.dragY}px);` : '');
    return html`
      <div class="overlay ${this.closing ? 'closing' : ''}">
        <div class="dim" @click=${(): void => this.requestClose()}></div>
        <div class="panel ${this.held ? 'held' : ''}" style=${style}>
          <div
            class="drag-zone"
            @pointerdown=${this.onDragStart}
            @pointermove=${this.onDragMove}
            @pointerup=${this.onDragEnd}
            @pointercancel=${this.onDragEnd}
          >
            <div class="grabber"></div>
            <div class="panel-head">
              <h2>${this.sheetTitle}</h2>
              <button class="btn-ghost" @click=${(): void => this.requestClose()}>닫기</button>
            </div>
          </div>
          ${this.renderBelowHead()}
          <div class="panel-body">${this.renderBody()}</div>
        </div>
      </div>
    `;
  }
}

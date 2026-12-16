import { LitElement, html, css, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { tokens } from '../style.js';
import { icon } from '../icons.js';

const TABS = [
  { hash: '#/today', label: '오늘', icon: 'droplet' },
  { hash: '#/plants', label: '식물', icon: 'list' },
  { hash: '#/settings', label: '설정', icon: 'settings' },
] as const;

// 하단 탭바. 본문 위에 떠 있다
@customElement('tab-bar')
export class TabBar extends LitElement {
  static styles = [
    tokens,
    css`
      /* 화면 아래 모서리가 둥근 기기에서 양 끝이 잘려 보이지 않게 가장자리에서 띄운다 */
      :host {
        position: fixed;
        left: max(16px, env(safe-area-inset-left));
        right: max(16px, env(safe-area-inset-right));
        bottom: max(12px, env(safe-area-inset-bottom));
        max-width: 300px;
        margin: 0 auto;
        z-index: 50;
        display: flex;
        gap: 4px;
        padding: 6px;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 26px;
        box-shadow: 0 10px 32px rgba(0, 0, 0, 0.14);
      }
      button {
        flex: 1;
        display: flex; flex-direction: column; align-items: center; gap: 2px;
        padding: 6px 0 5px;
        border-radius: 20px;
        background: none; border: none; cursor: pointer;
        color: var(--text-sub);
        font-size: 0.68rem;
        font-family: inherit;
        transition: background-color 0.15s, color 0.15s, transform 0.1s;
      }
      button:active { transform: scale(0.97); }
      button.on { color: var(--green); background: var(--green-soft); font-weight: 700; }
    `,
  ];

  @property() active = '';

  // 탭바가 있는 동안 토스트가 그 위에 뜨게 문서 뿌리에 알린다 (index.html 의 html.dock)
  connectedCallback(): void {
    super.connectedCallback();
    document.documentElement.classList.add('dock');
  }

  disconnectedCallback(): void {
    document.documentElement.classList.remove('dock');
    super.disconnectedCallback();
  }

  render(): TemplateResult {
    return html`
      ${TABS.map(
        (t) => html`
          <button
            class=${this.active.startsWith(t.hash) ? 'on' : ''}
            @click=${(): void => { location.hash = t.hash; }}
          >
            ${icon(t.icon, 21)}
            <span>${t.label}</span>
          </button>
        `,
      )}
    `;
  }
}

import { css, html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { api } from '../api.js';
import { RecapStory, bars, fmt, markRecapSeen, monthDay, storyStyles, weekdayName, type Slide } from '../recap/story.js';

// 리캡 끝의 '페이지 보기' 가 여는 donote 페이지. 비어 있으면 버튼을 숨긴다
const PAGE_URL = 'https://donote.sudosoon.org/#/s/8OPfhmABSfAyCogdYghBnOOq2BoUb6tZ/p_v4hv5vga';

interface PlantCard { name: string; date: string | null; photo: string | null }
interface Recap {
  year: string;
  total: number;
  days: number;
  plants: number;
  months: number[];
  topDay: { date: string; count: number; wd: string; plants: (string | null)[] } | null;
  weekdays: number[];
  groups: { name: string; count: number }[];
  topPlant: { name: string; count: number; photo: string | null }[];
  streak: { days: number; from: string; to: string } | null;
  gap: { days: number; from: string | null; to: string | null } | null;
  repot: { total: number; plants: number; topDay: string | null; topCount: number };
  new: PlantCard[];
  gone: PlantCard[];
  living: number;
  oldest: { name: string; since: string; photo: string | null } | null;
}

const C = {
  forest: '#123222', lime: '#c9f26b', water: '#7fd0ff', deep: '#0b2a3d', paper: '#f2efe3',
  ink: '#142417', moss: '#3d7a4a', pink: '#ffb3c7', soil: '#5b3a24', night: '#2a2a2e',
};

const SPROUT =
  'M24,38.5 L24,22 M24,22 C24,14 20,9.5 14.5,9.5 C9.5,9.5 6.6,13.5 6.6,18 C6.6,22 9,24.6 12,24.6 C14.5,24.6 16,22.5 16,19.5 ' +
  'M24,22 C27,19 30,17.2 34,17.2 C38.5,17.2 41.5,21 41.5,25.5 C41.5,29.5 39.5,32.7 36.5,32.7 C34,32.7 32,30.5 32,27.5';

const mark = (stroke = 'currentColor', width = 5): TemplateResult => html`<svg viewBox="3.6 6.5 40.9 35">
  <path d=${SPROUT} fill="none" stroke=${stroke} stroke-width=${width} stroke-linecap="round" stroke-linejoin="round"></path>
</svg>`;

// 사진이 없으면 마크를 옅게 둔다
const tile = (src: string | null, cls: string, d: number): TemplateResult =>
  src
    ? html`<div class="ph ${cls}" style="--d:${d};background-image:url('/api/files/${src}')"></div>`
    : html`<div class="ph empty ${cls}" style="--d:${d}">${mark()}</div>`;

const photo = (src: string | null): string => (src ? `background-image:url('/api/files/${src}')` : '');

@customElement('recap-view')
export class RecapView extends RecapStory {
  static styles = [
    storyStyles,
    css`
      .soil { position: absolute; left: -10%; right: -10%; bottom: -40px; height: 34%; border-radius: 50% 50% 0 0 / 40px 40px 0 0; background: #0a2216; }
      .sprout { position: absolute; left: 50%; bottom: calc(34% - 46px); width: min(74%, 38vh); translate: -50% 0; overflow: visible; }
      .sprout path { stroke-dasharray: 1; stroke-dashoffset: 1; }
      .on .sprout path { animation: draw 1.8s cubic-bezier(0.5, 0, 0.2, 1) 0.3s forwards; }
      @keyframes draw { to { stroke-dashoffset: 0; } }
      .pollen { width: 8px; height: 8px; border-radius: 50%; background: var(--hl); opacity: 0; }
      .on .pollen { animation: float 5s ease-out infinite; }
      @keyframes float { 0% { opacity: 0; transform: translateY(0); } 20% { opacity: 0.8; } 100% { opacity: 0; transform: translateY(-220px); } }
      .slide:has(.intro) { justify-content: flex-start; }
      .intro { display: flex; flex-direction: column; gap: 10px; }
      .drop { border-radius: 50% 50% 50% 50% / 62% 62% 38% 38%; background: var(--hl); opacity: 0; }
      .on .drop { animation: fall 2.6s ease-in infinite; }
      @keyframes fall { 0% { transform: translateY(-120px); opacity: 0; } 15% { opacity: 0.9; } 100% { transform: translateY(110vh); opacity: 0.9; } }
      .wd { display: flex; justify-content: space-between; align-items: flex-end; height: 150px; margin-top: 18px; }
      .wd div { display: flex; flex-direction: column; align-items: center; gap: 8px; font-weight: 800; }
      .wd i { display: block; border-radius: 50%; background: color-mix(in srgb, var(--fg) 25%, transparent); }
      .wd .best i { background: var(--hl); }
      .names { display: flex; flex-wrap: wrap; gap: 6px 8px; margin-top: 6px; }
      .names span { font-size: 14px; font-weight: 700; padding: 6px 12px; border-radius: 999px; background: color-mix(in srgb, var(--fg) 14%, transparent); }
      .gone .ph { filter: grayscale(1) contrast(0.9); opacity: 0.75; }
      .blob { border-radius: 50%; background: var(--hl); opacity: 0.9; }
      @media (prefers-reduced-motion: reduce) { .sprout path { stroke-dashoffset: 0; } .pollen, .drop { display: none; } }
    `,
  ];

  @property({ type: Number }) year = new Date().getFullYear();
  @state() private data: Recap | null = null;
  @state() private failed = false;
  private built: Slide[] = [];

  connectedCallback(): void {
    super.connectedCallback();
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.data = await api<Recap>(`/api/recap/${this.year}`);
      this.built = this.build(this.data);
      if (this.built.length > 0) markRecapSeen(this.year);
      this.restart();
    } catch {
      this.failed = true;
    }
  }

  protected logo(): TemplateResult {
    return html`<i class="logo" style="--src:url(/logo-text.webp);--ar:406/111"></i>`;
  }

  protected slides(): Slide[] {
    return this.built;
  }

  private build(R: Recap): Slide[] {
    if (R.total === 0) return [];
    const out: Slide[] = [];
    const topMonth = R.months.indexOf(Math.max(...R.months));
    const bestWd = R.weekdays.indexOf(Math.max(...R.weekdays));
    const wmax = Math.max(1, ...R.weekdays);

    out.push({ bg: C.forest, fg: C.paper, hl: C.lime, duration: 7000, body: html`
      <div class="soil"></div>
      ${[18, 34, 66, 82].map((x, k) => html`<i class="deco pollen" style="left:${x}%;bottom:${30 + (k % 2) * 8}%;animation-delay:${1.6 + k * 0.7}s"></i>`)}
      <svg class="sprout" viewBox="3.6 6.5 40.9 35"><path pathLength="1" d=${SPROUT} fill="none" stroke=${C.lime} stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"></path></svg>
      <div class="intro">
        <p class="kicker in" style="--d:6">한 해 동안 키운 정원</p>
        <h1 class="huge in hl" style="--d:7">${R.year}</h1>
        <p class="mid in" style="--d:8">얼마나 자랐는지<br>같이 볼까요?</p>
      </div>` });

    out.push({ bg: C.lime, fg: C.ink, hl: C.forest, body: html`
      <p class="kicker in" style="--d:0">올해 화분에 물을 준 횟수</p>
      <p class="huge in" style="--d:1"><span data-count=${R.total} data-delay="350"></span><span class="unit">번</span></p>
      <p class="mid in" style="--d:3">물 준 날 <b>${R.days}일</b>,<br>화분 ${R.plants}개에게.</p>` });

    if (R.streak && R.gap) {
      const gap = R.gap;
      out.push({ bg: C.paper, fg: C.ink, hl: C.moss, body: html`
        ${gap.from && gap.to
          ? html`<p class="kicker in" style="--d:0">물주기를 쉰 날은</p>
              <p class="big in" style="--d:1">길어야 <span class="hl">${gap.days}일</span>.</p>
              <p class="sub in" style="--d:2">${monthDay(gap.from)}부터 ${monthDay(gap.to)} 사이가 가장 길었어요.</p>`
          : nothing}
        <p class="kicker in" style="--d:4;margin-top:28px">가장 길게 이어 간 기록</p>
        <p class="huge in hl" style="--d:5"><span data-count=${R.streak.days} data-delay="900"></span><span class="unit">일 연속</span></p>
        <p class="sub in" style="--d:6">${monthDay(R.streak.from)}부터 ${monthDay(R.streak.to)}까지 하루도 빠짐없이.</p>` });
    }

    const summer = topMonth >= 5 && topMonth <= 7;
    out.push({ bg: C.deep, fg: '#e8f6ff', hl: C.water, body: html`
      ${[12, 30, 52, 74, 88].map((x, k) => html`<i class="deco drop" style="left:${x}%;top:0;width:${14 + (k % 3) * 6}px;height:${20 + (k % 3) * 8}px;animation-delay:${k * 0.5}s"></i>`)}
      <p class="kicker in" style="--d:0">가장 목말랐던 달</p>
      <p class="big in" style="--d:1"><span class="hl">${topMonth + 1}월</span>, ${fmt(R.months[topMonth] ?? 0)}번</p>
      <p class="sub in" style="--d:2">${summer ? '여름 내내 물뿌리개를 놓지 않았어요.' : '가장 부지런했던 달이에요.'}</p>
      ${bars(R.months, R.months.map((_, k) => `${k + 1}`))}` });

    if (R.topDay) {
      const t = R.topDay;
      out.push({ bg: C.water, fg: C.deep, hl: C.deep, body: html`
        <p class="kicker in" style="--d:0">가장 바빴던 하루</p>
        <p class="big in" style="--d:1">${monthDay(t.date, true)}</p>
        <p class="mid in" style="--d:2">하루에 화분 <span data-count=${t.count} data-delay="500"></span>개에 물을 줬어요.</p>
        <div class="grid" style="margin-top:10px">${t.plants.map((p, k) => tile(p, 'pop', k + 3))}</div>` });
    }

    out.push({ bg: C.forest, fg: C.paper, hl: C.lime, body: html`
      <p class="kicker in" style="--d:0">요일로 보면</p>
      <p class="big in" style="--d:1">당신은<br><span class="hl">${weekdayName(bestWd)}요일</span>의 정원사.</p>
      <p class="sub in" style="--d:2">${weekdayName(bestWd)}요일에 ${fmt(R.weekdays[bestWd] ?? 0)}번, 가장 많이 물을 줬어요.</p>
      <div class="wd">${R.weekdays.map((v, k) => {
        const s = 18 + (v / wmax) * 30;
        return html`<div class="pop ${k === bestWd ? 'best' : ''}" style="--d:${k + 3}"><i style="width:${s}px;height:${s}px"></i>${weekdayName(k)}</div>`;
      })}</div>` });

    if (R.groups.length > 0) {
      out.push({ bg: C.paper, fg: C.ink, hl: C.moss, body: html`
        <p class="kicker in" style="--d:0">가장 많이 돌본 식물</p>
        <ol class="rank">${R.groups.map((g, k) => html`<li class="in" style="--d:${k + 1}"><b>${k + 1}</b><span>${g.name}</span><em>${fmt(g.count)}번</em></li>`)}</ol>` });
    }

    const thirsty = R.topPlant[0];
    if (thirsty) {
      out.push({ bg: C.lime, fg: C.ink, hl: C.forest, body: html`
        <p class="kicker in" style="--d:0">올해 가장 목마른 화분</p>
        <div class="ph circle pop" style="--d:1;${photo(thirsty.photo)}"></div>
        <p class="big in center" style="--d:3">${thirsty.name}</p>
        <p class="mid in center" style="--d:4"><span data-count=${thirsty.count} data-delay="700"></span>번 물을 마셨어요.</p>` });
    }

    if (R.repot.total > 0) {
      out.push({ bg: C.soil, fg: '#f6e7d6', hl: '#ffb27a', body: html`
        <p class="kicker in" style="--d:0">새 화분으로 옮긴 횟수</p>
        <p class="huge in hl" style="--d:1"><span data-count=${R.repot.total} data-delay="350"></span><span class="unit">번</span></p>
        <p class="mid in" style="--d:3">화분 ${R.repot.plants}개가 더 넓은 집으로.</p>
        ${R.repot.topDay && R.repot.topCount > 1
          ? html`<p class="sub in" style="--d:4">${monthDay(R.repot.topDay, true)}에는 하루에 ${R.repot.topCount}개를 옮겼어요.</p>`
          : nothing}` });
    }

    if (R.new.length > 0) {
      out.push({ bg: C.pink, fg: '#3a1424', hl: '#7a1f45', body: html`
        <p class="kicker in" style="--d:0">올해 새로 온 식구</p>
        <p class="huge in" style="--d:1">${R.new.length}<span class="unit">개</span></p>
        <div class="grid">${R.new.map((p, k) => tile(p.photo, 'pop', k + 2))}</div>
        <div class="names">${R.new.map((p, k) => html`<span class="in" style="--d:${k + 4}">${p.name}</span>`)}</div>` });
    }

    if (R.gone.length > 0) {
      out.push({ bg: C.night, fg: '#ecebef', hl: '#c9c3d6', duration: 7500, body: html`
        <p class="kicker in" style="--d:0">떠나보낸 화분</p>
        <p class="huge in" style="--d:1">${R.gone.length}<span class="unit">개</span></p>
        <div class="grid gone">${R.gone.map((p, k) => tile(p.photo, 'in', k * 0.5 + 2))}</div>
        <p class="sub in" style="--d:8">함께한 시간 고마웠어요.</p>` });
    }

    if (R.oldest) {
      out.push({ bg: C.moss, fg: C.paper, hl: C.lime, body: html`
        <p class="kicker in" style="--d:0">가장 오래 함께한 화분</p>
        <div class="ph circle pop" style="--d:1;${photo(R.oldest.photo)}"></div>
        <p class="big in center" style="--d:3">${R.oldest.name}</p>
        <p class="mid in center" style="--d:4">${R.oldest.since.slice(0, 4)}년부터 곁에 있어요.</p>` });
    }

    out.push({ bg: C.forest, fg: C.paper, hl: C.lime, card: C.lime, cardFg: C.ink, last: true, body: html`
      <dl class="card in" style="--d:0">
        <div class="top">${this.logo()}<span>${R.year}</span></div>
        <div><dt>물 준 횟수</dt><dd>${fmt(R.total)}번</dd></div>
        <div><dt>물 준 날</dt><dd>${R.days}일</dd></div>
        <div><dt>가장 많이 돌본 식물</dt><dd>${R.groups[0]?.name ?? '-'}</dd></div>
        <div><dt>가장 목마른 화분</dt><dd>${thirsty?.name ?? '-'}</dd></div>
        <div><dt>새 식구</dt><dd>${R.new.length}개</dd></div>
        <div><dt>지금 함께</dt><dd>${R.living}개</dd></div>
      </dl>
      <div class="btns in" style="--d:2">
        ${PAGE_URL ? html`<a class="primary" href=${PAGE_URL} target="_blank" rel="noopener">페이지 보기</a>` : nothing}
        <button class="ghost" @click=${(): void => this.replay()}>처음부터 다시 보기</button>
      </div>` });
    return out;
  }

  render(): TemplateResult {
    const message = this.failed
      ? '리캡을 불러오지 못했어요.'
      : !this.data
        ? '불러오는 중…'
        : this.built.length === 0
          ? `${this.year}년에는 아직 기록이 없어요.`
          : '';
    return message ? this.renderMessage(message) : this.renderStory();
  }
}

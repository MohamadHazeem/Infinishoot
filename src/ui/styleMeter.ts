import { localizeHtml, localize } from '../i18n';
import { prompt } from './prompts';
import { touchHud } from './touch';
import { STYLE_RANKS, styleTuning, type StyleNote } from '../game/style';
import { reduceMotion, restartClass } from './hud';

/**
 * Skill HUD: the style meter (a big bold rank letter with a progress bar,
 * the score multiplier and a feed of what earned style) on the right under
 * the combo, plus the ultimate's charge tank next to the DASH and special
 * meters. Plain DOM inside #ingame, so it hides with the HUD and in menus.
 * Styles are injected here to keep the skill layer self-contained.
 */
const CSS = `
#stylemeter {
  position: absolute;
  top: calc(57 * var(--p));
  right: 20px;
  display: grid;
  grid-template-columns: auto auto;
  align-items: center;
  column-gap: 10px;
  justify-items: end;
}
#stylemeter[hidden] { display: none; }
#stylemeter .side { text-align: right; }
#stylemeter .lbl { font: 10px var(--label); letter-spacing: 2px; color: var(--mist); }
#stylemeter .mul { font: 12px var(--label); color: var(--white); margin-top: 2px; }
#stylemeter .bar {
  --bg: var(--ink); --hi: var(--ink); --lo: var(--ink); --ring: transparent;
  width: 66px; height: calc(3 * var(--p)); margin: 6px 0 0 auto;
  background: var(--night);
  box-shadow: 0 calc(-1 * var(--p)) 0 0 var(--ink), 0 var(--p) 0 0 var(--ink), calc(-1 * var(--p)) 0 0 0 var(--ink), var(--p) 0 0 0 var(--ink);
}
#stylemeter .bar i { display: block; height: 100%; background: var(--rc); transform-origin: left; }
#stylemeter .rank {
  font-family: var(--display);
  font-size: 104px;
  line-height: 0.78;
  min-width: 1em;
  text-align: center;
  color: var(--rc);
  transform: rotate(-6deg);
  text-shadow: var(--outline), calc(2 * var(--o)) calc(3 * var(--o)) 0 var(--ink);
}
#stylemeter { --rc: var(--slate); }
#stylemeter.r1 { --rc: var(--sky); }
#stylemeter.r2 { --rc: var(--lime); }
#stylemeter.r3 { --rc: var(--yellow); }
#stylemeter.r4 { --rc: var(--orange); }
#stylemeter.r5 { --rc: var(--red); }
#stylemeter .rank { color: var(--rc); }
#stylemeter.r0 .rank { opacity: 0.55; }
#stylemeter.enter { animation: styleEnter 0.4s steps(4); }
@keyframes styleEnter {
  0% { transform: translateX(calc(30 * var(--p))); opacity: 0; }
  50% { transform: translateX(calc(-3 * var(--p))); opacity: 1; }
  100% { transform: none; }
}
#stylemeter.r5 .rank { animation: tiercycle 0.4s steps(1) infinite; font-size: 88px; letter-spacing: -6px; }
#stylemeter.up .rank { animation: stylePop 0.36s steps(3); }
#stylemeter.r5.up .rank { animation: stylePop 0.36s steps(3), tiercycle 0.4s steps(1) infinite; }
#stylemeter.down .rank { animation: styleDrop 0.3s steps(4); }
@keyframes stylePop {
  0% { transform: scale(2) rotate(-14deg); }
  50% { transform: scale(1.3) rotate(2deg); }
  100% { transform: rotate(-6deg); }
}
@keyframes styleDrop {
  0% { transform: rotate(-6deg) translateX(calc(-3 * var(--p))); }
  25% { transform: rotate(4deg) translateX(calc(3 * var(--p))); }
  50% { transform: rotate(-10deg) translateX(calc(-2 * var(--p))); }
  100% { transform: rotate(-6deg); }
}
#stylemeter .feed {
  grid-column: 1 / span 2;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  margin-top: 8px;
  min-height: 48px;
}
#stylemeter .feed div {
  font: 10px var(--label);
  letter-spacing: 1px;
  color: var(--white);
  animation: styleNote 1.8s steps(6) forwards;
}
#stylemeter .feed div b { color: var(--rc); font-weight: normal; margin-left: 6px; }
@keyframes styleNote {
  0% { transform: translateX(calc(6 * var(--p))); opacity: 0; }
  15% { transform: none; opacity: 1; }
  80% { opacity: 1; }
  100% { opacity: 0; }
}
#ultpip { --c: var(--yellow); }
#ultpip.ready { --ring: var(--yellow); animation: hop 0.5s steps(2) infinite; }
#ultpip.active { --c: var(--white); --ring: var(--orange); }
#stylemeter.fever { --rc: var(--yellow); }
#hud #ingame #stylemeter.fever .lbl, #stylemeter.fever .lbl { font: 20px var(--display); letter-spacing: 3px; color: var(--yellow); text-shadow: var(--outline); }
#stylemeter.fever .mul { font: 13px var(--label); color: var(--white); }
#stylemeter.fever .rank { color: var(--yellow); }
#hud #ingame #stylemeter.fever .side { background: var(--ink); box-shadow: 0 0 0 var(--p) var(--orange), 0 0 0 calc(2 * var(--p)) var(--ink); }
#stylemeter.fever .bar { width: 96px; height: calc(4 * var(--p)); animation: feverBar 0.4s steps(2) infinite; }
#stylemeter.fever .bar i { background: var(--yellow); }
@keyframes feverBar { 50% { background: var(--orange); } }
.reduce-flash #stylemeter .rank, .reduce-flash #ultpip, .reduce-flash #stylemeter.enter, .reduce-flash #stylemeter.fever .bar { animation: none !important; }
`;

/**
 * FEVER BREAK on the meter (written by src/game/systems/fever.ts every frame): while `k` > 0
 * (the share of FEVER left) the meter turns gold, reads FEVER and its bar drains as the timer.
 */
export const feverHud = { k: 0 };

/** Seconds the meter stays up after dropping back to D (so the drop shake reads). */
export const styleHudTuning = { linger: 0.6 };

export interface SkillHudState {
  points: number;
  rank: number;
  notes: readonly StyleNote[];
  seq: number;
  ult01: number;
  ultActive: number;
  ultName: string;
  visible: boolean;
}

export class SkillHud {
  private el: HTMLElement;
  private rankEl: HTMLElement;
  private mulEl: HTMLElement;
  private barEl: HTMLElement;
  private feedEl: HTMLElement;
  private ult: HTMLElement;
  private ultLbl: HTMLElement;
  private shownRank = -1;
  private shownSeq = 0;
  private lastLabel = '';
  private lastBar = -1;
  private lastUlt = -1;
  private animT = 0;
  /** Shown at all (hidden at rank D); `lingerT` keeps a drop to D on screen long enough to read. */
  private shown = false;
  private lingerT = 0;
  private lblEl: HTMLElement;
  private fever = false;

  constructor(hudRoot: HTMLElement) {
    if (!document.getElementById('skill-css')) {
      const st = document.createElement('style');
      st.id = 'skill-css';
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    const ingame = hudRoot.querySelector<HTMLElement>('#ingame') ?? hudRoot;
    this.el = document.createElement('div');
    this.el.id = 'stylemeter';
    this.el.className = 'r0';
    this.el.hidden = true; // shown from rank C up
    this.el.innerHTML = localizeHtml(`<div class="side"><div class="lbl">STYLE</div><div class="mul">x1</div><div class="bar"><i></i></div></div><div class="rank">D</div><div class="feed"></div>`);
    ingame.appendChild(this.el);
    this.lblEl = this.el.querySelector('.lbl')!;
    this.rankEl = this.el.querySelector('.rank')!;
    this.mulEl = this.el.querySelector('.mul')!;
    this.barEl = this.el.querySelector('.bar i')!;
    this.feedEl = this.el.querySelector('.feed')!;
    const meters = ingame.querySelector<HTMLElement>('#meters') ?? ingame;
    this.ult = document.createElement('div');
    this.ult.id = 'ultpip';
    this.ult.className = 'pip';
    this.ult.innerHTML = localizeHtml(`${prompt('ult')}<span>ULT</span>`);
    meters.appendChild(this.ult);
    this.ultLbl = this.ult.querySelector(':scope > span')!;
  }

  /** Called every render frame. */
  update(s: SkillHudState, dt: number): void {
    // Rank D is the resting state: the meter only takes screen space from C up, and slides in when it gets there.
    if (s.visible && s.rank === 0 && this.shownRank > 0) this.lingerT = styleHudTuning.linger;
    this.lingerT = Math.max(0, this.lingerT - dt);
    const fever = feverHud.k > 0;
    const show = s.visible && (s.rank > 0 || this.lingerT > 0 || fever);
    if (show !== this.shown) {
      this.shown = show;
      this.el.hidden = !show;
      if (show && !reduceMotion()) restartClass(this.el, 'enter');
      if (!show) this.feedEl.textContent = '';
    }
    this.updateUlt(s);
    if (!s.visible) return;
    const r = s.rank;
    if (fever !== this.fever) {
      // FEVER takes the meter over: same panel, gold, and the bar becomes its timer.
      this.fever = fever;
      this.lblEl.textContent = localize(fever ? 'FEVER' : 'STYLE');
      this.el.classList.toggle('fever', fever);
      this.mulEl.textContent = localize(fever ? 'DAMAGE x2' : `SCORE x${styleTuning.scoreMul[r]}`);
      this.lastBar = -1;
    }
    if (r !== this.shownRank) {
      const up = r > this.shownRank && this.shownRank >= 0;
      const down = r < this.shownRank;
      this.el.className = fever ? `r${r} fever` : `r${r}`;
      this.rankEl.textContent = localize(STYLE_RANKS[r]);
      if (!fever) this.mulEl.textContent = localize(`SCORE x${styleTuning.scoreMul[r]}`);
      if (!reduceMotion() && (up || down)) {
        restartClass(this.el, up ? 'up' : 'down'); // restart the pop/drop animation (no forced layout)
        this.animT = 0.4;
      }
      this.shownRank = r;
    }
    if (this.animT > 0 && (this.animT -= dt) <= 0) this.el.classList.remove('up', 'down');
    const t = styleTuning.thresholds;
    const next = r + 1 < t.length ? t[r + 1] : styleTuning.cap;
    const k = fever ? Math.min(1, feverHud.k) : Math.max(0, Math.min(1, (s.points - t[r]) / Math.max(1, next - t[r])));
    const kq = Math.round(k * 20) / 20; // chunky steps
    if (kq !== this.lastBar) {
      this.lastBar = kq;
      this.barEl.style.transform = `scaleX(${kq})`;
    }
    // New feed notes (newest on top, at most 3 on screen).
    if (s.seq !== this.shownSeq && !this.shown) this.shownSeq = s.seq; // hidden at D: notes earned there aren't queued up
    if (s.seq !== this.shownSeq) {
      const fresh = Math.min(s.notes.length, Math.max(0, s.seq - this.shownSeq));
      for (let i = s.notes.length - fresh; i < s.notes.length; i++) {
        const n = s.notes[i];
        const d = document.createElement('div');
        d.innerHTML = localizeHtml(`${n.text}<b>+${n.pts}</b>`);
        d.addEventListener('animationend', () => d.remove(), { once: true });
        this.feedEl.prepend(d);
      }
      while (this.feedEl.children.length > 3) this.feedEl.lastElementChild!.remove();
      this.shownSeq = s.seq;
    }
  }

  private updateUlt(s: SkillHudState): void {
    // Ultimate tank.
    const ready = s.ult01 >= 1 && s.ultActive <= 0;
    const fill = s.ultActive > 0 ? s.ultActive : s.ult01;
    const fq = Math.round(fill * 20) / 20;
    if (fq !== this.lastUlt) {
      this.lastUlt = fq;
      this.ult.style.setProperty('--k', String(fq));
    }
    this.ult.classList.toggle('ready', ready);
    this.ult.classList.toggle('active', s.ultActive > 0);
    touchHud.ult01 = fq;
    touchHud.ultReady = ready;
    const label = s.ultActive > 0 ? 'GO!' : 'ULT';
    if (label !== this.lastLabel) {
      this.lastLabel = label;
      this.ultLbl.textContent = localize(label);
    }
  }

  /** Forget shown state (new run). */
  reset(): void {
    this.shownSeq = 0;
    this.shownRank = -1;
    this.lingerT = 0;
    this.feedEl.textContent = '';
  }
}

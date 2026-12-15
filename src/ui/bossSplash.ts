/**
 * Boss sky-drop splash card (lane v3r6-boss): the instant a boss lands, a
 * slanted comic nameplate slams across the screen for about 0.6 s, then the
 * fight is on. Purely local presentation: it never holds the simulation, so
 * the world keeps running under it (systems/bossFight.ts starts it on every
 * machine from the synced drop state). Any key, click or pad button hides it.
 * SETTINGS > BOSS INTROS off (or CINEMATICS off) shows no card.
 */
import { localize } from '../i18n';

const CSS = `
#bosssplash { position: absolute; inset: 0; pointer-events: none; z-index: 6; overflow: hidden; }
#bosssplash[hidden] { display: none; }
#bosssplash .band {
  position: absolute; left: -4vw; right: -4vw; top: 30vh; height: 19vh;
  background: var(--ink);
  clip-path: polygon(0 18%, 100% 0, 100% 82%, 0 100%);
}
#bosssplash .band::before {
  content: ''; position: absolute; inset: calc(var(--p) * 2) 0;
  background: var(--boss, var(--red));
  clip-path: polygon(0 20%, 100% 0, 100% 80%, 0 100%);
}
#bosssplash .band::after {
  content: ''; position: absolute; inset: calc(var(--p) * 5) 0;
  background: var(--ink);
  clip-path: polygon(0 22%, 100% 0, 100% 78%, 0 100%);
}
#bosssplash .txt { position: absolute; left: 9vw; top: calc(30vh + 2.2vh); z-index: 1; }
#bosssplash .nm {
  font-family: var(--display); font-size: clamp(44px, 8.5vw, 104px); line-height: 0.9;
  color: var(--white); letter-spacing: 3px;
  text-shadow: var(--outline), 0 6px 0 var(--boss, var(--red)), 0 9px 0 var(--ink);
}
#bosssplash .sb {
  display: inline-block; margin-top: 6px; padding: 2px 12px;
  font: 24px var(--font); letter-spacing: 2px; color: var(--ink);
  background: var(--yellow); box-shadow: var(--p) var(--p) 0 var(--ink);
}
#bosssplash .sb:empty { display: none; }
#bosssplash.in .band { animation: bsplash-band 0.12s steps(3) both; }
#bosssplash.in .txt { animation: bsplash-txt 0.16s steps(4) 0.04s both; }
#bosssplash.out .band, #bosssplash.out .txt { animation: bsplash-out 0.12s steps(3) both; }
#bosssplash.calm.in .band, #bosssplash.calm.in .txt, #bosssplash.calm.out .band, #bosssplash.calm.out .txt { animation: none; }
@keyframes bsplash-band { from { transform: translateX(-110%); } to { transform: none; } }
@keyframes bsplash-txt { from { transform: translateX(60vw); } to { transform: none; } }
@keyframes bsplash-out { from { transform: none; } to { transform: translateX(110%); } }
`;

export const splashTuning = {
  /** Seconds the card stays up (the exit wipe is the last 0.12 s). */
  length: 0.6,
  out: 0.12,
  /** Presses before this are ignored (the attack button may still be held). */
  minSkip: 0.1,
};

export class BossSplash {
  /** Seconds since the card appeared (-1 = hidden). */
  t = -1;
  private root: HTMLElement;
  private name: HTMLElement;
  private sub: HTMLElement;

  constructor(hud: HTMLElement) {
    if (!document.getElementById('boss-splash-style')) {
      const el = document.createElement('style');
      el.id = 'boss-splash-style';
      el.textContent = CSS;
      document.head.append(el);
    }
    this.root = document.createElement('div');
    this.root.id = 'bosssplash';
    this.root.hidden = true;
    this.root.innerHTML = '<div class="band"></div><div class="txt"><div class="nm"></div><div class="sb"></div></div>';
    hud.appendChild(this.root);
    this.name = this.root.querySelector('.nm')!;
    this.sub = this.root.querySelector('.sb')!;
    const skip = (ev: Event) => {
      if (this.t < splashTuning.minSkip) return;
      if (ev instanceof window.KeyboardEvent && ev.repeat) return;
      this.hide();
    };
    window.addEventListener('keydown', skip);
    window.addEventListener('pointerdown', skip);
  }

  get active(): boolean {
    return this.t >= 0;
  }

  show(name: string, title: string, color: string, calm: boolean): void {
    this.t = 0;
    this.name.textContent = localize(name).toUpperCase();
    this.sub.textContent = title ? localize(title) : '';
    this.root.style.setProperty('--boss', color);
    this.root.classList.toggle('calm', calm);
    this.root.classList.remove('out', 'in');
    this.root.hidden = false;
    void this.root.offsetWidth; // restart the CSS animation
    this.root.classList.add('in');
  }

  /** Advance by the frame (0 while paused). */
  update(dt: number): void {
    if (this.t < 0) return;
    this.t += dt;
    if (this.t >= splashTuning.length) this.hide();
    else if (this.t >= splashTuning.length - splashTuning.out) this.root.classList.add('out');
  }

  hide(): void {
    this.t = -1;
    this.root.hidden = true;
    this.root.classList.remove('in', 'out');
  }
}

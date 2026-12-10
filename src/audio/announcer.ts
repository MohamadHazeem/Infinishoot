import { samples, type SampleVoice } from './samples';
import { a11yAudio, ANNOUNCER_LINES, caption, captionDuration } from './captions';

export const announcerSettings = { enabled: true };
/**
 * Shared voice channel (src/audio/voices.ts installs it): boss lines, hero barks and
 * the announcer never talk over each other. `blocks` may keep `retry` to say it later.
 */
export const voiceGate = {
  blocks: (_priority: number, _retry?: () => boolean): boolean => false,
  claim: (_priority: number, _seconds: number, _stop: () => void): void => {},
};
const priorities: Readonly<Record<string, number>> = {
  halloween: 6,
  raid: 9,
  gauntlet: 7,
  ascension: 7,
  game_over: 10,
  mvp: 11, // results can follow GAME OVER without its normal chatter cooldown
  boss: 9,
  stage_clear: 8,
  evolution: 7,
  legendary: 7,
  go: 6,
  ultimate: 6,
  overdrive: 6,
  rank_s: 6,
  rank_a: 5,
  parry: 4,
  perfect: 4,
  elite: 3,
  unstoppable: 3,
  awesome: 2,
  great: 2,
  combo: 1,
  level_up: 1,
};
export function announcementCooldown(id: string): number {
  return id === 'level_up'
    ? 45
    : id === 'elite'
      ? 18
      : /great|awesome|unstoppable|combo/.test(id)
        ? 30
        : 8;
}
/** Competitive events use the same transcript and voice arbitration as battle commentary. */
export function startAnnouncement(id: string, priority: number, retry?: () => boolean) {
  const text = ANNOUNCER_LINES[id];
  const sample = 'vo_' + id;
  const buffer = samples.buffer(sample);
  if (!text || (!buffer && !a11yAudio.captions) || voiceGate.blocks(priority, retry)) return null;
  const voice = samples.play(sample, { bus: 'ui', priority, gain: 0.85, variation: 0, limit: 1 });
  if (!voice && (!a11yAudio.captions || (buffer && samples.canPlay('ui')))) return null;
  const duration = voice?.duration ?? captionDuration(text, buffer?.duration);
  voiceGate.claim(priority, duration, () => voice?.stop());
  caption({ who: 'ANNOUNCER', text, duration, color: '#ffcd75', kind: 'announcer' });
  return { voice, duration };
}

export function roundAnnouncement(round: number, final: boolean): string {
  return final ? 'final_round' : round === 1 ? 'round_fight' : 'go';
}

class Announcer {
  private last = new Map<string, number>();
  private next = 0;
  private active: SampleVoice | null = null;
  private activeUntil = 0;
  private priority = 0;
  private clock = () => performance.now() / 1000;
  private duck = (_seconds: number) => {};
  /** Called when a line starts playing (the announcer's portrait pops in). */
  onSay: ((id: string, seconds: number) => void) | null = null;
  configure(clock: () => number, duck: (seconds: number) => void): void {
    this.clock = clock;
    this.duck = duck;
  }
  /** Accepts either 'parry' or 'vo_parry'. No backlog of stale battle commentary. */
  say(id: string): boolean {
    id = id.replace(/^vo_/, '');
    const priority = priorities[id];
    if (!announcerSettings.enabled || priority === undefined) return false;
    const now = this.clock();
    if (now - (this.last.get(id) ?? -Infinity) < announcementCooldown(id)) return false;
    if (now < this.next && priority <= this.priority) return false;
    if (now < this.activeUntil && priority <= this.priority) return false;
    const line = startAnnouncement(id, 10 + priority, priority >= 5 ? () => this.say(id) : undefined);
    if (!line) return false;
    this.active?.stop();
    this.active = line.voice;
    this.priority = priority;
    this.activeUntil = now + line.duration;
    this.next = this.activeUntil + 2.5;
    this.last.set(id, now);
    if (line.voice) this.duck(line.duration);
    this.onSay?.(id, line.duration);
    return true;
  }
  reset(): void {
    if (this.activeUntil > this.clock()) this.duck(0);
    this.active?.stop();
    this.active = null;
    this.activeUntil = this.next = 0;
    this.priority = 0;
    this.last.clear();
  }
  update(): void {
    if (!announcerSettings.enabled) this.reset();
  }
}
export const announcer = new Announcer();

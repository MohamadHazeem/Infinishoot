import { Rng } from '../core/rng';
import type { Game } from '../game/game';

/** Explicit test commands run outside the recorder (swarm, bossnow, etc.).
 * Give them their own stream so boot work cannot shift a fixture's enemies. */
export function fixture(
  game: Game,
  q: URLSearchParams,
  setup: (g: Game, q: URLSearchParams, timers: FixtureTimers) => boolean,
): boolean {
  if (!q.has('seed') || !q.has('test')) return setup(game, q, wallTimers);
  const rng = new Rng(Number(q.get('seed')));
  const rand = () => rng.next();
  const tasks: { at: number; every: number; fn: () => void }[] = [];
  let ms = 0;
  const timers = {
    now: () => ms,
    setInterval(fn: () => void, delay: number) {
      tasks.push({ fn, at: ms + delay, every: delay });
    },
    setTimeout(fn: () => void, delay: number) {
      tasks.push({ fn, at: ms + delay, every: 0 });
    },
  };
  const old = Math.random;
  Math.random = rand;
  try {
    return setup(game, q, timers);
  } finally {
    Math.random = old;
    if (tasks.length) {
      const update = game.update.bind(game);
      game.update = (dt) => {
        ms += dt * 1000;
        const previous = Math.random;
        Math.random = rand;
        try {
          for (let i = 0; i < tasks.length; i++) {
            const task = tasks[i];
            if (ms + 1e-6 < task.at) continue;
            if (task.every) task.at += task.every;
            else tasks.splice(i--, 1);
            task.fn();
          }
        } finally {
          Math.random = previous;
        }
        update(dt);
      };
    }
  }
}

export interface FixtureTimers {
  now(): number;
  setInterval(fn: () => void, delay: number): void;
  setTimeout(fn: () => void, delay: number): void;
}
const wallTimers: FixtureTimers = {
  now: () => performance.now(),
  setInterval: (fn, ms) => setInterval(fn, ms),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
};

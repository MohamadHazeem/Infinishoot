/**
 * v3-ui lane: presentation-only HUD calm state controller.
 * Softens or collapses low-urgency HUD panels (goals subtitle, solo-empty minimap,
 * static loadout/mods strips) after idle intervals, snapping back immediately
 * when anything changes or needs attention. Zero gameplay state impact.
 */

export const hudV3Tuning = {
  /** Seconds without goal/objective changes before the goals stack enters compact calm state. */
  goalsQuietAfter: 6.5,
  /** Seconds without weapon/mod changes before bottom corner gear strips soften slightly. */
  gearQuietAfter: 5.5,
  /** Seconds after minimap POIs clear (boss, elites, chests, portal, teammates) before dimming. */
  minimapQuietAfter: 2.0,
};

export interface HudCalmInput {
  /** Current signature of the goals stack (objective + spice + team). */
  goalsKey: string;
  /** True during urgent events (stage event, boss fight, downed teammate). */
  urgentGoal: boolean;
  /** True when minimap has any active POI (boss, elites, chests, portal, or co-op teammates). */
  minimapActive: boolean;
  /** Current signature of loadout + mods. */
  gearKey: string;
}

export interface HudCalmFlags {
  goalsQuiet: boolean;
  minimapQuiet: boolean;
  gearQuiet: boolean;
}

export class HudCalmController {
  private goalsKey = '';
  private goalsIdle = 0;
  private gearKey = '';
  private gearIdle = 0;
  private minimapIdle = 0;
  private seeded = false;

  reset(): void {
    this.goalsKey = '';
    this.goalsIdle = 0;
    this.gearKey = '';
    this.gearIdle = 0;
    this.minimapIdle = 0;
    this.seeded = false;
  }

  update(dt: number, input: HudCalmInput): HudCalmFlags {
    const step = Math.max(0, Math.min(0.5, dt));
    if (!this.seeded) {
      this.seeded = true;
      this.goalsKey = input.goalsKey;
      this.gearKey = input.gearKey;
      // Start minimap calm right away if completely empty in solo play.
      this.minimapIdle = input.minimapActive ? 0 : hudV3Tuning.minimapQuietAfter;
    }

    if (input.urgentGoal || input.goalsKey !== this.goalsKey) {
      this.goalsKey = input.goalsKey;
      this.goalsIdle = 0;
    } else if (input.goalsKey) {
      this.goalsIdle += step;
    }

    if (input.gearKey !== this.gearKey) {
      this.gearKey = input.gearKey;
      this.gearIdle = 0;
    } else if (input.gearKey) {
      this.gearIdle += step;
    }

    if (input.minimapActive) {
      this.minimapIdle = 0;
    } else {
      this.minimapIdle += step;
    }

    return {
      goalsQuiet: !input.urgentGoal && !!input.goalsKey && this.goalsIdle >= hudV3Tuning.goalsQuietAfter,
      minimapQuiet: !input.minimapActive && this.minimapIdle >= hudV3Tuning.minimapQuietAfter,
      gearQuiet: !!input.gearKey && this.gearIdle >= hudV3Tuning.gearQuietAfter,
    };
  }
}

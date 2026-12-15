import { Mastery } from './mastery';
import { sampleScoreReplay } from '../platform/scoreReplay';
import { leaderboardEnabled } from '../net/leaderboard';
import { RankedSeasonRun } from './seasons2';
import { AsymRoles } from './asymRoles';
import { AsymRoleHud } from '../ui/asymRoleHud';
import { validRoles, type Station } from '../data/asymRoles';
import { BeatCombat, beatCombatTuning } from './beatCombat';
import { BossMaker } from './bossMaker';
import { BossMakerUi } from '../ui/bossMakerUi';
import { registerMaestro, routeConductor } from './bossesMaestro';
import { EchoRuns } from './echo';
import { drawFloors } from '../world/heightView';
import { FieldBullets, FieldPickups } from '../world/heightPools';
import { heightDamageBlocked, moveHero, packFloors, portalFloor, readFloors, terrainSight } from '../world/heightPlay';
import { DECK, heightTuning } from '../world/height';
import { NemesisUi } from '../ui/nemesisUi';
import { installOverworld } from './overworld';
import { Nemesis } from './nemesis';
import { offerPathHints, pathDamageName } from './archetypes';
import { registerKinds } from './gameplay';
import { patternedShot } from './enemyBullets';
import { installSteam } from '../platform/steam';
import { IslandField } from './biomeRules';
import { installTelemetry } from './systems/telemetry';
import * as ArchitectSys from './systems/architect';
import { updateElites2 } from './systems/elites2';
import * as Assists from './systems/assists';
import { lagOut, lagSteps, lagTuning, remoteButton, rewindEnemy } from './systems/netcode';
import { installTrials } from './systems/trials';
import * as AisquadSys from './systems/aisquad';
import { installEditor } from './systems/editor';
import { clipInput } from './systems/clips';
import { updateSecrets, secretsHolding, NO_SECRET_REQUESTS } from './systems/secrets';
import * as RaidSys from './systems/raid';
import { installSpectate, spectating } from './systems/spectate';
import * as GauntletSys from './systems/gauntlet';
import * as FeverSys from './systems/fever';
import * as Director2Sys from './systems/director2';
import * as MvpSys from './systems/mvp';
import * as StorySys from './systems/story';
import type { Story } from './story/controller';
import * as Mods2Sys from './systems/mods2';
import * as SetsSys from './systems/sets';
import { accessibilityInput, assistAim } from './systems/aimAssist';
import { metaSkin } from '../data/codex';
import { MetaRun } from './systems/meta';
import * as HalloweenSys from './systems/halloween';
import * as THREE from 'three';
import type { Input } from '../core/input';
import { Rng, randomSeed } from '../core/rng';
import { SpatialHash, StaticBoxGrid } from '../core/spatialHash';
import { loadJson } from '../core/storage';
import { lap, lapStart } from '../core/prof';
import { ENEMIES, type EnemyDef } from '../data/enemies';
import type { Tag } from '../data/tags';
import { SPECIALS } from '../data/specials';
import { WEAPONS } from '../data/weapons';
import { type Loadout } from '../data/loadout';
import { addAuraBonus } from '../data/passives';
import { shockDamageTuning, Synergy } from './synergy';
import { passiveTuning } from './stats';
import { isSpecialRunning, updateSpecials, type SpecialApi } from './specials';
import { NetClient, NetHost } from '../net/peer';
import { DamageNumbers } from '../ui/damageNumbers';
import { Hud, type LoadoutItem } from '../ui/hud';
import { buyPart, canSalvage, observeDiscoveries, salvageGear } from './crafting';
import { Screens, type ShopView } from '../ui/screens';
import type { CardNum } from './cardNumbers';
import { createFieldArena, type Arena } from '../world/fieldArena';
import { Barrels } from './barrels';
import { Chests } from './chests';
import { hostileBullet } from './systems/followups';
import { BULLET_Y, Team } from './bullets';
import { CameraRig } from './cameraRig';
import { Director, directorTuning } from './director';
import { Enemies, type Enemy, type EnemyCtx, type SpawnOpts } from './enemies';
import { Fx } from './fx';
import { HERO_COLORS, Hero, MAX_GEARS, type HeroWorld } from './hero';
import { Juice } from './juice';
import { contractView, mirrorContracts, prepareRejoins, withRuleDamage, ruleKill } from './ruleCards';
import { couchHeat, payPacts, showPacts } from './pacts';
import { damageWithFeedback, escapeBeat, hurtBeat } from './juiceCombat';
import { CombatParticles as Particles } from '../render/combatParticles';
import { PickupType, type Collector } from './pickups';
import { Portal } from './portal';
import { markSeen, save, unlockedWeapons } from './save';
import { access, settings, saveSettings } from './settings';
import { sfx } from '../audio/sfx';
import { registerVideoRows } from '../render/v3Video';
import { Vfx } from './vfx';
import { type WeaponCtx } from './weapons';
import { Ambience } from './ambience';
import { Scars } from './scars';
import { streaks } from './streaks';
import { skinOf } from '../data/skins';
import { updateWeather2, weather2Local } from './systems/weather2';
import { chemGround } from './systems/chemistry';
import { RunEvents } from './runEvents';
import { assistedAction, withDifficulty, DIFF_BY_ID, MODE_BY_ID, type DifficultyDef, type ModeId } from '../data/modes';
import { heroOf } from '../data/heroes';
import { binds } from '../core/keybinds';
import { type HeroBuild, type PvpRules, pvpFriendly } from './pvp';
import * as RunFlowSys from './systems/runFlow';
import * as DebugSys from './systems/debug';
import * as SpiceSys from './systems/spice';
import * as LevelUpsSys from './systems/levelUps';
import * as FusionSys from './systems/fusion';
import * as CoopSys from './systems/coop';
import * as SpawningSys from './systems/spawning';
import * as CombatSys from './systems/combat';
import * as StatusesSys from './systems/statuses';
import * as OnlineSys from './systems/online';
import * as PvpFlowSys from './systems/pvpFlow';
import * as Pvp2Sys from './systems/pvp2';
import * as RaceSys from './systems/race';
import * as NetHostSys from './systems/netHost';
import { voiceTick } from './systems/voicechat';
import * as NetClientSys from './systems/netClient';
import * as RenderSys from './systems/render';
import { updatePatrolBadges } from './squads';
import * as EnemyAiSys from './systems/enemyAi';
import * as AnimSys from './systems/anim';
import * as LookSys from './systems/look';
import * as BossFightSys from './systems/bossFight';
import { BossField } from './bossField';
import { BossActs, actTuning, counterOpen } from './bossesActs';
import { enemyPhotoSubjects } from '../ui/photoSubjects';
import { SceneBossIntro as BossIntro } from './cutscene';
import type { BossApi } from './bosses';
import type { BossDuel } from './bossDuel';
import * as ArenaSys from './systems/arena';
import { Interactives } from './interactives';
import { FieldMachines } from './interactives2';
import { ObjectiveHud } from '../ui/objectiveHud';
import * as WorldFxSys from './systems/worldFx';
import * as SkySys from './systems/sky';
import * as SkillSys from './systems/skill';
import { Onboarding } from './onboarding';
import { FirstTen } from './systems/firstten';
import { earlyXpMul } from './firstten';
import { weaponCue, windupCue } from './systems/sound';
import { soundLaneStep } from './systems/sound2';
import { coopPlayState, coopPlayStats, coopPlayStep, coopPlayTargets } from './systems/coopplay';
import { rightClickHeld } from './chargeMode';
import * as BiomeFoesSys from './systems/biomeFoes';
import * as HeroMechsSys from './systems/heroMechs';
import * as AttractSys from './systems/attract';
import * as RouteSys from './systems/route';
import * as WindSys from './wind';
import * as CompanionSys from './systems/companion';
import * as CharSys from './systems/characters';
import * as GameplaySys from './systems/gameplay';
import * as WorldEventsSys from './systems/worldEvents';
import { StreamMode } from './streamMode';
import { StreamUi } from '../ui/streamUi';
import * as TimeSys from './systems/time';
import * as Coop2Sys from './systems/coop2';
import * as TradingSys from './systems/trading';
import * as ModesSys from './systems/modes';
import * as CineSys from './systems/cinematics';
import * as VersusSys from './systems/versus';
import * as LocalCoopSys from './systems/localCoop';
import * as MpSys from './systems/mp';
import * as PartySys from './systems/party';
import * as Meta2Sys from './systems/meta2';
import type { ProfileSummary } from '../data/profile';
import type { LobbyKind } from '../ui/screens';
import { portraits } from '../ui/portraits';

export { economyTuning } from './hero';

/** Stages per loop: every LOOP_STAGES-th stage ends with the final boss, then the biomes repeat, harder. */
export const LOOP_STAGES = 4;

export const scoreTuning = {
  victoryBonus: 50000, // x loop number, for beating the final boss
  get levelUpHeal() { return assistedAction ? 10 : 0; },
  comboWindow: 2.0, // seconds a combo survives without a kill
  tiers: [0, 25, 75, 150, 300, 500, 800, 1200], // combo needed for x1..x8
  noHitBonus: 2000, // x stage, for clearing a stage without damage
};

export const bombTuning = {
  duration: 0.35,
  knockback: 18,
  bombletRadius: 2.6, // Cluster Bomb
  bombletDmg: 0.6, // x the bomb's damage, each
  pullDmg: 0.4, // Implosion: first wave (pulls in)
  pullKnock: 14,
  implodeDelay: 0.3,
  implodeDmg: 1.6, // Implosion: second wave
};

/** This machine's chosen hero, if unlocked. */
export function localHero(): string {
  const d = heroOf(settings.hero);
  return !d.unlock || save.achievements.includes(d.unlock) || cheats.unlockAll ? d.id : 'rookie';
}

/** Conveyor belt speed (m/s). */
export const CONVEYOR_SPEED = 4;

/** Chest pickup values from here up belong to one hero (OWNED_CHEST + hero index). */
export const OWNED_CHEST = 100;

export const dropTuning = {
  xpMul: 0.45, // XP gem value per enemy XP point (lower = slower levelling)
  goldChance: 0.003, // (was 0.009, then 0.005: too much gold, user) thinned with the horde like the utility drops, so income stays steady
  get heartChance() { return assistedAction ? 0.004 : 0.002; },
  magnetChance: 0.0015,
  gearChance: 0.0012, // per kill, x(1 + 0.25 per Luck of the killer)
  nukeChance: 0.0006, // per kill: a full-screen wipe
  // Heart, magnet, gear and nuke chances are scaled by min(1, dropRef / enemies the
  // director wants alive), so drops per minute stay flat as hordes grow.
  dropRef: 70,
};

/** Treasure chests appear over the stage instead of all at the start. */
export const chestTuning = {
  every: 30, // seconds between new chests
  maxClosed: 4, // unopened chests on the map at once
};

/** The Nuke pickup: an expanding wave across the whole screen. */
export const nukeTuning = {
  radius: 48,
  duration: 0.8,
  bossHpFrac: 0.15, // bosses lose this share of max life instead of dying
};

/** Status effects and their combos. */
export const statusTuning = Object.assign(shockDamageTuning, {
  burnTime: 3,
  shockTime: 2,
  // Combo damage grows with team level (enemy HP grows ~6-9x by stage 4; flat numbers fell off).
  shatterDamage: 12,
  shatterPerLevel: 2,
  overloadDamage: 20,
  overloadPerLevel: 3,
  napalmDps: 5,
  napalmPerLevel: 1,
  // Right-click hits Expose: everyone's hits on that enemy deal more for a while (user: the right click got ignored).
  exposeTime: 4,
  exposeMult: 0.3,
});

/** Dev cheats: `god` ignores damage; `unlockAll` lets test links use locked loadout items. */
export const cheats = { god: false, unlockAll: false };

export type Mode = 'title' | 'fight' | 'levelup' | 'shop' | 'cleared' | 'portal' | 'transition' | 'dead';
export type Role = 'solo' | 'host' | 'client';

export const AIM_HEIGHT = BULLET_Y;
export const TITLE_SEED = 1234;
export const RECYCLE_DIST = 36;
export const CHARGE_TAGS: Tag[] = ['projectile'];
/** Player bullet `kind` -> damage source and tags (see BulletSpawn.kind). */
export const BULLET_KINDS: { source: string; tags?: Tag[] }[] = [
  { source: 'buster' },
  { source: 'charge', tags: CHARGE_TAGS },
  { source: 'scatter' },
  { source: 'scatter', tags: ['projectile', 'fire'] },
  { source: 'shield', tags: ['projectile'] },
  { source: 'scatter', tags: ['projectile', 'explosive'] }, // 5 Flak Cannon
  { source: 'buster', tags: ['projectile', 'fire'] }, // 6 Flare Buster
  { source: 'buster', tags: ['projectile', 'shock'] }, // 7 Volt Buster
  { source: 'charge', tags: ['projectile', 'fire'] }, // 8 Star Cannon
  { source: 'charge', tags: ['projectile', 'shock'] }, // 9 Lance Shot
  { source: 'pellets' }, // 10 Pellet Turret (auto weapon)
  { source: 'pellets', tags: ['projectile', 'fire'] }, // 11 Scorch Turret
  { source: 'turret', tags: ['projectile'] }, // 12 arena turrets (src/game/systems/arena.ts)
  { source: 'parry', tags: ['projectile'] }, // 13 bullets reflected by a parry
  { source: 'ult', tags: [] }, // 14 Mega Barrage shots
  { source: 'dragon_cannon', tags: ['projectile', 'fire', 'trail'] }, // 15 Dragon Cannon (fusion, src/data/fusions.ts)
  { source: 'sentry' }, // 16 Pocket Sentry; evolution tags come from its owner's build
];
// Preserve the existing mech and relic IDs (17..23) before appending the enemy team (24..28).
registerKinds(BULLET_KINDS);
for (const source of ['delayed', 'ricochet', 'curve', 'split', 'boomerang']) BULLET_KINDS.push({ source });
/** Bullet kinds that burst on their first hit: full-charge shots, Flak Cannon pellets and Star Cannon stars. */
export const IMPACT_BLAST = [1, 5, 8];
export const SNAP_EVERY = 3; // host snapshot every N sim steps (20 Hz)
export const INPUT_EVERY = 2; // client input every N sim steps (30 Hz)
export const INTEREST = 50; // only send entities this close to each client's hero (wide enough for a zoomed-out camera)
export const REVIVE_TIME = 3;
export const REVIVE_RANGE = 2.4;

/** XP needed to go from `level` to `level + 1`. */
export function xpForLevel(level: number): number {
  const l = level - 1;
  // Front-load the extra cost. The old quadratic already paced later stages at ~10 picks.
  const extra = Math.min(320, Math.max(0, l - 3) * 60);
  return Math.round((6 + 8 * l + 1.4 * l * l + extra) * earlyXpMul(level));
}

/** PvP match state on this machine (see src/game/pvp.ts). Builds and progress are keyed by peer id ('' = host). */
export interface PvpState {
  /** stage: playing your own stage; wait: done, waiting for the others; duel: the fight; over: someone won. */
  phase: 'stage' | 'wait' | 'duel' | 'over';
  /** The online role to come back to for the duel. */
  net: 'host' | 'client';
  seed: number;
  ready: Map<string, HeroBuild>;
  progress: Map<string, string>;
  /** Stand-in enemy per hero index, pending hero damage per hero index and who hit them last. */
  proxies: Enemy[];
  acc: number[];
  lastHit: number[];
  zoneR: number;
  zoneT: number;
  zoneTick: number;
  /** pvp2 lane (src/game/systems/pvp2.ts): the host's rules, team per hero index, rounds and the round clock. */
  rules: PvpRules;
  teams: number[];
  /** Rounds played (the current one included) and round wins per team. */
  round: number;
  wins: number[];
  arena: string;
  zoneStart: number;
  /** > 0: the round's 3-2-1 (no damage yet); > 0: the round is over and the scoreboard shows. */
  countdown: number;
  roundEnd: number;
  /** Seconds until pending damage may land again, per hero index. */
  landT: number[];
  /** Match stats per hero index: damage dealt and taken (life), knockouts, and whether they're out this round. */
  stats: { dealt: number; taken: number; kos: number; out: boolean }[];
  /** Set once the match is decided (host). */
  done: boolean;
}

export const PVP_WAIT_NOTE = 'Everyone plays their own stage first. The duel starts when all are done:';

/** "2:31" */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export interface LobbyEntry {
  station?: Station;
  peerId: string; // '' = host
  name: string;
  unlocked: string[];
  skin: string;
  pet: string;
  hero: string;
  loadout: Loadout;
  /** CUSTOMISE code (src/data/customise.ts), checked with cleanLook. */
  look?: string;
  /** Profile level, title and banner for the lobby card (meta2, src/data/profile.ts). */
  pf?: ProfileSummary | null;
  /** Stable player id from the client's `hello` (coop2: reclaiming a hero after a drop). */
  pid?: string;
}

/** "Scattergun / Grenade Lobber / Bomb" for the lobby list. */
export function kitText(l: Loadout): string {
  return `${WEAPONS[l.primary]?.name} / ${WEAPONS[l.secondary]?.name} / ${SPECIALS[l.special]?.name}`;
}

/** Shop view sent over the network (Mods referenced by id). */
export interface NetShop {
  pathHints?: ShopView['pathHints'];
  pre?: boolean;
  gold: number;
  interest: number;
  interestCap: number;
  interestPer: number;
  offers: ({ id: string; price: number; hint: string; locked?: boolean; nums?: CardNum[] } | null)[];
  owned: { id: string; sell: number; readout: string; level: number; maxLevel: number; upCost: number }[];
  slots: number;
  preview?: ShopView['preview'];
  rerollCost: number;
  healCost: number;
  healed: boolean;
  loadout: LoadoutItem[];
  stage: number;
  curse: ShopView['curse'];
  secret: boolean;
  relicOffers: ShopView['relicOffers'];
  relics: string[];
}

export function playerName(): string {
  return loadJson<{ name: string }>('profile', { name: '' }).name || 'Player';
}

/**
 * Owns the whole session: menus, the current run and every gameplay system.
 * Supports 1-4 heroes. Solo and online hosts simulate everything; online
 * clients move their own hero locally and mirror the host's snapshots.
 *   title -> fight (timer, level-ups) -> boss -> cleared -> shop -> portal -> transition -> fight ...
 *   everyone down -> dead -> (retry | title)
 */
export class Game implements HeroWorld {
  // Methods that live in src/game/systems/ (see the header of each file).
  readonly nemesis: Nemesis;
  updateWind = WindSys.updateWind;
  // Mid-stage world events and Night Raid stealth stages (src/game/systems/worldEvents.ts).
  updateWorldEvent = WorldEventsSys.updateWorldEvent;
  worldEventNet = WorldEventsSys.worldEventNet;
  worldEventLive = WorldEventsSys.worldEventLive;
  applyWorldEventNet = WorldEventsSys.applyWorldEventNet;
  worldEventLocal = WorldEventsSys.worldEventLocal;
  renderWorldEvent = WorldEventsSys.renderWorldEvent;
  clearWorld(): void {
    BossFightSys.resetSkyDrop(this);
    RunFlowSys.clearWorld.call(this);
  }
  readonly mastery: Mastery;
  readonly echoes: EchoRuns;
  readonly biomeRules = new IslandField();
  readonly setPieces = new FieldMachines();
  loadArena = RunFlowSys.loadArena;
  spawnSpot = RunFlowSys.spawnSpot;
  goTitle: typeof RunFlowSys.goTitle = function () {
    this.asym.reset();
    this.asym.lobbyMode = false;
    this.asym.lobbyWord = 0;
    this.asym.guestPick = 'gunner';
    RunFlowSys.goTitle.call(this);
  };
  leaveToTitle = RunFlowSys.leaveToTitle;
  startSolo = RunFlowSys.startSolo;
  pickDifficulty = RunFlowSys.pickDifficulty;
  resetRaid = RaidSys.resetRaid;
  startRaid = RaidSys.startRaid;
  updateRaid = RaidSys.updateRaid;
  damageRaid = RaidSys.damageRaid;
  raidNet = RaidSys.raidNet;
  applyRaidNet = RaidSys.applyRaidNet;
  renderRaid = RaidSys.renderRaid;
  raidClientMessage = RaidSys.raidClientMessage;
  readonly rankedSeason = new RankedSeasonRun();
  startRun: typeof RunFlowSys.startRun = function (fixed) {
    // An abandoned arcade round must not holster the next run's weapons or open its portal.
    this.beatCombat.reset();
    this.stream.reset();
    this.modes.mg = null;
    this.modes.holster = false;
    // A forced co-op objective (trials, tests, debug) belongs to one run; clients kept it into the next one and
    // built a different objective from the host's (Gate 1 co-op check). Trials re-force after this.
    coopPlayState(this).force = null;
    this.phoenixOwners.clear();
    this.echoes.reset();
    TimeSys.startTimeRun(this);
    this.biomeRules.reset();
    this.setPieces.resetRun();
    this.nemesis.reset();
    this.asym.start(this);
    RunFlowSys.startRun.call(this, fixed);
    this.rankedSeason.start(this);
  };
  restart = RunFlowSys.restart;
  retry = RunFlowSys.retry;
  stageSub = RunFlowSys.stageSub;
  loadStage = RunFlowSys.loadStage;
  pause = RunFlowSys.pause;
  resume = RunFlowSys.resume;
  quitRun = RunFlowSys.quitRun;
  summary = RunFlowSys.summary;
  bankAndShow = RunFlowSys.bankAndShow;
  mvp = MvpSys.createMvp();
  mvpStep = MvpSys.mvpStep;
  mvpKill: typeof MvpSys.mvpKill = function (e, h) {
    this.rankedSeason.kill(this, e, h);
    this.echoes.killed(e);
    this.biomeRules.kill(this, e.uid);
    MvpSys.mvpKill.call(this, e, h);
    if (h?.play.ruleId) ruleKill.call(this, e, h);
  };
  mvpHurt = MvpSys.mvpHurt;
  mvpRevive = MvpSys.mvpRevive;
  mvpShared = MvpSys.mvpShared;
  mvpFinish = MvpSys.mvpFinish;
  showMvp = MvpSys.showMvp;
  endRun = RunFlowSys.endRun;
  checkAchievements = RunFlowSys.checkAchievements;
  debugLevelUp = DebugSys.debugLevelUp;
  guardMul = EnemyAiSys.guardMul;
  spawnSquad = EnemyAiSys.spawnSquad;
  spawnGolden = EnemyAiSys.spawnGolden;
  onEnemyKilled = EnemyAiSys.onEnemyKilled;
  debugGiveWeapon = DebugSys.debugGiveWeapon;
  debugSpawnElite = DebugSys.debugSpawnElite;
  debugSkipToBoss = DebugSys.debugSkipToBoss;
  debugGiveMod = DebugSys.debugGiveMod;
  debugAddGold = DebugSys.debugAddGold;
  curseSum = SpiceSys.curseSum;
  pauseInfo = SpiceSys.pauseInfo;
  takeCurse = SpiceSys.takeCurse;
  grantRelics = SpiceSys.grantRelics;
  makeEventHost = SpiceSys.makeEventHost;
  spiceLines = SpiceSys.spiceLines;
  goldFx = SpiceSys.goldFx;
  stageClear = ArchitectSys.stageClear;
  openShop = GauntletSys.openShop;
  shopFx = SpiceSys.shopFx;
  closeShop = GauntletSys.closeShop;
  endlessNextWave = SpiceSys.endlessNextWave;
  bossRushStage = SpiceSys.bossRushStage;
  openPortal = SpiceSys.openPortal;
  portalSpot = (x: number, z: number) => portalFloor(this, x, z, SpiceSys.portalSpot.call(this, x, z));
  gainXp = withDifficulty(LevelUpsSys.gainXp);
  openLevelUp = LevelUpsSys.openLevelUp;
  presentLevelUp = (h: Hero): void => {
    offerPathHints(h, h.offers); // includes the Pacifist reward and a migrating host's restored hand
    LevelUpsSys.presentLevelUp.call(this, h);
  };
  presentWait = LevelUpsSys.presentWait;
  presentShop = LevelUpsSys.presentShop;
  tell = LevelUpsSys.tell;
  ui = LevelUpsSys.ui;
  heroAction: typeof LevelUpsSys.heroAction = function (h, a, i, d) {
    if (a === 'craft') return buyPart(this, h, i);
    LevelUpsSys.heroAction.call(this, h, a, i, d);
  };
  evolveFx = LevelUpsSys.evolveFx;
  fusionFx = FusionSys.fusionFx;
  legendaryFx = LevelUpsSys.legendaryFx;
  legendaryBurst = LevelUpsSys.legendaryBurst;
  afterPick = LevelUpsSys.afterPick;
  reviveHero = CoopSys.reviveHero;
  updateRevives = CoopSys.updateRevives;
  ringPoint = SpawningSys.ringPoint;
  spawnEnemy = SpawningSys.spawnEnemy;
  rollEliteMod = SpawningSys.rollEliteMod;
  spawnRing = SpawningSys.spawnRing;
  readonly asym = new AsymRoles();
  readonly stationHud: AsymRoleHud;
  readonly beatCombat = new BeatCombat();
  readonly stream = new StreamMode();
  readonly streamUi: StreamUi;
  spawnBoss: typeof SpawningSys.spawnBoss = function (def) { SpawningSys.spawnBoss.call(this, routeConductor(this, def)); };
  recycleFarEnemies = SpawningSys.recycleFarEnemies;
  nearestEnemy = CombatSys.nearestEnemy;
  enemiesInRadius = CombatSys.enemiesInRadius;
  incomingBase = 0; // scoped to the current hit for front-plate wear
  damage = withRuleDamage(damageWithFeedback);
  updatePets = CompanionSys.updatePets;
  updateEliteMods = CombatSys.updateEliteMods;
  groundAt = CombatSys.groundAt;
  updateHazards = CombatSys.updateHazards;
  deathFx = CombatSys.deathFx;
  updateBossBoom = CombatSys.updateBossBoom;
  breakShield = CombatSys.breakShield;
  ignite = StatusesSys.ignite;
  expose = StatusesSys.expose;
  shock = StatusesSys.shock;
  overload = StatusesSys.overload;
  shatter = StatusesSys.shatter;
  zap = StatusesSys.zap;
  updateStatuses = StatusesSys.updateStatuses;
  sourceName = (id: string): string => pathDamageName(id) ?? StatusesSys.sourceName.call(this, id);
  private killDepth = 0;
  private readonly killScoped = withDifficulty(StatusesSys.killEnemy);
  killEnemy(e: Enemy, source: string, by: Hero | null): void {
    this.killDepth++;
    this.juice.killing = true;
    try {
      const alive = e.active, wasBoss = e === this.boss;
      this.killScoped(e, source, by);
      if (alive && !e.active) this.mastery.kill(e, source, by, wasBoss);
    } finally {
      this.killDepth--;
      this.juice.killing = this.killDepth > 0;
    }
  }
  blast = StatusesSys.blast;
  explodeBarrel = StatusesSys.explodeBarrel;
  removeBarrelCollider = StatusesSys.removeBarrelCollider;
  detonate = StatusesSys.detonate;
  updateStrikes = StatusesSys.updateStrikes;
  bossSlam = StatusesSys.bossSlam;
  contactDamage = StatusesSys.contactDamage;
  hurtHero = withDifficulty(function (this: Game, h: Hero, raw: number, x: number, z: number, src: Enemy | null = null, cause: string = '') {
    if (!heightDamageBlocked(this, h, x, z, src, cause)) StatusesSys.hurtHero.call(this, h, raw, x, z, src, cause);
  });
  onHeroDown = StatusesSys.onHeroDown;
  collect: typeof StatusesSys.collect = function (h, type, value) {
    if (type !== PickupType.Gear || !salvageGear(this, h)) StatusesSys.collect.call(this, h, type, value);
    if (type === PickupType.Chest) FeverSys.chestPickupReveal(this, h, value); // jackpot reveal (systems/fever.ts)
  };
  updateBullets = StatusesSys.updateBullets;
  updateChests = StatusesSys.updateChests;
  updateChestSpawns = GauntletSys.updateChestSpawns;
  openChest = FeverSys.openChest; // statuses' openChest plus the jackpot reveal (systems/fever.ts)
  bulletBlast = StatusesSys.bulletBlast;
  makeSpecialApi = StatusesSys.makeSpecialApi;
  tryBomb = StatusesSys.tryBomb;
  startBombWave = StatusesSys.startBombWave;
  updateBomblets = StatusesSys.updateBomblets;
  nuke = StatusesSys.nuke;
  updateBomb = StatusesSys.updateBomb;
  hostGame = OnlineSys.hostGame;
  refreshLobby = OnlineSys.refreshLobby;
  lobbyDifficulty = OnlineSys.lobbyDifficulty;
  hostStart = OnlineSys.hostStart;
  joinGame = OnlineSys.joinGame;
  onLoadoutChanged = OnlineSys.onLoadoutChanged;
  pvpBegin = PvpFlowSys.pvpBegin;
  pvpStageDone = PvpFlowSys.pvpStageDone;
  pvpTick = PvpFlowSys.pvpTick;
  pvpCheckReady = PvpFlowSys.pvpCheckReady;
  pvpStartDuel = PvpFlowSys.pvpStartDuel;
  pvpHit = PvpFlowSys.pvpHit;
  updateDuel = PvpFlowSys.updateDuel;
  pvpCheckWinner = PvpFlowSys.pvpCheckWinner;
  pvpOver = PvpFlowSys.pvpOver;
  saveName = PvpFlowSys.saveName;
  heroByPeer = NetHostSys.heroByPeer;
  onHostMessage: typeof NetHostSys.onHostMessage = function (from, msg) {
    if (msg.t === 'station') { if (from) this.asym.pick(this, from, msg.pick); return; }
    if (msg.t === 'beatPref') {
      const h = this.heroByPeer(from);
      if (h && from && typeof msg.enabled === 'boolean') h.beatEnabled = msg.enabled;
      return;
    }
    NetHostSys.onHostMessage.call(this, from, msg);
  };
  onClientLeft = NetHostSys.onClientLeft;
  hostTick = NetHostSys.hostTick;
  buildSnapshot: typeof NetHostSys.buildSnapshot = (h, events, view) => {
    const snap = NetHostSys.buildSnapshot.call(this, h, events, view);
    if (!view && h.synergy.slots.length && h.synergy.lastModHit !== null)
      snap.modHit = Math.round(h.synergy.lastModHit * 100);
    const ranked = !view && this.rankedSeason.snapshot();
    if (ranked) snap.rankedSeason = ranked;
    if (this.asym.word) snap.stations = this.asym.snapshot(this);
    const field = this.biomeRules.snapshotFor(this, view?.enc ?? h);
    if (field) snap.island = field;
    const machinery = this.setPieces.snapshotFor(this, view?.enc ?? h);
    if (machinery) snap.machinery = machinery;
    if (this.bossMaker.active?.stage === this.stage && this.stepN % 60 < SNAP_EVERY) snap.maker = this.bossMaker.active.code;
    snap.beat = this.beatCombat.snapshot(h);
    const marks = this.beatCombat.score.snapshot();
    if (marks) snap.beatMarks = marks;
    if (!view && this.stepN % 180 < SNAP_EVERY) snap.mastery = this.mastery.checkpoint();
    const echo = this.echoes.snapshot(h);
    if (echo) snap.echo = echo;
    const contracts = !view && contractView(h);
    if (contracts) snap.contract = contracts;
    const floors = packFloors(this, view?.x ?? h.player.x, view?.z ?? h.player.z, view?.r ?? INTEREST);
    if (floors) snap.floors = floors;
    return snap;
  };
  onClientMessage: typeof NetClientSys.onClientMessage = function (msg) {
    if (msg.t === 'lobby') this.asym.lobbyWord = validRoles(msg.stations);
    NetClientSys.onClientMessage.call(this, msg);
  };
  shopFromNet = NetClientSys.shopFromNet;
  clientStart: typeof NetClientSys.clientStart = function (seed, you, players) {
    this.phoenixOwners.clear();
    this.beatCombat.reset();
    TimeSys.startTimeRun(this);
    this.biomeRules.reset();
    this.setPieces.resetRun();
    this.nemesis.reset();
    this.echoes.reset();
    this.asym.reset();
    NetClientSys.clientStart.call(this, seed, you, players);
  };
  clientStage = NetClientSys.clientStage;
  clientUpdate = NetClientSys.clientUpdate;
  applySnapshot(m: Record<string, unknown>): void {
    NetClientSys.applySnapshot.call(this, m);
    if (m.stations || this.asym.word) this.asym.mirror(this, m.stations);
    if (m.mastery) this.mastery.mirror(m.mastery);
    this.rankedSeason.mirror(this, m.rankedSeason);
    this.echoes.receive(m.echo);
    if (m.maker) this.bossMaker.mirror(this, m.maker, this.stage);
    this.biomeRules.mirror(this, m.island);
    this.setPieces.mirror(this, m.machinery);
    this.beatCombat.mirror(this, m.beat);
    if (m.beatMarks || this.netBoss) this.beatCombat.score.mirror(this, m.beatMarks);
    readFloors(this, m.floors);
    if (mirrorContracts(this.hero, m.contract)) this.screens.refreshPacts();
    this.hero.synergy.lastModHit = typeof m.modHit === 'number' ? m.modHit / 100 : null;
  }
  syncWeapons: typeof NetClientSys.syncWeapons = function (h, list) {
    NetClientSys.syncWeapons.call(this, h, list);
    if (h === this.hero && !spectating(this)) observeDiscoveries(this, h);
  };
  eliteTrails = RenderSys.eliteTrails;
  spectateTarget = RenderSys.spectateTarget;
  coopInput = RenderSys.coopInput;
  ping = RenderSys.ping;
  refreshGlobal = RenderSys.refreshGlobal;
  updateSky = RenderSys.updateSky;
  updateMusic: typeof RenderSys.updateMusic = function (dt, boss) {
    this.beatCombat.present(this);
    RenderSys.updateMusic.call(this, dt, boss);
  };
  localAudio = RenderSys.localAudio;
  render: typeof RenderSys.render = function (alpha, dt) {
    this.setPieces.prepareView(this);
    this.enemies.heightMap = this.arena.heights;
    RenderSys.render.call(this, alpha, dt);
    this.setPieces.render(this);
    if (this.asym.word) this.asym.render();
    this.stationHud.draw();
    drawFloors(this);
  };
  renderMuzzleFlashes = RenderSys.renderMuzzleFlashes;
  renderChestPointer = RenderSys.renderChestPointer;
  renderMinimap = RenderSys.renderMinimap;
  renderEliteBars = RenderSys.renderEliteBars;
  renderTeam = RenderSys.renderTeam;
  cameraDirector = AnimSys.cameraDirector;
  onCorpse = AnimSys.onCorpse;
  // Boss finishers and character portraits (src/game/systems/characters.ts).
  finisherCatch = CineSys.finisherCatch;
  finisherHold = CineSys.finisherHold;
  onFinisher = CharSys.onFinisher;
  renderCharacters = CharSys.renderCharacters;
  resolveSpeaker = CharSys.resolveSpeaker;
  pingPortrait = CharSys.pingPortrait;
  updateLook = LookSys.updateLook;
  makeBossApi = BossFightSys.makeBossApi;
  bossHpGate = BossFightSys.bossHpGate;
  startBossIntro = BossFightSys.startBossIntro;
  skipBossIntro = BossFightSys.skipBossIntro;
  updateBossFight = BossFightSys.updateBossFight;
  updateMiniBoss = GauntletSys.updateMiniBoss;
  bossNet = BossFightSys.bossNet;
  applyBossNet = BossFightSys.applyBossNet;
  renderBossFight = BossFightSys.renderBossFight;
  bossHud = BossFightSys.bossHud;
  routeReset = RouteSys.routeReset;
  routeKind = RouteSys.routeKind;
  routeMod = RouteSys.routeMod;
  routeSecretShop = RouteSys.routeSecretShop;
  routeStageStart = RouteSys.routeStageStart;
  routeChest = RouteSys.routeChest;
  routeGears = RouteSys.routeGears;
  updateRoute = RouteSys.updateRoute;
  routeClearRewards(): void {
    RouteSys.routeClearRewards.call(this);
    payPacts.call(this);
  }
  openRoute = RouteSys.openRoute;
  routeBeginVote = RouteSys.routeBeginVote;
  routePick = RouteSys.routePick;
  routeVote = RouteSys.routeVote;
  routeOptionCount = RouteSys.routeOptionCount;
  routeDecide = RouteSys.routeDecide;
  routeAdvance = RouteSys.routeAdvance;
  closeRoute = RouteSys.closeRoute;
  routeRest = RouteSys.routeRest;
  routeEventEffect = RouteSys.routeEventEffect;
  routeShow = RouteSys.routeShow;
  routeViewFrom = RouteSys.routeViewFrom;
  routeFromNet = RouteSys.routeFromNet;
  routeTestEvent = RouteSys.routeTestEvent;
  /** Route map between stages (systems/route.ts); clients keep their own pending vote and the last phase seen. */
  route: RouteSys.RouteRun = RouteSys.newRouteRun();
  routeLocalVote = -1;
  routeNetPhase = '';
  debugBoss = BossFightSys.debugBoss;
  // Arena toys, hazards and objectives (src/game/systems/arena.ts).
  loadToys = ArenaSys.loadToys;
  updateArena = ArenaSys.updateArena;
  arenaMoveHero = (h: Hero, dt: number) => moveHero(this, h, dt, ArenaSys.arenaMoveHero);
  startJump = ArenaSys.startJump;
  arenaJumpMsg = ArenaSys.arenaJumpMsg;
  landShock = ArenaSys.landShock;
  updateTurrets = ArenaSys.updateTurrets;
  updateEnvHazards = ArenaSys.updateEnvHazards;
  envHit: typeof ArenaSys.envHit = function (e, source, amount) {
    const owner = this.setPieces.pushOwner(this, e);
    if (owner) this.damage(e, Math.max(1, amount), { source, fixed: true, noStatus: true }, owner);
    else ArenaSys.envHit.call(this, e, source, amount);
  };
  onEnvKill = ArenaSys.onEnvKill;
  hitToys: typeof ArenaSys.hitToys = function (x, z, r, dmg, owner, vx, vz) {
    if (this.setPieces.hitRelay(this, x, z, r, owner)) return true;
    return ArenaSys.hitToys.call(this, x, z, r, dmg, owner, vx, vz);
  };
  hitToysWhere = ArenaSys.hitToysWhere;
  blastToys = ArenaSys.blastToys;
  damageProp = ArenaSys.damageProp;
  damageTotem = ArenaSys.damageTotem;
  updatePillars = ArenaSys.updatePillars;
  updateObjective = ArenaSys.updateObjective;
  completeObjective = ArenaSys.completeObjective;
  arenaLocal = ArenaSys.arenaLocal;
  arenaNet = ArenaSys.arenaNet;
  arenaSetNet = ArenaSys.arenaSetNet;
  renderArena = ArenaSys.renderArena;
  objectiveTarget = ArenaSys.objectiveTarget;
  worldFx = WorldFxSys.worldFx;
  updateSkyFx(dt: number) {
    if (this.photo?.active) this.photo.beforeSky?.();
    SkySys.updateSkyFx.call(this, dt);
  }
  skillInput = SkillSys.skillInput;
  skillClientInput = SkillSys.skillClientInput;
  skillMessage = SkillSys.skillMessage;
  skillDash = SkillSys.skillDash;
  perfectDash = SkillSys.perfectDash;
  tryParry = SkillSys.tryParry;
  tryUlt = SkillSys.tryUlt;
  mods2Event = Mods2Sys.mods2Event;
  // meta2 lane: profile XP, daily quests, measured achievements, cosmetics (systems/meta2.ts).
  meta2Kill = Meta2Sys.meta2Kill;
  meta2Event = Meta2Sys.meta2Event;
  meta2Tally = Meta2Sys.meta2Tally;
  meta2Bank = Meta2Sys.meta2Bank;
  meta2PvpOver = Meta2Sys.meta2PvpOver;
  meta2Frame = Meta2Sys.meta2Frame;
  mods2Position = Mods2Sys.mods2Position;
  mods2Auras = Mods2Sys.mods2Auras;
  mods2Crit = Mods2Sys.mods2Crit;
  mods2Heal = Mods2Sys.mods2Heal;
  setsStep = SetsSys.setsStep;
  // Compose at the non-fixed, post-Mod multiplier so flat bonuses double too.
  setsDamageMul(e: Enemy, by: Hero): number {
    return SetsSys.setsDamageMul.call(this, e, by) * (counterOpen(e) ? actTuning.damageMul : 1);
  }
  setsHit = SetsSys.setsHit;
  setsKill = SetsSys.setsKill;
  setsBlastMul = SetsSys.setsBlastMul;
  setsBlock = SetsSys.setsBlock;
  setsHurt = SetsSys.setsHurt;
  setsDash = SetsSys.setsDash;
  setsEvent = SetsSys.setsEvent;
  updateSkill = SkillSys.updateSkill;
  weaponFeel = SkillSys.weaponFeel;
  muzzleScale = SkillSys.muzzleScale;
  skillHit = SkillSys.skillHit;
  skillKill = SkillSys.skillKill;
  skillHurt = SkillSys.skillHurt;
  styleScoreMul = SkillSys.styleScoreMul;
  styleXpMul = SkillSys.styleXpMul;
  skillNet = SkillSys.skillNet;
  applySkillNet = SkillSys.applySkillNet;
  renderSkill = SkillSys.renderSkill;
  snowballCrash = BiomeFoesSys.snowballCrash;
  kiteGust = BiomeFoesSys.kiteGust;
  updateBiomeFoes = BiomeFoesSys.updateBiomeFoes;
  biomeFoesClient = BiomeFoesSys.biomeFoesClient;
  updateHeroMechs = HeroMechsSys.updateHeroMechs;
  onParryLanded: typeof HeroMechsSys.onParryLanded = function (h) {
    this.beatCombat.refund(this, h, beatCombatTuning.parrySeconds);
    HeroMechsSys.onParryLanded.call(this, h);
  };
  heroMechNet = HeroMechsSys.heroMechNet;
  applyHeroMechNet = HeroMechsSys.applyHeroMechNet;
  renderHeroMechs = HeroMechsSys.renderHeroMechs;
  heroMechAchievements = HeroMechsSys.heroMechAchievements;
  bestStyle = SkillSys.bestStyle;
  // Title attract mode (src/game/systems/attract.ts).
  attractTick = AttractSys.attractTick;
  // Companion: growing pets, TEAM meter and team moves, high-five revives (src/game/systems/companion.ts).
  companionState = CompanionSys.companionState;
  companionTargets = CompanionSys.companionTargets;
  companionStageClear = CompanionSys.companionStageClear;
  petGrowth = CompanionSys.petGrowth;
  petShield = CompanionSys.petShield;
  petRevive = CompanionSys.petRevive;
  highFive = CompanionSys.highFive;
  updateCompanion = CompanionSys.updateCompanion;
  companionClientInput = CompanionSys.companionClientInput;
  tryTeamMove = CompanionSys.tryTeamMove;
  companionNet = CompanionSys.companionNet;
  applyCompanionNet = CompanionSys.applyCompanionNet;
  renderCompanion = CompanionSys.renderCompanion;
  // Gameplay lane: mech suits, supply crates, rule relics, mutations, overload, cash-ins, finale, comeback (systems/gameplay.ts).
  gameplayPreWeapons = GameplaySys.gameplayPreWeapons;
  updateGameplay = GameplaySys.updateGameplay;
  director2Live = Director2Sys.director2Live;
  updateDirector2 = Director2Sys.updateDirector2;
  renderDirector2 = Director2Sys.renderDirector2;
  director2Hurt = Director2Sys.director2Hurt;
  director2Dash = Director2Sys.director2Dash;
  director2Kill = Director2Sys.director2Kill;
  director2Net = Director2Sys.director2Net;
  applyDirector2Net = Director2Sys.applyDirector2Net;
  gpOnDash = GameplaySys.gpOnDash;
  gpOnKill = GameplaySys.gpOnKill;
  gpFinale = GameplaySys.gpFinale;
  gpCashIn = GameplaySys.gpCashIn;
  gpHeroNet = GameplaySys.gpHeroNet;
  applyGpHeroNet = GameplaySys.applyGpHeroNet;
  gameplayNet = GameplaySys.gameplayNet;
  applyGameplayNet = GameplaySys.applyGameplayNet;
  gameplayClientInput = GameplaySys.gameplayClientInput;
  renderGameplay = GameplaySys.renderGameplay;
  // Time: rewind, last stand, bullet-time dodges, death replay, clutch revives (src/game/systems/time.ts).
  timeStep = TimeSys.timeStep;
  requestRewind = TimeSys.requestRewind;
  lastStand = TimeSys.lastStand;
  timeKill = TimeSys.timeKill;
  clutchRevive = TimeSys.clutchRevive;
  timeMessage = TimeSys.timeMessage;
  timeNet = TimeSys.timeNet;
  applyTimeNet = TimeSys.applyTimeNet;
  renderTime = TimeSys.renderTime;
  // Co-op wave 2: drop-in/drop-out, revive pool, roles, team ultimate, emotes, help ghosts (src/game/systems/coop2.ts).
  coop2Step = Coop2Sys.coop2Step;
  coopHello = Coop2Sys.coopHello;
  coopLeft = Coop2Sys.coopLeft;
  coopMessage = Coop2Sys.coopMessage;
  coopRoleStats = Coop2Sys.coopRoleStats;
  coopPoolSave = Coop2Sys.coopPoolSave;
  coopEmote = Coop2Sys.coopEmote;
  coopNet = Coop2Sys.coopNet;
  applyCoopNet = Coop2Sys.applyCoopNet;
  coopClientMsg = Coop2Sys.coopClientMsg;
  coopLobby = Coop2Sys.coopLobby;
  renderCoop2 = Coop2Sys.renderCoop2;
  // Trading lane: gold/gear/relic gifts, shop pools, co-op titles, LEGEND (src/game/systems/trading.ts).
  tradingStep = TradingSys.tradingStep;
  tradeAct = TradingSys.tradeAct;
  tradeMessage = TradingSys.tradeMessage;
  tradingNet = TradingSys.tradingNet;
  applyTradingNet = TradingSys.applyTradingNet;
  tradingHello = TradingSys.tradingHello;
  lobbyTitle = TradingSys.lobbyTitle;
  tradeView = TradingSys.tradeView;
  openTrade = TradingSys.openTrade;
  // Modes lane: rhythm stages, the Pacifist road, bonus mini-games, weekly ghost races (src/game/systems/modes.ts).
  modes: ModesSys.ModesRun = ModesSys.newModesRun();
  modesStageStart = ModesSys.modesStageStart;
  modesTick = ModesSys.modesTick;
  modesPreWeapons = ModesSys.modesPreWeapons;
  updateModes = ModesSys.updateModes;
  modesOnKill = ModesSys.modesOnKill;
  modesOffers = ModesSys.modesOffers;
  modesHolster = ModesSys.modesHolster;
  modesArcade = ModesSys.modesArcade;
  startMiniGame = ModesSys.startMiniGame;
  modesNet = ModesSys.modesNet;
  applyModesNet = ModesSys.applyModesNet;
  modesLocal = ModesSys.modesLocal;
  modesRunEnd = ModesSys.modesRunEnd;
  renderModes = ModesSys.renderModes;
  // Cinematics: sky-fall transition, ending, legendary reveal, jackpot chest, flawless reward (src/game/systems/cinematics.ts).
  cineStep = CineSys.cineStep;
  skyfallTransition = CineSys.skyfallTransition;
  jackpotRoll = CineSys.jackpotRoll;
  onCine = CineSys.onCine;
  cineNet = CineSys.cineNet;
  applyCineNet = CineSys.applyCineNet;
  renderCinematics = CineSys.renderCinematics;
  // MP lane: Versus Swarm, local co-op, lobby browser, weekly team board (systems/versus.ts, localCoop.ts, mp.ts).
  versusBegin = VersusSys.versusBegin;
  versusSolo = VersusSys.versusSolo;
  versusWorld = VersusSys.versusWorld;
  versusReqs = VersusSys.versusReqs;
  versusStep = VersusSys.versusStep;
  versusCommand = VersusSys.versusCommand;
  versusHostMessage = VersusSys.versusHostMessage;
  versusNet = VersusSys.versusNet;
  applyVersusNet = VersusSys.applyVersusNet;
  localCoopStart = LocalCoopSys.localCoopStart;
  localHeroUpdate = LocalCoopSys.localHeroUpdate;
  mpTick = MpSys.mpTick;
  mpFrame = MpSys.mpFrame;
  mpReset = MpSys.mpReset;
  mpLobbyExtra: typeof MpSys.mpLobbyExtra = function () {
    const extra = MpSys.mpLobbyExtra.call(this);
    if (this.asym.lobbyMode) extra.stations = this.asym.room(this);
    return extra;
  };
  mpClientMessage = MpSys.mpClientMessage;
  mpRunBanked = MpSys.mpRunBanked;
  // Lobby lane: ready-up, chat, kick, pings, party after game over, friends (systems/party.ts).
  lobbyReady = PartySys.lobbyReady;
  lobbyChat = PartySys.lobbyChat;
  lobbyKick = PartySys.lobbyKick;
  lobbyHostMessage = PartySys.lobbyHostMessage;
  lobbyClientMessage = PartySys.lobbyClientMessage;
  lobbyLeft = PartySys.lobbyLeft;
  partyVote = PartySys.partyVote;
  partyForce = PartySys.partyForce;
  partyTick = PartySys.partyTick;
  /** Versus Swarm match (null outside one) and shared-screen local co-op run (null outside one). */
  versus: VersusSys.VersusRun | null = null;
  squadRun = false; // Offline bot teammates; excludes real-player co-op achievements/boards.
  startSquad = AisquadSys.startSquad;
  resetSquad = AisquadSys.resetSquad;
  localCoop: LocalCoopSys.LocalCoopRun | null = null;

  readonly scene = new THREE.Scene();
  arena: Arena;
  readonly enemies: Enemies;
  readonly bullets: FieldBullets;
  readonly particles: Particles;
  readonly fx: Fx;
  readonly portal: Portal;
  readonly barrels: Barrels;
  readonly chests: Chests;
  readonly pickups: FieldPickups;
  readonly juice = new Juice();
  readonly cam: CameraRig;
  readonly director = new Director();
  readonly vfx: Vfx;
  /** Arena toys and the stage objective (src/game/interactives.ts). */
  readonly toys = new Interactives(this.scene);
  readonly objHud = new ObjectiveHud();

  readonly phoenixOwners = new Set<number | string>();
  runPhoenixUsed = SpiceSys.runPhoenixUsed;
  heroes: Hero[] = [];
  /** Index of the hero this machine controls. */
  local = 0;
  role: Role = 'solo';
  host: NetHost | null = null;
  client: NetClient | null = null;
  lobby: LobbyEntry[] = [];

  halloween = new HalloweenSys.HalloweenState();
  mode: Mode = 'title';
  paused = false;
  /** Photo mode (src/ui/photoMode.ts, set by main.ts): while active it gets the input instead of the game. */
  photo: { active: boolean; update(dt: number): void; beforeSky?(): void } | null = null;

  // --- Team run state ---
  seed = 0;
  stage = 1;
  score = 0;
  kills = 0;
  combo = 0;
  maxCombo = 0;
  runTime = 0;
  level = 1;
  xp = 0;
  xpNext = xpForLevel(1);
  rng = new Rng(randomSeed());
  overloads = 0;
  elitesRun = 0;
  readonly scars: Scars;
  readonly ambience: Ambience;
  /** Boss death: simulation runs slowed while a chain of explosions plays. */
  slowMoT = 0;
  /** World speed while slowMoT runs (the boss kill-cam drops it to 0.15, src/game/bossSkyDrop.ts). */
  slowMoScale = 0.35;
  bossBoom: { x: number; z: number; r: number; n: number; t: number; color: string } | null = null;
  trailT = 0;
  /** Co-op: index of the teammate the camera follows while you're downed (-1 = auto). */
  spectate = -1;
  readonly runEvents: RunEvents;
  /** Mode and difficulty of the current run. */
  meta = new MetaRun();
  get ascensionTier(): number { return this.role === 'solo' ? GauntletSys.challengeState(this).rules.tier : 0; }
  get shopPriceMul(): number { return this.meta.has('shop') ? 1.5 : 1; }
  runMode: ModeId = 'standard';
  difficulty: DifficultyDef = DIFF_BY_ID.normal;
  runDate = '';
  /** This shop visit is the rare secret merchant. */
  secretShop = false;
  /** Curses in effect for the whole team (src/data/curses.ts). */
  curses: string[] = [];
  netEvent: [string, number] | null = null;
  netChallenge: [string, number, number, boolean] | null = null;
  netBuffs: [number, number] = [0, 0];
  dayK = 0;
  /** Stage whose biome the loaded arena uses (Endless keeps one arena). */
  arenaStage = 1;
  fogK = 0;
  heartT = 0;
  bossesRun = 0;
  /** Seconds toward the next treasure chest. */
  chestT = 0;
  /** Final bosses beaten this run (one per loop). */
  victories = 0;
  newAchievements: string[] = [];
  readonly bossMaker = new BossMaker();
  bossMakerUi!: BossMakerUi;
  boss: Enemy | null = null;
  comboT = 0;
  damagedThisStage = false;
  resumeMode: Mode = 'fight';
  modeT = 0;
  gameOverShown = false;
  stageLoaded = false;
  animTime = 0;
  recycleT = 0;
  stepN = 0;

  // --- Client mirror state ---
  netEnemies = new Map<number, Enemy>();
  snapTime = 0;
  snapInterval = 50;
  netTimeLeft = 0;
  netBoss: { name: string; hp01: number } | null = null;
  netMods: { id: string; ro: string; lv?: number }[] = [];
  netCombo01 = 0;
  fadeT = 0;

  private wallGrid!: StaticBoxGrid;
  get walls() { return this.wallGrid; }
  set walls(value: StaticBoxGrid) { this.wallGrid = terrainSight(this, value); }
  hash = new SpatialHash<Enemy>(2);
  dmg: DamageNumbers;
  hud: Hud;
  readonly screens: Screens;
  /** Training field, first-time tips, codex discovery, run recap (src/game/onboarding.ts). */
  readonly onboarding: Onboarding;
  readonly story: Story;
  storyStep = StorySys.storyStep;
  renderStory = StorySys.renderStory;
  /** A new player's first ten minutes: FIRST STEPS, stage-1 moments, helpers, next-try advice (src/game/systems/firstten.ts). */
  readonly firstten: FirstTen;
  flashes: THREE.Mesh[] = [];
  enemyCtx: EnemyCtx;
  targets: EnemyCtx['targets'] = [];
  collectors: Collector[] = [];

  // Scratch objects (no per-frame allocation)
  raycaster = new THREE.Raycaster();
  aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -AIM_HEIGHT);
  ndc = new THREE.Vector2();
  readonly aimHit = new THREE.Vector3();
  playerPos = new THREE.Vector3();
  lead = new THREE.Vector3();
  shake = { x: 0, z: 0 };
  mz = { x: 0, z: 0 };
  tmp = new THREE.Vector3();
  scratch: Enemy[] = [];
  /** Boss arena state and drawing, entrance cinematic, boss move hooks (systems/bossFight.ts). */
  bossField!: BossField;
  bossIntro!: BossIntro;
  bossApi: BossApi = this.makeBossApi();
  /** Host: uid of the boss whose entrance plays, and seconds of it left (sent to clients). */
  introUid = 0;
  introLeft = 0;
  /** What the Q/E specials (other than the Bomb) may touch; see specials.ts. */
  specialApi: SpecialApi = this.makeSpecialApi();
  /** The free starting shop before stage 1 is open (its gold is not kept). */
  preShop = false;
  /** PvP match in progress (null outside PvP). */
  pvp: PvpState | null = null;
  /** The online lobby's game type, picked by the host. */
  lobbyKind: LobbyKind = 'coop';
  /** Race lane: this machine's RACE (online) or hot-seat tournament turn (src/game/systems/race.ts). */
  race: RaceSys.RaceRun | null = null;
  /** The name this machine hosted or joined with (the saved name is shared by every tab on a PC). */
  netName = '';
  /** Last EXPOSED popup (run time), so a crowd doesn't spam it. */
  exposeTextT = -1;
  shownCharge = 0;
  lastReady = 1;
  readyFlashT = 0;
  /** Telegraphed ground strikes (Hive Queen) counting down. */
  /** Telegraphed ground strikes; `foe` > 0 also blasts enemies (meteors). */
  strikes: { x: number; z: number; r: number; t: number; dmg: number; foe?: number; cause?: string; by?: number }[] = [];
  /**
   * Boss duel (src/game/bossDuel.ts): non-null on every machine while a stage boss's
   * last phase plays as a one-on-one inside a closing ring of fire; `t` = seconds
   * since it began. The music can switch to a call-and-response duel while it's set.
   */
  bossDuel: BossDuel | null = null;

  constructor(
    readonly input: Input,
    aspect: number,
    hudRoot: HTMLElement,
    readonly reticle: HTMLElement,
  ) {
    registerMaestro();
    this.director.dmgGrowth = () => this.difficulty.dmgGrowth ?? directorTuning.dmgPerStage;
    this.arena = createFieldArena(TITLE_SEED);
    this.scene.add(this.arena.group);
    this.walls = new StaticBoxGrid(this.arena.colliders);
    this.enemies = new Enemies(enemyPhotoSubjects(this.scene));
    this.bullets = new FieldBullets(this, access);
    this.particles = new Particles(this.scene);
    this.fx = new Fx(this.scene);
    this.scars = new Scars(this.scene);
    this.ambience = new Ambience(this.scene);
    this.ambience.surfaces.shots = this.bullets;
    streaks.attach(this.scene);
    this.portal = new Portal(this.scene);
    this.barrels = new Barrels(this.scene);
    this.barrels.load(this.arena);
    this.chests = new Chests(this.scene);
    this.chests.clear();
    this.pickups = new FieldPickups(this);
    this.cam = new CameraRig(aspect);
    this.dmg = new DamageNumbers(hudRoot);
    this.dmg.localHero = () => this.hero?.index ?? 0;
    this.hud = new Hud(hudRoot);
    this.dmg.bindArena(this.hash, this.hud.dock);
    this.bossField = new BossField(this.scene, access);
    const bossActs = this.bossApi.acts = new BossActs(this, hudRoot);
    this.renderBossFight = (dt, paused) => {
      const first = this.scene.children.length;
      BossFightSys.renderBossFight.call(this, dt, paused);
      // Boss presentation can attach separate models and telegraphs (including the Titan).
      for (let i = first; i < this.scene.children.length; i++) this.scene.children[i].userData.photoEnemy = true;
      bossActs.render();
    };
    this.bossIntro = new BossIntro(hudRoot, this, settings, CineSys.stillCamera);
    this.bossIntro.onSkip = () => this.skipBossIntro();
    this.vfx = new Vfx({
      fx: this.fx,
      particles: this.particles,
      dmg: this.dmg,
      juice: this.juice,
      hud: this.hud,
      zones: this.enemies.zones,
      scars: this.scars,
      rewardSlow: seconds => {
        if (!this.online && !this.race && !this.pvp && settings.slowMo !== false && !access.reduceFlash) this.slowMoT = Math.max(this.slowMoT, seconds);
      },
      hurtBeat: (x, z, amount) => hurtBeat(this, x, z, amount),
      corpse: (id, x, y, z, s, f, dx, dz) => {
        this.onCorpse(id, x, y, z, s, f, dx, dz);
        sfx.corpse(ENEMIES[id], x, z, s);
      },
      enemyHit: (uid, angle) => AnimSys.onEnemyHit.call(this, uid, angle),
      heroHit: (hi, dx, dz, str) => AnimSys.onHeroHit.call(this, hi, dx, dz, str),
      finisher: (id, hi, x, z) => this.onFinisher(id, hi, x, z),
      portrait: (who, ex, text, sec) => portraits.popIn(who, ex as Parameters<typeof portraits.popIn>[1], text, sec),
      cine: (kind, hero, x, z, data) => (kind.startsWith('fv') ? FeverSys.feverCine(this, kind, hero, x, z, data) : this.onCine(kind, hero, x, z, data)),
      listener: () => this.heroes[this.local]?.player ?? { x: 0, z: 0 },
    });
    registerVideoRows();
    this.screens = new Screens(hudRoot, {
      lastModHit: () => this.hero.synergy.lastModHit,
      buildStats: (mods) => {
        const h = this.hero;
        if (this.role !== 'client') return h.equipmentStats;
        const syn = Synergy.sandbox(mods.map((m) => ({ ...m, st: { n: 0, t: 0 }, paid: 0 })), h);
        return h.statsWithPassives(h.passives, syn);
      },
      start: () => this.startSolo(),
      loadoutChanged: () => this.onLoadoutChanged(),
      resume: () => this.resume(),
      quit: () => this.quitRun(),
      retry: () => this.retry(),
      title: () => this.leaveToTitle(),
      pick: (i) => this.ui('pick', i),
      reroll: () => this.ui('reroll'),
      skip: () => this.ui('skip'),
      buy: (i) => this.ui('buy', i),
      sell: (i) => this.ui('sell', i),
      moveMod: (i, d) => this.ui('move', i, d),
      upgradeMod: (i) => this.ui('mup', i),
      craftPart: (i) => this.ui('craft', i),
      shopReroll: () => this.ui('sreroll'),
      shopHeal: () => this.ui('heal'),
      shopDone: () => this.ui('done'),
      online: () => this.screens.showOnline(playerName()),
      mpHost: (name) => void this.hostGame(name),
      mpJoin: (name, code) => void this.joinGame(name, code),
      mpStart: () => this.hostStart(),
      mpLeave: () => this.leaveToTitle(),
      mpDifficulty: (id) => {
        settings.difficulty = id;
        saveSettings();
        this.refreshLobby();
      },
      mpKind: (kind) => {
        this.lobbyKind = kind;
        this.refreshLobby();
      },
      skinChanged: () => this.applyLocalSkin(),
      takeCurse: () => this.ui('curse'),
      lockOffer: (i) => this.ui('slock', i),
      buyRelic: (i) => this.ui('relic', i),
    });
    window.addEventListener('keydown', (e) => {
      if (binds.autofire.includes(e.code) && this.isCombatMode && !this.paused && this.screens.current === 'none') {
        settings.autoFire = !settings.autoFire;
        saveSettings();
        this.hud.toast(settings.autoFire ? 'AUTO-FIRE ON' : 'AUTO-FIRE OFF');
      }
    });
    // Mouse wheel zooms the camera out (in-game only; menus keep their scrolling).
    window.addEventListener(
      'wheel',
      (e) => {
        if (this.screens.current === 'none' && e.deltaY !== 0) this.cam.wheel(Math.sign(e.deltaY));
      },
      { passive: true },
    );
    this.screens.pathHeroes = () => this.localCoop ? this.heroes : [this.hero];
    this.hud.onPause = () => this.pause();
    this.onboarding = new Onboarding(this, hudRoot);
    this.firstten = new FirstTen(this, hudRoot);
    this.screens.onRoutePacts = (el, v) => showPacts(this, el, v);
    this.hud.couchHeat = () => couchHeat(this);
    this.screens.onRoutePick = (i) => this.routePick(i);
    this.enemyCtx = this.makeEnemyCtx();
    SkillSys.installHands(this);
    this.runEvents = new RunEvents(this.makeEventHost());
    MpSys.installMp(this, hudRoot);
    PartySys.installParty(this, hudRoot);
    Pvp2Sys.installPvp2(this); // PvP formats, bots, arenas and rules rows (systems/pvp2.ts)
    RaceSys.installRace(this, hudRoot); // race lane: race, challenge codes, tournament, ranked (chains onto Game methods)
    installSpectate(this, hudRoot); // JOIN AS SPECTATOR, lobby WATCHING rows, spectator overlay (systems/spectate.ts)
    this.heroes = [this.makeHero(0, playerName(), unlockedWeapons())];
    HalloweenSys.installHalloween.call(this, hudRoot);
    this.story = StorySys.installStory.call(this, hudRoot);
    installTrials(this);
    installEditor(this); // EXTRAS > ARENA EDITOR custom arenas (systems/editor.ts)
    Assists.installAssists(this, hudRoot);
    this.goTitle();
    installSteam(this, playerName, Coop2Sys.joinable);
    this.biomeRules.installView(this);
    installTelemetry(this, hudRoot);
    this.nemesis = new Nemesis(this);
    new NemesisUi(this, hudRoot);
    installOverworld(this, hudRoot);
    this.echoes = new EchoRuns(this, hudRoot);
    this.bossMaker.install(this);
    this.bossMakerUi = new BossMakerUi(this, hudRoot);
    this.stationHud = new AsymRoleHud(this, hudRoot);
    this.streamUi = new StreamUi(this, hudRoot);
    this.mastery = new Mastery(this, hudRoot);
    this.rankedSeason.install(this);
  }

  // ------------------------------------------------------------------ accessors

  /** This machine's hero. */
  get coop(): boolean {
    return this.heroes.filter((h) => !h.left).length > 1;
  }

  get hero(): Hero {
    return this.heroes[this.local];
  }
  get player() {
    return this.hero.player;
  }
  get online(): boolean {
    return this.role !== 'solo';
  }
  get authority(): boolean {
    return this.role !== 'client';
  }
  autoFireToggle(): void {
    settings.autoFire = !settings.autoFire;
    saveSettings();
  }
  get autoFire(): boolean {
    return settings.autoFire;
  }
  set autoFire(v: boolean) {
    settings.autoFire = v;
    saveSettings();
  }

  get isCombatMode(): boolean {
    return this.mode === 'fight' || this.mode === 'cleared' || this.mode === 'portal';
  }

  get multiplier(): number {
    const t = scoreTuning.tiers;
    let m = 1;
    for (let i = 1; i < t.length; i++) if (this.combo >= t[i]) m = i + 1;
    return m;
  }

  get pitch(): number {
    return 1 + Math.min(this.combo, 200) * 0.003;
  }

  get aliveHeroes(): Hero[] {
    return this.heroes.filter((h) => !h.player.dead && !h.left);
  }

  // ------------------------------------------------------------------ heroes and contexts

  makeHero(index: number, name: string, unlocked: string[], peerId = '', skin = settings.skin, pet = settings.pet, heroId = localHero()): Hero {
    const h = new Hero(this, index, name, HERO_COLORS[index % HERO_COLORS.length], unlocked, peerId, (metaSkin(skin) ?? skinOf(skin)), pet, heroId);
    // The current weapon stays on the context throughout its update. Beam
    // leech and kill rewards (including nested kills) spend one recipient budget.
    const heal = h.player.heal.bind(h.player);
    h.player.heal = (amount) => h.play.ruleId === 'tithe' && amount > 0 ? 0 : heal((this.killDepth || h.ctx.soundSource?.def.id === 'medbeam') && amount > 0
      ? h.synergy.killHealing.grant(this.runTime, Math.min(amount, h.player.maxHp - h.player.hp), h.player.maxHp)
      : amount);
    h.player.setSkin(h.skin.armor, h.skin);
    return h;
  }

  setHeroes(list: Hero[]): void {
    for (const h of this.heroes) if (!list.includes(h)) h.dispose();
    this.heroes = list;
    // Solo wears the skin's armour; co-op keeps per-player armour colours.
    for (const h of list) h.player.setSkin(list.length > 1 ? h.color : h.skin.armor, h.skin);
  }

  /** Wardrobe: re-dress this machine's hero. */
  applyLocalSkin(): void {
    const h = this.hero;
    h.skin = (save.meta.rewards.includes(settings.skin) ? metaSkin(settings.skin) : undefined) ?? skinOf(settings.skin);
    h.player.setSkin(this.heroes.length > 1 ? h.color : h.skin.armor, h.skin);
    h.setPet(settings.pet);
    h.setHeroDef(localHero());
    h.recomputeStats();
  }

  makeCtx(hero: Hero): WeaponCtx {
    const game = this;
    const ctx: WeaponCtx = {
      scene: this.scene,
      get player() {
        return hero.player;
      },
      get stats() {
        return hero.stats;
      },
      get rng() {
        return game.rng;
      },
      get time() {
        return game.runTime;
      },
      get flags() {
        return hero.synergy.flags;
      },
      enemies: this.enemies,
      hash: this.hash,
      bullets: this.bullets,
      particles: this.vfx,
      fx: this.vfx,
      owner: hero.index,
      hostileBullet: (i) => hostileBullet(this, hero.index, i),
      firing: false,
      charging: false,
      damage: (e, base, o) => {
        if ((o.source === 'laser' || o.source === 'rail') && this.arena.heights) {
          // The Rail Driver pierces intervening cover on its firing plane.
          if (o.source !== 'rail' || Math.abs(hero.floorY - e.floorY) > 1.1) {
            const floor = this.arena.heights.trace(hero.player.x, hero.player.z, hero.floorY, e.x, e.z, false);
            if (floor < 0 || Math.abs(floor - e.floorY) > 1.1) return 0;
          }
          if (hero.floorY >= DECK - 0.01) base *= heightTuning.damage;
        }
        return this.damage(e, this.beatCombat.hitscan(this, hero, base, o.source), o, hero);
      },
      // PvP: a hero's weapons never aim at or hit its own stand-in.
      nearest: (x, z, r, skip) => this.nearestEnemy(x, z, hero.floorY >= DECK - 0.01 ? r * heightTuning.sight : r, (e) => pvpFriendly(this.pvp?.teams, e.pvpOwner, hero.index) || !!skip?.(e)),
      inRadius: (x, z, r, out) => {
        this.enemiesInRadius(x, z, r, out);
        if (this.pvp) for (let i = out.length - 1; i >= 0; i--) if (pvpFriendly(this.pvp.teams, out[i].pvpOwner, hero.index)) out.splice(i, 1);
        return out;
      },
      // A client's melee lands on what its player saw (enemies rewound by its view lag, systems/netcode.ts).
      seen: (e) => {
        const lag = lagSteps(this, hero.index);
        return lag > 0 && rewindEnemy(this, e, lag) ? lagOut : null;
      },
      get lagPad() {
        return lagSteps(game, hero.index) > 0 ? lagTuning.pad : 0;
      },
      shake: (x, z, amount) => this.vfx.shake(x, z, amount),
      hitBarrels: (dmg, inside) => {
        this.barrels.hitWhere(dmg, hero.index, inside);
        this.hitToysWhere(dmg, hero.index, inside);
      },
      blast: (x, z, r, base, color, source, tags) => this.blast(x, z, r, base, color, source, tags ?? hero.tagsOf(source) ?? ['explosive'], false, hero),
      zap: (from, hops, dmg) => this.zap(from, hops, dmg, hero),
      get combos() {
        return hero.combos;
      },
      craftPartner: (tag) => {
        for (const w of hero.weapons) if (w.def.id !== 'crafted' && w.tags.includes(tag)) return true;
        return false;
      },
      soundSource: null,
      sound: (name) => this.vfx.sound(weaponCue(name, ctx.soundSource), hero.player.x, hero.player.z),
    };
    return ctx;
  }

  makeEnemyCtx(): EnemyCtx {
    const game = this;
    return {
      get heights() { return game.arena.heights; },
      targets: this.targets,
      target: { x: 0, z: 0, radius: 0 },
      targetAlive: true,
      hash: this.hash,
      colliders: this.arena.colliders,
      get walls() {
        return game.walls;
      },
      onEnrage: (e) => {
        this.vfx.num(e.x, 4, e.z, 'ENRAGED!', 'crit');
        this.vfx.ring(e.x, e.z, e.radius, 8, '#ff3d5e', 0.5);
        this.vfx.shake(e.x, e.z, 0.8);
        this.vfx.sound('bossPhase', e.x, e.z);
      },
      onWindup: (e) => {
        windupCue(this, e);
        this.bossField.denial.windup(this, e);
      },
      fireBullet: (e, dx, dz, speed, damage) => {
        this.bullets.firingEnemy = e;
        if (patternedShot(this, e, dx, dz, speed, damage)) { this.bullets.firingEnemy = null; return; }
        const slot = this.bullets.count;
        this.bullets.spawn({
          x: e.x + dx * (e.radius + 0.2),
          z: e.z + dz * (e.radius + 0.2),
          dirX: dx,
          dirZ: dz,
          speed: speed * (this.meta.has('bullets') ? 1.35 : 1) * (this.meta.rule('barrage') ? 2 : 1),
          life: 4,
          radius: 0.26,
          damage: damage * e.dmgMul,
          knockback: 6,
          team: Team.Enemy,
          color: access.colorblind ? '#ffffff' : '#ff3df0',
          width: access.colorblind ? 0.62 : 0.5,
          length: access.colorblind ? 0.62 : 0.5,
        });
        this.bullets.firingEnemy = null;
        // The patrol's 20 m aim line also bounds its shot, including on Barrage roads.
        if (e.def.patrolRole === 'marksman' && slot < this.bullets.count) {
          this.bullets.life[slot] = (20 * (e.floorY >= DECK - 0.01 ? heightTuning.sight : 1) - e.radius - 0.2) / Math.hypot(this.bullets.vx[slot], this.bullets.vz[slot]);
        }
        this.vfx.sound('enemyShoot', e.x, e.z);
      },
      spawnChild: (id, x, z) => {
        if (this.bossDuel && id === 'pumpkin') return;
        if (this.enemies.activeCount >= 480) return;
        if (this.walls.hitCircle(x, z, 0.5)) return;
        this.enemies.spawn(ENEMIES[id], x, z, this.spawnOpts());
      },
      detonate: (e) => this.detonate(e),
      slam: (e) => this.bossSlam(e),
      boss: this.bossApi,
      strike: (x, z, r, delay, damage) => {
        this.strikes.push({ x, z, r, t: delay, dmg: damage * this.director.dmgMul });
        this.vfx.zone(x, z, r, delay);
      },
      halloweenVine: (x, z) => HalloweenSys.addHalloweenVine.call(this, x, z),
      ...EnemyAiSys.enemyCtxExtras.call(this),
      foe: BiomeFoesSys.biomeFoeApi.call(this),
    };
  }

  spawnOpts(extra: SpawnOpts = {}): SpawnOpts {
    let hpExtra = 0;
    for (const h of this.heroes) hpExtra += h.synergy.flags.enemyHp;
    const hpMul = (extra.hpMul ?? this.director.hpMul) * (1 + hpExtra);
    const out = { dmgMul: this.director.dmgMul, speedMul: this.director.speedMul, ...extra, hpMul };
    if (this.asym.word) out.hpMul *= this.asym.enemyHealth(this);
    out.hpMul *= (1 + this.curseSum('enemyHp')) * this.difficulty.enemyHp;
    out.speedMul *= 1 + this.curseSum('enemySpeed');
    out.dmgMul *= (1 + this.curseSum('enemyDmg')) * this.difficulty.enemyDmg;
    out.hpMul *= this.meta.has('armor') ? 1.35 : 1;
    out.speedMul *= (this.meta.has('haste') ? 1.25 : 1) * (this.meta.rule('speed') ? 2 : 1);
    out.dmgMul *= this.meta.has('damage') ? 1.25 : 1;
    GauntletSys.gauntletSpawn(this, out);
    return out;
  }

  // ------------------------------------------------------------------ flow








  /** "ENDLESS · HARD" style label for scores (blank for standard on normal). */
  get runLabel(): string {
    const parts: string[] = [];
    if (this.squadRun) parts.push('SQUAD');
    if (this.runMode !== 'standard') parts.push(MODE_BY_ID[this.runMode].name.toUpperCase());
    if (this.difficulty.id !== 'normal') parts.push(this.difficulty.name.toUpperCase());
    if (this.meta.label) parts.push(this.meta.label);
    const challenge = GauntletSys.gauntletLabel(this);
    if (challenge) parts.push(challenge);
    return parts.join(' · ');
  }









  // ------------------------------------------------------------------ debug helpers (debug panel)







  // ------------------------------------------------------------------ stage end, shop, portal

  // ------------------------------------------------------------------ curses, relics, events


  get activeCurses(): readonly string[] {
    return this.curses;
  }
  get fireRateBuff(): number {
    return this.runEvents.fireRateMul;
  }
  get damageBuff(): number {
    return this.runEvents.damageMul;
  }
  get dashCurse(): number {
    return (1 + this.curseSum('dashCd')) * (this.meta.has('dash') ? 1.5 : 1);
  }















  // ------------------------------------------------------------------ end of run




  // ------------------------------------------------------------------ level-ups (per hero, team XP)













  // ------------------------------------------------------------------ achievements (this machine's save)


  // ------------------------------------------------------------------ update

  update(dt: number): void {
    if (this.mastery.resultInput(dt)) return;
    this.echoes.hud.input();
    this.stream.session(this, dt);
    this.streamUi.tick(dt);
    this.stepN++;
    updatePatrolBadges(this);
    this.rankedSeason.checkFairPlay(this);
    dt = Assists.assistStep.call(this, dt);
    this.mvpStep();
    voiceTick(this, dt); // voice chat: roster, calls, push to talk, proximity (systems/voicechat.ts)
    accessibilityInput(this.input, this.isCombatMode && !this.paused && this.screens.current === 'none' && !this.photo?.active, dt, this.stage, this.hero.player.dead);
    if (this.photo?.active) {
      this.photo.update(dt);
      this.input.endStep();
      return;
    }
    if (ArchitectSys.architectEndingStep(this, dt)) { this.input.endStep(); this.hostTick(false); return; }
    if (this.storyStep(dt)) { this.input.endStep(); this.hostTick(false); return; }
    // Keep queued tips at full reading time behind the boss entrance.
    // Discovery and recap sampling still run. Training owns its own clock.
    this.onboarding.step(this.bossIntro?.active && !this.onboarding.training ? 0 : dt);
    this.firstten.step(dt);
    if (this.pvp) this.pvpTick();
    this.coopInput();
    AisquadSys.squadStep.call(this);
    const rejoin = this.role === 'host' ? prepareRejoins(this, Coop2Sys.coopState(this)) : undefined;
    this.coop2Step(dt); // drop-in joins, autopilot for dropped players, revive pool, team ultimate, ghosts (systems/coop2.ts)
    rejoin?.();
    this.tradingStep(dt); // co-op trading, shop pools, titles, LEGEND scaling (systems/trading.ts)
    this.mpTick(dt); // MP lane: Versus command view, local co-op menu turns, lobby heartbeat (systems/mp.ts)
    this.partyTick(dt); // lobby lane: pings, ready-up countdown, party votes (systems/party.ts)
    RaceSys.raceTick(this, dt); // race lane: race board and finish, challenge chip (systems/race.ts)
    // Time holds (rewind playback, death replay) stop the world on this machine (systems/time.ts).
    if (this.timeStep(dt)) {
      this.input.endStep();
      this.hostTick(false);
      return;
    }
    clipInput(this);
    // Cinematics (systems/cinematics.ts): solo holds the world for the ending, reveals and jackpots.
    if (this.cineStep(dt)) {
      this.input.endStep();
      this.hostTick(false);
      return;
    }
    if (this.role === 'client') {
      this.biomeRules.tips(this, dt);
      if (this.mode === 'fight') this.beatCombat.clientTick(dt);
      if (this.asym.word) this.asym.clientInput(this.hero);
      this.clientUpdate(dt * BossFightSys.clientKillScale(this));
      return;
    }
    const input = this.input;
    if (
      !this.paused &&
      this.isCombatMode &&
      this.screens.current === 'none' &&
      (input.keyPressed('Escape') || input.actionPressed('pause') || input.padButtonPressed(9))
    ) {
      this.pause();
      input.endStep();
      this.hostTick(true);
      return;
    }
    // Menus get the input first; if one switched screens, swallow this step's presses.
    const before = this.screens.current;
    this.screens.update(input, dt);
    const switched = this.screens.current !== before;
    if (this.paused && this.screens.current === 'none') this.paused = false;
    if (this.paused && input.padButtonPressed(9)) this.resume();
    // Solo pauses the world; online the game keeps running behind the menu.
    GauntletSys.gauntletMenuTick(this, dt);
    const frozen = (this.paused && this.role === 'solo') || this.mode === 'levelup' || this.mode === 'shop' || this.mode === 'title';
    this.updateRoute(dt);
    if (this.mode === 'levelup' && !switched) {
      for (let k = 0; k < 3; k++) if (input.keyPressed(`Digit${k + 1}`) && this.screens.canPick(k)) this.ui('pick', k);
      if (input.actionPressed('reroll') || input.padButtonPressed(3)) this.ui('reroll');
    }
    if (this.mode === 'title' && !switched) this.attractTick(dt);
    if (frozen || switched) {
      input.endStep();
      this.hostTick(true);
      return;
    }
    this.modesTick(dt); // the rhythm stage's beat clock runs in real time (systems/modes.ts)
    this.beatCombat.tick(this, dt);
    if (this.juice.hitStop > 0) {
      this.juice.hitStop -= dt;
      this.hostTick(false);
      return;
    }
    // Boss finisher: the world holds still until it ends, then the boss dies (systems/characters.ts).
    if (this.finisherHold(dt) && !this.online) {
      input.endStep();
      this.hostTick(false);
      return;
    }
    if (!BossFightSys.bossKillCamStep(this, dt)) this.updateBossBoom(dt); // the kill-cam takes the death explosions over
    // Boss death slow motion: the host sets the speed for the whole team.
    if (this.slowMoT > 0) {
      this.slowMoT -= dt;
      dt *= this.slowMoScale;
    }

    this.modeT += dt;
    if (this.mode === 'transition') {
      this.updateTransition();
      input.endStep();
      this.hostTick(false);
      return;
    }
    this.simulate(dt, !this.paused);
    input.endStep();
    this.hostTick(false);
  }

  /** One authoritative simulation step (solo and host). */
  simulate(dt: number, localControl: boolean): void {
    lapStart();
    if (this.echoes.step(dt, localControl)) return;
    const anyAlive = this.aliveHeroes.length > 0;
    if (anyAlive) this.runTime += dt;
    if (this.mastery.mode) this.mastery.step(dt);
    if (leaderboardEnabled) sampleScoreReplay(this);
    GauntletSys.gauntletTick(this, dt);
    if (this.director.enrageStep && this.boss?.def.id === 'architect') BossFightSys.enragedArchitectStep(this, dt);
    else ArchitectSys.updateArchitect(this, dt);

    for (const h of this.heroes) this.updateHero(h, dt, localControl);
    weather2Local(this);
    this.updateSkill(dt);
    lap('sim.heroes+skill');

    // Spatial hash first: weapons and enemies query it.
    this.hash.clear();
    for (const e of this.enemies.list) if (e.alive) this.hash.insert(e, e.x, e.z, e.radius);
    lap('sim.hash');

    if (this.asym.word) this.asym.step(this, dt);
    this.gameplayPreWeapons(dt); // mech suit, super weapon, overload; idles the clicks they replace (systems/gameplay.ts)
    this.modesPreWeapons(dt); // enemy beat pulse, holstered weapons (systems/modes.ts)
    for (const h of this.heroes) {
      if (h.player.dead || h.left) continue;
      for (const w of h.weapons) {
        if (this.asym.word && this.asym.replaces(h, w.def.slot)) continue;
        if (this.meta.rule('right') && w.def.slot === 'primary') continue;
        h.ctx.soundSource = w; // evolved weapons layer their sound (systems/sound.ts weaponCue)
        const firstBullet = this.bullets.count;
        w.update(dt, h.ctx);
        if (w.def.slot) this.beatCombat.release(this, h, w, firstBullet);
      }
      h.ctx.soundSource = null;
      if (h === this.hero || (this.localCoop && !this.squadRun)) observeDiscoveries(this, h);
      if (this.mode === 'fight' && !this.modes.holster && this.pvp?.phase !== 'duel') h.paths.step(h, dt);
      this.weaponFeel(h);
    }
    this.updateHeroMechs(dt);
    this.updateGameplay(dt);
    for (const h of this.heroes) this.updateBomb(h, dt);
    updateSpecials(this.heroes, dt, this.specialApi);
    // Q/E specials recharge over time; the meter waits while the special (or bomb wave) still runs.
    for (const h of this.heroes) {
      if (h.player.dead || h.left || h.bombT >= 0 || isSpecialRunning(h)) continue;
      h.bombCharge = Math.min(1, h.bombCharge + dt / h.specialCooldown);
    }
    lap('sim.weapons+specials');

    // Enemies chase the nearest living hero.
    this.targets.length = 0;
    for (const h of this.heroes) this.targets.push({ x: h.player.x, z: h.player.z, floorY: h.floorY, radius: h.player.radius, alive: !h.player.dead && !h.left });
    this.companionTargets();
    coopPlayTargets(this); // the escorted core draws enemies too (systems/coopplay.ts)
    updateElites2.call(this, dt);
    const previousLure = EnemyAiSys.preparePatrols(this, dt);
    if (this.bossMaker.active) this.bossMaker.step(this, dt);
    // Frozen brains skip their timer tick. The counter still runs on combat time.
    if (this.boss && this.boss.frozen > 0 && counterOpen(this.boss)) this.boss.t -= dt;
    if (this.director.enrageStep && this.boss?.active) BossFightSys.enragedEnemyStep(this, dt);
    else this.enemies.update(dt, this.enemyCtx);
    this.juice.enemyStep = this.stepN;
    this.enemyCtx.lure = previousLure;
    HalloweenSys.halloweenStep.call(this, dt);
    lap('sim.enemies');
    if (this.pvp?.phase === 'duel') this.updateDuel(dt);
    if (this.versus) this.versusStep(dt);
    this.updateHazards(dt);
    this.updateBiomeFoes(dt);
    this.updateArena(dt);
    coopPlayStep(this, dt); // carrying teammates, buddy tether, co-op banter (systems/coopplay.ts)
    this.updateWind(dt);
    this.biomeRules.update(this, dt);
    this.setPieces.update(this, dt);
    updateWeather2.call(this, dt);
    if (this.runMode !== 'raid') this.updateWorldEvent(dt);
    this.updateRaid(dt);
    this.updateModes(dt); // pacifist timer and rewards, mini-games, ghost recording (systems/modes.ts)
    soundLaneStep(this, dt); // instrument pickups, sound-reactive enemies (systems/sound2.ts)
    lap('sim.hazards+arena');
    for (const h of this.heroes) if (!h.player.dead && !h.left) this.contactDamage(h);
    this.updateStatuses(dt);
    this.beatCombat.score.step(this, dt);
    this.updateStrikes(dt);
    lap('sim.statuses');
    if (this.runMode !== 'raid') this.updateBossFight(dt);
    this.recycleFarEnemies(dt);
    lap('sim.boss+recycle');

    this.bossField.denial.advance(dt, this);
    this.updateBullets(dt);
    lap('sim.bullets');
    this.barrels.update(dt, (i, b) => this.explodeBarrel(i, b));
    this.collectors.length = 0;
    for (const h of this.heroes) this.collectors.push({ x: h.player.x, z: h.player.z, magnet: h.stats.magnet * Assists.magnetScale(this), alive: !h.player.dead && !h.left });
    this.pickups.update(
      dt,
      this.collectors,
      (t, v, who) => this.collect(this.heroes[who], t, v),
      (t, who, v) => (t !== PickupType.Gear || this.heroes[who].rerollsLeft < MAX_GEARS || canSalvage(this.heroes[who])) && (t !== PickupType.Chest || v < OWNED_CHEST || v - OWNED_CHEST === who),
    );
    this.updateChests();
    if (this.runMode !== 'raid' && this.mode === 'fight' && anyAlive && !this.pvp) this.updateChestSpawns(dt);
    lap('sim.pickups+chests');
    this.particles.update(dt);
    this.fx.update(dt);
    lap('sim.particles+fx');
    if (this.heroes.length > 1 && !this.pvp) this.updateRevives(dt);
    this.updateCompanion(dt);

    if (this.mode === 'fight' && this.combo > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) {
        this.combo = 0;
        this.runEvents.onComboBreak();
      }
    }

    updateSecrets(this, dt); // secrets resolve before stage-clear detection

    // Stage flow
    if (this.stepN % 30 === 0) for (const e of this.enemies.list) if (e.active) markSeen(e.def.id);
    if (this.runMode === 'raid' && this.mode === 'fight' && anyAlive) this.updatePets(dt);
    if (this.runMode !== 'raid' && this.mode === 'fight' && anyAlive) {
      this.nemesis.step(dt);
      this.runEvents.update(dt, this.director.time, this.director.bossSpawned);
      this.stream.fight(this, dt);
      this.updateDirector2(dt);
      this.updateEliteMods(dt);
      this.updatePets(dt);
    }
    if (this.runMode !== 'raid' && this.mode === 'fight' && anyAlive && this.pvp?.phase !== 'duel' && this.pvp?.phase !== 'over') {
      this.director.teamLevel = this.level; // the Reaper comes for high-level teams
      const reqs = secretsHolding(this) ? NO_SECRET_REQUESTS : this.runMode === 'gauntlet' ? GauntletSys.gauntletRequests(this, dt) : this.runMode === 'bossrush' ? GauntletSys.rushRequests(this, dt) : this.versusReqs(this.director.update(dt, this.enemies.activeCount, (id) => this.enemies.countOf(id), this.rng)); // Versus: the Overlord spawns instead
      let anchor: { x: number; z: number; def: EnemyDef } | null = null;
      for (const r of reqs) {
        if (SpawningSys.holdPatrolRefill(this, r)) continue;
        if (r.kind === 'ring') r.count -= SpawningSys.patrolRing(this, r.count);
        if (r.kind === 'boss') this.spawnBoss(r.def);
        else if (r.kind === 'ring') this.spawnRing(r.def, r.count);
        else {
          const near = anchor && anchor.def === r.def ? anchor : null;
          const pos = this.spawnEnemy(r.def, r.elite, near);
          if (pos) anchor = { x: pos.x, z: pos.z, def: r.def };
        }
      }
      if (this.boss && !this.boss.active) this.boss = null;
      if (this.director.bossSpawned && !this.boss && !secretsHolding(this)) this.stageClear();
    } else if (this.mode === 'cleared') {
      if (this.modeT > 2.2) this.openShop();
    } else if (this.mode === 'portal') {
      // Gameplay timing uses modeT, not the portal's render-side age (hosts may not render every frame).
      const inside = this.modeT > 0.5 && this.aliveHeroes.some((h) => Math.hypot(h.player.x - this.portal.x, h.player.z - this.portal.z) < 1.3);
      if (inside) {
        this.mode = 'transition';
        this.modeT = 0;
        this.stageLoaded = false;
        this.vfx.sound('portal', NaN, NaN);
        this.vfx.flash(0.6);
      } else if (this.modeT % 0.25 < dt) {
        this.vfx.burst(this.portal.x, 0.3, this.portal.z, { count: 3, color: '#ff3df0', color2: '#4fc3ff', speed: [0.5, 2], size: [0.1, 0.22], life: [0.6, 1.0], up: 4, drag: 1 });
      }
    } else if (this.mode === 'dead' && this.modeT > 1.2 && !this.gameOverShown) {
      this.gameOverShown = true;
      this.endRun();
    }

    // Level-ups interrupt the action (after the step so this frame's effects land).
    if (this.heroes.some((h) => !h.left && h.needsPick) && this.isCombatMode && anyAlive) this.openLevelUp();
    lap('sim.director+rest');
  }

  /** Movement, aim and per-hero timers. Local hero reads Input; remote heroes follow their client. */
  updateHero(h: Hero, dt: number, localControl: boolean): void {
    if (this.localCoop && this.localHeroUpdate(h, dt, localControl)) return; // local co-op: pad heroes read their own pad
    const p = h.player;
    if (h.left) return;
    if (!p.dead && h.stats.regen > 0) p.heal(h.stats.regen * dt);
    const input = this.input;
    if (AisquadSys.squadHeroUpdate(this, h, dt, localControl)) {
      // Bot movement uses the same Player physics; common hero bookkeeping follows.
    } else if (h === this.hero) {
      const control = localControl && !p.dead;
      if (control) {
        if (input.device === 'pad') {
          if (input.padAim.x !== 0 || input.padAim.y !== 0) p.setAimDir(input.padAim.x, input.padAim.y);
          else if (input.move.x !== 0 || input.move.y !== 0) p.setAimDir(input.move.x, input.move.y);
        } else if (this.mouseAimPoint()) p.setAimPoint(this.aimHit.x, this.aimHit.z);
      }
      if (control) assistAim.call(this, h, input);
      if (control) Assists.assistInput.call(this, h, input, dt);
      const wantDash =
        control &&
        (input.actionPressed('dash') || input.padButtonPressed(4) || input.padButtonPressed(6) || input.padButtonPressed(0));
      this.groundAt(p.x, p.z, p.ground);
      chemGround(this, p.x, p.z, p.ground);
      if (p.update(dt, control ? input : null, this.arena.colliders, wantDash)) this.onDash(h);
      Assists.restoreAssistInput(this, h, input);
      const padFiring = input.padAim.x !== 0 || input.padAim.y !== 0 || input.padButton(7);
      h.ctx.firing = control && (Assists.oneStickActive(this) || input.mouseDown(0) || input.actionDown('fire') || padFiring || (settings.autoFire && input.device === 'kbm'));
      h.ctx.charging = rightClickHeld(input, control);
      const wantBomb =
        control && (input.actionPressed('bomb') || input.mousePressed(1) || input.padButtonPressed(3) || input.padButtonPressed(5));
      if (wantBomb) this.tryBomb(h);
      this.skillInput(h, control);
    } else if (h.remote) {
      // Smoothly follow the client's own (authoritative) movement.
      const r = h.remote;
      p.tickTimers(dt);
      p.prev.x = p.pos.x;
      p.prev.z = p.pos.z;
      if (!p.dead) {
        p.pos.x += (r.x - p.pos.x) * 0.5;
        p.pos.z += (r.z - p.pos.z) * 0.5;
        p.vel.x = r.vx;
        p.vel.z = r.vz;
        p.setAimDir(r.ax, r.az, r.ad < 0 ? Infinity : r.ad);
        if (r.dashing) {
          p.dashT = Math.max(p.dashT, 0.05);
          p.invuln = Math.max(p.invuln, 0.08);
        }
      }
      // A press or release that arrived inside a bunch of inputs is still seen for one step (systems/netcode.ts).
      h.ctx.firing = (h.peerId ? remoteButton(h, 'firing', r.firing) : r.firing) && !p.dead;
      h.ctx.charging = (h.peerId ? remoteButton(h, 'charging', r.charging) : r.charging) && !p.dead;
    }
    this.mods2Position(h);
    h.synergy.moving = p.speed > 1.2;
    if (!p.dead) h.synergy.tick(dt);
    this.setsStep(h, dt); // item sets: counts, tiers, timers, support bot, carpet bomb
    h.refreshLive();
    if (this.heroes.length > 1 && !p.dead) this.applyTeamAuras(h, dt);
    this.mods2Auras(h);
    if (this.asym.word) this.asym.stats(h);
    this.coopRoleStats(h); // co-op roles: a mixed party's team bonus (systems/coop2.ts)
    coopPlayStats(this, h); // buddy tether bonus (systems/coopplay.ts)
    this.updateFootsteps(h, dt);
  }

  /** Co-op items worn by teammates near h: Rally Banner, Medic Link, Bond of Steel. */
  applyTeamAuras(h: Hero, dt: number): void {
    let near = 0;
    let rally = 0;
    for (const o of this.heroes) {
      if (o === h || o.left || o.player.dead) continue;
      if (Math.hypot(o.player.x - h.player.x, o.player.z - h.player.z) > passiveTuning.teamRadius) continue;
      near++;
      rally += o.stats.teamDmgAura;
      if (o.stats.teamHeal > 0) h.player.heal(o.stats.teamHeal * dt);
    }
    if (rally) {
      const mod = h.synergy.staticDamageMul;
      const base = h.equipmentStats.damageMul / mod - 1;
      h.stats.damageMul += mod * (addAuraBonus(base, rally / mod, 0.30, 0.85) - base);
    }
    if (near > 0 && h.stats.nearMateArmor) {
      const base = h.equipmentStats.armor;
      h.stats.armor += addAuraBonus(base, h.stats.nearMateArmor, 3, 8) - base;
    }
  }

  updateTransition(): void {
    if (this.skyfallTransition()) return; // the sky-fall cinematic (systems/cinematics.ts)
    const t = this.modeT;
    if (t < 0.35) this.hud.setFade(t / 0.35);
    else if (!this.stageLoaded) {
      this.stageLoaded = true;
      this.hud.setFade(1);
      this.loadStage(this.stage + 1);
      this.mode = 'transition';
      this.modeT = 0.35;
    } else if (t < 0.8) this.hud.setFade(1 - (t - 0.35) / 0.45);
    else {
      this.hud.setFade(0);
      this.mode = 'fight';
    }
  }

  mouseAimPoint(): THREE.Vector3 | null {
    this.ndc.set(this.input.mouse.ndcX, this.input.mouse.ndcY);
    this.raycaster.setFromCamera(this.ndc, this.cam.camera);
    this.aimPlane.constant = -(AIM_HEIGHT + DECK);
    const deck = this.raycaster.ray.intersectPlane(this.aimPlane, this.aimHit);
    const floor = deck && this.arena.heights?.floor(deck.x, deck.z, this.hero.floorY >= DECK / 2);
    this.aimPlane.constant = -(AIM_HEIGHT + (floor || 0));
    return this.raycaster.ray.intersectPlane(this.aimPlane, this.aimHit);
  }

  onDash(h: Hero): void {
    const p = h.player;
    this.beatCombat.refund(this, h, beatCombatTuning.dashSeconds);
    h.dashes++;
    h.synergy.dash();
    this.skillDash(h);
    this.gpOnDash(h);
    this.director2Dash(h);
    this.setsDash(h);
    if (h.hasRelic('r_dashbomb')) this.blast(p.x, p.z, 2.6, 30 + 8 * this.stage, '#ffb627', 'r_dashbomb', ['explosive'], false, h);
    this.vfx.sound('dash', p.x, p.z);
    escapeBeat(this, h);
    if (h === this.hero) {
      this.juice.shake(0.05);
      this.input.rumble(0, 0.25, 70);
    }
    this.vfx.ring(p.x, p.z, 1, 3, '#4fc3ff', 0.25);
    this.vfx.burst(p.x, 0.15, p.z, { count: 10, color: '#ffffff', color2: '#e8f4ff', speed: [2, 5], size: [0.12, 0.25], life: [0.2, 0.4], up: 1.5, gravity: 6 });
    if (h === this.hero && h.dashes === 60) this.checkAchievements();
  }

  footTimers = new Map<Hero, number>();
  updateFootsteps(h: Hero, dt: number): void {
    const p = h.player;
    if (p.dead) return;
    if (p.dashing) {
      this.vfx.burst(p.x, 0.9, p.z, { count: 2, color: '#4fc3ff', color2: h.color, speed: [0.2, 1], size: [0.25, 0.4], life: [0.15, 0.3], drag: 6 });
      return;
    }
    if (p.speed < 2.5) return;
    const t = (this.footTimers.get(h) ?? 0) - dt;
    this.footTimers.set(h, t > 0 ? t : 0.21);
    if (t > 0) return;
    this.vfx.burst(p.x - p.vel.x * 0.04, 0.1, p.z - p.vel.z * 0.04, { count: 2, color: '#f2e2b8', color2: '#ffffff', speed: [0.3, 1.2], size: [0.12, 0.2], life: [0.25, 0.4], up: 1.2, gravity: 3 });
  }

  // ------------------------------------------------------------------ co-op revives



  // ------------------------------------------------------------------ spawning







  // ------------------------------------------------------------------ combat











  // ------------------------------------------------------------------ statuses and combos































  // ------------------------------------------------------------------ online: lobby







  // ------------------------------------------------------------------ PvP (src/game/pvp.ts)











  // ------------------------------------------------------------------ online: host side






  // ------------------------------------------------------------------ online: client side








  // ------------------------------------------------------------------ render














}

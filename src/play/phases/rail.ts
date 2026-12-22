// Rules: rr.framework-steps, rr.step-1-1, rr.planning-phase, rr.step-3-1, rr.step-3-4, rr.travel, rr.optional-engagement,
// rr.engagement-check, rr.combat-phase, rr.refresh-phase (data/rules/entries.json).
//
// The phase rail names, in words, the step the engine is in, with the step before and the step after. It reads the
// engine's mode and phase and nothing else, so it cannot skip a step the engine runs. The pill also names the phase and the
// phases beside it (carousel.ts lays the whole round out for the Pauses panel a tap on the rail opens).
import { endedInDefeat } from "../../rules/core/eliminate.ts";
import { extraPhaseMode, flagged, phaseOf, type ModeName, type ScenarioState } from "../../rules/core/state.ts";
import { progressAttack } from "../readouts/against-the-shadow/druadan.ts";
import { beforeCombatNote } from "../readouts/against-the-shadow/blood.ts";

// `phase` is the word the pill shows over the step ("" when there is none: Setup, Mulligan); `previousPhase` and `nextPhase` are
// the phases beside it in the round ("" before the first). `previous` and `next` are the steps beside the step. `additional`: the phase running is an additional instance (Send for Help (Spirit), 11213:A:2);
// its previous phase is the one it followed.
// `skipped`: the phases the round no longer runs (Battle at Sarn Ford, 310110:B:1); absent while every phase runs.
export type Rail = { previous: string; current: string; next: string; phase: string; round: number; previousPhase: string; nextPhase: string; additional: boolean; skipped?: readonly string[] };

// Battle at Sarn Ford skips these (310110:B:1); the engine reads the same flag to pass over the quest phase.
const SARN_FORD_SKIPS: readonly string[] = ["Resource", "Planning", "Quest", "Travel"];

/** The round's seven phases in order (steps.json). Beginning of round and End of round are not phases of play. */
export const ROUND_PHASES: readonly string[] = ["Resource", "Planning", "Quest", "Travel", "Encounter", "Combat", "Refresh"];

// Where the game is among ROUND_PHASES: -1 before the Resource phase (setup, the mulligan, the beginning of the round), the
// phase's index inside the round, and ROUND_PHASES.length once the round has ended.
export function phaseIndex(game: ScenarioState): number {
  const at = ROUND_PHASES.indexOf(game.phase);
  if (at >= 0) return at;
  return game.phase === "End of round" ? ROUND_PHASES.length : -1;
}

// The pill's word for the phase: steps.json names the two outside the seven "Beginning" and "End".
const PILL_PHASE: Readonly<Record<string, string>> = { "Beginning of round": "Beginning", "End of round": "End", Setup: "", Mulligan: "" };

// The round in the order the engine runs it (Learn to Play, Rules Reference framework steps).
const ROUND: readonly ModeName[] = [
  "beginRound",
  "resourceGrant",
  "resourceActions",
  "planning",
  "questCommit",
  "staging",
  "resolution",
  "travel",
  "optionalEngage",
  "engagement",
  "combatStart",
  "combatShadows",
  "combatActions",
  "enemyAttacks",
  "playerAttacks",
  "refresh",
  "endRound",
];

export const STEP_WORDS: Readonly<Record<ModeName, string>> = {
  openingHands: "Setup",
  afterOpening: "Setup",
  mulligan: "Mulligan",
  beginRound: "Beginning of round",
  resourceGrant: "Resources",
  resourceActions: "Resource actions",
  planning: "Planning",
  questCommit: "Commit to the quest",
  staging: "Staging",
  resolution: "Quest resolution",
  stopped: "Quest",
  travel: "Travel",
  optionalEngage: "Optional engagement",
  engagement: "Engagement checks",
  combatStart: "Combat begins",
  combatShadows: "Shadow cards",
  combatActions: "Combat actions",
  enemyAttacks: "Enemy attacks",
  playerAttacks: "Player attacks",
  refresh: "Refresh",
  endRound: "End of round",
};

/** The rail for a state: the engine's step in words, the one before and the one after; Victory or Defeat once it is over. */
export function railFor(game: ScenarioState): Rail {
  const phaseAt = phaseIndex(game);
  const count = ROUND_PHASES.length;
  // An additional instance of a phase (Send for Help (Spirit), 11213:A:2) is owed: it runs next, and once the last one is running the round goes on at the phase it was added to.
  const extraNext = game.extraPhases?.[0] ?? (game.extraResume != null ? phaseOf(game.extraResume) : undefined);
  const additional = game.extraResume != null;
  // The Setup's own choices open in round 0, at the engine's beginning-of-round step: the rail says "Setup" there, not "Beginning of round".
  const setup = game.round === 0 && game.mode === "beginRound";
  const skipped = flagged(game, "table", "brandywineSkipQuest") ? SARN_FORD_SKIPS : null;
  // The phases the round runs, which the neighbors of a phase are taken from.
  const run = ROUND_PHASES.map((name, index) => ({ name, index })).filter((one) => !skipped?.includes(one.name));
  const before = run.findLast((one) => one.index < phaseAt) ?? run.at(-1);
  const after = run.find((one) => one.index > phaseAt) ?? run[0];
  const base = {
    phase: setup ? "" : (PILL_PHASE[game.phase] ?? game.phase),
    round: game.round,
    previousPhase: additional && game.extraFollowed ? game.extraFollowed : phaseAt < 0 ? "" : (before?.name ?? ""),
    nextPhase: extraNext ?? (phaseAt >= count ? run[0]?.name : after?.name) ?? "",
    additional,
    ...(skipped ? { skipped } : {}),
  };
  if (game.lost) return { ...base, previous: STEP_WORDS[game.mode], current: "Defeat", next: "" };
  if (game.stageCleared) return { ...base, previous: STEP_WORDS[game.mode], current: endedInDefeat(game) ? "The end" : "Victory", next: "Resolution" };
  if (game.mode === "openingHands" || game.mode === "afterOpening" || game.mode === "mulligan") {
    return { ...base, previous: game.mode === "mulligan" ? "Setup" : "", current: STEP_WORDS[game.mode], next: STEP_WORDS.beginRound };
  }
  const at = ROUND.indexOf(game.mode === "stopped" ? "resolution" : game.mode);
  const previous = ROUND[(at + ROUND.length - 1) % ROUND.length] ?? "beginRound";
  const following = ROUND[(at + 1) % ROUND.length] ?? "beginRound";
  // The last step of a phase goes on to the additional instance owed, else to the step the round resumes at once an instance has run.
  const leaving = phaseOf(following) !== game.phase;
  const owed = game.extraPhases?.[0];
  const next = leaving ? ((owed ? extraPhaseMode(owed) : undefined) ?? game.extraResume ?? following) : following;
  return { ...base, previous: STEP_WORDS[previous], current: setup ? STEP_WORDS.afterOpening : STEP_WORDS[game.mode], next: STEP_WORDS[next] };
}

/**
 * Where an action window sits in the round, named by what comes next (Rules Reference framework chart, rr.framework-steps;
 * rr.attack-resolution-chart): the dock's title for the window, and one line on what the window is for. The point is the
 * engine's own: an attack's `awaiting` step, else the round's last framework point (`stepWindows`), else the mode.
 */
export type WindowPoint = { id: string; title: string; note: string };

const POINTS: Readonly<Record<string, Omit<WindowPoint, "id">>> = {
  resourceActions: { title: "Before planning", note: "Resources are added and a card is drawn." },
  "3.3": { title: "Before the quest resolves", note: "Staging is done. Willpower raised now counts against its threat." },
  "3.4": { title: "Before travel", note: "The quest has resolved." },
  "4.2": { title: "Before the encounter phase", note: "Travel is done." },
  "5.2": { title: "Before the engagement checks", note: "Each enemy in staging at or below your threat engages next." },
  "5.3": { title: "Before combat", note: "Engagement is done. Shadow cards are dealt next." },
  "6.2": { title: "Before the enemies attack", note: "Shadow cards are dealt. Each engaged enemy attacks next." },
  defense: { title: "Before the defender", note: "The enemy attacks. A defender is declared next." },
  shadow: { title: "Before the shadow card turns", note: "Ready or strengthen the defender now; the shadow card turns next." },
  damage: { title: "Before damage", note: "The shadow card has resolved. Damage is dealt next." },
  end: { title: "Before the attack ends", note: "Damage is dealt." },
  strike: { title: "Before damage", note: "The attackers are declared. Damage is dealt next." },
  "7.4": { title: "Before the next round", note: "The first player token has passed." },
};

// The points of a player's attack while its damage is progress (06044:B:2).
const PROGRESS_POINTS: Readonly<Record<string, Omit<WindowPoint, "id">>> = {
  strike: { title: "Before progress", note: "The attackers are declared. Progress is placed next." },
  end: { title: "Before the attack ends", note: "Progress is placed." },
};

// The note of a point that names the quest stat says the stat the stage counts instead of Willpower: Attack under Battle, Defense under Siege (hon.battle, hon.siege), as the reference's quest steps do (reference.ts).
const STAT_NOTES: Readonly<Record<string, (stat: string) => string>> = {
  "3.3": (stat) => `Staging is done. ${stat[0]?.toUpperCase()}${stat.slice(1)} raised now counts against its threat.`,
};

const noteOf = (id: string, point: Omit<WindowPoint, "id">, stat: string | undefined): string => (stat && stat !== "willpower" ? STAT_NOTES[id]?.(stat) : undefined) ?? point.note;

export function windowPoint(game: ScenarioState, stat?: string): WindowPoint | null {
  const awaiting = game.pendingAttack?.awaiting ?? game.pendingStrike?.awaiting;
  const last = [...game.stepWindows].reverse().find((key) => key.startsWith(`${game.round}:`))?.slice(`${game.round}:`.length);
  const id = game.window?.kind === "frameAction" ? (awaiting ?? last ?? null) : game.mode === "resourceActions" ? "resourceActions" : null;
  // A player's attack on stage 3 of The Drúadan Forest places progress, not damage (06044:B:2); an enemy's attack on a hero still deals damage.
  const progress = id != null && game.pendingAttack?.awaiting == null && game.pendingStrike?.awaiting != null && progressAttack(game) ? PROGRESS_POINTS[id] : undefined;
  const point = progress ?? (id ? POINTS[id] : undefined);
  return id && point ? { id, ...point, note: progress ? point.note : (beforeCombatNote(game, id) ?? noteOf(id, point, stat)) } : null;
}

/** The title of a window point by its id ("Before the quest resolves"), or null for an unknown id. */
export function pointTitle(id: string): string | null {
  return POINTS[id]?.title ?? null;
}

/** The note of a window point by its id, or null. */
export function pointNote(id: string, stat?: string): string | null {
  const point = POINTS[id];
  return point ? noteOf(id, point, stat) : null;
}

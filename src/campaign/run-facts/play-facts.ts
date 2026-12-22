// Rules: rr.step-3-4, rr.step-6-4-3, rr.step-6-8-3, rr.destroy, rr.explored (data/rules/entries.json). The facts of a finished game that a feat reads
// (docs/brief.md, Feats): a pure fold over the engine's steps, one accepted intent at a time, that keeps only what a
// condition reads. It reads the states and the steps a replay's observer hands it (`ReplayObserver`, replay.ts) and changes nothing, so the engine's rules,
// every golden and every save stay as they are. The numbers are the engine's own: a quest's margin is the `quest` step's willpower less its threat, an
// enemy's kill is its `destroy` step, a defence is an enemy `strike` that is not undefended. Pure.
import { z } from "zod";

import type { EngineStep } from "../../rules/core/intents.ts";
import { isCharacterType, isLocationCard, printedOf, type PrintedCard } from "../../rules/core/printed.ts";
import type { CardInstance, ScenarioState } from "../../rules/core/state.ts";
import { humanSeats } from "../../rules/families/fellsummer/fangs/seat.ts";

import type { ReplayObserver } from "../replay.ts";
import { marksFold, type Marks } from "./marks.ts";

// The version of the shape below: a stored fact set of an unknown version is read as none. Version 2 added `destroyedAt`; version 3 added `destroyedIn`, `questSizes` and `marks`. A set of an
// older version still reads, with those missing (a reading that needs one is not met by it).
export const PLAY_FACTS_VERSION = 3;

/**
 * What happened in a game, as far as a feat reads it. A count of nothing is 0, never absent.
 * - `bestMargin`: the largest willpower over threat of a quest that succeeded.
 * - `fewestCommitted`: the fewest characters committed to a quest that succeeded (null when no quest succeeded).
 * - `destroyed`, `byPhase`, `byAttack`, `byTrait`: the enemies destroyed in all, by the phase the intent that destroyed them was sent in, by a players' attack, and by printed trait (an enemy with two traits counts for both).
 * - `mostInCombat`: the most enemies destroyed in one combat phase, by any means.
 * - `mostAttackers`, `biggestAttack`: the most characters in, and the largest attack strength of, one players' attack that destroyed an enemy.
 * - `endTraits`: the printed traits of the enemies in play at the end (the staging area and engaged).
 * - `defences`, `cleanMost`, `coveredEveryPlayer`: the enemy attacks a character defended, the most of them in one round with no damage to a defender, and whether one character defended an attack against each player in one round (two-handed only).
 * - `destroyedAt`: for each enemy (a ship-enemy is one) by printed name, the round of each time it was destroyed (a printed achievement reads one boss by name: docs/brief.md, Feats). Missing on facts of version 1.
 * - `destroyedIn`: the same by name, as `<round>:<phase>` of each destruction (two enemies destroyed in one phase of one round). Missing before version 3.
 * - `questSizes`: the distinct numbers of characters committed to a quest that succeeded, ascending. Missing before version 3 (`fewestCommitted` still holds the least).
 * - `marks`: the counters only a printed achievement reads (marks.ts). Missing before version 3.
 * - `explored`: the locations explored; a location that is also an enemy counts here, and in `destroyed` as well when damage explored it. `heroesDestroyed`, `alliesDestroyed`: the characters of the players' destroyed. `heroesLeft`: each seat's heroes in play at the end.
 */
export type PlayFacts = {
  version: 1 | 2 | typeof PLAY_FACTS_VERSION;
  bestMargin: number;
  fewestCommitted: number | null;
  destroyed: number;
  byPhase: Record<string, number>;
  byAttack: number;
  byTrait: Record<string, number>;
  mostInCombat: number;
  mostAttackers: number;
  biggestAttack: number;
  endTraits: string[];
  defences: number;
  cleanMost: number;
  coveredEveryPlayer: boolean;
  explored: number;
  heroesDestroyed: number;
  alliesDestroyed: number;
  heroesLeft: number[];
  destroyedAt?: Record<string, number[]>;
  destroyedIn?: Record<string, string[]>;
  questSizes?: number[];
  marks?: Marks;
};

const count = z.number().int().nonnegative();

/** What a run's `play` column must read as: a stored set of another version, or one with a wrong field, is read as none (`readPlayFacts`). */
export const playFactsSchema = z.strictObject({
  version: z.union([z.literal(1), z.literal(2), z.literal(PLAY_FACTS_VERSION)]),
  bestMargin: count,
  fewestCommitted: count.nullable(),
  destroyed: count,
  byPhase: z.record(z.string(), count),
  byAttack: count,
  byTrait: z.record(z.string(), count),
  mostInCombat: count,
  mostAttackers: count,
  biggestAttack: count,
  endTraits: z.array(z.string()),
  defences: count,
  cleanMost: count,
  coveredEveryPlayer: z.boolean(),
  explored: count,
  heroesDestroyed: count,
  alliesDestroyed: count,
  heroesLeft: z.array(count),
  destroyedAt: z.record(z.string(), z.array(count)).optional(),
  destroyedIn: z.record(z.string(), z.array(z.string())).optional(),
  questSizes: z.array(count).optional(),
  marks: z.record(z.string(), z.number()).optional(),
});

/** The facts a run's `play` column holds, or null for none or for a set this build does not read. */
export function readPlayFacts(value: unknown): PlayFacts | null {
  const read = playFactsSchema.safeParse(value);
  return read.success ? read.data : null;
}

export type FactsFold = {
  /** Folds one accepted intent in: the state before, the state after, the engine steps between them and the intent (a `ReplayObserver`). */
  observe: ReplayObserver;
  /** The facts of the intents folded so far. Reads the table the last intent left; with none folded, the counts are 0. */
  facts: () => PlayFacts;
};

// A card of the table in a state that may no longer hold it: the instance after the steps, else before.
function cardIn(before: ScenarioState, after: ScenarioState, id: string): CardInstance | undefined {
  return after.cards[id] ?? before.cards[id];
}

function printedFor(cards: ReadonlyMap<string, PrintedCard>, code: string): PrintedCard | null {
  try {
    return printedOf(cards, code);
  } catch {
    return null;
  }
}

const bump = (counts: Map<string, number>, key: string, by = 1): void => {
  counts.set(key, (counts.get(key) ?? 0) + by);
};

// The enemy attack being resolved: who it is against, the characters that defended it and whether one of them took damage.
type OpenAttack = { round: number; seat: number; defenders: Set<string>; defended: boolean; damaged: boolean };

// The players' attack being resolved: the characters declared and, once it strikes, the attack strength it struck with.
type PlayerAttack = { enemyId: string; attackers: number; strength: number };

/** A fold over a game's intents. `cards` are the printed cards the game reads (a world's). */
export function factsFold(cards: ReadonlyMap<string, PrintedCard>): FactsFold {
  let bestMargin = 0;
  let fewestCommitted: number | null = null;
  let destroyed = 0;
  const byPhase = new Map<string, number>();
  let byAttack = 0;
  const byTrait = new Map<string, number>();
  const combatByRound = new Map<string, number>();
  let mostAttackers = 0;
  let biggestAttack = 0;
  let defences = 0;
  const cleanByRound = new Map<string, number>();
  const covered = new Map<string, Set<number>>();
  let coveredEveryPlayer = false;
  let explored = 0;
  let heroesDestroyed = 0;
  let alliesDestroyed = 0;
  const destroyedAt = new Map<string, number[]>();
  const destroyedIn = new Map<string, string[]>();
  const questSizes = new Set<number>();
  const marksOf = marksFold(cards);
  let last = null as ScenarioState | null;
  let open = null as OpenAttack | null;
  let strikes = null as PlayerAttack | null;

  const closeAttack = (): void => {
    if (open?.defended && !open.damaged) bump(cleanByRound, String(open.round));
    open = null;
  };

  const observe: ReplayObserver = (before, after, steps) => {
    const progress = new Map<string, number>();
    // The characters committed to the quest as far as the steps so far say: those the table held committed before the intent and those this intent committed, less those it destroyed.
    const isCharacter = (card: CardInstance): boolean => {
      const printed = printedFor(cards, card.code);
      return printed != null && isCharacterType(printed);
    };
    let committed = null as Set<string> | null;
    const committedNow = (): Set<string> => {
      committed ??= new Set(Object.values(before.cards).filter((card) => card.committed && card.controller != null && isCharacter(card)).map((card) => card.id));
      return committed;
    };
    const note = (step: EngineStep): void => {
      switch (step.kind) {
        case "commit": {
          const card = cardIn(before, after, step.cardId);
          if (card && isCharacter(card)) committedNow().add(card.id);
          return;
        }
        case "quest": {
          if (step.willpower <= step.threat) return;
          bestMargin = Math.max(bestMargin, step.willpower - step.threat);
          const count = committedNow().size;
          questSizes.add(count);
          fewestCommitted = fewestCommitted == null ? count : Math.min(fewestCommitted, count);
          return;
        }
        case "progress":
          progress.set(step.targetId, (progress.get(step.targetId) ?? 0) + step.amount);
          return;
        case "attack": {
          if (step.side === "player") {
            strikes = { enemyId: step.enemyId, attackers: step.attackerIds?.length ?? 0, strength: 0 };
            return;
          }
          closeAttack();
          open = { round: before.round, seat: step.seat, defenders: new Set(), defended: false, damaged: false };
          return;
        }
        case "strike": {
          if (step.side === "player") {
            if (strikes?.enemyId === step.enemyId) strikes = { ...strikes, strength: step.attack };
            return;
          }
          if (step.undefended || !open) return;
          open.defenders.add(step.targetId);
          if (!open.defended) {
            open.defended = true;
            defences += 1;
          }
          const seats = covered.get(`${open.round}:${step.targetId}`) ?? new Set<number>();
          seats.add(open.seat);
          covered.set(`${open.round}:${step.targetId}`, seats);
          if (humanSeats(after) === 2 && [...seats].filter((seat) => seat !== after.ally).length === 2) coveredEveryPlayer = true;
          return;
        }
        case "damage":
          if (open && step.amount > 0 && open.defenders.has(step.targetId)) open.damaged = true;
          return;
        case "destroy": {
          if (step.under) return;
          const card = cardIn(before, after, step.targetId);
          const printed = card ? printedFor(cards, card.code) : null;
          if (!card || !printed) return;
          committed?.delete(card.id);
          const wasHero = before.cards[step.targetId]?.zone === "heroes";
          if (wasHero) heroesDestroyed += 1;
          else if (printed.type === "ally" && before.cards[step.targetId]?.zone === "play" && card.controller != null) alliesDestroyed += 1;
          if (isLocationCard(printed)) {
            const placed = (before.cards[step.targetId]?.progress ?? 0) + (progress.get(step.targetId) ?? 0);
            if (placed > 0 && (printed.questPointsX || placed >= (printed.questPoints ?? 0))) explored += 1;
            // A location that is also an enemy is a destroyed enemy too when damage explores it (alep.faq-secrets-of-the-old-forest: its quest points are its hit points for defeating it).
            if (!step.asEnemy) return;
          }
          if (printed.type !== "enemy") return;
          destroyedAt.set(printed.name, [...(destroyedAt.get(printed.name) ?? []), before.round]);
          destroyed += 1;
          const byAttackNow = strikes?.enemyId === step.targetId;
          const phase = byAttackNow ? "Combat" : before.phase;
          destroyedIn.set(printed.name, [...(destroyedIn.get(printed.name) ?? []), `${before.round}:${phase}`]);
          bump(byPhase, phase);
          if (phase === "Combat") bump(combatByRound, String(before.round));
          for (const trait of printed.traits) bump(byTrait, trait);
          if (strikes && byAttackNow) {
            byAttack += 1;
            mostAttackers = Math.max(mostAttackers, strikes.attackers);
            biggestAttack = Math.max(biggestAttack, strikes.strength);
            strikes = null;
          }
          return;
        }
        default:
          return;
      }
    };
    for (const step of steps) note(step);
    // A players' attack that is no longer being resolved kills nothing more: a later kill of the same enemy by another cause (direct damage in a later phase) is not the attack's.
    if (after.pendingStrike == null) strikes = null;
    marksOf.observe(before, after, steps);
    // The enemy attack ends with the combat phase, so a round's defences are counted once the phase is over; a round's attacks never resume.
    if (open && (after.phase !== "Combat" || after.round !== before.round)) closeAttack();
    last = after;
  };

  const facts = (): PlayFacts => {
    // An attack still open when the game ended (a win in the combat phase) counts as it stands.
    if (open) closeAttack();
    const enemies = last ? Object.values(last.cards).filter((card) => card.zone === "staging" || card.zone === "engaged") : [];
    const endTraits = new Set<string>();
    for (const card of enemies) {
      const printed = printedFor(cards, card.code);
      if (printed?.type === "enemy") for (const trait of printed.traits) endTraits.add(trait);
    }
    const heroesLeft = last ? Array.from({ length: humanSeats(last) }, (_, seat) => Object.values(last?.cards ?? {}).filter((card) => card.zone === "heroes" && card.controller === seat).length) : [];
    return {
      version: PLAY_FACTS_VERSION,
      bestMargin,
      fewestCommitted,
      destroyed,
      byPhase: Object.fromEntries([...byPhase].sort(([a], [b]) => (a < b ? -1 : 1))),
      byAttack,
      byTrait: Object.fromEntries([...byTrait].sort(([a], [b]) => (a < b ? -1 : 1))),
      mostInCombat: Math.max(0, ...combatByRound.values()),
      mostAttackers,
      biggestAttack,
      endTraits: [...endTraits].sort(),
      defences,
      cleanMost: Math.max(0, ...cleanByRound.values()),
      coveredEveryPlayer,
      explored,
      heroesDestroyed,
      alliesDestroyed,
      heroesLeft,
      destroyedAt: Object.fromEntries([...destroyedAt].sort(([a], [b]) => (a < b ? -1 : 1))),
      destroyedIn: Object.fromEntries([...destroyedIn].sort(([a], [b]) => (a < b ? -1 : 1))),
      questSizes: [...questSizes].sort((a, b) => a - b),
      marks: marksOf.marks(),
    };
  };

  return { observe, facts };
}

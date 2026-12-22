// Rules: rr.destroy, rr.in-play-and-out-of-play (data/rules/entries.json). The counters of a finished game that only a printed achievement reads (docs/brief.md, Feats; the readings are
// src/campaign/achievements/readings.ts). They are a fold over the states and the steps the replay observer hands the play facts (play-facts.ts), by printed card name, so no rule and no golden moves.
// Each is a number kept in `PlayFacts.marks` by its key; a mark of a card the game never had is left out, never 0. `most` keys are the largest value over the game, `end` keys the value in the table the
// last intent left, and a flag is 1 once it held. `batsThreat` is the most one player's threat was raised by the effect of Swarm of Bats. Pure.
import type { EngineStep } from "../../rules/core/intents.ts";
import { isLocationCard, printedOf, type PrintedCard } from "../../rules/core/printed.ts";
import type { CardInstance, ScenarioState } from "../../rules/core/state.ts";

/** The printed names the marks read (the apostrophe is the straight one; the booklet's own spelling is in data/rules/achievements.json). */
export const MARK_NAMES = {
  hill: "Hrogar's Hill",
  havensBurn: "The Havens Burn",
  seaSerpent: "Sea Serpent",
  sahir: "Captain Sahír",
  strayGoblin: "Stray Goblin",
  swarmOfBats: "Swarm of Bats",
  beldis: "Beldis",
  helm: "Helm of the Stormcaller",
  isolde: "Isolde",
  melanwar: "Melanwar",
  dagnir: "Dagnir",
  coldDrake: "Cold-Drake",
  cirdan: "Círdan the Shipwright",
  cirdansBlessing: "Cirdan's Blessing",
  sendForHelp: "Send for Help",
  boonAllies: ["Turayn", "Melanwar", "Isolde", "Beldis"],
} as const;

/** The keys of `PlayFacts.marks`. */
export const MARK_KEYS = {
  hillDamageEnd: "hillDamageEnd",
  cavesMost: "cavesMost",
  cavesEnd: "cavesEnd",
  doubleSidedEnd: "doubleSidedEnd",
  havensSeen: "havensSeen",
  havensUnderEnd: "havensUnderEnd",
  shipsSeen: "shipsSeen",
  shipDamageEnd: "shipDamageEnd",
  seaSerpentVictoryEnd: "seaSerpentVictoryEnd",
  sahirMost: "sahirMost",
  campaignCardMost: "campaignCardMost",
  allBoonAllies: "allBoonAllies",
  locationSetsMost: "locationSetsMost",
  corsairDeckAllInPlay: "corsairDeckAllInPlay",
  strayEngagedMost: "strayEngagedMost",
  evilCreaturesDestroyed: "evilCreaturesDestroyed",
  batsThreat: "batsThreat",
  beldisHealsMost: "beldisHealsMost",
  helmInRoundOne: "helmInRoundOne",
  isoldeTreasuresMost: "isoldeTreasuresMost",
  melanwarByDagnir: "melanwarByDagnir",
  dagnirByRanged: "dagnirByRanged",
  coldDrakeHealed: "coldDrakeHealed",
  boardedMost: "boardedMost",
  cirdanBlessed: "cirdanBlessed",
  sendForHelpRevealed: "sendForHelpRevealed",
} as const;

// A ship-objective: printed with the type line "Ship-objective" (a Dream-chaser or a fleet ship).
const isShipObjective = (print: PrintedCard): boolean => print.typeName === "Ship-objective";

export type MarkKey = keyof typeof MARK_KEYS;
export type Marks = Partial<Record<MarkKey, number>>;

// The quest cards of The Withered Heath from stage 3 on (Hunting the Beast, A Cornered Dragon).
const COLD_DRAKE_HEALS_FROM: readonly string[] = ["19024", "19025"];

// The zones a destroyed card goes to: its damage is cleared by leaving play, which is not healing.
const LEFT_PLAY: ReadonlySet<string> = new Set(["victory", "discard", "encounterDiscard", "removed", "corsairDiscard"]);

const IN_PLAY_ENEMY_ZONES: ReadonlySet<string> = new Set(["staging", "engaged", "seatStaging"]);
const LOCATION_ZONES: ReadonlySet<string> = new Set(["staging", "activeLocation", "secondActiveLocation", "seatStaging"]);

export type MarksFold = {
  /** Folds one accepted intent in: the state before, the state after and the engine steps between them. */
  observe: (before: ScenarioState, after: ScenarioState, steps: readonly EngineStep[]) => void;
  /** The marks of the intents folded so far; `last` is the table the last intent left. */
  marks: () => Marks;
};

/** A fold over a game's states and steps for the marks. `cards` are the printed cards the game reads. */
export function marksFold(cards: ReadonlyMap<string, PrintedCard>): MarksFold {
  // The printed card of each code, looked up once: the fold reads every card of the table on every intent.
  const known = new Map<string, PrintedCard | null>();
  const printed = (card: CardInstance): PrintedCard | null => {
    const seen = known.get(card.code);
    if (seen !== undefined) return seen;
    let found: PrintedCard | null = null;
    try {
      found = printedOf(cards, card.code);
    } catch {
      found = null;
    }
    known.set(card.code, found);
    return found;
  };
  const isTreasure = (card: CardInstance | undefined): boolean => {
    const print = card ? printed(card) : null;
    return print != null && (print.type === "treasure" || print.campaignKind === "treasure");
  };
  const nameOf = (card: CardInstance | undefined): string | null => (card ? (printed(card)?.name ?? null) : null);

  const most = new Map<MarkKey, number>();
  const raise = (key: MarkKey, value: number): void => {
    if (value > (most.get(key) ?? -1)) most.set(key, value);
  };
  let last = null as ScenarioState | null;
  let first = true;
  // The ids that were ever in the Corsair deck or its discard pile, and the ids that were ever in the Evil Creatures deck or its discard pile: a card of the deck is told by where it was.
  const corsair = new Set<string>();
  const evil = new Set<string>();
  const strayByPhase = new Map<string, number>();
  const batsCodes = [...cards.values()].filter((card) => card.name === MARK_NAMES.swarmOfBats).map((card) => card.code);
  const beldisCodes = new Set([...cards.values()].filter((card) => card.name === MARK_NAMES.beldis).map((card) => card.code));
  const healsBy = new Map<string, number>();
  const batsBySeat = new Map<number, number>();
  const boardedBy = new Map<string, number>();
  const sendForHelp = new Set<string>();
  const playerAttackers = new Map<string, readonly string[]>();
  let coldDrakeHealed = 0;
  let melanwarByDagnir = false;
  let dagnirByRanged = false;
  let evilDestroyed = 0;
  let sawEvil = false;
  let helmFirst = false;

  const notePiles = (state: ScenarioState): void => {
    for (const id of [...(state.corsairDeck ?? []), ...(state.corsairDiscard ?? [])]) corsair.add(id);
    for (const id of [...(state.piles?.evilCreaturesDeck ?? []), ...(state.piles?.evilCreaturesDiscard ?? [])]) {
      evil.add(id);
      sawEvil = true;
    }
    raise("cavesMost", state.piles?.cavesDeck?.length ?? 0);
  };

  const observe: MarksFold["observe"] = (before, after, steps) => {
    if (first) {
      first = false;
      notePiles(before);
    }
    notePiles(after);
    const everyone = Object.values(after.cards);
    const sets = new Set<string>();
    const allies = new Set<string>();
    for (const card of everyone) {
      const print = printed(card);
      if (!print) continue;
      if (print.name === MARK_NAMES.sahir && print.typeName.toLowerCase().includes("ally")) raise("sahirMost", card.resources);
      if (print.type === "campaign") raise("campaignCardMost", card.resources);
      if (print.name === MARK_NAMES.isolde && print.type === "ally") {
        raise("isoldeTreasuresMost", card.attachments.filter((id) => isTreasure(after.cards[id])).length);
      }
      if (print.name === MARK_NAMES.cirdansBlessing && card.host != null && nameOf(after.cards[card.host]) === MARK_NAMES.cirdan) raise("cirdanBlessed", 1);
      if (print.name === MARK_NAMES.coldDrake) {
        const was = before.cards[card.id];
        const stage = after.questStage == null ? undefined : after.cards[after.questStage]?.code;
        if (was && card.damage < was.damage && !LEFT_PLAY.has(card.zone) && stage != null && COLD_DRAKE_HEALS_FROM.includes(stage)) coldDrakeHealed += 1;
      }
      if (print.name === MARK_NAMES.havensBurn) raise("havensSeen", 1);
      if (isShipObjective(print)) raise("shipsSeen", 1);
      if (LOCATION_ZONES.has(card.zone) && isLocationCard(print) && print.encounterSet != null) sets.add(print.encounterSet);
      if (card.zone === "play" && card.controller != null && print.type === "ally" && (MARK_NAMES.boonAllies as readonly string[]).includes(print.name)) allies.add(print.name);
    }
    raise("locationSetsMost", sets.size);
    if (allies.size === MARK_NAMES.boonAllies.length) raise("allBoonAllies", 1);
    // The whole Corsair deck lies in play at once: every card that was ever in the deck or its discard pile is in the staging area or engaged.
    if (corsair.size > 0 && [...corsair].every((id) => IN_PLAY_ENEMY_ZONES.has(after.cards[id]?.zone ?? ""))) raise("corsairDeckAllInPlay", 1);
    // The Helm of the Stormcaller is the active location in the first round.
    if (after.round === 1 && [after.activeLocation, after.secondActiveLocation].some((id) => id != null && nameOf(after.cards[id]) === MARK_NAMES.helm)) helmFirst = true;

    let lastEnemyStrike: { enemyId: string; targetId: string } | null = null;
    for (const step of steps) {
      switch (step.kind) {
        case "attack": {
          if (step.side === "player") playerAttackers.set(step.enemyId, step.attackerIds ?? []);
          break;
        }
        case "strike": {
          if (step.side === "enemy") {
            lastEnemyStrike = { enemyId: step.enemyId, targetId: step.targetId };
            break;
          }
          // The strike that took the last hit points of Dagnir: one character struck, and it prints Ranged.
          const enemy = after.cards[step.enemyId];
          const health = enemy ? (printed(enemy)?.health ?? null) : null;
          if (enemy && nameOf(enemy) === MARK_NAMES.dagnir && health != null && (before.cards[step.enemyId]?.damage ?? 0) < health && enemy.damage >= health) {
            const attackers = playerAttackers.get(step.enemyId) ?? [];
            const only = attackers.length === 1 ? after.cards[attackers[0] ?? ""] : undefined;
            if (only && printed(only)?.keywords.ranged === true) dagnirByRanged = true;
          }
          break;
        }
        case "reveal": {
          if (nameOf(after.cards[step.cardId] ?? before.cards[step.cardId]) === MARK_NAMES.sendForHelp) sendForHelp.add((after.cards[step.cardId] ?? before.cards[step.cardId])?.code ?? "");
          break;
        }
        case "cancel": {
          const canceled = after.cards[step.cardId] ?? before.cards[step.cardId];
          if (canceled && nameOf(canceled) === MARK_NAMES.sendForHelp) sendForHelp.delete(canceled.code);
          break;
        }
        case "engage": {
          if (step.boarding != null) {
            const key = `${before.round}:${step.seat}`;
            boardedBy.set(key, (boardedBy.get(key) ?? 0) + 1);
          }
          const enemy = after.cards[step.enemyId] ?? before.cards[step.enemyId];
          if (nameOf(enemy) === MARK_NAMES.strayGoblin) {
            const key = `${before.round}:${before.phase}`;
            strayByPhase.set(key, (strayByPhase.get(key) ?? 0) + 1);
          }
          break;
        }
        case "destroy": {
          const card = before.cards[step.targetId] ?? after.cards[step.targetId];
          const striker = lastEnemyStrike ? (after.cards[lastEnemyStrike.enemyId] ?? before.cards[lastEnemyStrike.enemyId]) : undefined;
          if (lastEnemyStrike?.targetId === step.targetId && nameOf(card) === MARK_NAMES.melanwar && nameOf(striker) === MARK_NAMES.dagnir) melanwarByDagnir = true;
          // A location that is also an enemy and was only explored by progress is not destroyed (307081:A:1).
          const print = card ? printed(card) : null;
          if (!step.under && evil.has(step.targetId) && print?.type === "enemy" && (!print.alsoLocation || step.asEnemy)) evilDestroyed += 1;
          break;
        }
        case "threat": {
          if (step.amount > 0 && "effect" in step.cause && batsCodes.includes(step.cause.effect.split(":")[0] ?? "")) batsBySeat.set(step.seat, (batsBySeat.get(step.seat) ?? 0) + step.amount);
          break;
        }
        case "damage": {
          if (step.amount < 0 && "effect" in step.cause && beldisCodes.has(step.cause.effect.split(":")[0] ?? "")) {
            const key = `${before.scenarioId}:${step.targetId}`;
            healsBy.set(key, (healsBy.get(key) ?? 0) + 1);
          }
          break;
        }
        default:
          break;
      }
    }
    last = after;
  };

  const marks = (): Marks => {
    const out: Marks = {};
    for (const [key, value] of most) out[key] = value;
    if (strayByPhase.size > 0) out.strayEngagedMost = Math.max(...strayByPhase.values());
    const bats = Math.max(0, ...batsBySeat.values());
    if (bats > 0) out.batsThreat = bats;
    if (boardedBy.size > 0) out.boardedMost = Math.max(...boardedBy.values());
    if (sendForHelp.size > 0) out.sendForHelpRevealed = sendForHelp.size;
    if (melanwarByDagnir) out.melanwarByDagnir = 1;
    if (dagnirByRanged) out.dagnirByRanged = 1;
    if (coldDrakeHealed > 0) out.coldDrakeHealed = coldDrakeHealed;
    if (sawEvil) out.evilCreaturesDestroyed = evilDestroyed;
    if (healsBy.size > 0) out.beldisHealsMost = Math.max(...healsBy.values());
    if (helmFirst) out.helmInRoundOne = 1;
    if (!last) return out;
    out.cavesEnd = last.piles?.cavesDeck?.length ?? 0;
    let doubleSided = 0;
    let underHavens = 0;
    let seaSerpent = 0;
    let shipDamage = -1;
    const havens = Object.values(last.cards).find((card) => nameOf(card) === MARK_NAMES.havensBurn);
    for (const card of Object.values(last.cards)) {
      const print = printed(card);
      if (!print) continue;
      if (print.name === MARK_NAMES.hill && card.zone === "questStage") out.hillDamageEnd = card.damage;
      if (card.zone === "victory") {
        if (isLocationCard(print) && print.keywords.uncharted) doubleSided += 1;
        if (print.name === MARK_NAMES.seaSerpent) seaSerpent += 1;
      }
      if (havens && card.zone === "under" && card.host === havens.id) underHavens += 1;
      if (isShipObjective(print) && card.zone === "play") shipDamage = Math.max(shipDamage, card.damage);
    }
    out.doubleSidedEnd = doubleSided;
    if (out.havensSeen != null) out.havensUnderEnd = underHavens;
    out.seaSerpentVictoryEnd = seaSerpent;
    if (shipDamage >= 0) out.shipDamageEnd = shipDamage;
    return out;
  };

  return { observe, marks };
}

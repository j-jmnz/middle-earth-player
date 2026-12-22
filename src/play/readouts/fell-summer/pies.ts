// Rules: rr.player-elimination, rr.replacement-effects, mec108.time-x (data/rules/entries.json); ledger lines 307051:A:2, 307057:A:1, 307058:A:1, 307059:A:1, 307059:A:2, 307060:A:2, 307097:B:1, 307098:A:1, 307098:B:2
// (docs/scenarios/fell-summer/pies-for-the-party.md, Table; docs/design-system-table.md, Top bar).
// What the table says of Pies for the Party: each seat's Food on its threat dial, stage 1B's Time dial, what a sheet and the dock say of an attack or a choice that costs a Food token, the stat a character attacks
// with and the words of the two Food verbs that ask. The engine decides every number: a cost is found by running its own funnel on a copy of the table. Empty or null in any other game. Pure.
import type { Instruction } from "../../../catalog/boundary.ts";
import { flagged, livingSeats, type ScenarioState } from "../../../rules/core/state.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { foodForDamage } from "../../../rules/families/fellsummer/pies/combat.ts";
import { foodOf, foodTokens, loseFood } from "../../../rules/families/fellsummer/pies/food.ts";
import { attackStatAgainst } from "../../../rules/families/attack/spectral.ts";
import { ELIMINATION_LEVEL } from "../../../rules/core/eliminate.ts";
import type { OptionMark, SheetStat } from "../../choice/sheet-types.ts";
import type { AskedWords } from "../../words/asks.ts";
import * as w from "../../words/fell-summer/pies-table.ts";
import { damageOutcome } from "../../store/foresight.ts";
import type { TableDial } from "../dials.ts";
import type { HandMark } from "../isengard.ts";

const SCENARIO = "pies-for-the-party";
const STAGE_1 = "307097";
const BURGLAR = "307058";

const nameOfCard = (game: ScenarioState, ctx: ReduceContext, id: string): string => ctx.cards.get(game.cards[id]?.code ?? "")?.name ?? "Food";
const foodName = (game: ScenarioState, ctx: ReduceContext, seat: number): string => {
  const food = foodOf(game, seat, ctx);
  return food ? nameOfCard(game, ctx, food) : "Food";
};
/** The seat to name: null with one seat dealt. */
const seatTag = (game: ScenarioState, seat: number): number | null => (game.seatCount > 1 ? seat : null);
const anyLoses = (game: ScenarioState): boolean => flagged(game, "table", "piesFoodLossLoses");

// Whether something on the table now takes a token from the seat's Food: the attack being resolved, a choice the seat is asked, or Hungry Burglar's Forced effect at the end of this combat phase. A hero with Protector of the Pies takes it instead.
function takingFood(game: ScenarioState, seat: number): boolean {
  if (shieldHero(game, seat)) return false;
  const attack = game.pendingAttack;
  if (attack && ((attack.seat === seat && flagged(game, attack.enemyId, "piesFoodForDamage") && !flagged(game, attack.enemyId, "piesFoodPaid")) || (game.firstPlayer === seat && takesFood(game)))) return true;
  const data = game.stack.at(-1)?.data;
  const wait = data?.kind === "effect" ? data.wait : undefined;
  if (game.window?.kind === "choose" && game.window.seat === seat && wait?.kind === "branch" && wait.item.instruction.verb === "Choose" && wait.item.instruction.options.some((option) => option.instructions.some((step) => step.verb === "PiesLoseFood" && step.who === "actor"))) return true;
  return game.phase === "Combat" && (game.seats[seat]?.engaged ?? []).some((id) => game.cards[id]?.code === BURGLAR);
}

/** Each living seat's Food on its threat dial: near at 2 tokens and critical at 1. Once stage 2B says any discard loses, near at any number and critical at 1 or while something takes a token. */
export function piesHands(game: ScenarioState, ctx: ReduceContext): readonly HandMark[] {
  if (game.scenarioId !== SCENARIO) return [];
  const loses = anyLoses(game);
  return livingSeats(game).flatMap((seat): HandMark[] => {
    if (!foodOf(game, seat, ctx)) return [];
    const count = foodTokens(game, seat, ctx);
    const tag = seatTag(game, seat);
    const warns = loses || count <= 2;
    const critical = count <= 1 || (loses && takingFood(game, seat));
    return [{
      seat,
      label: w.markLabel(tag, count),
      short: w.markShort(tag, count),
      note: w.markNote(foodName(game, ctx, seat), tag, count, loses),
      ...(warns ? { warn: { level: critical ? ("critical" as const) : ("near" as const), words: w.markWarning(tag, count, loses) } } : {}),
    }];
  });
}

/** Stage 1B's time counters (Time 5): a countdown. It never warns, since reaching 0 is progress; its note says when stage 2 is near. */
export function piesDials(game: ScenarioState): readonly TableDial[] {
  const stage = game.scenarioId === SCENARIO ? game.cards[game.questStage ?? ""] : undefined;
  if (!stage || stage.code !== STAGE_1 || stage.face !== "B") return [];
  const count = stage.resources;
  return [{ id: "pies-time", testID: "pies-time", label: "Time", name: "Time counters left on It's for the Party!:", value: count, note: w.timeNote(count), cardId: stage.id }];
}

// Whether 1 token discarded from the seat's Food now loses the game or eliminates the seat; null when it does neither (or a card takes it instead).
function foodRisk(game: ScenarioState, ctx: ReduceContext, seat: number): string | null {
  const after = loseFood(game, seat, ctx, []);
  if (after === game || foodTokens(after, seat, ctx) === foodTokens(game, seat, ctx)) return null;
  const lost = after.lost && !game.lost;
  if (!lost && foodTokens(after, seat, ctx) > 0) return null;
  return w.foodCaution(livingSeats(game).length > 1 ? seat : null, lost);
}

const shieldHero = (game: ScenarioState, seat: number): string | undefined => game.seats[seat]?.heroes.find((id) => flagged(game, id, "piesFoodShield"));

// The token an attack's damage costs in place of the damage (Westfarthing Rascals): null when the damage is dealt as it is.
function replaced(game: ScenarioState, ctx: ReduceContext, targetId: string, damage: number): { seat: number; hero: string | undefined } | null {
  const attack = game.pendingAttack;
  if (!attack || !foodForDamage(game, attack.enemyId, targetId, damage, ctx, [])) return null;
  if (flagged(game, attack.enemyId, "piesFoodPaid")) return null;
  return { seat: attack.seat, hero: shieldHero(game, attack.seat) };
}

// Hankering Hobbit's attack takes a token besides its damage (307059:A:2).
const takesFood = (game: ScenarioState): boolean => (game.pendingAttack?.after ?? []).some((step) => step.verb === "PiesLoseFood");

export type Foreseen = { stats: SheetStat[]; suffix: string; mark: OptionMark; caution?: string };

/** What a row of the defense sheet says, with the Food the attack costs: `plain` is what the damage alone would say. */
export function piesForeseen(game: ScenarioState, ctx: ReduceContext, targetId: string, damage: number, name: (id: string) => string, plain: Foreseen): Foreseen {
  if (game.scenarioId !== SCENARIO || damage <= 0) return plain;
  const instead = replaced(game, ctx, targetId, damage);
  if (instead) {
    const stats: SheetStat[] = [{ icon: "damage", value: 0, word: "Damage" }];
    let caution: string | null = null;
    if (instead.hero) {
      const outcome = damageOutcome(game, ctx, instead.hero, 1);
      caution = outcome.destroyed ? w.heroFalls(name(instead.hero), outcome.loss != null) : null;
    } else caution = foodRisk(game, ctx, instead.seat);
    return { stats, suffix: instead.hero ? w.shieldSuffix(name(instead.hero)) : w.insteadSuffix, mark: { icon: "damage", value: 0, danger: caution != null }, ...(caution ? { caution } : {}) };
  }
  if (!takesFood(game)) return plain;
  const risk = plain.caution ?? foodRisk(game, ctx, game.firstPlayer);
  return { ...plain, suffix: `${plain.suffix}${w.extraSuffix}`, ...(risk ? { caution: risk } : {}) };
}

/** The dock's words after the damage of a picked character: null leaves the dock's own. */
export function piesDockWords(game: ScenarioState, ctx: ReduceContext, targetId: string, damage: number, name: (id: string) => string): string | null {
  if (game.scenarioId !== SCENARIO || damage <= 0) return null;
  const instead = replaced(game, ctx, targetId, damage);
  if (instead) return instead.hero ? w.shieldDock(name(instead.hero)) : w.insteadDock(seatTag(game, instead.seat), foodName(game, ctx, instead.seat));
  return takesFood(game) ? w.extraDock(seatTag(game, game.firstPlayer), foodName(game, ctx, game.firstPlayer)) : null;
}

/** The dock's line before a defender or a hero is named, when the attack's damage costs Food in place of it (307051:A:2): null leaves the dock's own. */
export function piesUndefended(game: ScenarioState, ctx: ReduceContext, damage: number, name: (id: string) => string): string | null {
  const attack = game.pendingAttack;
  const hero = attack ? game.seats[attack.seat]?.heroes[0] : undefined;
  if (game.scenarioId !== SCENARIO || !attack || !hero || !flagged(game, attack.enemyId, "piesFoodForDamage")) return null;
  const words = piesDockWords(game, ctx, hero, damage, name);
  return words ? `Undefended${words}` : null;
}

/** The sentence the defense sheet adds for an attack that costs Food; "" for any other. */
export function piesAttackNote(game: ScenarioState): string {
  const attack = game.pendingAttack;
  if (game.scenarioId !== SCENARIO || !attack) return "";
  if (flagged(game, attack.enemyId, "piesFoodForDamage")) return w.rascalsNote(seatTag(game, attack.seat));
  return takesFood(game) ? w.hankeringNote(seatTag(game, game.firstPlayer)) : "";
}

// The stat a Hungry enemy of this scenario makes its attackers use; null for Attack and for any other scenario.
function hungryStat(game: ScenarioState, ctx: ReduceContext, enemyId: string): keyof typeof w.STAT_NOTES | null {
  if (game.scenarioId !== SCENARIO) return null;
  const stat = attackStatAgainst(game, enemyId, ctx.cards);
  return stat === "attack" ? null : stat;
}

export const piesAttackersNote = (game: ScenarioState, ctx: ReduceContext, enemyId: string): string | null => {
  const stat = hungryStat(game, ctx, enemyId);
  return stat ? w.STAT_NOTES[stat] : null;
};

/** The dock's number for the attack, under the stat it counts; null for Attack. */
export const piesStrength = (game: ScenarioState, ctx: ReduceContext, enemyId: string, total: number): SheetStat | null => {
  const stat = hungryStat(game, ctx, enemyId);
  return stat ? { icon: stat, value: total, word: stat === "hitPoints" ? "Printed hit points" : stat === "defense" ? "Defense" : "Willpower" } : null;
};

type ChooseInstruction = Extract<Instruction, { verb: "Choose" }>;

/** The warning of a branch of a shadow or When Revealed choice: the Food it discards, or the 5 threat (307057:A:3). */
export function piesBranchCaution(game: ScenarioState, ctx: ReduceContext, choose: ChooseInstruction, optionId: string, seat: number): string | null {
  if (game.scenarioId !== SCENARIO) return null;
  const instructions = choose.options.find((option) => option.id === optionId)?.instructions ?? [];
  if (instructions.some((step) => step.verb === "PiesLoseFood" && step.who === "actor")) return foodRisk(game, ctx, seat);
  const raise = instructions.find((step) => step.verb === "RaiseThreat");
  if (raise?.verb === "RaiseThreat" && typeof raise.amount === "number" && (game.seats[seat]?.threat ?? 0) + raise.amount >= ELIMINATION_LEVEL) {
    return livingSeats(game).length > 1 ? `Tap again: ${w.player(seat)} reaches ${ELIMINATION_LEVEL} threat and is eliminated` : `Tap again: your threat reaches ${ELIMINATION_LEVEL} and the game is lost`;
  }
  return null;
}

/** The sentence under a Food row: what the Food holds, or the hero Protector of the Pies would damage instead. */
export function piesBranchDetail(game: ScenarioState, ctx: ReduceContext, choose: ChooseInstruction, optionId: string, seat: number, name: (id: string) => string): string | null {
  const food = game.scenarioId === SCENARIO ? foodOf(game, seat, ctx) : undefined;
  if (!food || !choose.options.find((option) => option.id === optionId)?.instructions.some((step) => step.verb === "PiesLoseFood" && step.who === "actor")) return null;
  const hero = shieldHero(game, seat);
  return hero ? `Protector of the Pies: ${name(hero)} takes 1 damage instead.` : `${w.holds(name(food), foodTokens(game, seat, ctx))} now.`;
}

/** The questions of the refill tie (307098:A:1) and of Waymeet Market's exchange (307060:A:2), whose rows are no cards. */
export function piesAsk(game: ScenarioState, ctx: ReduceContext, instruction: Instruction, options: readonly string[], name: (id: string) => string): AskedWords | null {
  const held = (seat: number): string => {
    const food = foodOf(game, seat, ctx);
    return food ? w.holds(name(food), foodTokens(game, seat, ctx)) : "";
  };
  if (instruction.verb === "PiesRefillFood") {
    const seats = options.map((id) => Number(id.slice("seat:".length)));
    return {
      verb: "Choose",
      prompt: w.refillPrompt(foodTokens(game, seats[0] ?? 0, ctx)),
      labels: Object.fromEntries(seats.map((seat) => [`seat:${seat}`, w.player(seat)])),
      rows: Object.fromEntries(seats.map((seat) => [`seat:${seat}`, { label: w.player(seat), detail: held(seat) }])),
    };
  }
  if (instruction.verb !== "PiesExchangeFood") return null;
  const solo = livingSeats(game).length === 1;
  const seat = livingSeats(game)[0] ?? 0;
  const food = foodOf(game, seat, ctx);
  const row = (label: string, detail: string | null) => ({ label, detail });
  return {
    verb: "Choose",
    prompt: w.exchangePrompt(solo),
    rows: {
      none: row(solo ? w.EXCHANGE_NONE_SOLO : w.EXCHANGE_NONE, null),
      swap: row(w.EXCHANGE_SWAP, food ? w.swapDetail(name(food), foodTokens(game, seat, ctx)) : null),
      "pair:0:1": row(w.EXCHANGE_PAIR, w.pairDetail(held(0), held(1))),
    },
  };
}

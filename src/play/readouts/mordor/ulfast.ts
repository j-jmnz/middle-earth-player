// Rules: rr.engaged, rr.resources, rr.the-letter-x, rr.cannot (data/rules/entries.json); ledger lines 22037:A:3, 22038:A:1, 22042:A:1, 22050:B:1, 22051:B:1, 22052:B:1, 22053:B:1 (docs/scenarios/vengeance-of-mordor/the-city-of-ulfast.md, Table).
//
// The numbers The City of Ulfast keeps in view: City Guard's engagement cost now (with the cards that change it, the resources on the stage and X) and whom it is considered engaged with, City Guard's damage against the cap its stage B sets, and a mark on each seat
// that says whether it is engaged. The engine decided each (`engagedByCost`, `damageCeiling`, `resources`); nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { heldBy } from "../../../rules/core/holder-classes.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { guardCostNow } from "../../../rules/families/mordor/guard.ts";
import { consideredEngagedSeats } from "../../../rules/core/engaged.ts";
import { flagged, heldAmount, inPlay, livingSeats, modifierActive } from "../../../rules/core/state.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import type { ReduceContext } from "../../../rules/interpret/interpret.ts";
import type { TableDial } from "../dials.ts";
import type { HandMark } from "../isengard.ts";
import { costLimitWords, costParts, costWords, damageLimitWords, damageWords, guardCardWords, guardMarkLabel, guardMarkWords } from "./ulfast-words.ts";

const SCENARIO = "the-city-of-ulfast";
const STAGES = ["22050", "22051", "22052", "22053"];

const guardOf = (game: ScenarioState) => Object.values(game.cards).find((card) => inPlay(card.zone) && guardCostNow(game, card.id) != null);

// Where City Guard's engagement cost comes from now: its printed cost and each card's change to it, the changes of one card added up ("-15 Searching for Ulchor": 5 for each resource on the stage), the same ones its effect list names.
function costSource(game: ScenarioState, ctx: ReduceContext, id: string): string {
  const card = game.cards[id];
  if (!card) return "";
  const printed = printedOf(ctx.cards, card.code);
  const bySource = new Map<string, number>();
  for (const modifier of game.modifiers) {
    if (modifier.stat !== "engagementCost" || modifier.set || !heldBy(modifier, card, printed) || !modifierActive(game, modifier)) continue;
    const source = game.cards[modifier.sourceId];
    const name = source ? printedOf(ctx.cards, source.code).name : "its own text";
    bySource.set(name, (bySource.get(name) ?? 0) + modifier.amount);
  }
  return costParts(printed.engagementCost ?? 0, [...bySource].filter(([, amount]) => amount !== 0).map(([name, amount]) => `${amount > 0 ? "+" : "-"}${Math.abs(amount)} ${name}`));
}

/** The dials the table holds now, none of which warns: City Guard's engagement cost (its note: the resources on the stage, X and whom it is engaged with) and, on a stage B, City Guard's damage against its cap. None in any other scenario. */
export function ulfastDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  if (game.scenarioId !== SCENARIO) return [];
  const stage = game.questStage ? game.cards[game.questStage] : undefined;
  if (!stage || !STAGES.includes(stage.code)) return [];
  const dials: TableDial[] = [];
  const guard = guardOf(game);
  // Stage B: the win track (the damage) comes first, so a bar that scrolls cuts the cost, never the damage.
  if (guard && stage.face === "B") {
    const ceiling = heldAmount(game, guard.id, "damageCeiling");
    if (ceiling > 0) dials.push({ id: "damage", testID: "ulfast-damage", label: "Guard dmg", name: `Damage on ${nameOf(guard.code)}:`, value: guard.damage, limit: ceiling, goal: true, limitWords: damageLimitWords(ceiling), cardId: guard.id, note: damageWords(guard.damage, ceiling, modifiedStat(game, guard, "hitPoints", ctx.cards)) });
  }
  if (guard) {
    const cost = guardCostNow(game, guard.id, ctx.cards) ?? 0;
    const engaged = consideredEngagedSeats(game, guard.id, livingSeats(game));
    dials.push({ id: "cost", testID: "ulfast-cost", label: "Cost", name: `${nameOf(guard.code)} engagement cost now:`, value: cost, limitWords: costLimitWords(cost), cardId: guard.id, note: costWords(cost, costSource(game, ctx, guard.id), stage.resources, game.seatCount, engaged, flagged(game, "table", "engagedThreatLock")) });
  }
  return dials;
}

/** Each living seat's mark while City Guard is in play: engaged with it or the threat still to gain. One mark for each seat; none warns. None in any other scenario. */
export function ulfastHands(game: ScenarioState, ctx: ReduceContext): readonly HandMark[] {
  if (game.scenarioId !== SCENARIO) return [];
  const guard = guardOf(game);
  const cost = guard ? guardCostNow(game, guard.id, ctx.cards) : null;
  if (!guard || cost == null) return [];
  const engaged = consideredEngagedSeats(game, guard.id, livingSeats(game));
  return livingSeats(game).map((seat) => {
    const threat = game.seats[seat]?.threat ?? 0;
    const is = engaged.includes(seat);
    return { seat, label: guardMarkLabel(game.seatCount > 1 ? seat : null, is), note: guardMarkWords(game.seatCount, seat, is, threat, cost) };
  });
}

/** City Guard's preview line: its engagement cost now and where it comes from, X, whom it is engaged with and what Guarded Archway bars. Null for any other card or scenario. */
export function ulfastDetail(game: ScenarioState, ctx: ReduceContext, cardId: string): string | null {
  const card = game.cards[cardId];
  if (game.scenarioId !== SCENARIO || !card || !inPlay(card.zone)) return null;
  const cost = guardCostNow(game, cardId, ctx.cards);
  if (cost == null) return null;
  const resources = game.questStage ? (game.cards[game.questStage]?.resources ?? 0) : 0;
  return guardCardWords(cost, costSource(game, ctx, cardId), resources, game.seatCount, consideredEngagedSeats(game, cardId, livingSeats(game)), flagged(game, "table", "engagedThreatLock"));
}

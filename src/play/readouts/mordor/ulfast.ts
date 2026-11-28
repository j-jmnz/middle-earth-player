// Rules: rr.engaged, rr.resources, rr.the-letter-x, rr.cannot (data/rules/entries.json); ledger lines 22037:A:3, 22038:A:1, 22042:A:1, 22050:B:1, 22051:B:1, 22052:B:1, 22053:B:1 (docs/scenarios/vengeance-of-mordor/the-city-of-ulfast.md, Table).
//
// The numbers The City of Ulfast keeps in view: City Guard's engagement cost now (with the cards that change it, the resources on the stage and X) and whom it is considered engaged with, City Guard's damage against the cap its stage B sets, and a mark on each seat
// that says whether it is engaged. The engine decided each (`engagedByCost`, `damageCeiling`, `resources`); nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { guardCostNow } from "../../../rules/families/mordor/guard.ts";
import { consideredEngagedSeats } from "../../../rules/core/engaged.ts";
import { flagged, heldAmount, inPlay, livingSeats } from "../../../rules/core/state.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import type { ReduceContext } from "../../../rules/interpret/interpret.ts";
import type { TableDial } from "../dials.ts";
import type { HandMark } from "../isengard.ts";
import { costLimitWords, costWords, damageLimitWords, damageWords, guardCardWords, guardMarkLabel, guardMarkWords } from "./ulfast-words.ts";

const SCENARIO = "the-city-of-ulfast";
const STAGES = ["22050", "22051", "22052", "22053"];

const guardOf = (game: ScenarioState) => Object.values(game.cards).find((card) => inPlay(card.zone) && guardCostNow(game, card.id) != null);
const seatWho = (game: ScenarioState, seat: number): string => (game.seatCount > 1 ? `Player ${seat + 1}` : "you");

/** The dials the table holds now, none of which warns: City Guard's engagement cost (its note: the resources on the stage, X and whom it is engaged with) and, on a stage B, City Guard's damage against its cap. None in any other scenario. */
export function ulfastDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  if (game.scenarioId !== SCENARIO) return [];
  const stage = game.questStage ? game.cards[game.questStage] : undefined;
  if (!stage || !STAGES.includes(stage.code)) return [];
  const dials: TableDial[] = [];
  const guard = guardOf(game);
  if (guard) {
    const cost = guardCostNow(game, guard.id) ?? 0;
    const engaged = consideredEngagedSeats(game, guard.id, livingSeats(game)).map((seat) => seatWho(game, seat));
    dials.push({ id: "cost", testID: "ulfast-cost", label: "Cost", name: `${nameOf(guard.code)} engagement cost now:`, value: cost, limitWords: costLimitWords(cost), cardId: guard.id, note: costWords(cost, stage.resources, engaged, flagged(game, "table", "engagedThreatLock")) });
  }
  if (guard && stage.face === "B") {
    const ceiling = heldAmount(game, guard.id, "damageCeiling");
    if (ceiling > 0) dials.push({ id: "damage", testID: "ulfast-damage", label: "Damage", name: `Damage on ${nameOf(guard.code)}:`, value: guard.damage, limit: ceiling, goal: true, limitWords: damageLimitWords(ceiling), cardId: guard.id, note: damageWords(guard.damage, ceiling, modifiedStat(game, guard, "hitPoints", ctx.cards)) });
  }
  return dials;
}

/** Each living seat's mark while City Guard is in play: engaged with it or the threat still to gain. One mark for each seat; none warns. None in any other scenario. */
export function ulfastHands(game: ScenarioState): readonly HandMark[] {
  if (game.scenarioId !== SCENARIO) return [];
  const guard = guardOf(game);
  const cost = guard ? guardCostNow(game, guard.id) : null;
  if (!guard || cost == null) return [];
  const engaged = consideredEngagedSeats(game, guard.id, livingSeats(game));
  return livingSeats(game).map((seat) => {
    const threat = game.seats[seat]?.threat ?? 0;
    const is = engaged.includes(seat);
    return { seat, label: guardMarkLabel(game.seatCount > 1 ? seat : null, is, Math.max(0, cost - threat)), note: guardMarkWords(game.seatCount, seat, is, threat, cost) };
  });
}

/** City Guard's preview line: its engagement cost now and whom it is engaged with. Null for any other card or scenario. */
export function ulfastDetail(game: ScenarioState, cardId: string): string | null {
  const card = game.cards[cardId];
  if (game.scenarioId !== SCENARIO || !card || !inPlay(card.zone)) return null;
  const cost = guardCostNow(game, cardId);
  if (cost == null) return null;
  return guardCardWords(cost, consideredEngagedSeats(game, cardId, livingSeats(game)).map((seat) => seatWho(game, seat)));
}

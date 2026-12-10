// Rules: rr.objective-cards, rr.cannot, rr.replacement-effects, rr.damage, rr.destroy, rr.quest-advancement (data/rules/entries.json); ledger lines 306192:A:2, 306192:A:3, 306193:A:1, 306193:A:2, 306193:B:1, 306193:B:2, 306194:A:1, 306194:A:2, 306195:A:2, 306207:B:1, 306208:B:1, 306208:B:2, 306208:B:3 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Table).
// The pieces Blood in the Isen holds on the table: the Fords dial (the tokens on the objective against the cap of the side up, with what each player's printed cost in play would raise), Ealdwulf's dial (his tokens and hit points), Grimrede's dial (his tax, his
// engagement and the quest points left before he is destroyed) and the seat mark of his threat cut. The engine decided every number (`fordsCap`, `controlledCost`, `threatLoweredBy`, the quest's progress); nothing here changes one. Empty in any other scenario. Pure.
import { eliminationLevel } from "../../../rules/core/eliminate.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { flagged, heldAmount, heldLeast, livingSeats, type ScenarioState } from "../../../rules/core/state.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { controlledCost } from "../../../rules/families/eorl/isen/amount.ts";
import { questPointsOf } from "../../../rules/quest/quest.ts";

import type { TableDial } from "../dials.ts";
import { cardsOf } from "../dials.ts";
import type { HandMark } from "../isengard.ts";
import { TAX_WORDS, capLimitWords, capWarn, checkHeading, checkLine, cutLabel, cutNote, cutShort, ealdwulfLimitWords, ealdwulfLines, emptyWarn, fordsLead, fordsRule, grimredeEarlyLines, grimredeLimitWords, grimredeLines, grimredeWord, sideCaption, sideName } from "./isen-words.ts";

const SCENARIO = "blood-in-the-isen";
export const FORDS = "306193";
export const GRIMREDE = "306194";
export const EALDWULF = "306192";
const WEST_BANK = "306195";
const STAGE_1 = "306207";
const STAGE_2 = "306208";

/** Whether the game is Blood in the Isen: every piece below is empty in any other game. */
export const live = (game: ScenarioState): boolean => game.scenarioId === SCENARIO;

const stageOf = (game: ScenarioState) => (game.questStage ? game.cards[game.questStage] : undefined);

/** The dials of the game now, in the order the top bar draws them: the Fords dial, Ealdwulf's tokens and Grimrede's quest points. */
export function isenDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  if (!live(game)) return [];
  const dials: TableDial[] = [];
  const fords = cardsOf(game, FORDS)[0];
  const ealdwulf = cardsOf(game, EALDWULF)[0];
  const grimrede = cardsOf(game, GRIMREDE)[0];
  const stage = stageOf(game);
  if (fords) {
    const back = fords.face === "B";
    const cap = back ? 0 : heldLeast(game, "table", "fordsCap");
    const bank = cardsOf(game, WEST_BANK).length > 0;
    const stage2 = stage?.code === STAGE_2 && stage.face === "B";
    const lead = fordsLead(back, fords.resources, cap, bank, stage2);
    const seats = livingSeats(game);
    const checks = seats.map((seat) => checkLine(controlledCost(game, seat, ctx), fords.resources, game.seats[seat]?.threat ?? 0, eliminationLevel(game, seat)));
    const lines = [lead, fordsRule(back, ealdwulf != null), ...(flagged(game, "table", "placementTax") ? [TAX_WORDS] : [])];
    const atCap = cap > 0 && fords.resources >= cap;
    const warn = atCap ? { level: "near" as const, words: capWarn(cap) } : back && fords.resources === 0 ? { level: "near" as const, words: emptyWarn } : null;
    dials.push({
      id: "fords",
      testID: "isen-fords",
      label: sideCaption(back),
      name: `Resource tokens on ${sideName(back)}:`,
      title: sideName(back),
      value: fords.resources,
      ...(cap > 0 ? { limit: cap, warms: true as const, limitWords: capLimitWords(cap) } : {}),
      ...(warn ? { warn } : {}),
      note: lines.join(" "),
      lists: seats.map((seat, at) => ({ heading: checkHeading(game.seatCount, seat), lines: [checks[at] ?? ""] })),
      foot: [warn?.words, ...lines].filter((part) => part != null).join(" "),
      said: `${lines.join(" ")} ${checks.join(". ")}.`,
    });
  }
  if (ealdwulf && (ealdwulf.zone === "staging" || ealdwulf.zone === "engaged")) {
    const hitPoints = modifiedStat(game, ealdwulf, "hitPoints", ctx.cards);
    const lines = ealdwulfLines(ealdwulf.resources, hitPoints, ealdwulf.damage, fords?.face === "B");
    dials.push({ id: "ealdwulf", testID: "isen-ealdwulf", label: "Ealdwulf", short: "Eald.", name: "Resource tokens on Ealdwulf:", title: nameOf(EALDWULF), value: ealdwulf.resources, limit: hitPoints, filled: Math.min(hitPoints, ealdwulf.damage), warms: true as const, limitWords: ealdwulfLimitWords(hitPoints), note: lines.join(" "), lists: [], foot: lines.join(" "), said: lines.join(" ") });
  }
  if (grimrede && (grimrede.zone === "staging" || grimrede.zone === "engaged")) {
    const taxed = flagged(game, "table", "placementTax");
    const second = stage?.code === STAGE_2 && stage.face === "B";
    const points = second && stage ? (questPointsOf(game, stage, ctx.cards) ?? 0) : 0;
    const left = second && stage ? Math.max(0, points - stage.progress) : 0;
    const hitPoints = modifiedStat(game, grimrede, "hitPoints", ctx.cards);
    const lines = second && stage ? grimredeLines(left, points, grimrede.damage, hitPoints, grimrede.zone === "engaged" ? `Player ${(grimrede.controller ?? 0) + 1}` : null, taxed, game.seatCount) : grimredeEarlyLines(stage?.code === STAGE_1);
    dials.push({
      id: "grimrede",
      testID: "isen-grimrede",
      label: "Grimrede",
      short: "Grim.",
      name: second ? "Quest points left before Grimrede is destroyed:" : "Grimrede's tax:",
      title: nameOf(GRIMREDE),
      value: second && stage ? stage.progress : 1,
      ...(second ? { limit: points, goal: true as const, limitWords: grimredeLimitWords(points), word: grimredeWord(left) } : { word: "Tax" }),
      note: lines.join(" "),
      lists: [],
      foot: lines.join(" "),
      said: lines.join(" "),
    });
  }
  return dials;
}

/** The mark on each seat's threat dial while Grimrede is in play: what is left of the 1 threat the seat may lower this round (306194:A:1). */
export function isenHands(game: ScenarioState): readonly HandMark[] {
  if (!live(game) || cardsOf(game, GRIMREDE).length === 0) return [];
  return livingSeats(game).flatMap((seat) => {
    const cap = heldAmount(game, `seat:${seat}`, "threatReductionCap");
    if (cap <= 0) return [];
    const left = Math.max(0, cap - (game.threatLoweredBy?.[seat] ?? 0));
    return [{ seat, label: game.seatCount > 1 ? `P${seat + 1} · ${cutLabel(left)}` : `Threat · ${cutLabel(left)}`, short: cutShort(game.seatCount > 1 ? seat : null, left), note: cutNote(left), panel: cutNote(left) }];
  });
}

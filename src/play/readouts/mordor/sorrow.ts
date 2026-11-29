// Rules: rr.guarded, rr.quest-advancement, rr.threat-elimination-level (data/rules/entries.json); ledger lines 22135:B:2, 22135:B:3, 22136:B:1, 22136:B:3 (docs/scenarios/vengeance-of-mordor/the-land-of-sorrow.md, Table).
//
// The numbers The Land of Sorrow keeps in view: the Captives the players control against the 3 that let stage 1B be defeated, the threat the end of the round raises for the Camps in the staging area, and the Wardens in play that bar stage 2B (with its quest points, 10 more for each player).
// The engine decided each number (the cards' zones, `modifiedStat`); nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { raiseEliminates } from "../../../rules/core/eliminate.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { inPlay, inPlayerArea, livingSeats } from "../../../rules/core/state.ts";
import type { CardInstance, ScenarioState } from "../../../rules/core/state.ts";
import type { ReduceContext } from "../../../rules/interpret/interpret.ts";
import type { TableDial } from "../dials.ts";
import { captiveLine, captivesLimitWords, captivesWords, raiseName, raiseWarnWords, raiseWords, wardenLine, wardensLimitWords, wardensName, wardensWords } from "./sorrow-words.ts";

const SCENARIO = "the-land-of-sorrow";
const STAGE_ONE = "22135";
const STAGE_TWO = "22136";
const CAPTIVES = ["22124", "22125", "22126"] as const;

const onSideB = (game: ScenarioState, code: string): CardInstance | null => {
  const stage = game.questStage ? game.cards[game.questStage] : undefined;
  return stage && stage.code === code && stage.face === "B" ? stage : null;
};

/** The Captives dial: the Captives a player controls against the 3 that let stage 1B be defeated (a goal), and a line for each Captive (who controls it, or the Camp that guards it). */
function captivesDial(game: ScenarioState, ctx: ReduceContext, stage: CardInstance): TableDial {
  const cards = Object.values(game.cards).filter((card) => (CAPTIVES as readonly string[]).includes(card.code));
  const held = cards.filter((card) => inPlayerArea(card));
  const lines = CAPTIVES.map((code) => {
    const card = cards.find((one) => one.code === code);
    const name = printedOf(ctx.cards, code).name;
    if (!card) return captiveLine(name, null, null, game.seatCount);
    const camp = Object.values(game.cards).find((one) => one.guard === true && one.host === card.id);
    return captiveLine(name, inPlayerArea(card) ? (card.controller ?? 0) : null, camp ? printedOf(ctx.cards, camp.code).name : null, game.seatCount);
  });
  return { id: "captives", testID: "sorrow-captives", label: "Captives", name: "Captives the players control:", value: held.length, limit: CAPTIVES.length, goal: true, limitWords: captivesLimitWords(), cardId: stage.id, note: captivesWords(lines) };
}

/** The Raise dial: what the end of the round adds to every player's threat (the Camps in the staging area), warning critical when a living seat reaches 50. */
function raiseDial(game: ScenarioState, ctx: ReduceContext, stage: CardInstance): TableDial {
  const camps = game.staging.filter((id) => printedOf(ctx.cards, game.cards[id]?.code ?? "").traits.includes("Camp")).length;
  const seats = livingSeats(game);
  const out = seats.filter((seat) => raiseEliminates(game, seat, camps));
  const warn = camps > 0 && out.length > 0 ? { level: "critical" as const, words: raiseWarnWords(game.seatCount, out, seats.length) } : null;
  return { id: "raise", testID: "sorrow-raise", label: "Raise", name: raiseName(game.seatCount), value: camps, ...(warn ? { warn } : {}), cardId: stage.id, note: raiseWords(camps, game.seatCount) };
}

/** The Wardens dial: the Warden enemies in play (stage 2B cannot be defeated while one is), where each stands, and the quest points of the stage. */
function wardensDial(game: ScenarioState, ctx: ReduceContext, stage: CardInstance): TableDial {
  const wardens = Object.values(game.cards).filter((card) => inPlay(card.zone) && card.asAttachment == null && printedOf(ctx.cards, card.code).type === "enemy" && printedOf(ctx.cards, card.code).traits.includes("Warden"));
  const lines = wardens.map((card) => wardenLine(printedOf(ctx.cards, card.code).name, card.zone === "engaged" ? (card.controller ?? 0) : null, game.seatCount));
  const points = modifiedStat(game, stage, "questPoints", ctx.cards);
  return { id: "wardens", testID: "sorrow-wardens", label: "Wardens", name: wardensName, value: wardens.length, ...(wardens.length > 0 ? { warn: { level: "near" as const, words: wardensLimitWords() } } : {}), cardId: stage.id, note: wardensWords(lines, points, game.seatCount) };
}

/** The dials the table holds now, most important first: on stage 1B Captives then Raise (Raise first while it warns, so the warning stays on screen where the bar scrolls), on stage 2B Wardens. None in any other scenario. */
export function sorrowDials(game: ScenarioState, ctx: ReduceContext): readonly TableDial[] {
  if (game.scenarioId !== SCENARIO) return [];
  const one = onSideB(game, STAGE_ONE);
  if (one) {
    const raise = raiseDial(game, ctx, one);
    const captives = captivesDial(game, ctx, one);
    return raise.warn ? [raise, captives] : [captives, raise];
  }
  const two = onSideB(game, STAGE_TWO);
  return two ? [wardensDial(game, ctx, two)] : [];
}

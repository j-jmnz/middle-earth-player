// Rules: alep.the-hobbit-boons-area, alep.the-hobbit-letter-b, alep.the-hobbit-stages, alep.faq-the-hobbit-riddles-examples (data/rules/entries.json); ledger lines 503001:A:1, 503003:A:1, 503003:A:2, 503041:A:1, 503006:B:3 (docs/scenarios/alep-standalone-scenarios/alep-the-hobbit.md, Table).
//
// The pieces The Hobbit's records create, as top-bar dials: the boons area against the 10 boons that unlock Master Burglar (a goal dial; its panel lists the boons, ready or exhausted, and the letter B), the five stage piles (a panel with the cards left in each) and, from
// stage 3 on, the Riddle cards in the victory display against the 5 that earn He that Walks Unseen (its note says the riddle in progress and the letters its cards still lack). The boons themselves are drawn at the staging row's end (`boonIds`, as the heroes of The Long Arm of Mordor
// are). The engine decided every number; nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { printedOf } from "../../../rules/core/printed.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { boonsIn } from "../../../rules/families/alep-standalone/hobbit/boons.ts";
import { missingLetters } from "../../../rules/families/alep-standalone/hobbit/riddles.ts";
import { STAGE_PILES, type StageNumber } from "../../../rules/families/alep-standalone/hobbit/types.ts";
import { stageNumber } from "../../../rules/families/alep-standalone/hobbit/piles.ts";

import { attemptWords, boonLine, boonsLimitWords, boonsWords, pileLine, pilesSaid, pilesWords, riddlesLines, riddlesLostWords, riddlesNearWords, riddlesWords } from "./hobbit-words.ts";
import type { TableDial } from "../dials.ts";

const SCENARIO = "alep-the-hobbit";
const NONE: readonly string[] = [];
/** The boons that unlock Master Burglar at the Resolution (503006:B:3) and the Riddle cards that earn He that Walks Unseen (503003:A:2). */
const BOONS_LIMIT = 10;
const RIDDLES_WON = 5;
const RIDDLES_LOST = 2;

/** The ids of the boons area, for the staging row's end: none in any other scenario. */
export const boonIds = (game: Pick<ScenarioState, "scenarioId" | "cards">): readonly string[] => (game.scenarioId === SCENARIO ? boonsIn(game as ScenarioState) : NONE);

const stages = Object.keys(STAGE_PILES).map(Number) as StageNumber[];

/** The Riddle cards the victory display holds. */
const riddlesWon = (game: ScenarioState, ctx: ReduceContext): number => game.victory.filter((id) => printedOf(ctx.cards, game.cards[id]?.code ?? "").traits.includes("Riddle")).length;

/** The dials The Hobbit's records hold now: none in any other scenario. */
export function hobbitDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  if (game.scenarioId !== SCENARIO || game.hobbit == null) return [];
  const boons = boonsIn(game);
  const dials: TableDial[] = [{ id: "hobbit-boons", testID: "hobbit-boons", label: "Boons", name: "Boons in the boons area (B)", value: boons.length, limit: BOONS_LIMIT, goal: true, limitWords: boonsLimitWords(), note: boonsWords(boons.length), foot: boonsWords(boons.length), lists: [{ heading: "Boons area", lines: boons.length === 0 ? ["No boon yet"] : boons.map((id) => boonLine(nameOf(game.cards[id]?.code ?? ""), game.cards[id]?.exhausted === true)) }] }];
  const counts = stages.map((stage) => ({ stage, cards: (game.piles?.[STAGE_PILES[stage]] ?? NONE).length }));
  const total = counts.reduce((sum, one) => sum + one.cards, 0);
  const now = stageNumber(game);
  const next = now < 6 ? now + 1 : null;
  const lines = counts.filter((one) => one.cards > 0).map((one) => pileLine(one.stage, one.cards));
  if (total > 0) dials.push({ id: "hobbit-piles", testID: "hobbit-piles", label: "Piles", name: "Cards in the stage piles", value: total, note: pilesWords(total, next), foot: pilesWords(total, next), lists: [{ heading: "Stage piles", lines }], said: pilesSaid(lines) });
  const left = (game.piles?.riddleDeck ?? NONE).length;
  const won = riddlesWon(game, ctx);
  if (game.piles?.riddleDeck !== undefined || (won > 0 && game.questStage != null && game.cards[game.questStage]?.code === "503003")) {
    // The loss fires at the end of the planning phase while the Riddle Deck exists (503003:A:2): critical in that phase, and when the deck is out of cards, warm from the start of the stage.
    const exists = game.piles?.riddleDeck !== undefined;
    const behind = won <= RIDDLES_LOST;
    const critical = behind && (left === 0 || (exists && game.phase === "Planning"));
    const warn = critical ? { level: "critical" as const, words: riddlesLostWords() } : exists && behind ? { level: "near" as const, words: riddlesNearWords(won) } : null;
    const riddle = game.hobbit.riddle;
    const attempt = riddle ? ` ${attemptWords(riddle.title, missingLetters(riddle.title, riddle.letters))}` : "";
    const note = `${riddlesWords(won, left)}${attempt}`;
    // A dial that warns is no goal dial: a goal dial never warms (play/chrome/threat-dial.tsx), and the loss at the end of the planning phase must show on the ring. The warning leads the panel too.
    // The Riddles dial leads: the two-handed top bar at 667 wide folds the last dials behind its overflow chevron, and this one decides the game.
    dials.unshift({ id: "hobbit-riddles", testID: "hobbit-riddles", label: "Riddles", name: "Riddle cards in the victory display", value: won, limit: RIDDLES_WON, ...(warn ? { warn } : { goal: true as const }), note, foot: warn ? `${warn.words} ${note}` : note, lists: [{ heading: "Riddle cards", lines: riddlesLines(won, left) }] });
  }
  return dials;
}


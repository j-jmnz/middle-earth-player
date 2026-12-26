// Rules: rr.victory, rr.forced, alep.turncoat-characters (data/rules/entries.json); ledger lines 308017:A:1, 308019:A:2, 308020:A:1, 308020:B:3, 308023:A:1 to B:3, 308034:B:1, 308035:B:2 (docs/scenarios/fell-summer/strange-news-in-bree.md, Table).
//
// What the table holds for Strange News in Bree: the Town dial (which side of Control the Town is up, its progress against 10), the Schemes dial (the Scheme side quests in the victory display against 3, the Scheme Deck left), the cards Thieves in
// the Night holds under it with their owners, and what a turned ally is. The engine decided every number and flag; nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { isTurnedCode, printedOf } from "../../../rules/core/printed.ts";
import { flagged, inPlay, type CardInstance, type ScenarioState } from "../../../rules/core/state.ts";
import { cardsUnder } from "../../../rules/core/zones.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";

import { JACK_LOSS, SCHEMES_NAME, schemesNote, stashDetail, stashSpeech, townLimitWords, townName, townNear, townNote, townWolf, turnedDetail } from "../../words/fell-summer/bree-table.ts";
import { dialPanel, type TableDial } from "../dials.ts";

const SCENARIO = "strange-news-in-bree";
const TOWN = "308023";
const THIEVES = "308017";
const STAGE_3 = "308036";
const STAGE_2 = "308035";
const JACK = "Wolfsbane Jack";
/** The Pony takes 2 at the end of a round, so 3 or less is one bad round from the flip. */
const NEAR = 3;

const baseOf = (code: string): string => code.replace(/~.*$/, "");

function townOf(game: ScenarioState): CardInstance | null {
  const id = [...game.staging, game.activeLocation].find((one) => one != null && baseOf(game.cards[one]?.code ?? "") === TOWN);
  return id ? (game.cards[id] ?? null) : null;
}

/** The dials the game holds now: none in any other scenario. */
export function breeDials(game: ScenarioState, ctx: ReduceContext): readonly TableDial[] {
  if (game.scenarioId !== SCENARIO) return [];
  return [...townDial(game), ...schemesDial(game, ctx)];
}

function townDial(game: ScenarioState): readonly TableDial[] {
  const town = townOf(game);
  if (!town) return [];
  // Control the Town keeps its code when it turns over; its face says which side is up.
  const bree = town.face !== "B";
  const progress = town.progress;
  const locked = flagged(game, "table", "breeTownLocked");
  // A goal dial keeps its accent look whatever it warns (`dialLook`, chrome/threat-dial.tsx), so the dial is a goal only while nothing is wrong: the Wolf-cult side always warns.
  const warning = !bree ? townWolf(locked) : progress <= NEAR ? townNear(progress) : null;
  const note = townNote(bree, progress, locked);
  return [{
    // Each side has its own id, so a flip mounts the dial fresh and shows no change badge for the progress the new side arrives with.
    id: bree ? "bree-town" : "bree-town-wolf",
    testID: "bree-town",
    label: bree ? "Bree" : "Wolf-cult",
    name: townName(bree),
    value: progress,
    limit: 10,
    // 10 is the cap on Bree's side and the way back on the Wolf-cult's, never a loss.
    limitWords: townLimitWords(bree),
    ...(warning ? { warn: { level: "near" as const, words: warning } } : { goal: true as const }),
    note,
    ...dialPanel(note, warning ?? undefined),
    icon: "progress",
    cardId: town.id,
  }];
}

function schemesDial(game: ScenarioState, ctx: ReduceContext): readonly TableDial[] {
  const stage = game.questStage ? baseOf(game.cards[game.questStage]?.code ?? "") : null;
  if (stage == null || stage === STAGE_3) return [];
  const defeated = game.victory.filter((id) => printedOf(ctx.cards, game.cards[id]?.code ?? "").traits.includes("Scheme")).length;
  return [{
    id: "bree-schemes",
    testID: "bree-schemes",
    label: "Schemes",
    name: SCHEMES_NAME,
    value: defeated,
    limit: 3,
    goal: true,
    note: schemesNote(stage === STAGE_2 ? 2 : 1, defeated, game.piles?.sideQuestDeck?.length ?? 0),
    icon: "progress",
    ...(game.victory.length > 0 ? { pile: "victory" } : {}),
  }];
}

/** The cards under Thieves in the Night, each named with its owner two-handed: empty for any other card. */
function stashed(game: ScenarioState, cardId: string, name: (id: string) => string): string[] {
  if (game.scenarioId !== SCENARIO || baseOf(game.cards[cardId]?.code ?? "") !== THIEVES) return [];
  return cardsUnder(game, cardId).map((id) => {
    const owner = game.cards[id]?.owner;
    return game.seatCount > 1 && owner != null ? `Player ${owner + 1}'s ${name(id)}` : name(id);
  });
}

/** The "N held" pill on Thieves in the Night. */
export function breeStashMark(game: ScenarioState, ctx: ReduceContext, cardId: string): { text: string; loses: false; speech: string; count: number } | null {
  const cards = stashed(game, cardId, (id) => printedOf(ctx.cards, game.cards[id]?.code ?? "").name);
  return cards.length > 0 ? { text: `${cards.length} held`, loses: false, speech: stashSpeech(cards), count: cards.length } : null;
}

/** The preview line: the cards held under Thieves in the Night, or what a turned ally is, and the loss Wolfsbane Jack keeps. */
export function breeDetail(game: ScenarioState, ctx: ReduceContext, cardId: string, name: (id: string) => string): string | null {
  const card = game.cards[cardId];
  if (game.scenarioId !== SCENARIO || !card || !inPlay(card.zone)) return null;
  const cards = stashed(game, cardId, name);
  if (cards.length > 0) return stashDetail(cards);
  if (!isTurnedCode(card.code) || card.controller == null) return null;
  const turned = turnedDetail(game.seatCount > 1 ? `Player ${card.controller + 1}` : "you");
  return printedOf(ctx.cards, card.code).name === JACK ? `${turned} ${JACK_LOSS}` : turned;
}

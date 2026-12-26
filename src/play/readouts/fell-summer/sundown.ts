// Rules: rr.forced, rr.quest-advancement, alep.wolf-deck, alep.errata.307101 (data/rules/entries.json); ledger lines 307063:A:3, 307065:A:2, 307065:B:1, 307066:A:1, 307099:B:2, 307102:B:1 (docs/scenarios/fell-summer/sundown-on-the-shire.md, Table).
//
// The top-bar dials of Sundown on the Shire: the Time objective (its face, and its resource tokens toward the 3 at which it gives way), Packleader's hunt (the progress placed on the main quest this quest phase against 5 per player) while he is in the staging area,
// and Reveals while a card revealed from the encounter deck comes from the Wolf deck. The Chickens, Duchess and the Wolf piles are on the table itself. The engine decided every number; nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { flagged, type CardInstance, type ScenarioState } from "../../../rules/core/state.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { timeOfSundown, MORNING_CARD, SUNSET_CARD } from "../../../rules/families/fellsummer/sundown/time.ts";

import { progressOnStage } from "../objective.ts";
import { dialPanel, type TableDial } from "../dials.ts";
import { huntLimitWords, huntNote, huntShort, MORNING_DISC, nightNextWords, revealsNote, TIME_LABEL, TIME_NAME, TIME_TOKENS, timeLimitWords, timeNote } from "./sundown-words.ts";

const SCENARIO = "sundown-on-the-shire";
const PACKLEADER = "307063";
// The stages a Night in play loses on (307099:B:2), and the last stage, whose text box sends every reveal to the Wolf deck (307102:B:1).
const LOSES_AT_NIGHT = "307099";
const LAST_STAGE = "307102";
const HUNT_PER_PLAYER = 5;

function timeDial(game: ScenarioState): TableDial | null {
  const face = timeOfSundown(game);
  if (!face) return null;
  const code = face === "sunset" || face === "night" ? SUNSET_CARD : MORNING_CARD;
  const card = game.staging.map((id) => game.cards[id]).find((one) => one?.code === code);
  if (!card) return null;
  const losing = game.cards[game.questStage ?? ""]?.code === LOSES_AT_NIGHT;
  const tokens = card.resources;
  const counted = face === "midday" || face === "sunset";
  const near = face === "sunset" && tokens >= TIME_TOKENS - 1;
  return {
    id: "sundown-time",
    testID: "sundown-time",
    value: tokens,
    // Morning and Night count nothing: the disc says the face, as the Day and Night dial of The Wastes of Eriador does.
    ...(counted ? { label: TIME_LABEL[face], name: `${TIME_LABEL[face]}, resource tokens:`, limit: TIME_TOKENS, limitWords: timeLimitWords(face) } : { label: "Time", name: TIME_NAME, word: face === "morning" ? MORNING_DISC : TIME_LABEL[face] }),
    ...(near ? { warms: true as const, warn: { level: losing ? ("critical" as const) : ("near" as const), words: nightNextWords(losing) } } : {}),
    note: timeNote(face, tokens, losing),
    cardId: card.id,
  };
}

// Packleader while he is in the staging area, with the progress placed on the main quest this quest phase against what holds him back.
function hunt(game: ScenarioState): { leader: CardInstance; placed: number; limit: number; arrived: boolean } | null {
  if (game.scenarioId !== SCENARIO) return null;
  const leader = game.staging.map((id) => game.cards[id]).find((card) => card?.code === PACKLEADER);
  if (!leader) return null;
  const placed = game.modifiers.filter((modifier) => modifier.stat === "questProgressPhase" && modifier.instanceId === "table").reduce((sum, modifier) => sum + modifier.amount, 0);
  return { leader, placed, limit: HUNT_PER_PLAYER * game.seatCount, arrived: flagged(game, leader.id, "sundownPackArrived") };
}

function huntDial(game: ScenarioState): TableDial | null {
  const found = hunt(game);
  if (!found) return null;
  const { leader, placed, limit, arrived } = found;
  const note = huntNote(placed, limit, arrived);
  return { id: "sundown-hunt", testID: "sundown-hunt", label: "Hunt", name: "Progress on the main quest this quest phase:", value: placed, limit, goal: true, limitWords: huntLimitWords(limit), note, ...dialPanel(note), cardId: leader.id };
}

/** What the quest readout adds while Packleader would attack at the end of this quest phase: the progress the main quest still needs, after what the engine would place on it of a quest that wins by `margin`. Null when he is held back, and in any other scenario. */
export function huntWords(game: ScenarioState, ctx: ReduceContext, margin: number): string | null {
  const found = hunt(game);
  const stage = game.questStage ? game.cards[game.questStage] : undefined;
  if (!found || found.arrived || !stage) return null;
  const coming = margin > 0 ? Math.max(0, progressOnStage(game, ctx, stage, margin) - stage.progress) : 0;
  return found.placed + coming < found.limit ? huntShort(found.limit - found.placed) : null;
}

function revealsDial(game: ScenarioState): TableDial | null {
  if (!flagged(game, "table", "sundownWolfReveals")) return null;
  const stage = game.cards[game.questStage ?? ""];
  const last = stage?.code === LAST_STAGE;
  return { id: "sundown-reveals", testID: "sundown-reveals", label: "Reveals", name: "Encounter cards are revealed from the Wolf deck. Cards in it:", value: game.piles?.wolfDeck?.length ?? 0, word: "Wolf", note: revealsNote(last), ...(last && stage ? { cardId: stage.id } : {}) };
}

/** The dials the table holds now, in the order they are drawn: the Time objective, Packleader's hunt, the Wolf reveals. None in any other scenario. */
export function sundownDials(game: ScenarioState): readonly TableDial[] {
  if (game.scenarioId !== SCENARIO) return [];
  return [timeDial(game), huntDial(game), revealsDial(game)].filter((dial) => dial != null);
}

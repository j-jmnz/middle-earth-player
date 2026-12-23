// Rules: mec108.time-x, alep.bree-landers-player (data/rules/entries.json); ledger lines 309052:A:3, 309059:A:1, 309059:A:2 (docs/scenarios/fell-summer/fangs-in-the-dark.md, Table).
//
// The top bar of Fangs in the Dark: the time counters left on Follow the Trail, which loses the game with its last one, and what the Bree-landers' dial says besides its number. Empty in any other scenario. The engine decided every number. Pure, so a test reads it.
import { inPlay, type ScenarioState } from "../../../rules/core/state.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { FANGS_SCENARIO, WOLFSBANE_JACK } from "../../../rules/families/fellsummer/fangs/seat.ts";

import { BREE_DIAL_NAME } from "../../words/seat.ts";
import { cardsOf, type TableDial } from "../dials.ts";
import type { HandMark } from "../isengard.ts";
import { BREE_MARK, jackNearWords, trailNearWords, trailTwoWords, trailNote } from "./fangs-words.ts";

const TRAIL = "309059";
// The hit points Jack has left at which his seat's dial warns.
const JACK_NEAR = 2;

export function fangsDials(game: ScenarioState): readonly TableDial[] {
  if (game.scenarioId !== FANGS_SCENARIO) return [];
  return cardsOf(game, TRAIL).map((card) => ({
    id: "fangs-trail",
    testID: "fangs-trail",
    label: "Trail",
    name: "Time counters left on Follow the Trail:",
    value: card.resources,
    // Near from 2, so a bar that scrolls keeps the dial in view before the last counter.
    ...(card.resources <= 1 ? { warn: { level: "critical" as const, words: trailNearWords } } : card.resources === 2 ? { warn: { level: "near" as const, words: trailTwoWords } } : {}),
    note: trailNote(card.resources),
    cardId: card.id,
  }));
}

export function fangsHands(game: ScenarioState, ctx: ReduceContext): readonly HandMark[] {
  if (game.ally == null) return [];
  const jack = (game.seats[game.ally]?.heroes ?? []).map((id) => game.cards[id]).find((card) => card?.code === WOLFSBANE_JACK && inPlay(card.zone));
  const left = jack ? modifiedStat(game, jack, "hitPoints", ctx.cards) - jack.damage : null;
  const near = left != null && left <= JACK_NEAR;
  return [{ seat: game.ally, label: BREE_DIAL_NAME, note: BREE_MARK, panel: BREE_MARK, ...(near ? { warn: { level: left <= 1 ? ("critical" as const) : ("near" as const), words: jackNearWords(left) } } : {}) }];
}

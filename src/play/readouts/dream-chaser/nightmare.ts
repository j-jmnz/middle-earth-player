// Rules: rr.quest-advancement, rr.lasting-effects, mec108.side-quests-in-play (data/rules/entries.json); ledger lines 905211:A:1, 905301:A:4, 905405:A:1 (docs/scenarios/dream-chaser/, each scenario's Nightmare).
// The limits the Dream-chaser Nightmare cards hold on the table, as top-bar dials: the progress placed on Underwater locations this phase against Sulfur Cloud's limit (The Drowned Ruins), the progress placed on the current quest this round against
// the 5 of Raider Flagship's engagement (A Storm on Cobas Haven, the cap dial of the stages that cap the quest) and the progress Umbar Bridge has canceled this round against its first X (The City of Corsairs). Plain limits: each says "near" at the limit and never warms.
// The engine decided every number (`underwaterProgressLimit`, `questProgressCap`, `questProgressCancel`); nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { heldAmount } from "../../../rules/core/state.ts";
import type { ScenarioState } from "../../../rules/engine/reduce.ts";

import type { TableDial } from "../dials.ts";
import { roundCapDial } from "../round-cap.ts";

const RUINS = "the-drowned-ruins";
const COBAS = "a-storm-on-cobas-haven";
const CORSAIRS = "the-city-of-corsairs";

// A limit of 0 says so plainly: nothing can be placed.
const limitWords = (limit: number, where: string, when: string): string => (limit === 0 ? `No progress can be placed ${where} ${when}` : `No more than ${limit} progress ${where} ${when}`);
const sentence = (placed: number, limit: number, where: string, when: string): string => {
  if (limit === 0) return `No progress can be placed ${where} ${when}.`;
  return placed >= limit ? `${limit} progress is placed ${where} ${when}: no more can be.` : `${placed} of the ${limit} progress ${where} ${when} is placed.`;
};

/** The dials the Dream-chaser Nightmare cards hold now: none in any other scenario. */
export function dreamChaserNightmareDials(game: ScenarioState, nameOf: (code: string) => string): readonly TableDial[] {
  if (game.scenarioId === RUINS) {
    // The limit is held as 1 more than X x 2 (a limit of 0 must stay held): the player reads X x 2.
    const limit = heldAmount(game, "table", "underwaterProgressLimit") - 1;
    if (limit < 0) return [];
    const placed = heldAmount(game, "table", "underwaterProgressPlaced");
    const where = "on Underwater locations";
    return [{ id: "underwater", testID: "ruins-underwater", label: "Cap", name: `Progress placed ${where} this phase, no more than ${limit}:`, value: placed, limit, limitWords: limitWords(limit, where, "this phase"), ...(placed >= limit ? { warn: { level: "near" as const, words: sentence(placed, limit, where, "this phase") } } : {}), note: sentence(placed, limit, where, "this phase") }];
  }
  if (game.scenarioId === COBAS) {
    const stage = game.cards[game.questStage ?? ""];
    if (!stage) return [];
    const name = nameOf(stage.code);
    const cap = roundCapDial(game, stage, name, "cobas-cap", (placed, limit) => sentence(placed, limit, `on ${name}`, "this round"));
    return cap ? [cap] : [];
  }
  if (game.scenarioId === CORSAIRS) {
    const limit = heldAmount(game, "table", "questProgressCancel");
    if (limit <= 0) return [];
    const done = Math.min(limit, heldAmount(game, "table", "questProgressCancelled"));
    const where = "on the current quest";
    const words = done >= limit ? `The first ${limit} progress ${where} is canceled this round: no more is.` : `${done} of the first ${limit} progress ${where} is canceled this round.`;
    return [{ id: "cancel", testID: "corsairs-cancel", label: "Bridge", name: `Progress Umbar Bridge canceled ${where} this round, the first ${limit}:`, value: done, limit, limitWords: `The first ${limit} progress ${where} is canceled each round`, ...(done >= limit ? { warn: { level: "near" as const, words } } : {}), note: words }];
  }
  return [];
}

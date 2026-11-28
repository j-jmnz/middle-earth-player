import { EFFECTS } from "../../../src/effects/index.ts";
import type { ScenarioState } from "../../../src/rules/core/state.ts";
import { moveCard } from "../../../src/rules/core/zones.ts";
import { settle } from "../../../src/rules/engine/machine.ts";
import { syncConstants } from "../../../src/rules/interpret/constants.ts";
import { fightEnemy, idOf, tableFromLayout, type Layout } from "../../harness/scene-kit.ts";

// Test helper. The table and the helpers the line tests of Under the Ash Mountains share (src/campaign/scenarios/under-the-ash-mountains/lines.test.ts and stages.test.ts): the codes of its cards, a table on stage 1 and the piles a test reads.
export const ID = "under-the-ash-mountains";
export const S1 = "22106";
export const S2 = "22107";
export const TUNNELS = "22092";
export const HAUNT = "22093";
export const DARKNESS = "22094";
export const NAMELESS = "22095";
export const TROLL = "22096";
export const WEREWOLF = "22097";
export const SPAWN = "22098";
export const PATROL = "22099";
export const CHASM = "22100";
export const DEEPS = "22101";
export const PASSAGE = "22102";
export const SUPPLIES = "22103";
export const REEK = "22104";
export const SHADOWS = "22105";
export const table = (layout: Layout = {}, effects = EFFECTS) => tableFromLayout(ID, { seats: 1, stage: S1, phase: "Quest", ...layout }, { effects });
export type Made = ReturnType<typeof table>;
export const settled = (made: Made, state: ScenarioState): ScenarioState => settle({ ...syncConstants(state, made.ctx), window: null, mode: "stopped" }, made.ctx, []);
// A deck of events of the printed costs given (top first).
export const deckOfCosts = (...costs: readonly number[]): { code: string; seat: number }[] => costs.map((cost) => ({ code: `c${cost}`, seat: 0 }));
export const codesOf = (state: ScenarioState, ids: readonly string[]): string[] => ids.map((id) => state.cards[id]?.code ?? "");
export const deckCodes = (state: ScenarioState, seat = 0): string[] => codesOf(state, state.seats[seat]?.deck ?? []);
export const discardCodes = (state: ScenarioState, seat = 0): string[] => codesOf(state, state.seats[seat]?.discard ?? []);
// The cards of a pile that came from the deck (the events of the layout); a destroyed character in the discard pile is not one.
export const fromDeck = (codes: readonly string[]): string[] => codes.filter((code) => /^c\d$/.test(code));
export const damageOf = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? 0;
// The first player's quest progress card of the table, the side quest that is the current quest, as the record leaves it.
export const current = (state: ScenarioState, code: string): ScenarioState => {
  const id = idOf(state, code);
  return { ...state, modifiers: [...state.modifiers, { instanceId: id, sourceId: id, stat: "currentQuest" as const, amount: 1, until: "endOfGame" as const }] };
};
// An enemy engaged with the first seat attacks with `shadow` dealt to it (a plain treachery for none); the hero defends, or no one with `undefended`.
export const fight = (effects: typeof EFFECTS, enemy: string, layout: Layout = {}, shadow = "treachery", options: Parameters<typeof fightEnemy<Made, Layout>>[4] = {}) =>
  fightEnemy((l: Layout) => table(l, effects), shadow, enemy, layout, { undefended: true, ...options });
export const toDiscard = (...codes: readonly string[]) => (state: ScenarioState): ScenarioState =>
  codes.reduce((next, code) => moveCard(next, next.seats[0]?.deck.find((id) => next.cards[id]?.code === code) ?? "", { zone: "discard", seat: 0 }), state);


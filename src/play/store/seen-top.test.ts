import { beforeAll, describe, expect, it } from "vitest";

import { updateCard, type ScenarioState } from "../../rules/core/state.ts";
import { moveCard } from "../../rules/core/zones.ts";
import { legalIntents, type EngineStep, type PlayerIntent } from "../../rules/engine/reduce.ts";
import { shuffleEncounterDeck } from "../../rules/interpret/verbs.ts";
import { starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { accepted, buildTable, idsOf, RIDER, SAM, type Table } from "../../../test/harness/scene.ts";
import { nextSeen, NONE_SEEN, seenTop, type SeenCards } from "./seen-top.ts";
import { NO_ROUNDS } from "./log/rounds.ts";
import { createTableStore, keepIntent, type Kept } from "./store.ts";

// Rules: rr.encounter-deck; ledger line 01060:A:1, "Exhaust Henamarth Riversong to look at the top card of the encounter deck." (docs/design-system-table.md, Piles)
const HENAMARTH = "01060";
let base: Awaited<ReturnType<typeof starterBase>>;

beforeAll(async () => {
  const starter = await starterBase();
  base = { ...starter, cards: new Map([...starter.cards, ...(await loadPrinted([HENAMARTH]))]) };
});

const scene = (): Table => buildTable(base, { ring: "none", start: "planning", heroes: [{ code: SAM, seat: 0 }], allies: [{ code: HENAMARTH, seat: 0 }], deck: [RIDER, "f0", "f0"] });
const look = (tab: Table): PlayerIntent => ({ type: "Trigger", cardId: idsOf(tab, HENAMARTH), effectId: "01060:action:1" });
const local = (game: ScenarioState, seen: SeenCards) => seenTop({ game, seen, mySeat: null, spectating: false, faceUpDecks: [] }, "encounterDeck", 0)?.id ?? null;
// The state with a look window open on these cards, as a look leaves it.
const looking = (state: ScenarioState, cardIds: readonly string[], seat = 0): ScenarioState => ({ ...state, window: { kind: "look", seat, cardIds } });

describe("the encounter deck's top card after a look", () => {
  it("stays known once the look is closed, until the card is revealed, and the next card is not known", () => {
    const tab = scene();
    const store = createTableStore({ ctx: tab.ctx, game: tab.state });
    const top = idsOf(tab, RIDER);
    expect(seenTop(store.getState(), "encounterDeck", 0)).toBeNull();
    expect(store.getState().dispatch(look(tab))).toBe(true);
    expect(store.getState().dispatch({ type: "Pass" })).toBe(true);
    expect(store.getState().game.window?.kind).not.toBe("look");
    expect(seenTop(store.getState(), "encounterDeck", 0)?.id).toBe(top);
    // On to the staging step: passes, with no character committed.
    for (let turn = 0; turn < 30 && store.getState().game.encounterDeck[0] === top; turn += 1) {
      expect(seenTop(store.getState(), "encounterDeck", 0)?.id).toBe(top);
      const legal = legalIntents(store.getState().game, tab.ctx);
      const intent: PlayerIntent = legal.some((one) => one.type === "Pass") ? { type: "Pass" } : { type: "Commit", cardIds: [] };
      expect(store.getState().dispatch(intent), store.getState().refusal ?? "").toBe(true);
    }
    expect(store.getState().game.encounterDeck[0]).not.toBe(top);
    expect(store.getState().game.encounterDeck.length).toBeGreaterThan(0);
    expect(seenTop(store.getState(), "encounterDeck", 0)).toBeNull();
  });

  it("is known again in a game opened from its intents", () => {
    const tab = scene();
    let kept: Kept = { ...NO_ROUNDS, history: [] };
    let state = tab.state;
    for (const intent of [look(tab), { type: "Pass" } as const]) {
      const result = accepted(state, intent, tab.ctx);
      kept = keepIntent(kept, state, result.state, result.steps as EngineStep[], intent, tab.ctx);
      state = result.state;
    }
    const store = createTableStore({ ctx: tab.ctx, game: state, ...kept });
    expect(seenTop(store.getState(), "encounterDeck", 0)?.id).toBe(idsOf(tab, RIDER));
    // Undo takes back the pass that closed the look, not the look.
    expect(store.getState().undo()).toBe(true);
    expect(store.getState().game.window?.kind).toBe("look");
    expect(seenTop(store.getState(), "encounterDeck", 0)?.id).toBe(idsOf(tab, RIDER));
  });

  it("is forgotten when the encounter deck is shuffled, and kept through a random result that leaves the deck alone", () => {
    const { state } = scene();
    const top = state.encounterDeck[0] ?? "";
    const open = looking(state, [top]);
    const seen = nextSeen(NONE_SEEN, state, open);
    expect(local(open, seen)).toBe(top);
    const discarded = { ...open, window: null, seedCursor: open.seedCursor + 1 };
    expect(local(discarded, nextSeen(seen, open, discarded))).toBe(top);
    const shuffled = shuffleEncounterDeck({ ...open, window: null });
    expect(nextSeen(seen, open, shuffled).size).toBe(0);
  });

  it("follows each card of a look at several, in the order the player puts them back", () => {
    const { state } = scene();
    const [first = "", second = "", third = ""] = state.encounterDeck;
    const open = looking(state, [first, second]);
    const seen = nextSeen(NONE_SEEN, state, open);
    const swapped = { ...open, window: null, encounterDeck: [second, first, third] };
    const after = nextSeen(seen, open, swapped);
    expect(local(swapped, after)).toBe(second);
    const drawn = moveCard(swapped, second, { zone: "encounterDiscard" });
    const left = nextSeen(after, swapped, drawn);
    expect(local(drawn, left)).toBe(first);
    const bottom = { ...drawn, encounterDeck: [third, first] };
    expect(local(bottom, nextSeen(left, drawn, bottom))).toBeNull();
  });

  it("does not count a look at a card that is not in the encounter deck", () => {
    const { state } = scene();
    const top = state.encounterDeck[0] ?? "";
    const shadow = updateCard(moveCard(state, top, { zone: "encounterDiscard" }), top, { zone: "shadow" });
    expect(nextSeen(NONE_SEEN, shadow, looking(shadow, [top]))).toBe(NONE_SEEN);
  });

  it("is shown only to the seat that looked at an online table, and to no spectator", () => {
    const { state } = scene();
    const open = looking(state, [state.encounterDeck[0] ?? ""], 1);
    const seen = nextSeen(NONE_SEEN, state, open);
    expect(seenTop({ game: open, seen, mySeat: 1, spectating: false, faceUpDecks: [] }, "encounterDeck", 0)?.id).toBe(state.encounterDeck[0]);
    expect(seenTop({ game: open, seen, mySeat: 0, spectating: false, faceUpDecks: [] }, "encounterDeck", 0)).toBeNull();
    expect(seenTop({ game: open, seen, mySeat: 1, spectating: true, faceUpDecks: [] }, "encounterDeck", 0)).toBeNull();
  });
});

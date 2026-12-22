// Rules: rr.attachment-cards, rr.discard-pile-and-victory-display, alep.turncoat-characters (data/rules/entries.json).
// A card lying on a host under nobody's control: the attachments of a character that turned coat. A player card leaves to its owner's discard pile, an encounter card to the encounter discard pile.
import { describe, expect, it } from "vitest";

import { idOf, legalIntents, opened, send, tableFromLayout } from "../../../test/harness/scene-kit.ts";
import { turnCard } from "../families/alep-standalone/mirror/ring.ts";
import { destroyCard } from "./destroy.ts";
import type { PlayerIntent } from "./intents.ts";
import type { ScenarioState } from "./state.ts";

const GANDALF = "01073";
const SHIELD = "19118"; // Round Shield: "Attach to a character."
const WEB = "01080"; // Caught in a Web, an encounter card attached to a character.

const turned = () => {
  const made = tableFromLayout("the-mirror-of-galadriel", { phase: "Planning", play: [GANDALF], hand: [SHIELD], attached: [{ code: WEB, to: GANDALF, encounter: true }] }, { extra: [GANDALF, SHIELD, WEB], round: 1 });
  const before = opened(made);
  const gandalf = idOf(before.state, GANDALF);
  const shield = idOf(before.state, SHIELD);
  const play = legalIntents(before.state, made.ctx).find((intent) => intent.type === "PlayCard" && intent.cardId === shield) as PlayerIntent;
  const played = send(before, { ...play, hostId: gandalf, payments: [] } as PlayerIntent, made.ctx).state;
  const state = turnCard(played, gandalf, made.ctx, []);
  expect(state.cards[shield]?.controller).toBeNull();
  return { made, state, gandalf, shield, web: idOf(state, WEB) };
};

/** The card leaves play as a Discard effect takes it (core/destroy.ts destroyCard, which the Discard verb calls). */
const discard = (made: ReturnType<typeof turned>["made"], state: ScenarioState, id: string) => destroyCard(state, id, made.ctx.cards, []);

describe("the attachments of a turned character (rr.discard-pile-and-victory-display)", () => {
  it("a player attachment discarded while its host stays goes to its owner's discard pile", () => {
    const { made, state, gandalf, shield } = turned();
    const done = discard(made, state, shield);
    expect(done.cards[gandalf]?.zone).toBe("engaged");
    expect(done.seats[0]?.discard).toContain(shield);
    expect(done.encounterDiscard).not.toContain(shield);
  });

  it("an encounter attachment discarded while its host stays goes to the encounter discard pile", () => {
    const { made, state, web } = turned();
    const done = discard(made, state, web);
    expect(done.encounterDiscard).toContain(web);
    expect(done.seats[0]?.discard).not.toContain(web);
  });

  it("the attachments of a destroyed host go each to their own pile", () => {
    const { made, state, gandalf, shield, web } = turned();
    const done = discard(made, state, gandalf);
    expect(done.seats[0]?.discard).toContain(shield);
    expect(done.encounterDiscard).toContain(web);
  });
});

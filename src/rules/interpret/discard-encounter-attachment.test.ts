// Rules: rr.discard-pile-and-victory-display, rr.ownership-and-control, rr.shadow-effects, rr.restricted (data/rules/entries.json); rulings 1.06, 3.031 and 3.154 (data/rulings/index.json).
// An effect that discards an attachment and does not say "you control" can discard an encounter attachment, which goes to the encounter discard pile. Each row plays one card whose effect does.
import { describe, expect, it } from "vitest";

import { announce, answer, attack, attachedTo, cardSpecs, damageOn, reveal, zone } from "../../../test/harness/card-spec.ts";
import { idOf, revealedTop, send, tableFromLayout } from "../../../test/harness/scene-kit.ts";
import type { EngineStep } from "../core/intents.ts";
import { settle } from "../engine/machine.ts";
import { enforceRestricted } from "../player/attach.ts";

const WEB = "01080"; // Caught in a Web
const FREEZING = "04023"; // Freezing Cold
const TENTACLE = "04073"; // Grasping Tentacle
const EYES = "03062"; // Watchful Eyes
const AXE = "04119"; // Durin's Axe
const BROOCH = "10177"; // Chieftain's Brooch, Restricted
const GEAR = "attachment";
const web = (to = "dh1") => ({ code: WEB, to, encounter: true as const });
const gear = { code: GEAR, to: "dh1" };

// Driven by Shadow, both printings: "Choose and discard 1 attachment from the defending character" (ruling 3.154).
cardSpecs("passage-through-mirkwood", [
  { line: "01092:A:2", name: "discards the Caught in a Web that is chosen, not the player's attachment", layout: { attached: [web(), gear] }, act: [attack("f0", { shadow: "01092" }), answer(WEB)], expect: [zone(WEB, "encounterDiscard"), attachedTo(GEAR, "dh1")] },
  { line: "01092:A:2", name: "discards the player's attachment that is chosen, not Caught in a Web", layout: { attached: [web(), gear] }, act: [attack("f0", { shadow: "01092" }), answer(GEAR)], expect: [zone(GEAR, "discard"), attachedTo(WEB, "dh1")] },
  { line: "01092:A:2", name: "undefended, discards the attachments the player controls and leaves Caught in a Web", layout: { attached: [web(), gear] }, act: attack("f0", { shadow: "01092", undefended: true }), expect: [zone(GEAR, "discard"), attachedTo(WEB, "dh1")] },
]);
cardSpecs("the-oath", [
  { line: "41016:A:2", name: "discards the Caught in a Web that is chosen", layout: { attached: [{ code: "41018", to: "dh1", encounter: true }, gear] }, act: [attack("f0", { shadow: "41016" }), answer("41018")], expect: [zone("41018", "encounterDiscard"), attachedTo(GEAR, "dh1")] },
]);

// Cavern Guardian: "1 attachment you control" leaves Caught in a Web out (ruling 3.154).
cardSpecs("escape-from-dol-guldur", [
  { line: "01103:A:2", name: "discards the player's attachment and never Caught in a Web", layout: { attached: [web(), gear] }, act: attack("f0", { shadow: "01103" }), expect: [zone(GEAR, "discard"), attachedTo(WEB, "dh1")] },
]);

// Black Uruks: "an attachment from a questing character" (rulings 3.031 and 3.154; the Tentacle is an enemy that lies on the character as an attachment).
cardSpecs("the-redhorn-gate", [
  { line: "03054:A:1", name: "discards the Freezing Cold that is chosen", layout: { committed: ["dh1"], attached: [{ code: FREEZING, to: "dh1", encounter: true }, gear], deck: ["f0"] }, act: [reveal("03054"), answer(FREEZING)], expect: [zone(FREEZING, "encounterDiscard"), attachedTo(GEAR, "dh1")] },
]);
cardSpecs("the-watcher-in-the-water", [
  { line: "03054:A:1", name: "discards the Grasping Tentacle that is chosen", layout: { committed: ["dh1"], attached: [{ code: TENTACLE, to: "dh1", encounter: true }, gear], deck: ["f0"] }, act: [reveal("03054"), answer(TENTACLE)], expect: [zone(TENTACLE, "encounterDiscard"), attachedTo(GEAR, "dh1")] },
]);

// The other effects that discard an attachment nobody has to control.
cardSpecs("shadow-and-flame", [
  { line: "901804:A:1", name: "discards all cards attached to the defending character, an encounter attachment too", layout: { engaged: [{ code: "f3", seat: 0 }], attached: [{ code: EYES, to: "dh1", encounter: true }, gear] }, act: attack("f3", { shadow: "901804" }), expect: [zone(EYES, "encounterDiscard"), zone(GEAR, "discard"), damageOn("dh1", 1)] },
]);
cardSpecs("mount-doom", [
  { line: "146057:A:1", name: "discards each non-objective attachment on the hero, itself included", layout: { attached: [{ code: "146057", to: "dh1", encounter: true }, gear] }, act: announce("fortitudeFailed", undefined, { seat: 0 }), expect: [zone("146057", "encounterDiscard"), zone(GEAR, "discard")] },
]);
cardSpecs("the-aldburg-plot", [
  { line: "301020:B:3", name: "discards an encounter attachment on the hero, and the Clue stays", layout: { claimed: [{ code: "301020", by: "dh1", clue: true }], attached: [{ ...gear, encounter: true }] }, act: announce("readied", "dh1"), expect: [zone(GEAR, "encounterDiscard"), attachedTo("301020", "dh1")] },
]);

describe("the controller of an encounter attachment (rr.ownership-and-control)", () => {
  it("is nobody once Caught in a Web attaches to a hero (ruling 1.06)", () => {
    const made = tableFromLayout("passage-through-mirkwood", { deck: ["f0"] });
    const state = revealedTop(made, WEB);
    const id = idOf(state, WEB);
    expect(state.cards[id]?.host).not.toBeNull();
    expect(state.cards[id]?.controller).toBeNull();
  });
});

// An encounter card that a player controls is the scenario's all the same: Angmar Orc's "discard 1 ally from play" and Iârion.
cardSpecs("intruders-in-chetwood", [
  { line: "09043:A:1", name: "discards Iârion to the encounter discard pile", layout: { play: ["09016"] }, act: reveal("09043"), expect: zone("09016", "encounterDiscard") },
]);
// Gwaihir has an encounter back and no encounter set: he came from the encounter deck all the same.
cardSpecs("the-black-gate-opens", [
  { line: "146037:A:2", name: "discards Gwaihir to the encounter discard pile", layout: { play: ["146041"], deck: ["f0"] }, act: [reveal("146037"), answer("ally")], expect: zone("146041", "encounterDiscard") },
]);

describe("a Restricted objective over the limit (rr.restricted)", () => {
  // 04119 Durin's Axe, Restricted, claimed by a hero with two Restricted attachments.
  const over = (chosen: string) => {
    const made = tableFromLayout("foundations-of-stone", { attached: [{ code: BROOCH, to: "dh1" }, { code: BROOCH, to: "dh1" }], claimed: [{ code: AXE, by: "dh1" }] }, { extra: [BROOCH] });
    const steps: EngineStep[] = [];
    const asked = settle(enforceRestricted(made.state, idOf(made.state, "dh1"), made.ctx, steps), made.ctx, steps);
    const id = idOf(asked, chosen);
    return { id, state: send({ state: asked, steps }, { type: "Choose", optionId: id }, made.ctx).state };
  };
  it("goes to the encounter discard pile when its player chooses it", () => {
    const { id, state } = over(AXE);
    expect(state.cards[id]?.zone).toBe("encounterDiscard");
    expect(state.encounterDiscard).toContain(id);
  });
  it("stays when its player chooses a player card, which goes to its owner's discard pile", () => {
    const { id, state } = over(BROOCH);
    expect(state.cards[id]?.zone).toBe("discard");
    expect(state.cards[idOf(state, AXE)]?.zone).toBe("attached");
  });
});

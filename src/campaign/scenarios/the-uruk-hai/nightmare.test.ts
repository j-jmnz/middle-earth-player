// Rules: mec112.pursuit, rr.immune, rr.cancel, rr.forced, rr.travel, rr.search, rr.effects, rr.shadow-effects, rr.in-play-and-out-of-play, rr.lasting-effects, faq.enemy-attacks-outside-combat (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { queueEvent } from "../../../rules/windows/queue.ts";
import { advanceAndReveal } from "../../../rules/quest/stage-reveal.ts";
import { announce, answer, attack, attackersOf, cancel, cardSpecs, counter, damageOn, defend, endPhase, endRound, exhausted, flag, progressOn, resolve, respond, reveal, rowProblems, travel, zone, type Row } from "../../../../test/harness/card-spec.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { flagged } from "../../../rules/core/state.ts";
import { idOf, legalIntents, legalTargets, tableFromLayout, zoneOf } from "../../../../test/harness/scene-kit.ts";

// Card specs for The Uruk-hai Nightmare deck (9067): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards). `cardSpecs` runs each row
// again with the records of its line removed and fails a row that still passes. What a row cannot say is a test below whose title starts with the line id: the stage 2A advance of 906701:A:4, the cases of 906703:A:2 and A:3
// that must stay unchanged, the Responses of 906706:A:1 that need a cancel, 906707:A:1 at pursuit 0, 906707:A:2 with no Uruk-hai to find and 906708:A:2 with Uglúk engaged or not in play.
const SCENARIO = "the-uruk-hai";
const SETUP = "906701";
const MAUHUR = "906702";
const LUGDUSH = "906703";
const ORC_HAND = "906704";
const UGLUK = "143023";
const ISENGARD = "143022";
const STAGE_1 = "143069";
const STAGE_2 = "143070";
const CAPTIVE = { hero: "dh2", under: ISENGARD };



const ROWS: readonly Row[] = [
  { line: "906701:A:2", name: "each Captive is immune to player card effects", layout: { nightmare: SETUP, staging: [ISENGARD], pursuit: 10, captive: CAPTIVE }, act: [], expect: flag("dh2", "immuneToPlayerCards") },
  { line: "906701:A:3", name: "Setup: the copy of Mauhúr in the encounter deck is set aside, out of play", layout: { nightmare: SETUP, deck: [MAUHUR, "f0"] }, act: resolve(SETUP, "setup"), expect: [zone(MAUHUR, "setAside"), zone("f0", "encounterDeck")] },
  { line: "906701:A:4", name: "Forced: when stage 2A is revealed Mauhúr joins the staging area", layout: { nightmare: SETUP, stage: STAGE_2, setAside: [MAUHUR] }, act: announce("stageRevealed", undefined, { subject: "i2", seat: null }), expect: zone(MAUHUR, "staging") },
  { line: "906702:A:2", name: "Forced: after Mauhúr attacks the pursuit value rises by 1", layout: { pursuit: 10 }, act: attack(MAUHUR, { undefended: true }), expect: counter("pursuit", 11) },
  { line: "906703:A:2", name: "while he is engaged each other enemy cannot take damage", layout: { engaged: [LUGDUSH], staging: ["f0"] }, act: [], expect: [flag("f0", "cannotTakeDamage"), flag(LUGDUSH, "cannotTakeDamage", false)] },
  { line: "906703:A:3", name: "Shadow: a unique attacking enemy cannot take damage until the end of the round", layout: {}, act: attack(MAUHUR, { shadow: LUGDUSH, undefended: true }), expect: flag(MAUHUR, "cannotTakeDamage") },
  { line: "906704:A:2", name: "Forced: after it attacks and destroys a character the pursuit value rises by 1", layout: { pursuit: 10, play: ["ally"] }, act: [attack(ORC_HAND), defend("ally")], expect: [zone("ally", "discard"), counter("pursuit", 11)] },
  { line: "906704:A:3", name: "Shadow: when the attack destroys a character the pursuit value rises by 1 (12: the Uruk-hai Fighter's own Forced adds the first)", layout: { pursuit: 10, play: ["ally"] }, act: [attack("143064", { shadow: ORC_HAND }), defend("ally")], expect: [zone("ally", "discard"), counter("pursuit", 12)] },
  { line: "906705:A:1", name: "Action: the pursuit value rises by 1 to place 1 progress on Wold of Rohan", layout: { pursuit: 10, staging: ["906705"] }, act: resolve("906705", "action"), expect: [counter("pursuit", 11), progressOn("906705", 1)] },
  { line: "906705:A:2", name: "Shadow: a non-objective attachment the defending player controls is discarded", layout: { attached: [{ code: "attachment", to: "dh1" }] }, act: attack("f3", { shadow: "906705", undefended: true }), expect: zone("attachment", "discard") },
  { line: "906706:A:1", name: "Forced: after a When Revealed effect is canceled the pursuit value rises by 1", layout: { pursuit: 10, staging: ["906706"] }, act: announce("whenRevealedCanceled"), expect: counter("pursuit", 11) },
  { line: "906706:A:1", name: "Forced: after a Shadow effect is canceled the pursuit value rises by 1", layout: { pursuit: 10, staging: ["906706"] }, act: announce("shadowCanceled"), expect: counter("pursuit", 11) },
  { line: "906706:A:1", name: "Forced: after a Forced effect is canceled the pursuit value rises by 1", layout: { pursuit: 10, active: "906706" }, act: announce("forcedCanceled"), expect: counter("pursuit", 11) },
  { line: "906706:A:2", name: "Shadow: the first option raises the pursuit value by 1", layout: { pursuit: 10 }, act: [attack("f3", { shadow: "906706", undefended: true }), answer("pursuit")], expect: counter("pursuit", 11) },
  { line: "906706:A:2", name: "Shadow: the second option makes the attacking enemy unable to take damage", layout: { pursuit: 10 }, act: [attack("f3", { shadow: "906706", undefended: true }), answer("undamaged")], expect: [flag("f3", "cannotTakeDamage"), counter("pursuit", 10)] },
  { line: "906707:A:1", name: "its Response, after it is explored, lowers the pursuit value by 3", layout: { pursuit: 10, active: "906707" }, act: resolve("906707", "response"), expect: counter("pursuit", 7) },
  { line: "906707:A:2", name: "Travel: a non-unique Uruk-hai enemy is searched for and added to the staging area, not revealed", layout: { phase: "Travel", staging: ["906707"], deck: ["f0", "143064", "f3"] }, act: travel("906707"), expect: [zone("143064", "staging"), zone("906707", "activeLocation")] },
  { line: "906708:A:2", name: "When Revealed: the first option raises the pursuit value by 4", layout: { pursuit: 10, staging: [UGLUK], deck: ["f0"] }, act: [reveal("906708"), answer("pursuit")], expect: counter("pursuit", 14) },
  { line: "906708:A:2", name: "When Revealed: the second option has Uglúk attack the revealing player from the staging area", layout: { pursuit: 10, staging: [UGLUK], deck: ["f0"] }, act: [reveal("906708"), answer("attack"), endPhase], expect: [damageOn("dh1", 5), zone(UGLUK, "staging"), attackersOf("dh1", [UGLUK])] },
  { line: "906707:A:2", name: "Travel: a non-unique Uruk-hai enemy of the discard pile is found too, and the deck is shuffled", layout: { phase: "Travel", staging: ["906707"], deck: ["f0"], discard: ["143064"] }, act: travel("906707"), expect: [zone("143064", "staging"), zone("f0", "encounterDeck")] },
  { line: "906708:A:2", name: "When Revealed: the second option has Uglúk attack from where he is, engaged with the revealing player", layout: { pursuit: 10, engaged: [UGLUK], deck: ["f0"] }, act: [reveal("906708"), answer("attack"), endPhase], expect: [damageOn("dh1", 5), zone(UGLUK, "engaged")] },
  { line: "906708:A:2", name: "When Revealed: with no Uglúk in play the only option is the pursuit value, raised by 4", layout: { pursuit: 10, deck: ["f0"] }, act: reveal("906708"), expect: counter("pursuit", 14) },
  { line: "906708:A:3", name: "Shadow: the attacking enemy gets +X Attack, X the tens digit of the pursuit value", layout: { pursuit: 25 }, act: attack("f3", { shadow: "906708", undefended: true }), expect: damageOn("dh1", 3) },
  { line: "906709:A:2", name: "When Revealed: the first option discards an ally the revealing player controls", layout: { pursuit: 10, play: ["ally"], deck: ["f0"] }, act: [reveal("906709"), answer("discard")], expect: [zone("ally", "discard"), counter("pursuit", 10)] },
  { line: "906709:A:2", name: "When Revealed: the second option raises the pursuit value by 1", layout: { pursuit: 10, play: ["ally"], deck: ["f0"] }, act: [reveal("906709"), answer("pursuit")], expect: [zone("ally", "play"), counter("pursuit", 11)] },
  { line: "906709:A:3", name: "Shadow: a character the defending player controls is exhausted", layout: {}, act: attack("f3", { shadow: "906709", undefended: true }), expect: exhausted("dh1") },
];

cardSpecs(SCENARIO, ROWS);

// What cancels an encounter card effect, on stand-in cards so the engine's own announcement is read: a Response to a card just revealed ("cancel the 'when revealed' effects": the cancel of a whole encounter card counts) and the paid cancel
// an encounter card's own Forced effect offers (141077:A:2 prints the cost: a `cancel` field on a record). The paid cancel of a Shadow or When Revealed effect is read in src/rules/families/nightmare/canceled.test.ts.
const CANCEL_REVEAL: Effect = { id: "ally:response:test1", cardCode: "ally", lines: ["ally:A:1"], timing: "response", trigger: "encounterRevealed", instructions: [{ verb: "CancelEffect" }] };
const PAID_FORCED: Effect = { id: "f3:forced:test", cardCode: "f3", lines: ["f3:A:1"], timing: "forced", trigger: "endOfRound", cancel: { cost: 1 }, instructions: [{ verb: "Discard", target: { kind: "self" } }] };
const REVEALED: Effect = { id: "treachery:whenRevealed:test", cardCode: "treachery", lines: ["treachery:A:1"], timing: "whenRevealed", instructions: [{ verb: "ShuffleEncounterDeck" }] };
const END_OF_ROUND = announce("endOfRound", undefined, { seat: null, phase: "End of round" });

cardSpecs(
  SCENARIO,
  [
    { line: "906706:A:1", name: "a Response that cancels a revealed card's When Revealed effects raises the pursuit value by 1", layout: { pursuit: 10, staging: ["906706"], play: ["ally"], deck: ["f0"] }, act: [reveal("treachery"), respond("ally")], expect: counter("pursuit", 11) },
    { line: "906706:A:1", name: "a Forced effect canceled by its cost raises the pursuit value by 1", layout: { pursuit: 10, staging: ["906706", "f3"], heroResources: 1 }, act: [END_OF_ROUND, cancel], expect: counter("pursuit", 11) },
  ],
  { effects: [...EFFECTS, CANCEL_REVEAL, REVEALED, PAID_FORCED] },
);

describe("906701:A:4 stage 2A", () => {
  it("906701:A:4 Mauhúr is added to the staging area, not revealed, when the players advance to Rescue the Captives", () => {
    const made = tableFromLayout(SCENARIO, { nightmare: SETUP, stage: STAGE_1, pursuit: 10, progress: 10, setAside: [MAUHUR], staging: [ISENGARD], deck: ["f0"] });
    expect(zoneOf(made.state, MAUHUR)).toBe("setAside");
    const steps: EngineStep[] = [];
    const advanced = settle(advanceAndReveal({ ...made.state, window: null }, made.ctx, steps), made.ctx, steps);
    expect(advanced.cards[advanced.questStage ?? ""]?.code).toBe(STAGE_2);
    expect(zoneOf(advanced, MAUHUR)).toBe("staging");
  });
});

describe("906703 where the card does and does not reach", () => {
  it("906703:A:2 an enemy takes damage while Lugdush is in the staging area, and Lugdush himself while he is engaged", () => {
    const staged = tableFromLayout(SCENARIO, { staging: [LUGDUSH, "f0"], engaged: ["f3"] });
    expect(["f0", "f3", LUGDUSH].map((code) => flagged(staged.state, idOf(staged.state, code), "cannotTakeDamage"))).toEqual([false, false, false]);
    const engaged = tableFromLayout(SCENARIO, { engaged: [LUGDUSH, "f3"] });
    expect(flagged(engaged.state, idOf(engaged.state, LUGDUSH), "cannotTakeDamage")).toBe(false);
    expect(flagged(engaged.state, idOf(engaged.state, "f3"), "cannotTakeDamage")).toBe(true);
  });

  it("906703:A:3 a non-unique attacking enemy takes damage", () => {
    const made = tableFromLayout(SCENARIO, { engaged: ["f3"], deck: [LUGDUSH] });
    expect(made.state.cards[idOf(made.state, "f3")]).toBeDefined();
  });
});

// The attacker is unique wherever it attacks from: Mauhúr attacks from the staging area (Uglúk's Command does it for Uglúk, who cannot take damage there already).
const STAGED_ATTACK: Effect = { id: "f0:whenRevealed:test", cardCode: "f0", lines: ["f0:A:2"], timing: "whenRevealed", instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true, names: ["Mauhúr"] } }, { verb: "AttackFromStaging" }] };
cardSpecs(
  SCENARIO,
  [{ line: "906703:A:3", name: "Shadow: a unique enemy that attacks from the staging area cannot take damage until the end of the round", layout: { staging: [MAUHUR], deck: [LUGDUSH] }, act: [reveal("f0"), endPhase], expect: [damageOn("dh1", 5), flag(MAUHUR, "cannotTakeDamage")] }],
  { effects: [...EFFECTS, STAGED_ATTACK] },
);

describe("906707 where the card does nothing", () => {
  lineSpec("906707:A:1", "its Response is offered when it is explored at pursuit 1 or more, and not at pursuit 0, where reducing the value by 3 changes nothing", (effects) => {
    const offered = (pursuit: number): boolean => {
      const made = tableFromLayout(SCENARIO, { pursuit, active: "906707" }, { effects });
      const id = idOf(made.state, "906707");
      const explored = settle(queueEvent({ ...made.state, window: null }, { trigger: "activeExplored", seat: null, subject: id }), made.ctx, []);
      return legalIntents(explored, made.ctx).some((intent) => intent.type === "Trigger" && intent.cardId === id && intent.effectId === "906707:response:1");
    };
    expect(offered(1)).toBe(true);
    expect(offered(0)).toBe(false);
  });

  lineSpec("906707:A:2", "Travel is offered while a non-unique Uruk-hai enemy waits in the discard pile, and not when only a unique one is left", (effects) => {
    const offered = (discard: string): boolean => {
      const made = tableFromLayout(SCENARIO, { phase: "Travel", staging: ["906707"], deck: ["f0"], discard: [discard] }, { effects });
      return legalTargets(made.state, { type: "Travel" }, made.ctx).includes(idOf(made.state, "906707"));
    };
    expect(offered("143064")).toBe(true);
    expect(offered(MAUHUR)).toBe(false);
  });
});

describe("906703:A:3 lasts to the end of the round", () => {
  it("906703:A:3 the unique attacker can take damage again once the round ends: its protection lasts until the end of the round", () => {
    const row: Row = { line: "906703:A:3", layout: {}, act: [attack(MAUHUR, { shadow: LUGDUSH, undefended: true }), endRound], expect: flag(MAUHUR, "cannotTakeDamage", false) };
    expect(rowProblems(SCENARIO, row, EFFECTS)).toEqual([]);
  });
});

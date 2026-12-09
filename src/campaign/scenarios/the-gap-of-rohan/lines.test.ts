// Rules: mec108.time-x, alep.frostbite, rr.forced, rr.travel, rr.cost, rr.blank, rr.surge, rr.immune, rr.cannot, rr.exhausted, rr.lasting-effects, faq.lasting-effects, rr.attachment-cards, rr.enters-play, rr.cancel (data/rules/entries.json); ledger lines of The Gap of Rohan (data/printed/oaths-of-the-rohirrim.json).
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { answer, attack, endPhase, endRound, reveal, travel, type Act } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, idsOf, legalTargets, opened, run as runInstruction, send, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { type ScenarioState } from "../../../rules/core/state.ts";
import { ruleCause } from "../../../rules/core/cause.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { hasKeyword } from "../../../rules/core/keywords.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { pushEffectFrame } from "../../../rules/interpret/effect-frames.ts";
import { traitsOf } from "../../../rules/families/misc/traits.ts";
import { attachTo, spawn } from "../../../rules/core/zones.ts";

// What a spec row cannot hold: the false case of a condition, a flow over several windows, the order of Forced effects, the end of a duration, a second player. Each test starts its title with the line id it covers (`lineSpec` runs it on the records and again
// without those of the line, and fails a test that holds both ways). The stand-in heroes dh1 and dh2 belong to the first seat, dh3 to the second; `f0` and `f3` are plain enemies of Threat 0 and 3 that attack for 1.
const ID = "the-gap-of-rohan";
const GALMOD = { code: "303084", resources: 5 };
const played = (effects: readonly Effect[], layout: Layout, act: Act | readonly Act[]) => playedLayout(ID, { staging: [GALMOD], ...layout }, act, effects, true).run.state;
const exhausted = (state: ScenarioState, code: string): boolean | undefined => state.cards[idOf(state, code)]?.exhausted;

describe("303084:A:1 and 303087:A:1, the time counters come off Gálmód", () => {
  lineSpec("303087:A:1", "the Rearguard takes 1 counter at the end of the encounter phase only in the staging area: engaged, it takes none and only the refresh phase's 1 comes off", (effects) => {
    const staged = played(effects, { stage: "303098", phase: "Encounter", staging: [GALMOD, "303087"] }, endRound);
    expect(staged.cards[idOf(staged, "303084")]?.resources).toBe(3);
    const engaged = played(effects, { stage: "303098", phase: "Encounter", engaged: ["303087"] }, endRound);
    expect(engaged.cards[idOf(engaged, "303084")]?.resources).toBe(4);
  });

  lineSpec("303084:A:2", "the loss comes at once: the last counter taken off by a Rearguard ends the game before any later step of the round", (effects) => {
    const state = played(effects, { stage: "303098", phase: "Encounter", staging: [{ ...GALMOD, resources: 1 }, "303087"] }, endPhase);
    expect([state.lost, state.lossReason, state.round]).toEqual([true, "The last time counter left Gálmód", 0]);
  });

  lineSpec("303084:A:1", "the counters come off at the end of each refresh phase, once a round: 2 rounds take 2", (effects) => {
    const state = played(effects, { stage: "303098", phase: "Combat" }, [endRound, endRound]);
    expect(state.cards[idOf(state, "303084")]?.resources).toBe(3);
  });
});

describe("303097:B:1, 303098:B:1, 303099:B:1 and 303100:B:1, Frostbite exhausts characters at the beginning of the round", () => {
  lineSpec("303097:B:1", "Frostbite 1 fires at the beginning of round 1: each player exhausts 1 character of their choice (2 heroes: the player picks dh2) and it stays exhausted through the resource phase", (effects) => {
    const state = played(effects, { stage: "303097", seats: 2 }, [endRound, endPhase, answer("dh2")]);
    expect([state.round, exhausted(state, "dh1"), exhausted(state, "dh2"), exhausted(state, "dh3")]).toEqual([1, false, true, true]);
  });

  // A second Forced effect of the same moment (a test record that damages each exhausted character) resolves after Frostbite, with no order to choose: it finds the character Frostbite exhausted.
  const SAME_MOMENT: Effect = { id: "303098:forced:2", cardCode: "f3", lines: ["303098:B:2"], timing: "forced", trigger: "beginningOfPhase", condition: { kind: "phase", is: "Resource" }, instructions: [{ verb: "DamageEach", amount: 1, pick: { type: "character", control: "any", state: "exhausted" } }] };
  lineSpec("303097:B:1", "it resolves before a Forced effect of the same moment, with no order to choose: the character it exhausts takes that effect's damage", (effects) => {
    const withOther = [...effects.filter((effect) => effect.id !== SAME_MOMENT.id), SAME_MOMENT];
    const state = played(withOther, { stage: "303097", staging: [GALMOD, "f3"] }, [endRound, endPhase, answer("dh1")]);
    expect([exhausted(state, "dh1"), state.cards[idOf(state, "dh1")]?.damage, state.cards[idOf(state, "dh2")]?.damage]).toEqual([true, 1, 0]);
  });

  lineSpec("303098:B:1", "Frostbite 2 exhausts 2 of the 3 characters the player controls, one choice at a time", (effects) => {
    const state = played(effects, { stage: "303098", play: ["ally"] }, [endRound, endPhase, answer("ally"), answer("dh1")]);
    expect([exhausted(state, "ally"), exhausted(state, "dh1"), exhausted(state, "dh2")]).toEqual([true, true, false]);
  });

  lineSpec("303099:B:1", "Frostbite 2 exhausts both heroes with no choice asked: no more is ready than it takes", (effects) => {
    const state = played(effects, { stage: "303099" }, endRound);
    expect([exhausted(state, "dh1"), exhausted(state, "dh2")]).toEqual([true, true]);
  });

  lineSpec("303100:B:1", "Frostbite 3 exhausts all 3 characters, no choice asked; a ready character is exhausted, an exhausted one stays so", (effects) => {
    const state = played(effects, { stage: "303100", play: ["ally"] }, endRound);
    expect([exhausted(state, "ally"), exhausted(state, "dh1"), exhausted(state, "dh2")]).toEqual([true, true, true]);
  });
});

describe("303093:A:1 and 303094:A:2, effects that last until the end of the round", () => {
  const frozen = (effects: readonly Effect[], layout: Layout, act: Act | readonly Act[]) => played(effects, { stage: "303098", attached: [{ code: "attachment", to: "dh1" }], deck: ["f0", "f0"], ...layout }, act);

  lineSpec("303093:A:1", "an attachment the players control is exhausted and Frozen Solid gains no surge", (effects) => {
    const state = frozen(effects, {}, reveal("303093"));
    expect([exhausted(state, "attachment"), state.cards[idOf(state, "f0")]?.zone]).toEqual([true, "encounterDeck"]);
  });

  lineSpec("303093:A:1", "with no attachment exhausted this way Frozen Solid gains surge: the next card is revealed", (effects) => {
    const state = frozen(effects, { attached: [], exhaustedCards: ["attachment"] }, reveal("303093"));
    expect(state.cards[idOf(state, "f0")]?.zone).toBe("staging");
    const none = frozen(effects, { attached: [] }, reveal("303093"));
    expect(none.cards[idOf(none, "f0")]?.zone).toBe("staging");
  });

  lineSpec("303093:A:1", "the attachment cannot ready until the end of the round, the refresh phase included: still exhausted when the next round begins, and ready after the refresh phase of the round after", (effects) => {
    expect(exhausted(frozen(effects, {}, reveal("303093")), "attachment")).toBe(true);
    const next = frozen(effects, {}, [reveal("303093"), endPhase, endRound]);
    expect([next.round, exhausted(next, "attachment")]).toEqual([1, true]);
    const again = frozen(effects, {}, [reveal("303093"), endPhase, endRound, endRound]);
    expect([again.round, exhausted(again, "attachment")]).toEqual([2, false]);
  });

  // The attachment enters play after Frozen Solid, already exhausted, and a card effect readies it: a player card's, and an encounter card's, which the printed line bars as well ("cannot ready"). An encounter attachment is not held.
  lineSpec("303093:A:1", "an attachment that enters play later in the round is held too, whoever's effect readies it, and an encounter attachment never is", (effects) => {
    const done = playedLayout(ID, { stage: "303098", staging: [GALMOD, "f3"], attached: [{ code: "attachment", to: "dh1" }, { code: "303095", to: "303098", encounter: true }], deck: ["f0", "f0"] }, reveal("303093"), effects, true);
    const spawned = spawn(done.run.state, "attachment", { zone: "play", seat: 0 });
    const later = attachTo(spawned.state, spawned.id, idOf(spawned.state, "dh2"));
    const tired = { ...later, cards: { ...later.cards, [spawned.id]: { ...later.cards[spawned.id]!, exhausted: true }, [idOf(later, "303095")]: { ...later.cards[idOf(later, "303095")]!, exhausted: true } } };
    const readied = (id: string, sourceId: string): boolean => {
      const steps: EngineStep[] = [];
      const pushed = pushEffectFrame({ ...syncConstants(tired, done.table.ctx), window: null, mode: "stopped" }, { frame: "ResolveEffect", sourceId, actor: 0, peril: false, effectId: "test", instructions: [{ verb: "Ready", target: "picked" }], picked: [id], cancel: null, blockCancel: null, cause: ruleCause("rr.ready") }, steps);
      return settle(pushed, done.table.ctx, steps).cards[id]?.exhausted !== true;
    };
    expect([readied(spawned.id, idOf(later, "f3")), readied(spawned.id, spawned.id), readied(idOf(later, "303095"), idOf(later, "f3"))]).toEqual([false, false, true]);
  });

  lineSpec("303094:A:2", "the defending character cannot ready until the end of the round: it is exhausted by defending and still exhausted when the next round begins, then ready a round later", (effects) => {
    const defended = (extra: readonly Act[]) => played(effects, { stage: "303097", engaged: ["f3"], deck: ["f0", "f0"] }, [attack("f3", { shadow: "303094" }), ...extra]);
    const first = defended([endRound]);
    expect([first.round, exhausted(first, "dh1")]).toEqual([1, true]);
    const second = defended([endRound, endRound]);
    expect([second.round, exhausted(second, "dh1")]).toEqual([2, false]);
  });
});

describe("303095:A:1, Unnatural Cold attached to the quest", () => {
  const cold = (effects: readonly Effect[], layout: Layout, act: Act | readonly Act[]) => played(effects, { stage: "303098", attached: [{ code: "303095", to: "303098", encounter: true }], deck: ["f0", "f0"], ...layout }, act);

  lineSpec("303095:A:1", "an enemy that enters play takes 1 damage", (effects) => {
    const state = cold(effects, {}, reveal("f3"));
    expect(state.cards[idOf(state, "f3")]?.damage).toBe(1);
  });

  const play = (effects: readonly Effect[], pick: string): ScenarioState => {
    const made = tableFromLayout(ID, { stage: "303098", staging: [GALMOD], phase: "Planning", hand: ["ally"], heroResources: 2, attached: [{ code: "303095", to: "303098", encounter: true }] }, { effects });
    const hand = made.state.seats[0]!.hand[0]!;
    const sent = send(opened(made), { type: "PlayCard", cardId: hand, payments: [{ heroId: made.hero, amount: 1 }] }, made.ctx);
    return sent.state.window?.kind === "choose" ? send(sent, { type: "Choose", optionId: pick }, made.ctx).state : sent.state;
  };
  lineSpec("303095:A:1", "an ally that enters play takes 1 damage unless its controller exhausts it to cancel the effect", (effects) => {
    const damaged = play(effects, "damage");
    expect([damaged.cards[idOf(damaged, "ally")]?.damage, exhausted(damaged, "ally")]).toEqual([1, false]);
    const canceled = play(effects, "exhaust");
    expect([canceled.cards[idOf(canceled, "ally")]?.damage, exhausted(canceled, "ally")]).toEqual([0, true]);
  });

  // The engine does the same with no record at all (an enemy that enters play unmarked takes no damage), so this is the false case of the line, not a test of its records.
  it("303095:A:1 it works only while attached to a quest: in the staging area it deals no damage to an enemy that enters play", () => {
    const state = played(EFFECTS, { stage: "303098", staging: [GALMOD, "303095"], deck: ["f0", "f0"] }, reveal("f3"));
    expect(state.cards[idOf(state, "f3")]?.damage).toBe(0);
  });
});

describe("303099:B:2 and 303099:B:3, damaged characters are blank and Unnatural Cold is immune", () => {
  const Faramir = "06081";
  const CACHE = "02097";
  const layout = (effects: readonly Effect[], damage: number, attached: boolean) =>
    tableFromLayout(ID, { stage: "303099", staging: [GALMOD], heroes: [{ code: Faramir, damage }], ...(attached ? { attached: [{ code: CACHE, to: Faramir }] } : {}) }, { effects, extra: [Faramir, CACHE] });
  const ranged = (made: ReturnType<typeof layout>) => hasKeyword(made.state, idOf(made.state, Faramir), "ranged", made.ctx.cards);

  lineSpec("303099:B:2", "a damaged hero loses its printed keyword (Faramir's Ranged), an undamaged one keeps it", (effects) => {
    expect([ranged(layout(effects, 0, false)), ranged(layout(effects, 1, false))]).toEqual([true, false]);
  });

  lineSpec("303099:B:2", "the keyword an attachment grants stays on a damaged hero: Dúnedain Cache gives Ranged to a blank Faramir", (effects) => {
    expect(ranged(layout(effects, 1, true))).toBe(true);
    expect(ranged(layout(effects, 1, false))).toBe(false);
  });

  lineSpec("303099:B:3", "Unnatural Cold gains surge: revealed under Biting Winds the next card is revealed too", (effects) => {
    const state = played(effects, { stage: "303099", deck: ["f3", "f0"] }, reveal("303095"));
    expect(state.cards[idOf(state, "f3")]?.zone).toBe("staging");
  });
});

describe("303089:A:1 and 303089:A:2, Exposed Ridge", () => {
  lineSpec("303089:A:1", "while in the staging area no progress is placed on it, and it takes progress as usual once it is active", (effects) => {
    const staged = tableFromLayout(ID, { stage: "303098", staging: [GALMOD, "303089"] }, { effects });
    const none = runInstruction(staged, staged.state, { verb: "PlaceProgressOn", amount: 1, target: "self" }, { sourceId: idOf(staged.state, "303089") });
    expect(none.cards[idOf(none, "303089")]?.progress).toBe(0);
    const active = tableFromLayout(ID, { stage: "303098", staging: [GALMOD], active: "303089" }, { effects });
    const some = runInstruction(active, active.state, { verb: "PlaceProgressOn", amount: 1, target: "self" }, { sourceId: idOf(active.state, "303089") });
    expect(some.cards[idOf(some, "303089")]?.progress).toBe(1);
  });

  const trip = (effects: readonly Effect[], layout: Layout) => tableFromLayout(ID, { stage: "303098", phase: "Travel", staging: [GALMOD, "303089"], ...layout }, { effects });
  const canTravel = (made: ReturnType<typeof trip>) => legalTargets(opened(made).state, { type: "Travel" }, made.ctx).includes(idOf(made.state, "303089"));

  lineSpec("303089:A:2", "'you' is the first player: with the first player holding no exhausted character the players cannot travel there, whoever else is exhausted", (effects) => {
    expect(canTravel(trip(effects, { seats: 2, exhaustedCards: ["dh3"] }))).toBe(false);
    expect(canTravel(trip(effects, { seats: 2, exhaustedCards: ["dh1"] }))).toBe(true);
    expect(canTravel(trip(effects, { seats: 2, firstPlayer: 1, exhaustedCards: ["dh1"] }))).toBe(false);
    expect(canTravel(trip(effects, { seats: 2, firstPlayer: 1, exhaustedCards: ["dh3"] }))).toBe(true);
  });

  lineSpec("303089:A:2", "the Travel cost deals 1 damage to each exhausted character of the first player only", (effects) => {
    const state = played(effects, { stage: "303098", phase: "Travel", seats: 2, firstPlayer: 1, staging: [GALMOD, "303089"], exhaustedCards: ["dh1", "dh3"] }, travel("303089"));
    expect([state.cards[idOf(state, "dh3")]?.damage, state.cards[idOf(state, "dh1")]?.damage, state.activeLocation === idOf(state, "303089")]).toEqual([1, 0, true]);
  });
});

describe("303098:B:2 and 303092:A:1, the false cases and the second player", () => {
  lineSpec("303098:B:2", "an exhausted character of the second player takes the damage too, a ready one does not", (effects) => {
    const state = played(effects, { stage: "303098", phase: "Planning", seats: 2, exhaustedCards: ["dh3"] }, endPhase);
    expect([state.cards[idOf(state, "dh3")]?.damage, state.cards[idOf(state, "dh1")]?.damage]).toEqual([1, 0]);
  });

  lineSpec("303092:A:1", "with fewer than 2 copies in the discard pile Snow Squall gains surge: the next card is revealed", (effects) => {
    const state = played(effects, { stage: "303098", discard: ["303088"], deck: ["f3", "f0"] }, reveal("303092"));
    expect([state.cards[idOf(state, "f3")]?.zone, idsOf(state, "303088").filter((id) => state.cards[id]?.zone === "staging").length]).toEqual(["staging", 1]);
  });
});

describe("303090:A:1, Frozen Lake blanks the text box of the staged Snowbanks, their Traits included", () => {
  // rr.blank: the text box is its abilities, keywords and traits. A Snowbank keeps Westfold and Snow while Frozen Lake is only staged, and loses them while it is the active location.
  lineSpec("303090:A:1", "a staged Snowbank has no Traits while Frozen Lake is the active location, and keeps them with Frozen Lake only in the staging area", (effects) => {
    const traits = (layout: Layout) => {
      const made = tableFromLayout(ID, { stage: "303098", staging: [GALMOD, "303088"], ...layout } as Layout, { effects });
      return traitsOf(made.state, idOf(made.state, "303088"), made.ctx);
    };
    expect(traits({ active: "303090" })).toEqual([]);
    expect(traits({ staging: [GALMOD, "303090", "303088"] })).toEqual(["Westfold", "Snow"]);
  });
});

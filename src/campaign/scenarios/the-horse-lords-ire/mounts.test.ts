// Rules: alep.faq-300071, rr.guarded, rr.restricted, rr.first-player, rr.ownership-and-control, rr.forced, rr.damage (data/rules/entries.json); ledger lines of The Horse Lord's Ire (data/printed/oaths-of-the-rohirrim.json).
import { describe, expect } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { announce } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { codesIn, finish, idOf, opened, run, send, type Layout, type Run } from "../../../../test/harness/scene-kit.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { noteMountHolders } from "../../../rules/families/eorl/mount-held.ts";
import { moveCard } from "../../../rules/core/zones.ts";
import { updateCard, withSeat } from "../../../rules/core/state.ts";
import { enforceRestricted } from "../../../rules/player/attach.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { BRIGHTMANE, FELAROF, FLINTHOOF, ID, inFrame, KILL, PASTURE, POUNCER, STEEDS, table } from "./kit.ts";

// The Mounts and Stolen Steeds (alep.faq-300071): the claim of a Mount that no player holds, the Mounts that detach, the Pommel-pouncer's take, the end-of-round progress and Spoiled Pasture's Forced effect for each Mount lost. The stand-in heroes dh1 and dh2 and the
// real hero Ingold (300001, seat 0) have room for 2 Restricted attachments each. A Mount a hero holds is `claimed` in the layout; killing a hero is 20 damage on the hero of that name (`KILL`).
const INGOLD = "300001";
const HEROES = [{ code: INGOLD, seat: 0 }] as const;
// The first player answers each claim with the hero of the code given, in turn; the rest of the choices take their first option.
const claimsBy = (heroes: readonly string[]) => {
  const queue = [...heroes];
  return (state: ScenarioState): string => {
    if (state.window?.kind !== "choose") return "";
    const wanted = queue.shift();
    const id = wanted == null ? undefined : state.window.options.find((option) => state.cards[option]?.code === wanted);
    return id ?? state.window.options[0] ?? "";
  };
};
const holder = (state: ScenarioState, mount: string): string | undefined => state.cards[state.cards[idOf(state, mount)]?.host ?? ""]?.code;
const startOf = (layout: Layout, effects: readonly Effect[]) => {
  const made = table(layout, effects);
  return { made, start: opened(made) };
};

describe("300071:A:1 Stolen Steeds: the claim of the Mounts that no player holds (alep.faq-300071)", () => {
  lineSpec("300071:A:1", "alep.faq-300071: Mounts that detach at once are claimed one by one, each by a hero of the first player's choice, and never discarded", (effects) => {
    const { made, start } = startOf({ staging: [STEEDS], heroes: HEROES, claimed: [{ code: FLINTHOOF, by: INGOLD }, { code: BRIGHTMANE, by: INGOLD }] }, effects);
    // The hero holding both Mounts leaves play: both leave her at once and lie in the staging area; the first claim asks which hero takes the first Mount.
    const left = inFrame(start.state, made.ctx, KILL("Ingold"));
    expect(left.cards[idOf(left, INGOLD)]?.zone, "the holder left play").not.toBe("heroes");
    expect(left.window?.kind, "the first Mount is claimed by a choice").toBe("choose");
    const pick = claimsBy(["dh1", "dh2"]);
    const asked: number[] = [];
    let current: Run = { state: left, steps: [] };
    for (let guard = 0; guard < 6 && current.state.window?.kind === "choose"; guard += 1) {
      asked.push(current.state.window.options.length);
      current = send(current, { type: "Choose", optionId: pick(current.state) }, made.ctx);
    }
    const done = finish(current, made.ctx).state;
    expect(asked, "two separate claims, each among the two heroes with room").toEqual([2, 2]);
    expect([holder(done, FLINTHOOF), holder(done, BRIGHTMANE)], "one Mount each").toEqual(["dh1", "dh2"]);
    expect(codesIn(done, "discard").concat(codesIn(done, "encounterDiscard")), "no Mount is discarded").not.toContain(FLINTHOOF);
  });

  lineSpec("300071:A:1", "a loose Mount waits in the staging area while every hero holds 2 Restricted attachments, and is claimed when a hero has room", (effects) => {
    const full = startOf({ staging: [STEEDS, FELAROF], claimed: [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh1" }, { code: "300075", by: "dh2" }] }, effects);
    // No other claimed Mount: dh2 holds one object and has room, so the loose Felaróf goes to it.
    const after = finish({ state: run(full.made, full.start.state, { verb: "RaiseThreat", amount: 1, who: "eachSeat" }), steps: [] }, full.made.ctx).state;
    expect(holder(after, FELAROF), "claimed by the hero with room").toBe("dh2");
    const none = startOf({ staging: [STEEDS, FELAROF], claimed: [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh1" }, { code: "300072", by: "dh2" }, { code: "300073", by: "dh2" }] }, effects);
    const waits = run(none.made, none.start.state, { verb: "RaiseThreat", amount: 1, who: "eachSeat" });
    expect(waits.cards[idOf(waits, FELAROF)]?.zone, "no hero has room: it stays in the staging area").toBe("staging");
  });

  lineSpec("300071:A:1", "a Mount is never the Restricted attachment a player discards when a third arrives: the other attachment is discarded and both Mounts stay", (effects) => {
    const made = table({ staging: [STEEDS], claimed: [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh1" }], attached: [{ code: "10181", to: "dh1" }] }, effects, ["300031", "10181"]);
    const steps: never[] = [];
    const after = settle(enforceRestricted(opened(made).state, idOf(made.state, "dh1"), made.ctx, steps), made.ctx, steps);
    expect(after.window?.kind, "the player is asked nothing: only the other attachment can go").not.toBe("choose");
    expect(codesIn(after, "discard"), "Silverthorn is discarded").toContain("10181");
    expect([holder(after, FLINTHOOF), holder(after, BRIGHTMANE)], "both Mounts stay on the hero").toEqual(["dh1", "dh1"]);
  });
});

describe("300071:A:1 Stolen Steeds: a Mount does not leave play with an eliminated player (alep.faq-300071, rr.player-elimination)", () => {
  lineSpec("300071:A:1", "alep.faq-300071: the Mount of an eliminated player detaches into the staging area unclaimed, is not discarded, and the first player then claims it", (effects) => {
    // Player 2 holds the only Mount on their only hero; the hero dies and the seat is eliminated.
    const { made, start } = startOf({ seats: 2, staging: [STEEDS], claimed: [{ code: FLINTHOOF, by: "dh3" }] }, effects);
    const noted = run(made, start.state, { verb: "RaiseThreat", amount: 0 as never, who: "eachSeat" });
    const left = inFrame(noted, made.ctx, KILL("dh3"));
    expect(left.seats[1]?.eliminated, "player 2 is eliminated").toBe(true);
    const mount = left.cards[idOf(left, FLINTHOOF)];
    expect([mount?.zone, mount?.claimed === true, mount?.controller ?? null], "the Mount lies in the staging area, claimed by nobody").toEqual(["staging", false, null]);
    expect(codesIn(left, "encounterDiscard").concat(codesIn(left, "discard")), "no Mount is discarded").not.toContain(FLINTHOOF);
    const done = finish({ state: left, steps: [] }, made.ctx, claimsBy(["dh1"])).state;
    expect([done.cards[idOf(done, FLINTHOOF)]?.zone, holder(done, FLINTHOOF), done.cards[idOf(done, FLINTHOOF)]?.controller], "player 1 claims it for a hero").toEqual(["attached", "dh1", 0]);
  });
});

describe("300071:A:1 Stolen Steeds: elimination at threat 50 with the hero alive (alep.faq-300071, rr.player-elimination)", () => {
  // The seat's controlled cards are read in the order of the table: the Mount is first listed after its hero by default, and before it when `mountFirst`.
  for (const mountFirst of [false, true]) {
    lineSpec("300071:A:1", `alep.faq-300071: a seat eliminated at threat 50 leaves its Mount in the staging area, claimed by nobody (the Mount listed ${mountFirst ? "before" : "after"} its hero)`, (effects) => {
      const { made, start } = startOf({ seats: 2, threat: [28, 50], staging: [STEEDS], claimed: [{ code: FLINTHOOF, by: "dh3" }] }, effects);
      const mountId = idOf(start.state, FLINTHOOF);
      const ordered = mountFirst ? { ...start.state, cards: { [mountId]: start.state.cards[mountId]!, ...Object.fromEntries(Object.entries(start.state.cards).filter(([key]) => key !== mountId)) } } : start.state;
      const left = run(made, ordered, { verb: "RaiseThreat", amount: 1, who: "eachSeat" });
      const mount = left.cards[idOf(left, FLINTHOOF)];
      expect(left.seats[1]?.eliminated, "player 2 is eliminated at threat 50").toBe(true);
      expect([mount?.zone, mount?.claimed === true, mount?.controller ?? null], "the Mount lies in the staging area, claimed by nobody").toEqual(["staging", false, null]);
      expect(codesIn(left, "encounterDiscard").concat(codesIn(left, "discard")), "no Mount is discarded").not.toContain(FLINTHOOF);
      const done = finish({ state: left, steps: [] }, made.ctx, claimsBy(["dh1"])).state;
      expect([holder(done, FLINTHOOF), done.cards[idOf(done, FLINTHOOF)]?.controller], "player 1 claims it for a hero").toEqual(["dh1", 0]);
    });
  }
});

describe("300079:A:1 Pommel-pouncer takes the Mount a player would claim (alep.faq-300071)", () => {
  const settled = (layout: Layout, effects: readonly Effect[], heroes: readonly string[] = ["dh1", "dh1"]): ScenarioState => {
    const { made, start } = startOf(layout, effects);
    return finish({ state: run(made, start.state, { verb: "RaiseThreat", amount: 1, who: "eachSeat" }), steps: [] }, made.ctx, claimsBy(heroes)).state;
  };
  const guardOf = (state: ScenarioState, mount: string): string | undefined => state.cards[state.cards[idOf(state, mount)]?.attachments.find((id) => state.cards[id]?.guard === true) ?? ""]?.code;

  lineSpec("300079:A:1", "in the staging area with no Mount attached it takes the next Mount as its guarded objective, and only one: the next Mount is claimed by a hero", (effects) => {
    const after = settled({ staging: [STEEDS, POUNCER, FLINTHOOF, BRIGHTMANE] }, effects);
    expect(guardOf(after, FLINTHOOF), "the first Mount is the Pommel-pouncer's guarded objective").toBe(POUNCER);
    expect(holder(after, FLINTHOOF), "no player controls it").toBeUndefined();
    expect(holder(after, BRIGHTMANE), "the second Mount is claimed by a hero").toBe("dh1");
  });

  lineSpec("300079:A:1", "an engaged Pommel-pouncer, or one that holds a Mount already, takes nothing: the Mount is claimed by a hero", (effects) => {
    const staged = settled({ staging: [STEEDS, POUNCER, FLINTHOOF] }, effects);
    expect(guardOf(staged, FLINTHOOF), "a Pommel-pouncer in the staging area takes the Mount").toBe(POUNCER);
    const engaged = settled({ staging: [STEEDS, FLINTHOOF], engaged: [POUNCER] }, effects);
    expect(holder(engaged, FLINTHOOF), "an engaged Pommel-pouncer is not in the staging area").toBe("dh1");
    const holding = settled({ staging: [STEEDS, FELAROF, BRIGHTMANE], attached: [{ code: POUNCER, to: FELAROF, guard: true }] }, effects);
    expect(guardOf(holding, BRIGHTMANE), "it has a Mount attached").toBeUndefined();
    expect(holder(holding, BRIGHTMANE)).toBe("dh1");
  });

  lineSpec("300079:A:1", "two Pommel-pouncers: the first player chooses which takes the next Mount, and the other takes the one after", (effects) => {
    const { made, start } = startOf({ staging: [STEEDS, POUNCER, POUNCER, FLINTHOOF, BRIGHTMANE] }, effects);
    const after = finish({ state: run(made, start.state, { verb: "RaiseThreat", amount: 1, who: "eachSeat" }), steps: [] }, made.ctx).state;
    const guards = [FLINTHOOF, BRIGHTMANE].map((mount) => guardOf(after, mount));
    expect(guards, "each Mount has a Pommel-pouncer as guard").toEqual([POUNCER, POUNCER]);
  });
});

describe("300071:A:2 Stolen Steeds: the progress at the end of the round (alep.faq-300071)", () => {
  const END_OF_ROUND = announce("endOfRound", undefined, { seat: null });
  const progressOf = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.progress ?? 0;
  const claims = [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh1" }, { code: FELAROF, by: "dh2" }];

  lineSpec("300071:A:2", "alep.faq-300071: the progress goes on the active location first and the leftover on the quest card", (effects) => {
    // 3 Mounts held: 3 progress. The active location needs 2 more (2 quest points): it is explored and the third point is on the quest.
    const split = playedLayout(ID, { staging: [STEEDS], active: "place", claimed: claims }, END_OF_ROUND, effects, true).run.state;
    expect(split.cards[idOf(split, "place")]?.zone, "the location took its 2 and is explored").toBe("encounterDiscard");
    expect(progressOf(split, "300091"), "the leftover is on the quest card").toBe(1);
    // A location with room for all 3 takes all of them.
    const whole = playedLayout(ID, { staging: [STEEDS], active: "300021", claimed: claims }, END_OF_ROUND, effects, true).run.state;
    expect([progressOf(whole, "300021"), progressOf(whole, "300091")], "the Wild Country (6 quest points) takes the 3").toEqual([3, 0]);
    // With no active location it all goes on the quest card.
    const bare = playedLayout(ID, { staging: [STEEDS], claimed: claims }, END_OF_ROUND, effects, true).run.state;
    expect(progressOf(bare, "300091")).toBe(3);
  });

  lineSpec("300071:A:2", "alep.faq-300071: then each player raises their threat by 1 for each Mount in play the players do not control: a guarded Mount counts, a held one does not", (effects) => {
    const after = playedLayout(ID, { seats: 2, staging: [STEEDS, FELAROF], attached: [{ code: "f3", to: FELAROF, guard: true }], claimed: [{ code: FLINTHOOF, by: "dh1" }] }, END_OF_ROUND, effects, true).run.state;
    expect([after.seats[0]?.threat, after.seats[1]?.threat], "1 Mount is guarded: each player +1; the held one costs nothing").toEqual([29, 29]);
  });
});

describe("300080:A:2 Spoiled Pasture: the Forced effect for each Mount a player loses control of (alep.faq-300071)", () => {
  lineSpec("300080:A:2", "alep.faq-300071: 2 Mounts that detach at once raise the threat of their player by 1 each, and claiming them again raises nothing", (effects) => {
    const { made, start } = startOf({ staging: [STEEDS, PASTURE], heroes: HEROES, claimed: [{ code: FLINTHOOF, by: INGOLD }, { code: BRIGHTMANE, by: INGOLD }] }, effects);
    // The first settle notes who holds each Mount; the holder then leaves play.
    const noted = run(made, start.state, { verb: "RaiseThreat", amount: 0 as never, who: "eachSeat" });
    const before = noted.seats[0]?.threat ?? 0;
    const left = inFrame(noted, made.ctx, KILL("Ingold"));
    const after = finish({ state: left, steps: [] }, made.ctx, claimsBy(["dh1", "dh2"])).state;
    expect(after.seats[0]?.threat, "2 Mounts lost: +2, and no raise for the claims").toBe(before + 2);
  });

  lineSpec("300080:A:2", "alep.faq-300071: the player who lost the Mount raises their threat, not the first player: a second player's hero leaves with a Mount and only that player's threat rises", (effects) => {
    const { made, start } = startOf({ seats: 2, staging: [STEEDS, PASTURE], heroes: [{ code: INGOLD, seat: 1 }], claimed: [{ code: FLINTHOOF, by: "dh3" }] }, effects);
    const noted = run(made, start.state, { verb: "RaiseThreat", amount: 0 as never, who: "eachSeat" });
    const left = inFrame(noted, made.ctx, KILL("dh3"));
    const after = finish({ state: left, steps: [] }, made.ctx).state;
    expect([after.seats[0]?.threat, after.seats[1]?.threat], "seat 1 lost the Mount").toEqual([28, 29]);
  });

  lineSpec("300080:A:2", "rr.player-elimination: an eliminated player loses control of no Mount a card waits for: their threat is not raised, a living player's still is", (effects) => {
    // Player 2's only hero holds a Mount and dies (the seat is eliminated); player 1's hero holds another and dies too (the seat stays).
    const { made, start } = startOf({ seats: 2, staging: [STEEDS, PASTURE], claimed: [{ code: FLINTHOOF, by: "dh3" }, { code: BRIGHTMANE, by: "dh1" }] }, effects);
    const noted = run(made, start.state, { verb: "RaiseThreat", amount: 0 as never, who: "eachSeat" });
    const left = inFrame(inFrame(noted, made.ctx, KILL("dh3")), made.ctx, KILL("dh1"));
    expect(left.seats[1]?.eliminated, "player 2 is out of the game").toBe(true);
    const after = finish({ state: left, steps: [] }, made.ctx).state;
    expect([after.seats[0]?.threat, after.seats[1]?.threat], "only the player still in the game raises their threat").toEqual([29, 28]);
  });

  lineSpec("300080:A:2", "rr.player-elimination: the loss of a Mount is announced for a seat in the game and not for an eliminated one", (effects) => {
    // Both seats held a Mount (marked by the first settle); the Mounts then lie in the staging area and seat 2 is out of the game.
    const { made, start } = startOf({ seats: 2, staging: [STEEDS, PASTURE], claimed: [{ code: FLINTHOOF, by: "dh3" }, { code: BRIGHTMANE, by: "dh1" }] }, effects);
    const noted = noteMountHolders(start.state, made.ctx);
    const loose = (state: ScenarioState, code: string): ScenarioState => updateCard(moveCard(state, idOf(state, code), { zone: "staging" }), idOf(state, code), { claimed: undefined, controller: null });
    const released = loose(loose(noted, FLINTHOOF), BRIGHTMANE);
    const announced = (state: ScenarioState) => (noteMountHolders(state, made.ctx).pendingEvents ?? []).filter((event) => event.trigger === "mountLost").map((event) => event.seat).sort();
    expect(announced(released), "both seats lost a Mount").toEqual([0, 1]);
    const out = withSeat(released, 1, { ...released.seats[1]!, eliminated: true });
    expect(announced(out), "only the seat in the game is announced").toEqual([0]);
  });
});

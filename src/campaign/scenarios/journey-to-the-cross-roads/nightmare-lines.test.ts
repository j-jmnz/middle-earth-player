// Rules: rr.shadow-effects, rr.first-player, rr.lasting-effects, rr.travel, rr.engaged, mec109.immune-to-player-card-effects (data/rules/entries.json); ledger lines 907102:A:2, 907103:A:2, 907104:A:1, 907105:A:1, 907106:A:2, 907107:A:1, 907107:A:2, 907108:A:3. What a card-spec row cannot hold
// on the Journey to the Cross-roads Nightmare deck: what a record leaves alone (a row that holds without the records is no row) and who chooses the enemy of Ware! Ware!'s Shadow. Each test title starts with the line it covers (scripts/checks/spec-coverage.test.ts).
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import { expireModifiers } from "../../../rules/core/state.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { engagedCodes, fightEnemy, statOf, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { attack, defend, flag, offers, reveal, rowProblems, stat, zone, classFlag, type Row } from "../../../../test/harness/card-spec.ts";

const ID = "journey-to-the-cross-roads";
const holds = (row: Row): void => expect(rowProblems(ID, row, EFFECTS)).toEqual([]);

describe("what the Nightmare deck's records leave alone", () => {
  it("907102:A:2 Southron Warrior makes the engaged player discard an ally they control, not one another player controls", () =>
    holds({ line: "907102:A:2", layout: { seats: 2, play: [{ code: "ally", seat: 1 }], engaged: ["907102"] }, act: { act: "announce", trigger: "engaged", code: "907102" }, expect: zone("ally", "play") }));
  it("907103:A:2 Southron Rearguard keeps its printed engagement cost with no progress on stage 1B", () =>
    holds({ line: "907103:A:2", layout: { staging: ["907103"] }, act: [], expect: stat("907103", "engagementCost", 38) }));
  it("907104:A:1 Wooded Glade blanks no attachment while it is in the staging area", () =>
    holds({ line: "907104:A:1", layout: { staging: ["907104"], attached: [{ code: "attachment", to: "dh1" }] }, act: [], expect: flag("attachment", "blankText", false) }));
  it("907105:A:1 Dense Fern-brake makes an engaged enemy no more immune than before, and no enemy is immune while it is in the staging area", () => {
    holds({ line: "907105:A:1", layout: { active: "907105", engaged: ["f3"] }, act: [], expect: flag("f3", "immuneToPlayerCards", false) });
    holds({ line: "907105:A:1", layout: { staging: ["907105", "f3"] }, act: [], expect: flag("f3", "immuneToPlayerCards", false) });
  });
  it("907106:A:2 Shadowy Thicket can be travelled to when the Harad deck holds a card", () =>
    holds({ line: "907106:A:2", layout: { phase: "Travel", staging: ["907106"], piles: { haradDeck: ["144057"] }, engaged: ["f3"], deck: ["f0"] }, act: [], expect: offers("Travel", undefined, true) }));
  it("907107:A:1 Blind Wrath gives an enemy without the trait Harad nothing, and one engaged with a player nothing either", () => {
    holds({ line: "907107:A:1", layout: { staging: ["f3"], deck: ["f0"] }, act: reveal("907107"), expect: [stat("f3", "engagementCost", 50), classFlag("f3", "cannotBeOptionallyEngaged", false)] });
    holds({ line: "907107:A:1", layout: { engaged: ["144057"], deck: ["f0"] }, act: reveal("907107"), expect: [stat("144057", "engagementCost", 40), classFlag("144057", "cannotBeOptionallyEngaged", false)] });
  });
  it("907107:A:2 Blind Wrath's Shadow leaves the attacking enemy engaged when the attack destroys no character", () =>
    holds({ line: "907107:A:2", layout: { play: ["ally"] }, act: [attack("f3", { shadow: "907107" }), defend("ally")], expect: [zone("ally", "play"), zone("f3", "engaged")] }));
});

describe("Ware! Ware!", () => {
  it("907108:A:3 the first player chooses the enemy in the staging area, and the defending player is engaged with it", () => {
    const asked: number[] = [];
    const fight = fightEnemy((layout) => tableFromLayout(ID, layout), "907108", "144057", { seats: 2, firstPlayer: 1, staging: ["f3", "144028"] } as const, {
      pick: (state) => {
        if (state.window?.kind === "choose") asked.push(state.window.seat);
        return state.window?.kind === "choose" ? (state.window.options.find((option) => option.length > 0) ?? "") : "";
      },
    });
    expect(asked).toContain(1);
    expect(asked).not.toContain(0);
    const engaged = engagedCodes(fight.run.state, 0);
    expect(["f3", "144028"].filter((code) => engaged.includes(code))).toHaveLength(1);
    expect(engagedCodes(fight.run.state, 1)).toEqual([]);
  });
});

describe("how long Blind Wrath lasts", () => {
  it("907107:A:1 lowers the engagement cost of a Harad enemy in the staging area until the end of the round, and no longer after it", () => {
    const done = playedLayout(ID, { staging: ["144057"], deck: ["f0"] }, reveal("907107"));
    const cost = (state: typeof done.run.state): number => statOf(state, done.table.cards, "144057", "engagementCost");
    expect(cost(done.run.state)).toBe(10);
    expect(cost(expireModifiers(done.run.state, ["endOfRound"]))).toBe(40);
  });
});

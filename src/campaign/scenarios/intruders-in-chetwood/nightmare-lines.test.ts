// Rules: rr.forced, rr.search, rr.reveal, rr.travel, rr.destroy, rr.then, rr.effects, faq.victory-display (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import { setCurrentQuest } from "../../../rules/families/angmar/quest.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { placeQuestProgress } from "../../../rules/quest/quest.ts";
import { announce, attack, defend, quest, rowProblems, travel, type Row } from "../../../../test/harness/card-spec.ts";
import { idOf, resolveRecords, tableFromLayout } from "../../../../test/harness/scene-kit.ts";

// The lines of the Intruders in Chetwood Nightmare deck that a card-spec row cannot show, because the row also passes without the line's records: a search that finds nothing, an effect that does not fire, and the Then part that
// does not resolve (nightmare.test.ts holds the rest). Each test reads the row against the real records, so a record that fires when it must not fails here.
const SCENARIO = "intruders-in-chetwood";
const IARION_RESCUE = "09024";
const ORC_AMBUSH = "09046";
const LOST_IN_THE_WILDERNESS = "09051";
const SHADOW_THE_WAR_PARTY = "903709";
const PROTECT_THE_BREELANDERS = "903710";

function holds(row: Row): void {
  expect(rowProblems("intruders-in-chetwood", row, EFFECTS)).toEqual([]);
}

describe("903702 Orc Abductor", () => {
  it("903702:A:1 finds nothing while it is engaged: Rescue Iârion stays in the victory display", () => {
    holds({ line: "903702:A:1", layout: { engaged: [{ code: "903702", seat: 0 }], deck: ["f0"], victory: [IARION_RESCUE] }, act: announce("endOfRound"), expect: { expect: "zone", code: IARION_RESCUE, zone: "victory" } });
  });
});

describe("903703 Soldier of Angmar", () => {
  it("903703:A:1 finds nothing when its attack destroys no ally: the hero survives and Orc Ambush stays in the victory display", () => {
    holds({ line: "903703:A:1", layout: { victory: [ORC_AMBUSH], deck: ["f0"] }, act: [attack("903703"), defend("dh1")], expect: { expect: "zone", code: ORC_AMBUSH, zone: "victory" } });
  });

  it("903703:A:1 finds nothing when its attack destroys a hero: only an ally counts", () => {
    holds({ line: "903703:A:1", layout: { victory: [ORC_AMBUSH], deck: ["f0"], play: [{ code: "dh1", seat: 0, damage: 5 }] }, act: [attack("903703"), defend("dh1")], expect: { expect: "zone", code: ORC_AMBUSH, zone: "victory" } });
  });
});

describe("903704 Northern Chetwood", () => {
  it("903704:A:1 (and it is still in play) hears nothing when the same placement explores it: Lost in the Wilderness stays in the encounter discard pile", () => {
    holds({
      line: "903704:A:1",
      layout: { phase: "Quest", active: { code: "903704", progress: 4 }, deck: ["f0", "f0"], discard: [LOST_IN_THE_WILDERNESS] },
      act: quest("success"),
      expect: [{ expect: "zone", code: "903704", zone: "encounterDiscard" }, { expect: "zone", code: LOST_IN_THE_WILDERNESS, zone: "encounterDiscard" }],
    });
  });
});

describe("903705 Greenway Path", () => {
  it("903705:A:1 finds nothing as the active location: it is not in the staging area", () => {
    holds({ line: "903705:A:1", layout: { active: "903705", victory: [SHADOW_THE_WAR_PARTY], deck: ["f0"] }, act: announce("endOfRound"), expect: { expect: "zone", code: SHADOW_THE_WAR_PARTY, zone: "victory" } });
  });
});

describe("903706 Outskirts of Archet", () => {
  it("903706:A:1 the Travel search finds nothing and is still paid: the players travel here", () => {
    holds({ line: "903706:A:1", layout: { phase: "Travel", staging: ["903706"], deck: ["f0"] }, act: travel("903706"), expect: { expect: "zone", code: "903706", zone: "activeLocation" } });
  });

  it("903706:A:2 (shadow) raises no threat when the attack destroys no character", () => {
    holds({ line: "903706:A:2", layout: {}, act: [attack("f3", { shadow: "903706" }), defend("dh1")], expect: { expect: "threat", value: 28, seat: 0 } });
  });
});

describe("903710 Protect the Bree-landers", () => {
  const side = (placeProgress: boolean) => {
    const t = tableFromLayout(SCENARIO, { phase: "Quest", staging: [{ code: PROTECT_THE_BREELANDERS, resources: 2 }] });
    const id = idOf(t.state, PROTECT_THE_BREELANDERS);
    const current = setCurrentQuest(t.state, id, t.ctx);
    const placed = placeProgress ? placeQuestProgress(current, 3, t.cards, [], () => true) : current;
    return { t, id, done: resolveRecords(syncConstants(placed, t.ctx), t.ctx, PROTECT_THE_BREELANDERS, "forced", id) };
  };

  it("903710:A:2 places no resource and raises no threat in a quest phase when progress was placed on it (the raise is the Then part: it does not resolve without the resource)", () => {
    const { id, done } = side(true);
    expect(done.state.cards[id]?.progress).toBe(3);
    expect(done.state.cards[id]?.resources).toBe(2);
    expect(done.state.seats[0]?.threat).toBe(28);
  });

  it("903710:A:2 places the resource and raises the threat by the 3 resources on it when no progress was placed", () => {
    const { id, done } = side(false);
    expect(done.state.cards[id]?.resources).toBe(3);
    expect(done.state.seats[0]?.threat).toBe(31);
  });
});

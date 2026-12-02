// Rules: ats.cair-andros-location-damage, hon.archery, rr.damage, rr.defending-player, rr.cost, rr.victory, rr.scoring, rr.shadow-effects (data/rules/entries.json).
// The lines of the Siege of Cair Andros Nightmare deck that a card-spec row cannot show (nightmare.test.ts holds the rest): 902101:A:2, 902102:A:2, 902103:A:1, 902107:A:2.
// Each test builds its moment with the scene kit. The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points and are Tactics. The Citadel 05033, The Approach 05034 and The Banks 05035 are the Battleground locations.
import { describe, expect, it } from "vitest";

import { scoreOf } from "../../../campaign/score.ts";
import { playCost } from "../../../rules/player/attach.ts";
import { archeryRecipients } from "../../../rules/combat/combat.ts";
import { legalIntents, type PlayerIntent } from "../../../rules/engine/reduce.ts";
import { fightEnemy, first, idOf, resolveRecords, send, start, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

const SCENARIO = "the-siege-of-cair-andros";
const CITADEL = "05033";
const BANKS = "05035";
const STAGE = "05073";
const SETUP = "902101";
const BLACK_ARROW = "132015";
const PIPPIN = "21004";
const WHARF = "902107";

describe("902101 The Siege of Cair Andros Nightmare", () => {
  const scored = (setup: boolean): number => {
    const made = tableFromLayout(SCENARIO, { stage: STAGE, nightmare: SETUP, victory: [BLACK_ARROW, CITADEL] }, { extra: [BLACK_ARROW] });
    const state = setup ? resolveRecords(made.state, made.ctx, SETUP, "setup", idOf(made.state, SETUP)).state : made.state;
    return scoreOf(state, made.ctx.cards).victoryPoints;
  };

  it("902101:A:2 until the end of the game the final score ignores the points of a player card in the victory display (Black Arrow, 1) and counts the encounter card (The Citadel, 3)", () => {
    expect(scored(false)).toBe(4);
    expect(scored(true)).toBe(3);
  });
});

describe("902102 Southron Mounted Archer", () => {
  const recipients = (layout: Layout): string[] => {
    const made = tableFromLayout(SCENARIO, { stage: STAGE, ...layout });
    return archeryRecipients(made.state, made.ctx.cards).map((id) => made.state.cards[id]?.code ?? id);
  };

  it("902102:A:2 lets the players assign archery damage to Battleground locations in the staging area and the active location, as well as to characters", () => {
    const found = recipients({ staging: ["902102", CITADEL, "place"], active: BANKS });
    expect(found).toEqual(expect.arrayContaining(["dh1", "dh2", CITADEL, BANKS]));
    // A location without the Battleground trait never takes it.
    expect(found).not.toContain("place");
  });

  it("902102:A:2 gives the Battleground locations nothing while the Archer is not in play", () => {
    expect(recipients({ staging: [CITADEL], active: BANKS })).not.toContain(CITADEL);
  });

  it("902102:A:2 the damage of the archery total on a Battleground location is placed on it", () => {
    const made = tableFromLayout(SCENARIO, { stage: STAGE, staging: ["902102", CITADEL], phase: "Encounter" });
    let run = start(made.state);
    for (let guard = 0; guard < 30 && run.state.window?.kind !== "archery"; guard += 1) {
      const pass = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Pass" || intent.type === "DeclineEngage");
      if (!pass) break;
      run = send(run, pass as PlayerIntent, made.ctx);
    }
    expect(run.state.window).toMatchObject({ kind: "archery", total: 5 });
    run = send(run, { type: "Distribute", assignments: [{ cardId: idOf(run.state, CITADEL), amount: 3 }, { cardId: idOf(run.state, "dh1"), amount: 2 }] }, made.ctx);
    expect(run.state.cards[idOf(run.state, CITADEL)]?.damage).toBe(3);
    expect(run.state.cards[idOf(run.state, "dh1")]?.damage).toBe(2);
  });
});

describe("902103 Orc Saboteur", () => {
  it("902103:A:1 puts the damage on the defender as usual when no Battleground location is in play", () => {
    const out = fightEnemy((layout: Layout) => tableFromLayout(SCENARIO, layout), "f0", "902103", { stage: STAGE });
    expect(out.run.state.cards[idOf(out.run.state, "dh1")]?.damage).toBe(3);
  });
});

describe("902107 Anduin Wharf", () => {
  // What the first player pays to play the ally from his hand now.
  const cost = (layout: Layout, code: string): number => {
    const made = tableFromLayout(SCENARIO, { stage: STAGE, hand: [code, "event"], phase: "Planning", ...layout }, { extra: code === PIPPIN ? [PIPPIN] : [] });
    return playCost(made.state, first(made.state, code), 0, made.ctx) ?? 0;
  };

  it("902107:A:2 while it is the active location an ally costs 1 more matching resource to play from hand: Pippin (Tactics, 2) costs 3, a stand-in ally and Pippin each 1 more than without it", () => {
    expect(cost({ active: WHARF }, PIPPIN) - cost({}, PIPPIN)).toBe(1);
    expect(cost({ active: WHARF }, "ally") - cost({}, "ally")).toBe(1);
  });

  it("902107:A:2 costs an event nothing more, and an ally nothing more while Anduin Wharf is only in the staging area", () => {
    expect(cost({ active: WHARF }, "event")).toBe(cost({}, "event"));
    expect(cost({ staging: [WHARF] }, PIPPIN)).toBe(cost({}, PIPPIN));
  });
});

// Rules: mec112.wizardry, mec112.peril, rr.printed, rr.removed-from-game, rr.replacement-effects, rr.when, rr.cannot, rr.step-7-2, rr.lasting-effects, rr.active-location, faq.additional-attacks, faq.enemy-attacks-outside-combat (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import { UNATTRIBUTED } from "../../../rules/core/cause.ts";
import { placeDamage } from "../../../rules/core/keywords.ts";
import { canAttack } from "../../../rules/combat/combat.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { play } from "../../../../test/harness/card-spec-play.ts";
import { announce, answer, attack, attackersOf, cardSpecs, classFlag, damageOn, defend, endPhase, endRound, flag, handCount, reveal, rowProblems, stat, threat, zone, type Row } from "../../../../test/harness/card-spec.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

// Card specs for The Road to Isengard Nightmare deck (9069): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards). `cardSpecs` runs each row again with the records of
// its line removed and fails a row that still passes. What a row cannot say is a test below whose title starts with the line id: Ent of Fangorn removed from the game as it leaves play (906901:A:2), the empty hand, the missing Saruman and the engaged enemy cases that hold with or without the
// records (906902:A:2, 906906:A:2, 906908:A:1).
const SCENARIO = "the-road-to-isengard";
const STAGE_2 = { stage: "143079" } as const;
const wizardry = (code: string) => announce("leftPlay", code, { explored: true });
const SARUMAN = "143047";
const ENT = "143046";
const GATES = "143054";
const held = (row: Row): string[] => rowProblems(SCENARIO, row, EFFECTS);

const ROWS: readonly Row[] = [
  { line: "906902:A:2", name: "When Revealed: a random card is discarded from the revealing player's hand and X damage, its printed cost, is assigned among their characters", layout: { ...STAGE_2, hand: ["c2"], deck: ["f0"] }, act: [reveal("906902"), answer("dh1")], expect: [zone("c2", "discard"), handCount(0), damageOn("dh1", 2)] },
  { line: "906903:A:1", name: "Forced: when it attacks, the first option discards a random card from the defending player's hand", layout: { ...STAGE_2, hand: ["filler"] }, act: [attack("906903", { undefended: true }), answer("discard")], expect: [handCount(0), damageOn("dh1", 3)] },
  { line: "906903:A:1", name: "Forced: the second option gives it +3 Attack for this attack", layout: { ...STAGE_2, hand: ["filler"] }, act: [attack("906903", { undefended: true }), answer("attack")], expect: [handCount(1), damageOn("dh1", 6)] },
  { line: "906903:A:2", name: "Shadow: if this attack destroys a character the defending player discards 1 random card", layout: { ...STAGE_2, play: ["ally"], hand: ["filler", "filler"] }, act: [attack("906902", { shadow: "906903" }), defend("ally")], expect: [zone("ally", "discard"), handCount(1)] },
  { line: "906904:A:1", name: "while it is in the staging area no player card effect readies a damaged character", layout: { ...STAGE_2, staging: ["906904"], play: [{ code: "ally", damage: 1 }] }, act: [], expect: classFlag("ally", "cannotReadyByPlayerCard") },
  { line: "906904:A:2", name: "Wizardry: each player discards a damaged character they control", layout: { ...STAGE_2, staging: ["906904"], play: [{ code: "ally", damage: 1 }] }, act: wizardry("906904"), expect: zone("ally", "discard") },
  { line: "906905:A:1", name: "while it is in the staging area each Orc enemy, staged or engaged, gets +1 Threat, +1 Attack and +1 Defense", layout: { ...STAGE_2, staging: ["906905", "906902"], engaged: ["906903"] }, act: [], expect: [stat("906902", "threat", 3), stat("906902", "attack", 4), stat("906902", "defense", 3), stat("906903", "attack", 4), stat("906903", "defense", 3)] },
  { line: "906905:A:2", name: "Wizardry: the topmost enemy of the encounter discard pile returns to the staging area", layout: { ...STAGE_2, staging: ["906905"], discard: ["f0", "f3", "place"] }, act: wizardry("906905"), expect: [zone("f3", "staging"), zone("f0", "encounterDiscard")] },
  { line: "906906:A:2", name: "When Revealed: Saruman, in the staging area, makes an immediate attack against the revealing player", layout: { ...STAGE_2, staging: [SARUMAN], deck: ["f0"] }, act: [reveal("906906"), endPhase], expect: [damageOn("dh1", 6), zone(SARUMAN, "staging")] },
  { line: "906906:A:2", name: "When Revealed: Saruman, engaged, attacks from where he is", layout: { ...STAGE_2, engaged: [SARUMAN], deck: ["f0"] }, act: [reveal("906906"), endPhase], expect: [damageOn("dh1", 6), zone(SARUMAN, "engaged")] },
  { line: "906906:A:3", name: "Shadow: the first option discards 1 random card from the defending player's hand", layout: { ...STAGE_2, hand: ["filler"] }, act: [attack("f3", { shadow: "906906", undefended: true }), answer("discard")], expect: [handCount(0), attackersOf("dh1", ["f3"])] },
  { line: "906906:A:3", name: "Shadow: the second option has the attacking enemy attack again after this one", layout: { ...STAGE_2, hand: ["filler"], deck: ["f0", "f0"] }, act: [attack("f3", { shadow: "906906", undefended: true }), answer("attack")], expect: [handCount(1), attackersOf("dh1", ["f3", "f3"])] },
  { line: "906907:A:1", name: "When Revealed: each player assigns X damage among their questing characters, X the Threat of the active location", layout: { ...STAGE_2, active: GATES, committed: ["dh1"], deck: ["f0"] }, act: reveal("906907"), expect: damageOn("dh1", 3) },
  { line: "906907:A:1", name: "When Revealed: with no active location the card gains surge", layout: { ...STAGE_2, committed: ["dh1"], deck: ["f0"] }, act: reveal("906907"), expect: zone("f0", "staging") },
  { line: "906907:A:2", name: "Shadow: the defending player assigns X damage among the characters they control, X the Threat of the active location", layout: { ...STAGE_2, active: GATES }, act: [attack("f3", { shadow: "906907", undefended: true }), answer("dh1"), answer("dh2")], expect: [damageOn("dh1", 3), damageOn("dh2", 1)] },
  { line: "906908:A:1", name: "When Revealed: with no enemy engaged with any player each player raises threat by 4", layout: { ...STAGE_2, deck: ["f0"] }, act: reveal("906908"), expect: threat(32) },
  { line: "906908:A:2", name: "Shadow: the defending character cannot ready until the end of the round", layout: STAGE_2, act: [attack("f3", { shadow: "906908" }), defend("dh1")], expect: flag("dh1", "cannotReady") },
];

cardSpecs(SCENARIO, ROWS);

describe("906901:A:2 Ent of Fangorn is removed from the game as it leaves play", () => {
  lineSpec("906901:A:2", "destroyed, it is out of the game at once: no discard pile holds it and the discarding is never heard", (effects) => {
    const made = tableFromLayout(SCENARIO, { nightmare: "906901", play: [ENT], deck: ["f0"] }, { effects });
    const id = idOf(made.state, ENT);
    const steps: never[] = [];
    const done = settle({ ...placeDamage({ ...made.state, window: null }, id, 99, made.ctx.cards, steps, "framework", UNATTRIBUTED), window: null }, made.ctx, steps);
    expect(done.cards[id]?.zone).toBe("removed");
    expect([...done.encounterDiscard, ...done.seats.flatMap((seat) => seat.discard)]).not.toContain(id);
    expect(done.pendingEvents ?? []).toEqual([]);
  });
});

describe("906902 to 906908 where the card does nothing more", () => {
  it("906902:A:2 an empty hand discards nothing and deals no damage", () => {
    expect(held({ line: "906902:A:2", layout: { ...STAGE_2, deck: ["f0"] }, act: reveal("906902"), expect: [handCount(0), damageOn("dh1", 0), damageOn("dh2", 0)] })).toEqual([]);
  });

  it("906906:A:2 with no Saruman in play nobody attacks", () => {
    expect(held({ line: "906906:A:2", layout: { ...STAGE_2, deck: ["f0"] }, act: [reveal("906906"), endPhase], expect: [damageOn("dh1", 0), attackersOf("dh1", [])] })).toEqual([]);
  });

  it("906908:A:1 with an enemy engaged threat stays, and no character is declared as an attacker until the end of the round", () => {
    const row: Row = { line: "906908:A:1", layout: { ...STAGE_2, engaged: ["f3"], deck: ["f0"] }, act: reveal("906908"), expect: threat(28) };
    expect(held(row)).toEqual([]);
    const can = (layout: Layout, revealed = true) => {
      const done = play(SCENARIO, { line: "906908:A:1", layout, act: revealed ? reveal("906908") : [], expect: [] }, EFFECTS, false);
      return canAttack(done.run.state, 0, idOf(done.run.state, "dh1"), idOf(done.run.state, "f3"), done.table.cards);
    };
    expect(can({ ...STAGE_2, engaged: ["f3"], deck: ["f0"] })).toBe(false);
    expect(can({ ...STAGE_2, engaged: ["f3"], deck: ["f0"] }, false)).toBe(true);
  });
});

describe("906908:A:2 lasts to the end of the round", () => {
  it("906908:A:2 the defending character can ready again once the round ends: the bar lasts until the end of the round", () => {
    const row: Row = { line: "906908:A:2", layout: STAGE_2, act: [attack("f3", { shadow: "906908" }), defend("dh1"), endRound], expect: flag("dh1", "cannotReady", false) };
    expect(held(row)).toEqual([]);
  });
});

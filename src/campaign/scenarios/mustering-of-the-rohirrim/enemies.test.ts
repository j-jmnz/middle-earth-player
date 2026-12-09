// Rules: rr.constant-ability, rr.keywords, rr.doomed-x, rr.step-6-4-3, rr.defending-player (data/rules/entries.json); ledger lines 305170:A:1, 305173:A:1, 305178:A:2, 305156:A:3, 305164:A:2
import { expect } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { finish, idOf, legalIntents, opened, revealFromTop, send, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { attackNowFromStaging } from "../../../rules/families/south/watcher.ts";
import { gainedDoomed } from "../../../rules/families/deck/gains-doomed.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";

// Three enemy lines whose moments a row cannot show: a Doomed gained by the cards of one player only, an Attack that follows the defending player's exhausted heroes while the enemy attacks, and a Strike that is a Condition on an enemy.
const table = (layout: Layout, effects: Parameters<typeof tableFromLayout>[2]) => {
  const made = tableFromLayout("mustering-of-the-rohirrim", { stage: "305181", ...layout } as Layout, effects);
  return { ...made, state: syncConstants(made.state, made.ctx) };
};

lineSpec("305170:A:1", "Aldburg Provocateur gives Doomed 1 to the cards of the engaged player only, and to no card while it is in the staging area", (effects) => {
  const hand = ["event", { code: "event", seat: 1 }] as const;
  const engaged = table({ seats: 2, hand, engaged: [{ code: "305170", seat: 0 }] }, { effects });
  const doomed = (made: typeof engaged, seat: number): number => gainedDoomed(made.state, made.state.seats[seat]!.hand[0]!, seat, made.ctx);
  expect(doomed(engaged, 0)).toBe(1);
  expect(doomed(engaged, 1)).toBe(0);
  const staged = table({ seats: 2, hand, staging: ["305170"] }, { effects });
  expect(doomed(staged, 0)).toBe(0);
});

lineSpec("305173:A:1", "Spiteful Hunter gets +1 Attack for each exhausted hero of the player it attacks, and nothing outside an attack", (effects) => {
  const made = table({ seats: 2, engaged: [{ code: "305173", seat: 0 }], exhaustedCards: ["dh1", "dh3"] }, { effects });
  const hunter = idOf(made.state, "305173");
  // Outside an attack there is no defending player: the printed Attack 1 stays.
  expect(modifiedStat(made.state, made.state.cards[hunter]!, "attack", made.ctx.cards)).toBe(1);
  // Attacking seat 0, whose hero dh1 is exhausted (dh3 belongs to the other seat): Attack 2.
  const attacking = syncConstants({ ...made.state, pendingAttack: { enemyId: hunter, seat: 0 } } as never as typeof made.state, made.ctx);
  expect(modifiedStat(attacking, attacking.cards[hunter]!, "attack", made.ctx.cards)).toBe(2);
  const other = syncConstants({ ...made.state, pendingAttack: { enemyId: hunter, seat: 1 } } as never as typeof made.state, made.ctx);
  expect(modifiedStat(other, other.cards[hunter]!, "attack", made.ctx.cards)).toBe(2);
});

lineSpec("305156:A:3", "The Far Bank: the optional engagement of step 5.2 opens the immediate attack and the engaged player may defend it, while an engagement check does not", (effects) => {
  // The enemy costs 5 more to engage with The Far Bank in play, so the player engages it by choice at step 5.2 (the engagement check of 5.3 would not reach it).
  const made = table({ phase: "Encounter", staging: ["305156", "f3"] }, { effects });
  const enemy = idOf(made.state, "f3");
  const after = send(opened(made, made.state), { type: "Engage", enemyId: enemy }, made.ctx).state;
  expect(after.cards[enemy]?.zone).toBe("engaged");
  // The attack is made at once, in the Encounter phase, not in the Combat phase that follows it.
  expect(after.window?.kind).toBe("defense");
  expect(after.phase).toBe("Encounter");
  // The same enemy engaged by the engagement check of the Encounter phase (no player chose it) makes no immediate attack.
  const checked = table({ phase: "Encounter", staging: ["305156"], engaged: ["f3"] }, { effects });
  expect(checked.state.window?.kind).not.toBe("defense");
});

lineSpec("305164:A:2", "Irensaga bars playing allies only while it is the active location: in the staging area the players play them", (effects) => {
  const playable = (made: ReturnType<typeof table>) => legalIntents(made.state, made.ctx).some((intent) => intent.type === "PlayCard");
  const hand = { phase: "Planning" as const, hand: ["ally"], heroResources: 3 };
  expect(playable(table({ ...hand, staging: ["305164"] }, { effects }))).toBe(true);
  expect(playable(table({ ...hand, active: "305164" }, { effects }))).toBe(false);
});

lineSpec("305177:A:4", "Plains of Strife's shadow: a Rohan attacker makes the additional attack from the staging area too, and an attacker that is no Rohan enemy does not", (effects) => {
  // The attack is made from the staging area (an effect's immediate attack), dealt Plains of Strife as its shadow card; the attacker takes the hero's 6 hit points in two attacks of 5.
  const afterStrike = (attacker: string) => {
    const made = table({ staging: [attacker, "305168"], deck: ["305177"] }, { effects });
    const began = attackNowFromStaging({ ...made.state, window: null, mode: "stopped" }, idOf(made.state, attacker), 0, made.ctx, [], { shadow: true });
    expect(began.window?.kind).toBe("defense");
    const struck = send(opened(made, began), { type: "Undefended", heroId: idOf(began, "dh1") }, made.ctx).state;
    // Felberen's and Curuwyn's own Forced asks for a token first: the token is placed.
    return struck.window?.kind === "choose" ? send(opened(made, struck), { type: "Choose", optionId: "token" }, made.ctx).state : struck;
  };
  const rohan = afterStrike("305162");
  expect(rohan.window?.kind).toBe("defense");
  expect(rohan.pendingAttack?.enemyId).toBe(idOf(rohan, "305162"));
  expect(rohan.cards[idOf(rohan, "dh1")]?.damage).toBe(5);
  expect(afterStrike("305161").window?.kind).not.toBe("defense");
});

lineSpec("305178:A:3", "Cutthroat's Strike attaches to the lowest-cost enemy in play without a copy, in the staging area as well as engaged", (effects) => {
  const host = (layout: Layout): string | undefined => {
    const made = table({ ...layout, deck: ["305178"] }, { effects });
    const revealed = revealFromTop(made.state, made.ctx, "305178", []);
    const settled = finish({ state: revealed.state, steps: [] }, made.ctx).state;
    return settled.cards[revealed.id]?.host != null ? settled.cards[settled.cards[revealed.id]!.host!]?.code : undefined;
  };
  // The only enemy in play is in the staging area.
  expect(host({ staging: ["f3"] })).toBe("f3");
  // Curuwyn (engagement cost 20) already holds a copy: the next lowest enemy takes this one, though it is only staged.
  expect(host({ staging: ["f3"], engaged: ["305161"], attached: [{ code: "305178", encounter: true, to: "305161" }] })).toBe("f3");
});

lineSpec("305163:A:2", "Smeohbrand's additional attack: the player he is engaged with is asked for the token, also when the attack he just made was against another player", (effects) => {
  const made = table({ seats: 2, staging: ["305168"], engaged: [{ code: "305163", seat: 0 }] }, { effects });
  const began = attackNowFromStaging({ ...made.state, window: null, mode: "stopped" }, idOf(made.state, "305163"), 1, made.ctx, [], { shadow: false, engaged: true });
  expect(began.pendingAttack?.seat).toBe(1);
  const asked = send(opened(made, began), { type: "Undefended", heroId: idOf(began, "dh3") }, made.ctx).state;
  // Seat 1 was the defending player; the engaged player, seat 0, chooses between the additional attack and the token.
  expect(asked.window).toMatchObject({ kind: "choose", seat: 0, options: ["attack", "token"] });
});

lineSpec("305178:A:2", "Cutthroat's Strike on an enemy in the staging area: the enemy's immediate attack gets +5 Attack and the card is discarded", (effects) => {
  const made = table({ staging: [{ code: "f3" }, "305168"], attached: [{ code: "305178", encounter: true, to: "f3" }] }, { effects });
  const began = attackNowFromStaging({ ...made.state, window: null, mode: "stopped" }, idOf(made.state, "f3"), 0, made.ctx, [], { shadow: false });
  // The Forced of the card resolves as the attack begins; the defender is asked afterwards.
  const asked = settle({ ...began, mode: "stopped" }, made.ctx, []);
  const struck = send(opened(made, asked), { type: "Undefended", heroId: idOf(asked, "dh1") }, made.ctx).state;
  // Attack 1 and 5 more make 6 damage, which destroys the 6-hit-point stand-in hero.
  expect(struck.cards[idOf(struck, "dh1")]?.zone).toBe("discard");
  expect(struck.cards[idOf(struck, "305178")]?.zone).toBe("encounterDiscard");
});

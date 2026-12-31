// Rules: rr.step-6-4b, rr.lasting-effects (data/rules/entries.json); ledger lines 01034:A:1, 145004:A:1, 141017:A:3, 01081:A:2.
// A player card that stops an enemy from attacking does not end an attack that has started (ALeP FAQ items 2.08, 3.066 and 3.080; user
// decision, 2026-12-31; docs/brief.md, Keywords implemented once). Mr. Underhill alone ends one.
import { beforeAll, describe, expect, it } from "vitest";

import { attackBarred } from "../../rules/interpret/constants.ts";
import { withMode } from "../../rules/core/state.ts";
import { settle } from "../../rules/engine/machine.ts";
import { immediateAttack } from "../../rules/interpret/effect-frames.ts";
import { targetCandidates } from "../../rules/interpret/effect-verbs.ts";
import { legalIntents, type PlayerIntent } from "../../rules/engine/reduce.ts";
import { CHEAP, payFor, starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { begin, buildTable, FRODO, idsOf, send, type Run, type Scene, type Table } from "../../../test/harness/scene.ts";
import { idOf, tableFromLayout } from "../../../test/harness/scene-kit.ts";

const FEINT = "01034";
const UNDERHILL = "141017";
const GRIMBOLD = "145004";
const SAM = "141002";
const MERRY = "141003";

let base: Awaited<ReturnType<typeof starterBase>>;

beforeAll(async () => {
  const starter = await starterBase();
  base = { ...starter, cards: new Map([...starter.cards, ...(await loadPrinted([UNDERHILL, GRIMBOLD]))]) };
});

/** The combat phase up to the action window of step 6.4b: the enemy has been chosen and its attack has started. */
function started(scene: Scene): { tab: Table; run: Run; enemy: string; hero: string } {
  const tab = buildTable(base, { ring: "none", start: "planning", ...scene });
  const funded = { ...tab.state, cards: Object.fromEntries(Object.entries(tab.state.cards).map(([id, card]) => [id, card.zone === "heroes" ? { ...card, resources: 6 } : card])) };
  let run = begin(settle({ ...withMode(funded, "combatStart"), window: null }, tab.ctx, []));
  if (run.state.pendingAttack == null) run = send(run, { type: "Pass" }, tab.ctx);
  expect(run.state.pendingAttack).toMatchObject({ awaiting: "defense" });
  return { tab, run, enemy: run.state.pendingAttack?.enemyId ?? "", hero: idsOf(tab, SAM) };
}

const feint = (tab: Table, run: Run): Run => send(run, { type: "PlayCard", cardId: idsOf(tab, FEINT), payments: payFor(run.state, tab.ctx, idsOf(tab, FEINT)) }, tab.ctx);

/** The attack to its end, left undefended, every later window passed. */
function finish(tab: Table, from: Run, hero: string): Run {
  let run = from;
  for (let guard = 0; guard < 20 && run.state.pendingAttack != null; guard += 1) {
    const undefended = legalIntents(run.state, tab.ctx).some((intent) => intent.type === "Undefended");
    run = send(run, (undefended ? { type: "Undefended", heroId: hero } : { type: "Pass" }) as PlayerIntent, tab.ctx);
  }
  return run;
}

const SCENE: Scene = { heroes: [{ code: MERRY, seat: 0 }, { code: SAM, seat: 0 }], engaged: [{ code: CHEAP, seat: 0 }], hand: [{ code: FEINT, seat: 0 }] };

describe("01034:A:1 Feint once the attack has started", () => {
  it("01034:A:1 played after the attacker is chosen does not end the attack (FAQ 2.08)", () => {
    const { tab, run, enemy, hero } = started(SCENE);
    const played = feint(tab, run);
    expect(attackBarred(played.state, enemy, 0)).toBe(true);
    expect(played.state.pendingAttack?.defense?.canceled).toBeUndefined();
    // The event is discarded as soon as it is played (FAQ 3.080).
    expect(played.state.cards[idsOf(tab, FEINT)]?.zone).toBe("discard");
    const done = finish(tab, played, hero);
    expect(done.state.cards[hero]?.damage).toBeGreaterThan(0);
  });

  it("01034:A:1 played after the defender or after the shadow card leaves the attack as it was", () => {
    for (const passes of [0, 1]) {
      const { tab, run, hero } = started(SCENE);
      let at = send(send(run, { type: "Pass" }, tab.ctx), { type: "Undefended", heroId: hero }, tab.ctx);
      for (let index = 0; index < passes; index += 1) at = send(at, { type: "Pass" }, tab.ctx);
      expect(at.state.pendingAttack, String(passes)).not.toBeNull();
      const done = finish(tab, feint(tab, at), hero);
      expect(done.state.cards[hero]?.damage, String(passes)).toBeGreaterThan(0);
    }
  });

  it("01034:A:1 played once the damage is dealt changes nothing of that attack", () => {
    const { tab, run, hero } = started(SCENE);
    let at = send(send(run, { type: "Pass" }, tab.ctx), { type: "Undefended", heroId: hero }, tab.ctx);
    at = send(send(at, { type: "Pass" }, tab.ctx), { type: "Pass" }, tab.ctx);
    expect(at.state.pendingAttack).toMatchObject({ damaged: true, awaiting: "end" });
    const damage = at.state.cards[hero]?.damage;
    expect(damage).toBeGreaterThan(0);
    const done = finish(tab, feint(tab, at), hero);
    expect(done.state.cards[hero]?.damage).toBe(damage);
  });

  it("01034:A:1 still stops an additional attack of that enemy this phase, which is dealt no shadow card", () => {
    const { tab, run, enemy, hero } = started({ ...SCENE, deck: [CHEAP, CHEAP, CHEAP] });
    const again = (from: Run) => immediateAttack({ ...from.state, window: null }, enemy, 0, tab.ctx, []);
    const done = finish(tab, feint(tab, run), hero);
    expect(done.state.encounterDeck.length).toBeGreaterThan(0);
    const barred = again(done);
    expect(barred.pendingAttack).toBeNull();
    expect(barred.encounterDeck).toEqual(done.state.encounterDeck);
    expect(barred.cards[enemy]).toEqual(done.state.cards[enemy]);
    // Without Feint the same effect starts an attack.
    const plain = finish(tab, run, hero);
    expect(again(plain).pendingAttack?.enemyId).toBe(enemy);
  });
});

describe("145004:A:1 Grimbold once the attack has started", () => {
  it("145004:A:1 does not end the attack (FAQ 2.08)", () => {
    const { tab, run, enemy, hero } = started({ heroes: [{ code: MERRY, seat: 0 }, { code: SAM, seat: 0 }], allies: [{ code: GRIMBOLD, seat: 0 }], engaged: [{ code: CHEAP, seat: 0 }] });
    const used = send(run, { type: "Trigger", cardId: idsOf(tab, GRIMBOLD), effectId: "145004:action:1" }, tab.ctx);
    expect(attackBarred(used.state, enemy, 0)).toBe(true);
    expect(finish(tab, used, hero).state.cards[hero]?.damage).toBeGreaterThan(0);
  });
});

describe("141017:A:3 Mr. Underhill once the attack has started", () => {
  it("141017:A:3 ends the attack, and no damage is dealt (user decision, 2026-12-31)", () => {
    const { tab, run, enemy, hero } = started({ heroes: [{ code: FRODO, seat: 0 }, { code: SAM, seat: 0 }], attached: [{ code: UNDERHILL, host: FRODO }], engaged: [{ code: CHEAP, seat: 0 }] });
    const used = send(run, { type: "Trigger", cardId: idsOf(tab, UNDERHILL), effectId: "141017:action:1" }, tab.ctx);
    expect(attackBarred(used.state, enemy, 0)).toBe(true);
    const done = finish(tab, used, hero);
    expect(done.state.cards[hero]?.damage).toBe(0);
  });
});

// FAQ 3.066: a Wolf Rider that attacks as a shadow card is neither engaged nor in the staging area, so Feint cannot choose it.
describe("01081:A:2 Feint on a Wolf Rider that attacks as a shadow card", () => {
  it("01081:A:2 cannot choose it before its attack or while it attacks (FAQ 3.066)", () => {
    const WOLF_RIDER = "01081";
    const made = tableFromLayout("journey-along-the-anduin", { phase: "Encounter", engaged: ["f0"], hand: [FEINT], heroResources: 3, deck: [WOLF_RIDER, "f0", "f0", "f0"] }, { extra: [FEINT, WOLF_RIDER] });
    const tab: Table = { state: made.state, ctx: made.ctx, ids: {} };
    const candidates = (from: Run) => targetCandidates(from.state, { verb: "BarAttack", scope: "any" }, 0, made.ctx);
    let run = send(begin(made.state), { type: "DeclineEngage" }, made.ctx);
    for (let guard = 0; guard < 20 && run.state.pendingAttack?.shadowAttack !== true; guard += 1) {
      expect(candidates(run)).not.toContain(idOf(run.state, WOLF_RIDER));
      const defender = legalIntents(run.state, made.ctx).some((intent) => intent.type === "Undefended");
      run = send(run, (defender ? { type: "Undefended", heroId: made.hero } : { type: "Pass" }) as PlayerIntent, made.ctx);
    }
    const rider = idOf(run.state, WOLF_RIDER);
    expect(run.state.pendingAttack).toMatchObject({ enemyId: rider, shadowAttack: true });
    expect(candidates(run)).toEqual((run.state.seats[0]?.engaged ?? []).filter((id) => id !== rider));
    // The other enemy is the one choice, so nobody is asked.
    run = send(run, { type: "PlayCard", cardId: idOf(run.state, FEINT), payments: [{ heroId: made.hero, amount: 1 }] }, made.ctx);
    expect(attackBarred(run.state, rider, 0)).toBe(false);
    const before = run.state.cards[made.hero]?.damage ?? 0;
    expect(finish(tab, run, made.hero).state.cards[made.hero]?.damage).toBeGreaterThan(before);
  });
});

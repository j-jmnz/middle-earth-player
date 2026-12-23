// Rules: rr.damage, rr.restricted, rr.first-player, alep.vast (data/rules/entries.json); ledger lines of The Horse Lord's Ire (data/printed/oaths-of-the-rohirrim.json).
// The shared changes The Horse Lord's Ire made to the engine move no official card: each new flag or field is read only when a record sets it, and no record of an official card does. A record that sets one is a card of the A Long-extended
// Party (data/cards/CoE.json); the behaviour with the flag absent is what the official cards get.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import type { Condition, Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { idOf, opened, run, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { updateCard, type ScenarioState } from "../../core/state.ts";
import { holds } from "../../interpret/conditions.ts";
import { matchesPick } from "../../interpret/pick.ts";
import { discardUntil } from "../encounter/moves.ts";
import { attackersShort } from "./attackers.ts";
import { notMounts } from "./mount-held.ts";
import { eorlPick } from "./pick.ts";

// The Long-extended Party cycle and the Oaths of the Rohirrim scenario that follows it (Fire on the Eastemnet and Mustering of the Rohirrim read the first-player `is`), its standalone The Hobbit (THo: Leaving the Path counts a number for each player) and The Brandywine Pursuit (TBP: Agile Assailant needs 3 attackers).
const COE = new Set(["CoE", "FotE", "MotR", "THo", "TBP"].flatMap((file) => (JSON.parse(readFileSync(path.join(process.cwd(), "data", "cards", `${file}.json`), "utf8")) as { code: string }[]).map((card) => card.code)));
const table = (layout: Parameters<typeof tableFromLayout>[1] = {}) => tableFromLayout("the-horse-lords-ire", { stage: "300091", phase: "Encounter", ...layout }, { extra: ["300031", "300021"] });

// Every object of a record, to the leaves.
function objects(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap(objects);
  if (value == null || typeof value !== "object") return [];
  return [value as Record<string, unknown>, ...Object.values(value).flatMap(objects)];
}
const READS: readonly { name: string; reads: (node: Record<string, unknown>) => boolean }[] = [
  { name: "DiscardUntil `vast`", reads: (node) => node.verb === "DiscardUntil" && node.vast != null },
  { name: "EngageSeatWithMost `controlled`", reads: (node) => node.verb === "EngageSeatWithMost" && node.controlled != null },
  { name: "the pick field `vast`", reads: (node) => node.vast != null && node.verb !== "DiscardUntil" },
  { name: "the pick field `restrictedRoom`", reads: (node) => node.restrictedRoom != null },
  { name: "the count condition `perPlayer`", reads: (node) => node.kind === "count" && node.perPlayer != null },
  { name: "the firstPlayer condition `is`", reads: (node) => node.kind === "firstPlayer" && node.is != null },
  { name: "the flag needsAttackers", reads: (node) => node.stat === "needsAttackers" },
  { name: "the flag claimsMounts", reads: (node) => node.stat === "claimsMounts" },
  { name: "the trigger mountLost", reads: (node) => node.trigger === "mountLost" },
];

describe("what only the cards of A Long-extended Party read", () => {
  it.each(READS)("$name is set by no record of an official card", ({ name, reads }) => {
    const official = EFFECTS.filter((effect: Effect) => !COE.has(effect.cardCode)).filter((effect) => objects(effect).some(reads));
    expect(official.map((effect) => effect.id)).toEqual([]);
    // The pick field `restrictedRoom` is read by the engine's own claim (eorl/mount-claim.ts), no record sets it.
    if (name !== "the pick field `restrictedRoom`") expect(EFFECTS.some((effect: Effect) => COE.has(effect.cardCode) && objects(effect).some(reads)), "the cards of the cycle do read it").toBe(true);
  });
});

describe("the engine reads the new fields only when they are set", () => {
  it("DiscardUntil stops at the first card of the type with no `vast`, and at the first vast location with it", () => {
    const made = table({ deck: ["f0", "300031", "300021", "f3"] });
    const plain = discardUntil(opened(made).state, "location", made.ctx);
    expect(plain.cards[idOf(plain, "300031")]?.zone, "any location").not.toBe("encounterDeck");
    expect(plain.cards[idOf(plain, "300021")]?.zone, "the vast one is left in the deck").toBe("encounterDeck");
    const vast = discardUntil(opened(made).state, "location", made.ctx, undefined, false, true);
    expect(vast.cards[idOf(vast, "300021")]?.zone, "the vast location is the one it stops at").not.toBe("encounterDeck");
  });

  it("EngageSeatWithMost counts the enemies engaged with each player with no `controlled`, and the cards a seat controls with it", () => {
    const layout = { seats: 2, engaged: [{ code: "f3", seat: 1 }], claimed: [{ code: "300072", by: "dh1" }], staging: ["f0"] } as const;
    const engagedOf = (pick: Parameters<typeof matchesPick>[2], controlled: boolean): number | null => {
      const made = table(layout);
      const start = opened(made).state;
      const source = idOf(start, "f0");
      const after = run(made, start, { verb: "EngageSeatWithMost", pick, ...(controlled ? { controlled: true as const } : {}) } as never, { sourceId: source });
      return after.cards[source]?.controller ?? null;
    };
    expect(engagedOf({ type: "enemy", control: "any" }, false), "the player engaged with the most enemies").toBe(1);
    expect(engagedOf({ type: "objective", control: "you", controlled: true, trait: "Mount" }, true), "the player that controls the Mount").toBe(0);
  });

  it("attackersShort is false for a card with no `needsAttackers`, for damage that is not combat damage, and with no modifier at all", () => {
    const made = table({ engaged: ["f3"], heroes: [{ code: "300001", seat: 0 }] });
    const state = opened(made).state;
    const enemy = idOf(state, "f3");
    const striking: ScenarioState = { ...state, pendingStrike: { enemyId: enemy, attackerIds: [] } as never };
    expect(attackersShort(striking, enemy, "combat"), "no flag on the card").toBe(false);
    const flagged = { ...striking, modifiers: [{ instanceId: enemy, sourceId: enemy, stat: "needsAttackers" as const, amount: 3, until: "whileSourceInPlay" as const }] };
    expect(attackersShort(flagged, enemy, "combat"), "flag and no attackers").toBe(true);
    expect(attackersShort(flagged, enemy, "effect"), "damage from a card").toBe(false);
  });

  it("the pick fields `vast` and `restrictedRoom` leave a pick that names neither as it was", () => {
    const made = table({ staging: ["300031", "300021"] });
    const state = opened(made).state;
    const at = { seat: 0, sourceId: null };
    for (const code of ["300031", "300021", "dh1"]) {
      const id = code === "dh1" ? idOf(state, "dh1") : idOf(state, code);
      expect(eorlPick(state, id, { type: "card", control: "any" }, made.ctx), code).toBe(true);
    }
    expect(matchesPick(state, idOf(state, "300031"), { type: "location", control: "any" }, at, made.ctx), "no vast filter").toBe(true);
    expect(matchesPick(state, idOf(state, "300031"), { type: "location", control: "any", vast: true }, at, made.ctx), "vast filter leaves a plain location").toBe(false);
  });

  it("the count condition scales by the players only with `perPlayer`, and the firstPlayer condition keeps its meaning with no `is`", () => {
    const made = table({ seats: 2, engaged: ["f3"] });
    const state = opened(made).state;
    const scope = { actor: 0, sourceId: null, returned: 0 };
    const count = (extra: object): Condition => ({ kind: "count", pick: { type: "enemy", control: "any" }, min: 1, ...extra }) as Condition;
    expect(holds(state, count({}), scope, made.ctx), "1 enemy, at least 1").toBe(true);
    expect(holds(state, count({ perPlayer: true }), scope, made.ctx), "1 enemy, at least 1 for each of 2 players").toBe(false);
    expect(holds(state, { kind: "firstPlayer" }, scope, made.ctx), "the first player").toBe(true);
    expect(holds(state, { kind: "firstPlayer" }, { ...scope, actor: 1 }, made.ctx), "the second player").toBe(false);
    expect(holds(state, { kind: "firstPlayer", is: false }, { ...scope, actor: 1 }, made.ctx), "is false: not the first player").toBe(true);
  });

  it("a Restricted attachment that is a Mount is left out of the discard only while Stolen Steeds is in play, and never when all are Mounts", () => {
    const withSteeds = table({ staging: ["300071"], claimed: [{ code: "300072", by: "dh1" }], attached: [{ code: "attachment", to: "dh1" }] });
    const state = opened(withSteeds).state;
    const mount = idOf(state, "300072");
    const other = idOf(state, "attachment");
    const steeds = run(withSteeds, state, { verb: "RaiseThreat", amount: 0 as never, who: "eachSeat" });
    expect(notMounts(steeds, [mount, other], withSteeds.ctx), "Stolen Steeds in play").toEqual([other]);
    expect(notMounts(steeds, [mount], withSteeds.ctx), "all Mounts").toEqual([mount]);
    const without = updateCard(state, idOf(state, "300071"), { zone: "encounterDiscard" } as never);
    expect(notMounts({ ...without, modifiers: [] }, [mount, other], withSteeds.ctx), "no Stolen Steeds: the choice is as it was").toEqual([mount, other]);
  });
});

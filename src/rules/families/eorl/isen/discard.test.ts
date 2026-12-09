// Rules: rr.effects, rr.first-player, rr.damage (data/rules/entries.json); ledger lines 306203:A:1, 306204:A:1, 306205:A:1 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Locations and treacheries).
import { expect, it } from "vitest";

import { syncConstants } from "../../../interpret/constants.ts";
import { resolveRecords, tableFromLayout } from "../../../../../test/harness/scene-kit.ts";
import type { Layout } from "../../../../../test/harness/scene-kit.ts";

const table = (layout: Layout, extra: readonly string[] = []) => {
  const t = tableFromLayout("blood-in-the-isen", { seats: 1, ...layout } as Layout, { extra });
  return { ...t, state: syncConstants(t.state, t.ctx) };
};
const reveal = (t: ReturnType<typeof table>, code: string, pick: (options: readonly string[]) => string = (options) => options[0] ?? "") => {
  const seen: (readonly string[])[] = [];
  const out = resolveRecords(t.state, t.ctx, code, "whenRevealed", undefined, (state) => {
    const options = state.window?.kind === "choose" ? state.window.options : [];
    seen.push(options);
    return pick(options);
  });
  return { state: out.state, seen };
};
const zones = (state: ReturnType<typeof table>["state"], code: string) => Object.values(state.cards).filter((card) => card.code === code).map((card) => card.zone);

it("DiscardKinds: the first player chooses 3 different kinds they can discard, and the cards go together", () => {
  const t = table({ play: ["ally", "attachment"], hand: ["event"], heroResources: 2 });
  const out = reveal(t, "306203", (options) => (options.includes("ally") ? "ally" : options.includes("card from hand") ? "card from hand" : (options[0] ?? "")));
  expect(out.seen[0], "kinds the player can do are offered").toEqual(expect.arrayContaining(["resource", "ally", "card from hand"]));
  expect(out.seen[0], "no kind that cannot be done is offered").not.toContain("player side quest");
  expect(zones(out.state, "ally")).not.toContain("play");
  expect(zones(out.state, "event")).not.toContain("hand");
});

it("DiscardKinds: a player who can do fewer kinds discards what they can, and a last kind is not asked", () => {
  const t = table({ play: ["ally"] });
  const out = reveal(t, "306203");
  expect(out.seen.length, "one kind only: nothing to choose").toBe(0);
  expect(zones(out.state, "ally")).not.toContain("play");
});

it("DiscardAnyCharacters: the player may discard characters one at a time and stop", () => {
  const t = table({ play: ["ally", "ally"] });
  let discards = 0;
  const discardOne = reveal(t, "306204", (options) => {
    if (options.includes("discard") && discards === 0) {
      discards += 1;
      return "discard";
    }
    return options.includes("stop") ? "stop" : (options[0] ?? "");
  });
  expect(discardOne.seen[0]).toEqual(expect.arrayContaining(["stop", "discard"]));
  const alive = (state: typeof t.state) => Object.values(state.cards).filter((card) => card.zone === "heroes" || card.zone === "play").length;
  expect(alive(discardOne.state), "one discarded, then stopped").toBe(alive(t.state) - 1);
  const stopped = reveal(t, "306204", (options) => (options.includes("stop") ? "stop" : (options[0] ?? "")));
  expect(zones(stopped.state, "ally").filter((zone) => zone === "play").length, "stopping keeps both").toBe(2);
});

it("Heavy Losses: a player with no damaged character deals 1 damage to 3 different characters", () => {
  const t = table({ play: ["ally", "ally"] });
  const out = reveal(t, "306204", (options) => (options.includes("stop") ? "stop" : (options[0] ?? "")));
  const damaged = Object.values(out.state.cards).filter((card) => card.damage === 1 && (card.zone === "heroes" || card.zone === "play"));
  expect(damaged.length).toBe(3);
});

it("Heavy Losses: a player with a damaged character raises their threat by 1 for each and takes no damage", () => {
  const t = table({ heroes: [{ code: "dh1", damage: 1 }], play: [] });
  const before = t.state.seats[0]?.threat;
  const out = reveal(t, "306204", (options) => (options.includes("stop") ? "stop" : (options[0] ?? "")));
  expect(out.state.seats[0]?.threat).toBe((before ?? 0) + 1);
});

it("DamageEachRaiseByTrait: each hero with a resource takes 1 damage, and each Noble one of them raises the threat by 1", () => {
  const t = table({ heroes: [{ code: "06081", resources: 1 }], heroResources: 0 }, ["06081"]);
  const before = t.state.seats[0]?.threat ?? 0;
  const out = reveal(t, "306205");
  const faramir = Object.values(out.state.cards).find((card) => card.code === "06081");
  expect(faramir?.damage).toBe(1);
  expect(out.state.seats[0]?.threat).toBe(before + 1);
  const plain = table({ heroes: [], heroResources: 1 });
  const other = reveal(plain, "306205");
  expect(other.state.seats[0]?.threat, "no Noble hero, no threat").toBe(plain.state.seats[0]?.threat);
});

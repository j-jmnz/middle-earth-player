// Rules: rr.effects, rr.in-play-and-out-of-play (data/rules/entries.json); ledger line 903601:A:2.
// "Locations with time counters on them cannot be discarded from play by player card effect": the flag `cannotBeDiscardedByPlayer` stops a discard whose source is a player card.
import { describe, expect, it } from "vitest";

import { idOf, run, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";

const table = (layout: Layout) => tableFromLayout("the-antlered-crown", layout);
const HIGHLANDS = "903606";
const DISCARD = { verb: "Discard", target: { kind: "activeLocation" } } as const;

const zoneAfter = (layout: Layout, source: string): string | undefined => {
  const t = table(layout);
  const done = run(t, t.state, DISCARD, { sourceId: idOf(t.state, source) });
  return done.cards[idOf(done, HIGHLANDS)]?.zone;
};

describe("a discard of a location that holds a time counter", () => {
  const held: Layout = { nightmare: "903601", active: { code: HIGHLANDS, resources: 2 }, hand: ["event"], staging: ["f3"] };

  it("is refused when a player card's effect makes it, and goes through when an encounter card's effect does", () => {
    expect(zoneAfter(held, "event")).toBe("activeLocation");
    expect(zoneAfter(held, "f3")).not.toBe("activeLocation");
  });

  it("goes through when the location holds no counter, whoever's effect it is", () => {
    expect(zoneAfter({ ...held, active: { code: HIGHLANDS, resources: 0 } }, "event")).not.toBe("activeLocation");
  });

  it("goes through without the setup card", () => {
    expect(zoneAfter({ active: { code: HIGHLANDS, resources: 2 }, hand: ["event"] }, "event")).not.toBe("activeLocation");
  });
});

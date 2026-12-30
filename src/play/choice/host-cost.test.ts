// Rules: rr.resources (data/rules/entries.json). An attachment's cost can depend on its host (Forth, The Three Hunters!, 22049:A:2:
// "Reduce the cost of the first restricted attachment you play on each of your heroes each round by 1"), so the pay sheet of each
// host the player may pick asks for that host's cost, and the hand note reads the cheapest host (issue #378).
import { describe, expect, it } from "vitest";

import { RECORDS } from "../../effects/authored/families/sidequests.ts";
import { legalIntents } from "../../rules/engine/reduce.ts";
import { updateCard } from "../../rules/core/state.ts";
import { put, seat, sideCtx, synced, withContract } from "../../rules/families/sidequests/fixture.ts";
import { playSheet } from "./bar-sheets.ts";
import type { SheetNames } from "./sheet-types.ts";
import { whyNotPlayable } from "./playable/why.ts";

const ctx = sideCtx(RECORDS);
const names: SheetNames = { card: (id) => id, line: () => null, text: () => null };

function table(resources: number) {
  const base = seat(1, ["gondor", "rohan"]);
  let state = synced(withContract(base.state, "22049").state, ctx);
  for (const hero of base.heroes) state = updateCard(state, hero, { resources });
  const blade = put(state, "rblade", "hand");
  return { state: blade.state, blade: blade.id, heroes: base.heroes };
}

describe("an attachment whose cost depends on its host", () => {
  it("asks each hero host for the cost less the contract's discount (22049:A:2)", () => {
    const { state, blade, heroes } = table(5);
    const sheet = playSheet(state, ctx, legalIntents(state, ctx), names, blade);
    expect(sheet?.kind).toBe("pick");
    if (sheet?.kind !== "pick") return;
    for (const hero of heroes) {
      const option = sheet.options.find((item) => item.id === hero);
      expect(option && "next" in option ? option.next.kind : null).toBe("distribute");
      if (!option || !("next" in option) || option.next.kind !== "distribute") continue;
      expect(option.next.total).toBe(1);
    }
  });

  it("does not call the card too dear when a hero host makes it affordable", () => {
    const { state, blade } = table(0);
    const funded = updateCard(state, state.seats[0].heroes[0] ?? "", { resources: 1 });
    expect(whyNotPlayable(funded, ctx, blade, (id) => id)).toBeNull();
  });
});

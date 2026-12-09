// Rules: rr.the-letter-x (data/rules/entries.json). The pay sheet of Breath of Arda (302049:A:1; fan-made: docs/brief.md, Fire on the Eastemnet player card readings) carries the top of its X: the Eagle allies the player owns in play (MaxX).
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { updateCard } from "../../rules/core/state.ts";
import { idsOf } from "../../../test/harness/scene.ts";
import { BIGEAGLE, BREATH, EAGLE, EAGLEHERO, NOBLE, table } from "../../../test/player-cards/fote-kit.ts";
import { playRequest } from "./pay.ts";

describe("the pay request of an X cost with a top", () => {
  it("302049:A:1 Breath of Arda: the top of X is the number of Eagle allies owned in play", () => {
    const tab = table(EFFECTS, { seats: 2, start: "encounter", heroes: [{ code: EAGLEHERO, seat: 0 }, { code: NOBLE, seat: 1 }], allies: [{ code: EAGLE, seat: 0 }, { code: BIGEAGLE, seat: 1 }], hand: [{ code: BREATH, seat: 0 }] });
    const breath = idsOf(tab, BREATH);
    const owned = { ...tab.state, window: { kind: "pass" as const }, cards: updateCard(tab.state, idsOf(tab, BIGEAGLE), { owner: 0 }).cards };
    expect(playRequest(owned, tab.ctx, breath)).toMatchObject({ exact: false, cap: 2 });
    // The Eagle seat 1 controls belongs to seat 1: the top is 1.
    expect(playRequest(tab.state, tab.ctx, breath)).toMatchObject({ cap: 1 });
  });
});

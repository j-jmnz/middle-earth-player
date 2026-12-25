// The cards a step's packs add (names.ts), over the official and the fan-made cards of the pool.
import { describe, expect, it } from "vitest";

import { cardsOfPacks } from "./names";

describe("the cards of a step's packs", () => {
  const pool = { rows: [{ packCode: "Core" }, { packCode: "HfG" }, { packCode: "RtM" }], fanMade: { rows: [{ packCode: "CoE" }, { packCode: "TAP" }] } };

  it("are the cards first printed in one of the packs, those of a fan-made step too", () => {
    expect(cardsOfPacks(pool, ["HfG", "RtM"])).toEqual([{ packCode: "HfG" }, { packCode: "RtM" }]);
    expect(cardsOfPacks(pool, ["CoE", "TAP"])).toHaveLength(2);
    expect(cardsOfPacks(pool, [])).toEqual([]);
  });
});

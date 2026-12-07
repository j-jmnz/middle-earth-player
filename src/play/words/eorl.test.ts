import { describe, expect, it } from "vitest";

import { idOf, tableFromLayout } from "../../../test/harness/scene-kit.ts";
import { eorlPickWords } from "./eorl.ts";
import { grantedTravelWords } from "./scenarios/grapple.ts";

// Rules: alep.vast (data/rules/entries.json). The Travel cost a vast location of Children of Eorl gets from the keyword reads on the table as its rules sheet says it.
describe("the words of the vast keyword", () => {
  it("says the Travel cost of a vast location and none for another location", () => {
    const made = tableFromLayout("ambush-at-erelas", { heroes: [{ code: "300001", seat: 0 }], staging: [{ code: "300021" }, { code: "300031" }], phase: "Travel" }, { extra: ["300001", "300021", "300031"] });
    expect(grantedTravelWords(made.state, idOf(made.state, "300021"), made.ctx)).toBe("Travel: each player exhausts a Mount attachment or a hero they control");
    expect(grantedTravelWords(made.state, idOf(made.state, "300031"), made.ctx)).toBeNull();
  });
});

describe("the words of the vast choices", () => {
  it("asks which Mount attachment or hero pays the Travel cost and which vast location takes the progress", () => {
    expect(eorlPickWords({ verb: "ExhaustMountOrHero" })?.prompt).toBe("Choose a Mount attachment or a hero you control to exhaust to travel here.");
    expect(eorlPickWords({ verb: "PlaceVastProgress", amount: 1 })?.prompt).toBe("Choose a vast location to place 1 progress token on.");
    expect(eorlPickWords({ verb: "PlaceVastProgress", amount: 2 })?.prompt).toBe("Choose a vast location to place 2 progress tokens on.");
  });
});

// Rules: alep.the-mirror-of-galadriel-modular (data/rules/entries.json); ledger lines 505008:A:1, 506087:B:4.
// The Villain stage reveals the Villain card its objective's Setup set aside, and Gandalf's Villain side hears the events his card's records answer.
import { describe, expect, it } from "vitest";

import { timingCodes, mayHaveTiming } from "../../misc/text.ts";
import { idOf, resolveRecords, tableFromLayout } from "../../../../../test/harness/scene-kit.ts";
import { mirrorOf } from "./types.ts";

describe("505008:A:1 reveals the set-aside Villain card", () => {
  it("Sauron comes out of the set-aside cards into the staging area while The Dark Lord Beckons lies in the staging area", () => {
    const made = tableFromLayout("the-mirror-of-galadriel", { seats: 1, stage: "505008", side: "A", staging: ["505043"], setAside: ["505057"] });
    const start = { ...made.state, mirror: { ...mirrorOf(made.state), modules: { villain: idOf(made.state, "505043") } } };
    const sauron = idOf(start, "505057");
    expect(start.cards[sauron]?.zone).toBe("setAside");
    const run = resolveRecords(start, made.ctx, "505008", "whenRevealed", idOf(start, "505008"));
    expect(run.state.cards[sauron]?.zone).toBe("staging");
    expect(run.state.mirror?.current).toBe("villain");
  });
});

describe("506087:B:4 Gandalf's Villain side is heard", () => {
  it("the card `506087~villain` has the Forced timing its records hold", () => {
    const made = tableFromLayout("the-mirror-of-galadriel", { seats: 1 });
    expect(mayHaveTiming(timingCodes(made.ctx, "forced"), { code: "506087~villain", attachments: [] })).toBe(true);
    expect(mayHaveTiming(timingCodes(made.ctx, "forced"), { code: "506088~villain", attachments: [] })).toBe(false);
  });
});

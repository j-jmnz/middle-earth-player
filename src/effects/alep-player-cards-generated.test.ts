import { describe, expect, it } from "vitest";

import { loadLedger, printedLine } from "../../scripts/data/printed/ledger.ts";
import { EFFECTS } from "./index.ts";

// The templates write a record for four attachment lines of the ALeP player cards of the later packs at build time (src/effects/generated/player-pool.ts); the other lines of those cards are open
// (src/effects/open-lines.ts, docs/scenarios/alep-player-cards.md). Each generated record is checked against the scan-read line it names.
const ledger = loadLedger();
const effectOf = (id: string) => EFFECTS.find((effect) => effect.id === id);

describe("the generated records of the later ALeP packs' attachments", () => {
  it.each([
    ["310083:constant:1", "310083:A:1", { kind: "hero", trait: "Wose" }, undefined],
    ["505002:constant:1", "505002:A:1", { kind: "hero", trait: "Hobbit" }, undefined],
  ])("%s does what the printed line %s says", (id, line, host, limit) => {
    expect(printedLine(ledger, line)).toMatch(/^Attach to a/);
    expect(effectOf(id)?.lines).toEqual([line]);
    expect(effectOf(id)?.instructions).toEqual([{ verb: "AttachesTo", host, ...(limit ? { limitPerHost: true } : {}) }]);
  });

  it("307019:constant:1 refuses a second copy on the same hero (limitPerHost), as the printed line 307019:A:1 says", () => {
    expect(printedLine(ledger, "307019:A:1")).toMatch(/Limit 1 per hero\.$/);
    expect(effectOf("307019:constant:1")?.lines).toEqual(["307019:A:1"]);
    expect(effectOf("307019:constant:1")?.instructions).toEqual([{ verb: "AttachesTo", host: { kind: "hero" }, limitPerHost: true }]);
  });

  it("505004:constant:1 refuses a second copy on the same hero (limitPerHost), as the printed line 505004:A:1 says", () => {
    expect(printedLine(ledger, "505004:A:1")).toMatch(/Limit 1 per hero\.$/);
    expect(effectOf("505004:constant:1")?.lines).toEqual(["505004:A:1"]);
    expect(effectOf("505004:constant:1")?.instructions).toEqual([{ verb: "AttachesTo", host: { kind: "hero", sphere: "tactics" }, limitPerHost: true }]);
  });
});

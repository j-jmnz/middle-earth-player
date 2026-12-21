// The statistics row never carries a run's progression tag (docs/architecture.md, Statistics): a tagged run gives the row an untagged run gives.
import { describe, expect, it } from "vitest";

import { buildRow, type RunFields } from "../../../stats/game-row";
import { DIFFICULTIES, HERO_CODES, SCENARIO_IDS } from "../../../stats/ids.generated";
import { readRow } from "../../../stats/report-schema";
import { runHash } from "../../../stats/run-hash";

const first = (ids: ReadonlySet<string>): string => [...ids][0] ?? "";
const seats = [{ deckId: "private-deck-id", prebuilt: false, packs: [["Core"], ["Core", "HfG"]] }];
const setup = { difficulty: DIFFICULTIES[0], modeCard: null, seats };

function fields(extra: Record<string, unknown>): RunFields {
  return {
    id: "standalone:g1",
    reportKey: "0123456789abcdef0123456789abcdef",
    kind: "standalone",
    scenarioId: first(SCENARIO_IDS),
    result: "won",
    lossCause: null,
    heroes: [[first(HERO_CODES)]],
    rounds: 5,
    threats: [30],
    score: 80,
    endedAt: Date.UTC(2026, 11, 14, 9),
    activeMs: 600_000,
    engineVersion: 1,
    backfilled: false,
    setup: { ...setup, ...extra },
    play: null,
  };
}

describe("the statistics row of a progression run", () => {
  it("is the row of the same run with no tag, and names no progression, step or deck", async () => {
    const tagged = buildRow(fields({ progression: { id: "progression-private-id", step: "the-hunt-for-gollum" } }), []);
    const plain = buildRow(fields({}), []);
    expect(tagged).not.toBeNull();
    expect(tagged).toEqual(plain);
    const json = JSON.stringify(tagged);
    for (const word of ["progression", "the-hunt-for-gollum", "private-deck-id", "Core"]) expect(json).not.toContain(word);
    const checked = readRow({ run: await runHash(tagged?.key ?? ""), ...tagged?.row }, Date.UTC(2026, 11, 15));
    expect(checked).not.toBeNull();
  });
});

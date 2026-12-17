// The account server and the stats Worker import nothing from each other's folders but the lists and pure modules in stats/, so the RPC between them is written twice (accounts/env.ts, `StatsService`; stats/ingest.ts,
// `Ingest`). This holds the two shapes equal, the service binding of both account targets to the stats Worker's own name and class, and the loss words that the app and the server both map with `lossCauseOf`.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, expectTypeOf, it } from "vitest";

import type { StatsOutcome, StatsService } from "../../accounts/env.ts";
import { causeGroup } from "../../src/campaign/profile/endings.ts";
import { EVERY_PLAYER_ELIMINATED } from "../../src/rules/core/elimination-words.ts";
import { NO_SEATS_REMAIN, PLAYERS_RESIGNED } from "../../src/rules/core/eliminate.ts";
import type { Ingest, IngestOutcome } from "../../stats/ingest.ts";
import { LOSS_CAUSES } from "../../stats/ids.generated.ts";
import { EVERY_PLAYER_WORDS, lossCauseOf, NO_SEATS_REMAIN_WORDS, RESIGNED_WORDS } from "../../stats/loss-cause.ts";
import { runHash } from "../../stats/run-hash.ts";
import { targetPart } from "./config.ts";

const read = (...parts: string[]) => readFileSync(path.resolve(import.meta.dirname, "..", "..", ...parts), "utf8");

describe("the stats Worker's RPC", () => {
  it("takes and returns what the account server's binding says", () => {
    expectTypeOf<StatsOutcome>().toEqualTypeOf<IngestOutcome>();
    expectTypeOf<Ingest["ingest"]>().parameter(0).toEqualTypeOf<unknown[]>();
    expectTypeOf<Ingest["ingest"]>().returns.resolves.toEqualTypeOf<StatsOutcome>();
    expectTypeOf<StatsService["ingest"]>().returns.resolves.toEqualTypeOf<IngestOutcome>();
    expectTypeOf<StatsService["ownerStats"]>().returns.resolves.toEqualTypeOf<Awaited<ReturnType<Ingest["ownerStats"]>>>();
  });

  it("is bound by both account targets, each to the stats Worker of its own target and its Ingest class", () => {
    const toml = read("accounts", "wrangler.toml");
    const stats = read("stats", "wrangler.toml");
    expect(read("stats", "worker.ts")).toContain('export { Ingest } from "./ingest.ts"');
    const testName = /^name\s*=\s*"([^"]+)"/m.exec(stats)?.[1];
    const productionName = /\[env\.production\][^[]*?name\s*=\s*"([^"]+)"/s.exec(stats)?.[1];
    expect(testName).toBe("middle-earth-stats");
    expect(productionName).toBe("ringsplayer-stats");
    expect(targetPart(toml, "test")).toMatch(new RegExp(`\\[\\[services\\]\\]\\s+binding = "STATS"\\s+service = "${testName}"\\s+entrypoint = "Ingest"`));
    const production = targetPart(toml, "production");
    expect(production).toMatch(new RegExp(`\\[\\[env\\.production\\.services\\]\\]\\s+binding = "STATS"\\s+service = "${productionName}"\\s+entrypoint = "Ingest"`));
    // The test target never reaches the permanent stats database.
    expect(targetPart(toml, "test")).not.toContain(String(productionName));
  });
});

describe("the loss words", () => {
  it("name the engine's and the screens' sentences", () => {
    expect(NO_SEATS_REMAIN_WORDS).toBe(NO_SEATS_REMAIN);
    expect(EVERY_PLAYER_WORDS).toBe(EVERY_PLAYER_ELIMINATED);
    expect(RESIGNED_WORDS).toBe(PLAYERS_RESIGNED);
  });

  it("group a stored sentence the way the Profile does", () => {
    const sentences = [
      "Player 1's threat reached 50.",
      "Player 2's last hero was destroyed.",
      "No seats remain",
      "Every player is eliminated",
      "Every player is eliminated. Player 1's threat reached 50. Player 2's last hero was destroyed.",
      "The heroes are lost in the dark.",
      "The players resigned",
    ];
    expect(lossCauseOf("The players resigned")).toBe("resigned");
    const groups = { threat: "Threat reached the elimination level", heroes: "Every hero destroyed", defeat: "Every player is eliminated" } as const;
    for (const sentence of sentences) {
      const word = lossCauseOf(sentence);
      expect(LOSS_CAUSES).toContain(word);
      // A quest card's loss line and a resignation keep their own words on the Profile.
      expect(causeGroup(sentence), sentence).toBe(word === "quest" || word === "resigned" ? sentence.replace(/\.$/, "") : groups[word]);
    }
  });
});

describe("the hash of a run id", () => {
  it("is the lowercase hex of the SHA-256 of its UTF-8 bytes, and takes another digest for a device without crypto.subtle", async () => {
    expect(await runHash("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(await runHash("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    const seen: number[][] = [];
    expect(await runHash("é", async (bytes) => (seen.push([...bytes]), new Uint8Array([0, 255, 16])))).toBe("00ff10");
    expect(seen).toEqual([[0xc3, 0xa9]]);
  });
});

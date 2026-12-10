// The account server and the bot's Worker are two deployments that import nothing from each other, so the RPC between them is written twice (accounts/env.ts, `BotService`; discord/rpc.ts, `FeatPoster`).
// This holds the two shapes equal, and the service binding of both account targets to the bot's own Worker name and class.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, expectTypeOf, it } from "vitest";

import type { BotMessage, BotPostOutcome, BotRemoveOutcome, BotService, BotShare } from "../../accounts/env.ts";
import type { PostRequest } from "../../discord/feat-card.ts";
import type { Existing, PostInput, PostOutcome, RemoveOutcome } from "../../discord/feat-post.ts";
import type { FeatPoster } from "../../discord/rpc.ts";
import { targetPart } from "./config.ts";

const read = (...parts: string[]) => readFileSync(path.resolve(import.meta.dirname, "..", "..", ...parts), "utf8");

describe("the bot's RPC", () => {
  it("takes and returns what the account server's binding says", () => {
    expectTypeOf<BotShare>().toEqualTypeOf<PostRequest>();
    expectTypeOf<BotMessage>().toEqualTypeOf<Existing>();
    expectTypeOf<BotPostOutcome>().toEqualTypeOf<PostOutcome>();
    expectTypeOf<BotRemoveOutcome>().toEqualTypeOf<RemoveOutcome>();
    expectTypeOf<Parameters<BotService["post"]>[0]>().toEqualTypeOf<PostInput>();
    expectTypeOf<FeatPoster["post"]>().toEqualTypeOf<BotService["post"]>();
    expectTypeOf<FeatPoster["remove"]>().toEqualTypeOf<BotService["remove"]>();
    expectTypeOf<FeatPoster["removeMany"]>().toEqualTypeOf<BotService["removeMany"]>();
  });

  it("is bound by both account targets to the bot's Worker and its entrypoint class", () => {
    const toml = read("accounts", "wrangler.toml");
    const bot = /^name\s*=\s*"([^"]+)"/m.exec(read("discord", "wrangler.toml"))?.[1];
    expect(bot).toBe("middle-earth-issues");
    expect(read("discord", "entry.ts")).toContain('export { FeatPoster } from "./rpc.ts"');
    for (const target of ["test", "production"] as const) {
      const part = targetPart(toml, target);
      const table = target === "test" ? "[[services]]" : "[[env.production.services]]";
      const block = part.slice(part.indexOf(table));
      expect(part, target).toContain(table);
      expect(block, target).toMatch(/binding = "BOT"\s+service = "middle-earth-issues"\s+entrypoint = "FeatPoster"/);
    }
  });

  it("gives the bot's Worker the CPU the card needs and the bundled files", () => {
    const toml = read("discord", "wrangler.toml");
    expect(toml).toContain('main = "entry.ts"');
    expect(toml).toMatch(/\[limits\]\s+cpu_ms = \d+/);
    expect(toml).toMatch(/\[\[rules\]\]\s+type = "Data"/);
  });
});

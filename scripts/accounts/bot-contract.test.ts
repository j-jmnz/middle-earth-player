// The account server and the bot's Worker are two deployments that import nothing from each other, so the RPC between them is written twice (accounts/env.ts, `BotService`; discord/rpc.ts, `FeatPoster`).
// This holds the two shapes equal, and the service binding of both account targets to the bot's own Worker name and class.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, expectTypeOf, it } from "vitest";

import type { BotTellOpen, BotTellOpenOutcome, BotEditOutcome, BotSpectateEdit, BotTableEdit, BotChatReport, BotChatReportOutcome, BotRemind, BotRemindOutcome, BotMessage, BotPostOutcome, BotTable, BotTableOutcome, BotRemoveOutcome, BotService, BotShare, BotSpectate, BotSpectateOutcome } from "../../accounts/env.ts";
import type { PostRequest } from "../../discord/feat-card.ts";
import type { Existing, PostInput, PostOutcome, RemoveOutcome } from "../../discord/feat-post.ts";
import type { ModOutcome, ModReport } from "../../discord/mod-post.ts";
import type { RemindInput, RemindOutcome } from "../../discord/remind.ts";
import type { TellOpenInput, TellOpenOutcome } from "../../discord/tell-open.ts";
import type { SpectateEdit, SpectateInput, SpectateOutcome } from "../../discord/spectate-post.ts";
import type { EditOutcome, TableEdit, TableInput, TableOutcome } from "../../discord/table-post.ts";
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
    expectTypeOf<BotTable>().toEqualTypeOf<TableInput>();
    expectTypeOf<BotTableOutcome>().toEqualTypeOf<TableOutcome>();
    expectTypeOf<BotSpectate>().toEqualTypeOf<SpectateInput>();
    expectTypeOf<BotSpectateOutcome>().toEqualTypeOf<SpectateOutcome>();
    expectTypeOf<BotTableEdit>().toEqualTypeOf<TableEdit>();
    expectTypeOf<BotSpectateEdit>().toEqualTypeOf<SpectateEdit>();
    expectTypeOf<BotEditOutcome>().toEqualTypeOf<EditOutcome>();
    expectTypeOf<BotTellOpen>().toEqualTypeOf<TellOpenInput>();
    expectTypeOf<BotTellOpenOutcome>().toEqualTypeOf<TellOpenOutcome>();
    expectTypeOf<BotRemind>().toEqualTypeOf<RemindInput>();
    expectTypeOf<BotRemindOutcome>().toEqualTypeOf<RemindOutcome>();
    expectTypeOf<BotChatReport>().toEqualTypeOf<ModReport>();
    expectTypeOf<BotChatReportOutcome>().toEqualTypeOf<ModOutcome>();
    expectTypeOf<FeatPoster["postChatReport"]>().toEqualTypeOf<BotService["postChatReport"]>();
    expectTypeOf<FeatPoster["remind"]>().toEqualTypeOf<BotService["remind"]>();
    expectTypeOf<FeatPoster["tellOpen"]>().toEqualTypeOf<BotService["tellOpen"]>();
    expectTypeOf<FeatPoster["postTable"]>().toEqualTypeOf<BotService["postTable"]>();
    expectTypeOf<FeatPoster["postSpectate"]>().toEqualTypeOf<BotService["postSpectate"]>();
    expectTypeOf<FeatPoster["editTable"]>().toEqualTypeOf<BotService["editTable"]>();
    expectTypeOf<FeatPoster["editSpectate"]>().toEqualTypeOf<BotService["editSpectate"]>();
    expectTypeOf<FeatPoster["post"]>().toEqualTypeOf<BotService["post"]>();
    expectTypeOf<FeatPoster["remove"]>().toEqualTypeOf<BotService["remove"]>();
    expectTypeOf<FeatPoster["removeMany"]>().toEqualTypeOf<BotService["removeMany"]>();
  });

  it("is bound by the production account server only, to the bot's Worker and its entrypoint class", () => {
    const toml = read("accounts", "wrangler.toml");
    const bot = /^name\s*=\s*"([^"]+)"/m.exec(read("discord", "wrangler.toml"))?.[1];
    expect(bot).toBe("middle-earth-issues");
    expect(read("discord", "entry.ts")).toContain('export { FeatPoster } from "./rpc.ts"');
    const production = targetPart(toml, "production");
    const block = production.slice(production.indexOf("[[env.production.services]]"));
    expect(production).toContain("[[env.production.services]]");
    expect(block).toMatch(/binding = "BOT"\s+service = "middle-earth-issues"\s+entrypoint = "FeatPoster"/);
    // The test target posts to no server: a binding there would reach the production bot.
    expect(targetPart(toml, "test")).not.toMatch(/binding = "BOT"/);
  });

  it("gives the bot's Worker the CPU the card needs and the bundled files", () => {
    const toml = read("discord", "wrangler.toml");
    expect(toml).toContain('main = "entry.ts"');
    expect(toml).toMatch(/\[limits\]\s+cpu_ms = \d+/);
    expect(toml).toMatch(/\[\[rules\]\]\s+type = "Data"/);
  });
});

describe("the bot's read of the account server", () => {
  it("reads what the account server answers: linked, not linked, limited and a wrong key", async () => {
    const { makeKit, send, signIn, stubProviders } = await import("../../accounts/test-kit.ts");
    const { RATES } = await import("../../accounts/limits.ts");
    const { readAccount } = await import("../../discord/feats-read.ts");
    const kit = makeKit({ FEATS_READ_KEY: "the-shared-key" });
    stubProviders({ "d-1": { provider: "discord", id: "1000000000000000001", label: "frodo" } });
    const { token } = await signIn(kit.env, "discord", "d-1");
    await send(kit.env, "POST", "/feats", { token, json: { feats: [{ id: "the-road-goes-ever-on", earnedAt: Date.now() - 1000 }], printed: [{ id: "ered-mithrin.see-no-evil", tickedAt: Date.now() - 500 }] } });
    // The bot's fetch goes to the account Worker in memory.
    const { default: worker } = await import("../../accounts/worker.ts");
    const { vi } = await import("vitest");
    vi.stubGlobal("fetch", (input: string | URL, init?: RequestInit) => worker.fetch(new Request(input, init), kit.env));
    const bot = { ACCOUNTS_URL: "https://account.example", ACCOUNTS_READ_KEY: "the-shared-key" } as Parameters<typeof readAccount>[0];
    try {
      const linked = await readAccount(bot, "1000000000000000001", false);
      expect(linked.kind).toBe("linked");
      if (linked.kind === "linked") {
        expect(linked.account.feats.map((row) => row.id)).toEqual(["the-road-goes-ever-on"]);
        expect(linked.account.printed.map((row) => row.id)).toEqual(["ered-mithrin.see-no-evil"]);
        expect(typeof linked.account.lastUpload).toBe("number");
      }
      expect((await readAccount(bot, "1000000000000000777", false)).kind).toBe("unlinked");
      expect((await readAccount({ ...bot, ACCOUNTS_READ_KEY: "wrong" }, "1000000000000000001", false)).kind).toBe("unset");
      for (let at = 0; at < RATES.share.max; at += 1) expect((await readAccount(bot, "1000000000000000001", true)).kind).toBe("linked");
      expect(await readAccount(bot, "1000000000000000001", true)).toMatchObject({ kind: "limited" });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("is a key the bot's wrangler.toml names and a variable the account server's header names", () => {
    expect(read("discord", "wrangler.toml")).toMatch(/ACCOUNTS_URL = "https:\/\/account\.ringsplayer\.app"/);
    expect(read("discord", "wrangler.toml")).toContain("ACCOUNTS_READ_KEY");
    expect(read("accounts", "wrangler.toml")).toContain("FEATS_READ_KEY");
    expect(read("accounts", "wrangler.toml")).not.toMatch(/^\s*FEATS_READ_KEY\s*=/m);
  });
});

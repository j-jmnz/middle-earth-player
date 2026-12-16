// The bot's Worker as a local run needs it (docs/development.md, Playing a table live): the `FeatPoster` entrypoint the account server's `BOT` binding names, with no Discord behind it. `remind` keeps each reminder it is handed
// and answers sent; a chat report is kept too (`GET /?reports`); a spectate post is kept with whether it was removed (`GET /?spectates`); `GET /` lists what it kept, so a script reads the message the bot would send. Every other call answers as an unset bot does.
import { WorkerEntrypoint } from "cloudflare:workers";

import type { BotChatReport, BotChatReportOutcome, BotRemind, BotRemindOutcome, BotSpectate, BotSpectateOutcome } from "../../../accounts/env.ts";

const kept: BotRemind[] = [];
const reports: BotChatReport[] = [];
const spectates: { post: BotSpectate; messageId: string; removed: boolean }[] = [];

export class FeatPoster extends WorkerEntrypoint {
  async remind(input: BotRemind): Promise<BotRemindOutcome> {
    kept.push(input);
    return { ok: true };
  }

  /** Keeps a chat report as the bot would post it; `GET /?reports` lists them. */
  async postChatReport(input: BotChatReport): Promise<BotChatReportOutcome> {
    reports.push(input);
    return { ok: true };
  }

  /** Keeps a spectate post as the bot would make it; `remove` marks it removed. */
  async postSpectate(input: BotSpectate): Promise<BotSpectateOutcome> {
    const messageId = `spectate-${spectates.length + 1}`;
    spectates.push({ post: input, messageId, removed: false });
    return { ok: true, channelId: "spectate", messageId };
  }

  async postTable(): Promise<{ ok: false; reason: "not-configured"; message: string }> {
    return { ok: false, reason: "not-configured", message: "The local bot posts nothing" };
  }

  async postReport(): Promise<{ ok: false; reason: "not-configured"; message: string }> {
    return { ok: false, reason: "not-configured", message: "The local bot posts nothing" };
  }

  async post(): Promise<{ ok: false; reason: "unavailable"; message: string }> {
    return { ok: false, reason: "unavailable", message: "The local bot posts nothing" };
  }

  async remove(post: { channelId: string; messageId: string }): Promise<{ ok: true }> {
    for (const kept of spectates) if (kept.messageId === post.messageId && post.channelId === "spectate") kept.removed = true;
    return { ok: true };
  }

  async removeMany(): Promise<{ failed: number }> {
    return { failed: 0 };
  }
}

export default {
  fetch(request: Request): Response {
    const query = new URL(request.url).searchParams;
    return Response.json(query.has("spectates") ? spectates : query.has("reports") ? reports : kept);
  },
};

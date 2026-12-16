// The bot's Worker as a local run needs it (docs/development.md, Playing a table live): the `FeatPoster` entrypoint the account server's `BOT` binding names, with no Discord behind it. `remind` keeps each reminder it is handed
// and answers sent; a chat report is kept too (`GET /?reports`); a direct message about an opened table (`GET /?tells`), a table post (`GET /?tables`) and a spectate post (`GET /?spectates`) are kept with the states they were edited to and whether an account's deletion removed them; `GET /` lists what it kept, so a script reads the message the bot would send. Every other call answers as an unset bot does.
import { WorkerEntrypoint } from "cloudflare:workers";

import type { BotChatReport, BotChatReportOutcome, BotEditOutcome, BotRemind, BotRemindOutcome, BotSpectate, BotSpectateEdit, BotSpectateOutcome, BotTable, BotTableEdit, BotTableOutcome, BotTellOpen, BotTellOpenOutcome } from "../../../accounts/env.ts";

const kept: BotRemind[] = [];
const reports: BotChatReport[] = [];
// Each direct message about an opened public table (Tell me on Discord), as the bot would send it.
const tells: BotTellOpen[] = [];
// A post is never deleted for a table: `states` is each edit the post got, in order, the last one its state now (user instruction, 2026-12-16); `removed` is only an account's deletion.
const spectates: { post: BotSpectate; messageId: string; states: string[]; removed: boolean }[] = [];
const tables: { post: BotTable; messageId: string; states: string[]; removed: boolean }[] = [];

export class FeatPoster extends WorkerEntrypoint {
  async remind(input: BotRemind): Promise<BotRemindOutcome> {
    kept.push(input);
    return { ok: true };
  }

  /** Keeps a table message; `GET /?tells` lists them. */
  async tellOpen(input: BotTellOpen): Promise<BotTellOpenOutcome> {
    tells.push(input);
    return { ok: true };
  }

  /** Keeps a chat report as the bot would post it; `GET /?reports` lists them. */
  async postChatReport(input: BotChatReport): Promise<BotChatReportOutcome> {
    reports.push(input);
    return { ok: true };
  }

  /** Keeps a spectate post as the bot would make it; `editSpectate` records its state, `remove` marks it removed. */
  async postSpectate(input: BotSpectate): Promise<BotSpectateOutcome> {
    const messageId = `spectate-${spectates.length + 1}`;
    spectates.push({ post: input, messageId, states: ["playing"], removed: false });
    return { ok: true, channelId: "spectate", messageId };
  }

  /** Keeps a table post as the bot would make it; `GET /?tables` lists them. */
  async postTable(input: BotTable): Promise<BotTableOutcome> {
    const messageId = `table-${tables.length + 1}`;
    tables.push({ post: input, messageId, states: ["open"], removed: false });
    return { ok: true, channelId: "tables", messageId };
  }

  async editTable(input: BotTableEdit): Promise<BotEditOutcome> {
    const found = tables.find((kept) => kept.messageId === input.messageId);
    if (!found) return { ok: false, reason: "gone", message: "No such post" };
    found.states.push(input.state);
    return { ok: true };
  }

  async editSpectate(input: BotSpectateEdit): Promise<BotEditOutcome> {
    const found = spectates.find((kept) => kept.messageId === input.messageId);
    if (!found) return { ok: false, reason: "gone", message: "No such post" };
    found.states.push(input.state);
    return { ok: true };
  }

  async postReport(): Promise<{ ok: false; reason: "not-configured"; message: string }> {
    return { ok: false, reason: "not-configured", message: "The local bot posts nothing" };
  }

  async post(): Promise<{ ok: false; reason: "unavailable"; message: string }> {
    return { ok: false, reason: "unavailable", message: "The local bot posts nothing" };
  }

  async remove(post: { channelId: string; messageId: string }): Promise<{ ok: true }> {
    for (const kept of spectates) if (kept.messageId === post.messageId && post.channelId === "spectate") kept.removed = true;
    for (const kept of tables) if (kept.messageId === post.messageId && post.channelId === "tables") kept.removed = true;
    return { ok: true };
  }

  async removeMany(): Promise<{ failed: number }> {
    return { failed: 0 };
  }
}

export default {
  fetch(request: Request): Response {
    const query = new URL(request.url).searchParams;
    return Response.json(query.has("tells") ? tells : query.has("tables") ? tables : query.has("spectates") ? spectates : query.has("reports") ? reports : kept);
  },
};

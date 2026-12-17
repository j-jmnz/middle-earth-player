// The post of a chat report to the moderators (docs/discord-issues.md, Moderate chat): the account server hands the bot the ids and the lines; the bot draws the text and the buttons. Without the bot or its
// channel nothing is posted and the report stays stored.
import type { ChatReportOut } from "./chat-types.ts";
import type { Env } from "./env.ts";

export async function postChatReport(env: Env, id: number, report: ChatReportOut): Promise<void> {
  if (!env.BOT) return;
  await env.BOT.postChatReport({
    id,
    reported: { publicId: report.reported.publicId, name: report.reported.displayName },
    reporter: { name: report.reporter.displayName },
    table: report.room.slice(0, 8),
    reason: report.reason,
    note: report.note,
    lines: report.messages.map((line) => ({ name: line.name, at: line.at, text: line.text, picked: line.picked })),
  });
}

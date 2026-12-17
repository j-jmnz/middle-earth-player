// The post of a chat report in the moderators' channel (docs/discord-issues.md, Moderate chat): the text the owner reads and the buttons that act on it. The account server hands the bot ids and the lines; the
// bot words the post from its own lists, turns every mention off and keeps no copy. Unset `MODERATION_CHANNEL_ID`, nothing is posted and the report stays stored on the account server.
import { checkDiscord, discordFetch, type Env } from "./env.ts";

export type ModReport = {
  id: number;
  reported: { publicId: string; name: string };
  reporter: { name: string };
  table: string;
  reason: string;
  note: string | null;
  lines: { name: string; at: number; text: string; picked: boolean }[];
};
export type ModOutcome = { ok: true } | { ok: false; reason: "not-configured" | "unavailable"; message: string };

/** The default of the Ban button: from chat, for this many days. A longer or shorter ban, or one from online play, is the `/ban` command. */
export const QUICK_BAN_DAYS = 7;
export const REASONS = ["abuse", "hate", "threat", "privacy", "spam", "minor", "other"] as const;
const LIMIT = 1800;

/** A line's text made safe to show: no mention, no code fence, no markdown that changes the post, cut at 300 characters. */
export function plain(text: string): string {
  return text.replace(/[`*_~|>@\\]/g, "").replace(/\s+/g, " ").trim().slice(0, 300);
}

const clock = (at: number): string => new Date(at).toISOString().slice(11, 16);

/** The post's text: who, where, the picked lines with their times, how many lines of context came with them, and the way to act by command. */
export function modText(report: ModReport): string {
  const picked = report.lines.filter((line) => line.picked);
  const context = report.lines.length - picked.length;
  const shown = picked.length === 0 ? ["No message picked."] : picked.map((line) => `${clock(line.at)} ${plain(line.name)}: ${plain(line.text)}`);
  const parts = [
    "**Report of a player**",
    `Reported: ${plain(report.reported.name)} · By: ${plain(report.reporter.name)} · Table: ${report.table} · Reason: ${report.reason}`,
    `${picked.length} ${picked.length === 1 ? "message" : "messages"}${context > 0 ? ` and ${context} before` : ""}:`,
    ...shown,
    ...(report.note ? [`Note: ${plain(report.note)}`] : []),
    `-# Use /ban or /reset-name with the player's public id: ${report.reported.publicId}`,
  ];
  return parts.join("\n").slice(0, LIMIT);
}

/** The ids of the buttons: `mod|<action>|<report id>|<public id>|<reason>`, under Discord's 100 characters. */
export const buttonId = (action: "ban" | "name" | "close", report: Pick<ModReport, "id" | "reported" | "reason">): string => `mod|${action}|${report.id}|${report.reported.publicId}|${report.reason}`;

export function modComponents(report: ModReport): unknown[] {
  const button = (action: "ban" | "name" | "close", label: string) => ({ type: 2, style: 2, label, custom_id: buttonId(action, report) });
  return [{ type: 1, components: [button("ban", "Ban"), button("name", "Reset name"), button("close", "Close")] }];
}

export async function postModReport(env: Env, report: ModReport): Promise<ModOutcome> {
  const channel = env.MODERATION_CHANNEL_ID;
  if (!channel) return { ok: false, reason: "not-configured", message: "The bot has no moderation channel set" };
  const payload = { content: modText(report), components: modComponents(report), allowed_mentions: { parse: [] } };
  try {
    await checkDiscord(await discordFetch(env, "POST", `/channels/${channel}/messages`, { body: JSON.stringify(payload), headers: { "content-type": "application/json" } }), "the moderation post");
    return { ok: true };
  } catch (error) {
    console.error("Posting the chat report failed", error);
    return { ok: false, reason: "unavailable", message: error instanceof Error ? error.message : "The post failed" };
  }
}

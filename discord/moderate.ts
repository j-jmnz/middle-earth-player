// What a moderator does in Discord (docs/discord-issues.md, Moderate chat): `/ban`, `/unban`, `/reset-name` and the three buttons of a report. The bot checks the moderator's permission and the server (worker.ts), then
// asks the account server to act with the shared key (`ACCOUNTS_MODERATION_KEY`). The account server holds the bans; the bot keeps nothing.
import { editOriginal, type Env } from "./env.ts";
import { QUICK_BAN_DAYS, REASONS } from "./mod-post.ts";

export type ModCall =
  | { action: "ban"; publicId: string; scope: "chat" | "play"; days: number | null; reason: string; text: string; reportId?: number }
  | { action: "lift"; publicId: string; scope?: "chat" | "play" }
  | { action: "resetName"; publicId: string }
  | { action: "close"; reportId: number };
export type ModResult = { ok: true; until?: number | null; ended?: number } | { ok: false; message: string };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

export async function callAccounts(env: Env, call: ModCall): Promise<ModResult> {
  if (!env.ACCOUNTS_URL || !env.ACCOUNTS_MODERATION_KEY) return { ok: false, message: "The bot is not set up for moderation: set ACCOUNTS_URL and ACCOUNTS_MODERATION_KEY." };
  try {
    const response = await fetch(new URL("/bot/moderate", env.ACCOUNTS_URL), { method: "POST", headers: { authorization: `Bearer ${env.ACCOUNTS_MODERATION_KEY}`, "content-type": "application/json" }, body: JSON.stringify(call), signal: AbortSignal.timeout(8000) });
    const body: unknown = await response.json().catch(() => null);
    if (response.status === 404) return { ok: false, message: "No player has that public id." };
    if (response.status === 401 || response.status === 503) return { ok: false, message: "The account server refused the key or has moderation off." };
    if (!response.ok || !isRecord(body) || body["ok"] !== true) return { ok: false, message: "The account server did not accept that." };
    return { ok: true, until: typeof body["until"] === "number" ? body["until"] : null, ended: typeof body["ended"] === "number" ? body["ended"] : 0 };
  } catch {
    return { ok: false, message: "The account server did not answer." };
  }
}

export const isReason = (value: unknown): value is (typeof REASONS)[number] => typeof value === "string" && (REASONS as readonly string[]).includes(value);

interface Option {
  name: string;
  value: unknown;
}
const option = (options: Option[] | undefined, name: string): unknown => options?.find((item) => item.name === name)?.value;
const PUBLIC_ID = /^[A-Za-z0-9_-]{22}$/;

/** The call a slash command means, or the sentence that says what is wrong with it. */
export function commandCall(name: string | undefined, options: Option[] | undefined): ModCall | string {
  const publicId = option(options, "public_id");
  if (typeof publicId !== "string" || !PUBLIC_ID.test(publicId.trim())) return "Give the player's public id: 22 letters and digits, from the report.";
  const id = publicId.trim();
  if (name === "reset-name") return { action: "resetName", publicId: id };
  const scope = option(options, "scope");
  if (name === "unban") return { action: "lift", publicId: id, ...(scope === "chat" || scope === "play" ? { scope } : {}) };
  const reason = option(options, "reason");
  const days = option(options, "days");
  const text = option(options, "text");
  if (name !== "ban" || (scope !== "chat" && scope !== "play") || !isReason(reason)) return "Choose a scope (chat or play) and a reason.";
  if (days !== undefined && (typeof days !== "number" || !(days > 0))) return "Days must be a number above 0. Leave it out for a ban with no end.";
  return { action: "ban", publicId: id, scope, days: typeof days === "number" ? days : null, reason, text: typeof text === "string" ? text : "" };
}

const when = (until: number | null | undefined): string => (until == null ? "with no end" : `until ${new Date(until).toISOString().slice(0, 16).replace("T", " ")} UTC`);

/** The moderator's answer to a command. */
export function sayResult(call: ModCall, result: ModResult): string {
  if (!result.ok) return result.message;
  if (call.action === "ban") return `Banned from ${call.scope === "chat" ? "chat" : "online play"} ${when(result.until)}.`;
  if (call.action === "lift") return result.ended ? "The ban is lifted." : "That player had no ban that runs.";
  if (call.action === "resetName") return "The display name is cleared. The player picks a new one.";
  return "The report is closed.";
}

/** A button of a report: `mod|<action>|<report id>|<public id>|<reason>` (mod-post.ts). Null for an id that is not one. */
export function buttonCall(customId: string): ModCall | null {
  const [tag, action, report, publicId, reason] = customId.split("|");
  const reportId = Number(report);
  if (tag !== "mod" || !Number.isInteger(reportId) || reportId < 1) return null;
  if (action === "close") return { action: "close", reportId };
  if (!publicId || !PUBLIC_ID.test(publicId)) return null;
  if (action === "name") return { action: "resetName", publicId };
  if (action === "ban" && isReason(reason)) return { action: "ban", publicId, scope: "chat", days: QUICK_BAN_DAYS, reason, text: "", reportId };
  return null;
}

export const isModButton = (customId: string | undefined): boolean => customId?.startsWith("mod|") === true;

/** After the deferred answer of a button: acts, then edits the report's message with one line of what was done and by whom. */
export async function answerButton(env: Env, token: string, content: string, call: ModCall, by: string): Promise<void> {
  const result = await callAccounts(env, call);
  const line = `-# ${sayResult(call, result)} By ${by.replace(/[`*_~|>@\\]/g, "")}.`;
  await editOriginal(env, token, { content: `${content}\n${line}`.slice(0, 1990), ...(call.action === "close" ? { components: [] } : { components: undefined }) });
}

/** After the deferred answer of a command: acts and tells the moderator alone. */
export async function answerCommand(env: Env, token: string, call: ModCall): Promise<void> {
  await editOriginal(env, token, { content: sayResult(call, await callAccounts(env, call)) });
}

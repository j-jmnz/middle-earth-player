// Posts a fault report of an online table to the reports channel (docs/architecture.md, Room server, Fault report). The account server asks through the Worker's RPC entrypoint (rpc.ts) with the text and the
// JSON file: the bot adds nothing, turns every mention off and keeps no copy. Unset `FAULT_REPORTS_CHANNEL_ID`, nothing is posted.
import { checkDiscord, discordFetch, type Env } from "./env.ts";

export type ReportInput = { summary: string; json: string };
export type ReportOutcome = { ok: true } | { ok: false; reason: "not-configured" | "unavailable"; message: string };

export const REPORT_FILE = "report.json";

export async function postReport(env: Env, input: ReportInput): Promise<ReportOutcome> {
  const channel = env.FAULT_REPORTS_CHANNEL_ID;
  if (!channel) return { ok: false, reason: "not-configured", message: "The bot has no fault reports channel set" };
  try {
    const data = new FormData();
    data.set("payload_json", JSON.stringify({ content: input.summary.slice(0, 1800), allowed_mentions: { parse: [] }, attachments: [{ id: 0, filename: REPORT_FILE }] }));
    data.set("files[0]", new Blob([input.json], { type: "application/json" }), REPORT_FILE);
    await checkDiscord(await discordFetch(env, "POST", `/channels/${channel}/messages`, { body: data }), "the report post");
    return { ok: true };
  } catch (error) {
    console.error("Posting the fault report failed", error);
    return { ok: false, reason: "unavailable", message: error instanceof Error ? error.message : "The post failed" };
  }
}

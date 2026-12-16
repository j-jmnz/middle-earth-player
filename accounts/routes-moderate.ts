// `POST /bot/moderate`: what a moderator does in Discord (docs/discord-issues.md, Moderate chat): ban an account from chat or from online play, lift a ban, reset a display name, close a report. Only the bot calls it, with the
// shared key (`MODERATION_KEY`, a Worker secret on both sides) as a bearer token; the bot checks the moderator's permission itself. A ban names a public id and holds a keyed hash (store-chat.ts), never an account id.
import type { Call } from "./auth.ts";
import { isReason } from "./chat-types.ts";
import { fail, json, readObject } from "./http.ts";
import { sameKey } from "./routes-bot.ts";
import { addBan, closeReport, liftBans } from "./store-chat.ts";
import { PUBLIC_ID, resetName } from "./store-profiles.ts";
import { retirePostsOf } from "./table-post.ts";

const DAY = 24 * 60 * 60 * 1000;
/** The longest a ban with an end runs, in days. A longer one is a ban with no end. */
const MAX_DAYS = 3650;
const MAX_TEXT = 200;

export async function moderate(call: Call): Promise<Response> {
  const expected = call.env.MODERATION_KEY;
  if (!expected) return fail(503, "unavailable", "Moderation is not set up");
  const given = /^Bearer (\S+)$/.exec(call.request.headers.get("authorization") ?? "")?.[1] ?? "";
  if (!(await sameKey(given, expected))) return fail(401, "unauthorized", "The key is missing or wrong");
  const body = await readObject(call.request);
  const action = body?.["action"];
  const publicId = body?.["publicId"];
  const db = call.env.DB;
  if (action === "close") {
    const reportId = body?.["reportId"];
    if (typeof reportId !== "number" || !Number.isInteger(reportId)) return fail(400, "bad_request", "Send { reportId }");
    return json({ ok: await closeReport(db, reportId) });
  }
  if (typeof publicId !== "string" || !PUBLIC_ID.test(publicId)) return fail(400, "bad_request", "Send { publicId } as a public id");
  if (action === "resetName") {
    if (!(await resetName(db, publicId))) return fail(404, "not_found", "No such player");
    // The posts that hold the old name (the player's open table, the game it plays) are deleted.
    const owner = await db.prepare("SELECT account_id FROM profiles WHERE public_id = ?").bind(publicId).first<{ account_id: string }>();
    if (owner) await retirePostsOf(call.env, owner.account_id).catch(() => undefined);
    return json({ ok: true });
  }
  const key = call.env.BAN_KEY;
  if (!key) return fail(503, "unavailable", "Bans are not set up");
  const scope = body?.["scope"];
  if (action === "lift") {
    if (scope !== undefined && scope !== null && scope !== "chat" && scope !== "play") return fail(400, "bad_request", "scope is chat or play");
    return json({ ok: true, ended: await liftBans(db, key, publicId, scope ?? null, call.now) });
  }
  if (action !== "ban") return fail(400, "bad_request", "action is ban, lift, resetName or close");
  const reason = body?.["reason"];
  const days = body?.["days"];
  const text = typeof body?.["text"] === "string" ? body["text"].replace(/\s+/g, " ").trim().slice(0, MAX_TEXT) : "";
  if ((scope !== "chat" && scope !== "play") || !isReason(reason)) return fail(400, "bad_request", "Send scope (chat or play) and a reason from the list");
  if (days !== null && days !== undefined && (typeof days !== "number" || !(days > 0))) return fail(400, "bad_request", "days is a positive number, or none for a ban with no end");
  const until = typeof days === "number" && days <= MAX_DAYS ? call.now + Math.ceil(days * DAY) : null;
  const reportId = typeof body?.["reportId"] === "number" ? body["reportId"] : null;
  const done = await addBan(db, key, publicId, { scope, reason, text, until, reportId }, call.now);
  return done ? json({ ok: true, until }) : fail(404, "not_found", "No such player");
}

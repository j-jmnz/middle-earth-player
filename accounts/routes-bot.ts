// `POST /bot/feats`: the read the bot's `/feats` command makes (docs/discord-issues.md, The /feats command). The bot sends the Discord id that Discord gave it for the member who ran the command, with the shared key
// (`FEATS_READ_KEY`, a Worker secret on both sides) as a bearer token; the answer is `{ linked: false }` or the account's feats, printed achievements and the time of its last upload (or `{ linked: true, limited }` for a public copy asked too often). A member never calls this:
// the bot does, and the key is the only way in, so no member reads another member's feats by any id. It is a plain HTTPS call and not a service binding because the bot is one deployment that two account targets
// would both have to be bound to, and a binding from the bot to a Worker that is not deployed yet fails the bot's deploy.
import type { Call } from "./auth.ts";
import { sha256hex } from "./encode.ts";
import { countRequest } from "./rates.ts";
import { fail, json, readObject } from "./http.ts";
import { accountOfIdentity } from "./store-accounts.ts";
import { lastUpload, listFeats, listPrinted } from "./store-feats.ts";

/** A Discord id is a snowflake: digits only. */
const SNOWFLAKE = /^\d{5,25}$/;

/** Whether two secrets are equal, compared as hashes so the time does not tell where they differ. */
export async function sameKey(given: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([sha256hex(given), sha256hex(expected)]);
  let difference = a.length ^ b.length;
  for (let at = 0; at < a.length; at += 1) difference |= a.charCodeAt(at) ^ b.charCodeAt(at);
  return difference === 0;
}

export async function readFeatsForBot(call: Call): Promise<Response> {
  const expected = call.env.FEATS_READ_KEY;
  if (!expected) return fail(503, "unavailable", "The bot read is not set up");
  const given = /^Bearer (\S+)$/.exec(call.request.headers.get("authorization") ?? "")?.[1] ?? "";
  if (!(await sameKey(given, expected))) return fail(401, "unauthorized", "The key is missing or wrong");
  const body = await readObject(call.request);
  const discordId = body?.["discordId"];
  if (typeof discordId !== "string" || !SNOWFLAKE.test(discordId)) return fail(400, "bad_request", "Send { discordId } as the digits of a Discord id");
  const accountId = await accountOfIdentity(call.env.DB, "discord", discordId);
  if (!accountId) return json({ linked: false });
  const db = call.env.DB;
  // A read that is for a public copy (`share: true`) counts against the account's `share` rate, so the bot, which keeps no state, cannot be made to fill #feats.
  if (body?.["share"] === true) {
    const rate = await countRequest(db, accountId, "share", call.now);
    if (!rate.ok) return json({ linked: true, limited: { retryAfter: rate.retryAfter } });
  }
  return json({ linked: true, feats: await listFeats(db, accountId), printed: await listPrinted(db, accountId), lastUpload: await lastUpload(db, accountId) });
}

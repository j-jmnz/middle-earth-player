// Remind on Discord (docs/architecture.md, Accounts, Reminders; docs/plans/online-multiplayer.md, 14). `POST /rooms/remind` `{ room }` has the bot send the other seat of the table one direct message; `GET` and `PUT /profile/remind`
// read and set the player's switch "Let players remind me on Discord". A reminder is only ever the answer to this request, which the app sends on a player's tap: no timer, no room event and no schedule sends one.
//
// The message holds the scenario, the name of the player who waits and the table's link, worded by the bot from ids, and mentions no one. The server checks that the caller holds a seat and the other seat is held, that the
// table is not closed, that the other player has a Discord sign-in, has the switch on and has no block with the caller, and the limit (one in ten minutes from one player at one table, `REMIND_GAP_MS`, and ten taps an hour,
// `RATES.remind`). A block and a switched-off setting give the one answer `cannot_remind`, so the caller learns nothing of either. The server runs no rule and cannot know whose decision the table waits for: the app shows the
// button only while the other player decides or is away, and the limit bounds a changed app. For the same reason the round and the phase come from the sender's app, as `at` (`remind-at.ts`: a whole round and one word of a fixed
// list, checked strictly); a request without it sends the message without them, and an app built before it sends none.
import { limited, signedIn } from "./auth.ts";
import { fail, json, readObject } from "./http.ts";
import { inviteLink } from "./invite-link.ts";
import { REMIND_GAP_MS } from "./limits.ts";
import { readRemindAt } from "./remind-at.ts";
import { isRoomCode } from "./room-code.ts";
import { readProfile } from "./store-profiles.ts";
import { claimReminder, discordIdOf, pairAt, readSetting, releaseReminder, writeSetting } from "./store-reminders.ts";

/** The sentences a person reads: the app shows `message` as it is, so each is plain and says what the player can do. */
export const REMIND_WORDS = {
  not_at_table: "You and another player must both hold a seat at this table.",
  cannot: "This player cannot get reminders.",
  no_discord: "This player did not sign in with Discord, so the bot cannot send them a message.",
  too_soon: "You sent this player a reminder not long ago.",
  dms_closed: "The bot cannot send this player a direct message. Their Discord settings do not allow it.",
  unavailable: "The reminder was not sent. Try again later.",
} as const;

/**
 * Body `{ room }` or `{ room, at: { round, phase } }`. 200 `{ sent: true, nextAt }` when the message went (`nextAt`: the time the next one from this table is allowed). Refused with `bad_request`, `forbidden` (the caller holds no seat there, or no other player does),
 * `cannot_remind` (409: the other player left reminders off or either blocked the other), `no_discord` (409), `remind_too_soon` (429, `nextAt`), `dms_closed` (409; the limit is not used) or `unavailable` (503; the limit is not used).
 */
export const postRemind = signedIn(async (call) => {
  const refused = await limited(call, "remind");
  if (refused) return refused;
  const { env, session, now } = call;
  const body = (await readObject(call.request)) ?? {};
  const room = body["room"];
  if (!isRoomCode(room)) return fail(400, "bad_request", "room is the room code");
  const at = readRemindAt(body["at"]);
  if (at === undefined) return fail(400, "bad_request", "at is a round and a phase");
  const pair = await pairAt(env.DB, room, session.accountId);
  if (!pair || pair.target === null || pair.state === "closed") return fail(403, "forbidden", REMIND_WORDS.not_at_table);
  const { target } = pair;
  const setting = await readSetting(env.DB, target);
  if (pair.blocked || !setting.on) return fail(409, "cannot_remind", REMIND_WORDS.cannot);
  const discordId = await discordIdOf(env.DB, target);
  if (discordId === null) return fail(409, "no_discord", REMIND_WORDS.no_discord);
  const sender = await readProfile(env.DB, session.accountId, now);
  if (sender.displayName === null) return fail(409, "no_name", "Pick a display name first");
  if (!env.BOT) return fail(503, "unavailable", REMIND_WORDS.unavailable);
  const claim = await claimReminder(env.DB, session.accountId, room, now);
  if (!claim.ok) return fail(429, "remind_too_soon", REMIND_WORDS.too_soon, { nextAt: claim.nextAt });
  const sent = await env.BOT.remind({ discordId, scenarioId: pair.scenarioId, senderName: sender.displayName, link: inviteLink(env.WEB_ORIGIN, room), ...(at ? { at } : {}) }).catch(() => null);
  if (!sent?.ok) {
    await releaseReminder(env.DB, session.accountId, room, now, claim.previous);
    return sent?.reason === "dms-closed" ? fail(409, "dms_closed", REMIND_WORDS.dms_closed) : fail(503, "unavailable", REMIND_WORDS.unavailable);
  }
  return json({ sent: true, nextAt: now + REMIND_GAP_MS });
});

/** `{ on, discord }`: the switch and whether the account has a Discord sign-in. */
export const getRemind = signedIn(async (call) => {
  const refused = await limited(call, "profile");
  return refused ?? json(await readSetting(call.env.DB, call.session.accountId));
});

/** Body `{ on }`. The answer is `{ on, discord }` as `GET` gives it. */
export const putRemind = signedIn(async (call) => {
  const refused = await limited(call, "profile");
  if (refused) return refused;
  const on = (await readObject(call.request))?.["on"];
  if (typeof on !== "boolean") return fail(400, "bad_request", "on is true or false");
  await readProfile(call.env.DB, call.session.accountId, call.now);
  await writeSetting(call.env.DB, call.session.accountId, on);
  return json(await readSetting(call.env.DB, call.session.accountId));
});

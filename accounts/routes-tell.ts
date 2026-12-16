// The setting Tell me on Discord when a public table opens (docs/architecture.md, Accounts, Tell me on Discord): `GET` and `PUT /profile/tell`, the answer `{ on, discord }` as the reminder's setting gives it. The messages
// are sent when a public table's post is made (table-tell.ts), never by a request of this route.
import { limited, signedIn } from "./auth.ts";
import { fail, json, readObject } from "./http.ts";
import { readProfile } from "./store-profiles.ts";
import { readTell, writeTell } from "./store-tell.ts";

/** `{ on, discord }`: the switch and whether the account has a Discord sign-in. */
export const getTell = signedIn(async (call) => {
  const refused = await limited(call, "profile");
  return refused ?? json(await readTell(call.env.DB, call.session.accountId));
});

/** Body `{ on }`. The answer is `{ on, discord }` as `GET` gives it. */
export const putTell = signedIn(async (call) => {
  const refused = await limited(call, "profile");
  if (refused) return refused;
  const on = (await readObject(call.request))?.["on"];
  if (typeof on !== "boolean") return fail(400, "bad_request", "on is true or false");
  await readProfile(call.env.DB, call.session.accountId, call.now);
  await writeTell(call.env.DB, call.session.accountId, on, call.now);
  return json(await readTell(call.env.DB, call.session.accountId));
});

// The player's public side: `GET /profile` answers the public id and the display name, `PUT /profile/name` picks or changes the name (docs/architecture.md, Accounts, Online tables).
import { limited, signedIn } from "./auth.ts";
import { fail, json, readObject } from "./http.ts";
import { NAME_CHANGE_MS, NAME_MAX, NAME_MIN } from "./limits.ts";
import { readName, type NameFault } from "./name-rules.ts";
import { readProfile, setName, type Profile } from "./store-profiles.ts";

/** What a client reads of a profile. The account id is not in it. */
export function profileBody(profile: Profile): { publicId: string; displayName: string | null; nextChangeAt: number | null } {
  return { publicId: profile.publicId, displayName: profile.displayName, nextChangeAt: profile.nextChangeAt };
}

const FAULTS: Record<NameFault, string> = {
  too_short: `A name has at least ${NAME_MIN} characters`,
  too_long: `A name has at most ${NAME_MAX} characters`,
  characters: "A name has letters and digits, and inside it a space, a hyphen or an apostrophe",
  spaces: "A name has one space at most",
};

export const getProfile = signedIn(async (call) => {
  const refused = await limited(call, "profile");
  if (refused) return refused;
  return json(profileBody(await readProfile(call.env.DB, call.session.accountId, call.now)));
});

/** Body `{ name }`. 400 `bad_request` with `reason` for a name the rules refuse; 409 `name_taken` when another player's name has the same folded key; 409 `name_too_soon` with `nextChangeAt` inside the seven days. */
export const putName = signedIn(async (call) => {
  const refused = await limited(call, "name");
  if (refused) return refused;
  const body = await readObject(call.request);
  const read = readName(body?.["name"]);
  if ("fault" in read) return fail(400, "bad_request", FAULTS[read.fault], { reason: read.fault });
  const result = await setName(call.env.DB, call.session.accountId, read.name, call.now);
  if (result.ok) return json(profileBody(result.profile));
  if (result.reason === "taken") return fail(409, "name_taken", "Another player has this name or one that looks like it");
  const response = fail(409, "name_too_soon", `A name changes once in ${NAME_CHANGE_MS / 86_400_000} days`, { nextChangeAt: result.nextChangeAt });
  response.headers.set("retry-after", String(Math.max(1, Math.ceil((result.nextChangeAt - call.now) / 1000))));
  return response;
});

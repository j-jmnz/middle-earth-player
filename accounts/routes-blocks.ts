// Block (docs/architecture.md, Accounts, Public tables): `GET /blocks` lists the players the account blocked, `POST /blocks` `{ publicId }` blocks one and `DELETE /blocks?id=<public id>` unblocks one. The blocked player is
// never told: no answer, row or message names a block to anyone but the blocker.
import { limited, signedIn } from "./auth.ts";
import { fail, json, readObject } from "./http.ts";
import { addBlock, listBlocks, removeBlock } from "./store-blocks.ts";
import { PUBLIC_ID } from "./store-profiles.ts";

/** `{ blocks: [{ publicId, displayName, blockedAt }] }`, the newest first. */
export const getBlocks = signedIn(async (call) => {
  const refused = await limited(call, "block");
  return refused ?? json({ blocks: await listBlocks(call.env.DB, call.session.accountId) });
});

/** Body `{ publicId }`. 204 when the player is blocked (also when they already were); `bad_request` for an id that is no public id or one's own; `not_found` for an id no account holds; `conflict` at 200 blocks. */
export const postBlock = signedIn(async (call) => {
  const refused = await limited(call, "block");
  if (refused) return refused;
  const publicId = (await readObject(call.request))?.["publicId"];
  if (typeof publicId !== "string" || !PUBLIC_ID.test(publicId)) return fail(400, "bad_request", "publicId is the player's public id");
  const done = await addBlock(call.env.DB, call.session.accountId, publicId, call.now);
  if (done.ok) return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  if (done.reason === "self") return fail(400, "bad_request", "A player cannot block themselves");
  return done.reason === "unknown_player" ? fail(404, "not_found", "No such player") : fail(409, "conflict", "At most 200 blocked players: unblock one first");
});

/** 204 whether or not the player was blocked, so a second Unblock is not an error. */
export const deleteBlock = signedIn(async (call) => {
  const refused = await limited(call, "block");
  if (refused) return refused;
  const id = call.url.searchParams.get("id");
  if (id === null || !PUBLIC_ID.test(id)) return fail(400, "bad_request", "id is the player's public id");
  await removeBlock(call.env.DB, call.session.accountId, id);
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
});

// The answers a deferred interaction gets later (https://docs.discord.com/developers/interactions/receiving-and-responding): the interaction's token, not the bot's, edits the reply the bot deferred, for 15
// minutes. `/feats` replies in its own words and, for one feat, with the card as a file.
import { DISCORD_API, type Env } from "./env.ts";

/** What a reply holds: text, embeds and components (an empty list takes the earlier ones away), and mentions turned off. */
export type ReplyBody = { content?: string; embeds?: unknown[]; components?: unknown[]; attachments?: { id: number; filename: string }[] };

/** Replaces the deferred reply. With `file`, the body goes as `payload_json` beside the file, as a message with an attachment does. */
export async function editOriginal(env: Env, interactionToken: string, body: ReplyBody, file?: { name: string; bytes: Uint8Array }): Promise<void> {
  const payload = { content: "", embeds: [], components: [], ...body, allowed_mentions: { parse: [] } };
  let init: RequestInit;
  if (file) {
    const form = new FormData();
    form.set("payload_json", JSON.stringify(payload));
    form.set("files[0]", new Blob([file.bytes as Uint8Array<ArrayBuffer>], { type: "image/png" }), file.name);
    init = { method: "PATCH", body: form };
  } else {
    init = { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) };
  }
  const response = await fetch(`${DISCORD_API}/webhooks/${env.DISCORD_APPLICATION_ID}/${interactionToken}/messages/@original`, init);
  if (!response.ok) throw new Error(`Discord edit of the reply answered ${response.status}: ${await response.text()}`);
}

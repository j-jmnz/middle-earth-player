// Tells one player a public table opened (docs/discord-issues.md, Tell me on Discord; docs/architecture.md, Accounts, Tell me on Discord). The account server asks through the Worker's RPC entrypoint (rpc.ts) for each player who
// turned Tell me on Discord when a public table opens on, with the Discord id of the player, the scenario id, the difficulty, the host's display name and the invite link. This file words the message from its own lists:
// an embed with the scenario, the difficulty and the host, one line that says why the player got it and how to stop, and a link button Join the table. A direct message has no mention to turn on, and `allowed_mentions` is off
// all the same. It is sent as a reminder is (direct.ts): no permission and no server channel.
import { directMessage, linkPayload, LINK, SNOWFLAKE, type DirectOutcome } from "./direct.ts";
import type { Env } from "./env.ts";
import { levelOf } from "./level.ts";
import { SCENARIO_NAMES } from "./share-names.generated.ts";

export type TellOpenInput = { discordId: string; scenarioId: string; difficulty: string | null; startingResources?: number; hostName: string; link: string };
export type TellOpenOutcome = { ok: true } | { ok: false; reason: "unknown-id" | "dms-closed" | "unavailable"; message: string };

const DIFFICULTY = /^[A-Za-z0-9 _-]{1,24}$/;
const NAME = /^[\p{L}\p{Nd}][\p{L}\p{Nd} '-]{0,39}$/u;
export const TELL_NOTE = "You get this message because Tell me on Discord when a public table opens is on in the app's Settings. You get at most three a day.";
export const TELL_LABEL = "Join the table";

/** A name with the characters Discord reads as markdown made plain, so a name is never a link or a style. */
const escapeMarkdown = (text: string): string => text.replace(/[\\*_~`|[\]()<>#:@]/g, "\\$&");

/** The message of an opened table. Plain, so a test reads it. */
export function tellOpenMessage(scenarioName: string, input: TellOpenInput): { title: string; description: string; footer: string } {
  const level = levelOf(input.difficulty, input.startingResources);
  return { title: `A public table opened: ${scenarioName}`, description: `${escapeMarkdown(input.hostName)} waits for a second player.${level}`, footer: TELL_NOTE };
}

export async function tellOpen(env: Env, input: TellOpenInput): Promise<TellOpenOutcome> {
  const scenario = Object.prototype.hasOwnProperty.call(SCENARIO_NAMES, input.scenarioId) ? SCENARIO_NAMES[input.scenarioId] : undefined;
  const level = input.difficulty === null || (typeof input.difficulty === "string" && DIFFICULTY.test(input.difficulty));
  if (!scenario || !level || !SNOWFLAKE.test(input.discordId) || !NAME.test(input.hostName) || !LINK.test(input.link)) return { ok: false, reason: "unknown-id", message: "The player, the scenario, the difficulty, the name or the link is not one the bot knows" };
  const sent: DirectOutcome = await directMessage(env, input.discordId, linkPayload(tellOpenMessage(scenario[0], input), TELL_LABEL, input.link), "the table message");
  return sent;
}

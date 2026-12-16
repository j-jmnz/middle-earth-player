// Posts a game that spectators can watch to the spectate channel and takes the post back (docs/architecture.md, Accounts, Public tables). The account server asks through the Worker's RPC entrypoint (rpc.ts) when the
// game of a public table with Spectators and Announce on starts, with the scenario id, difficulty, the two players' display names and the table's link; this file words the post from its own lists: an embed with the
// game, one line that says when the post goes, and a link button Watch. With `SPECTATE_ROLE_ID` set the post's content mentions that role and only that role may be pinged; without it every mention is off. Unset
// `SPECTATE_CHANNEL_ID`, nothing is posted. The post is deleted with `removePost` (feat-post.ts) when the game ends or the table closes.
import { checkDiscord, discordFetch, type Env } from "./env.ts";
import { SCENARIO_NAMES } from "./share-names.generated.ts";

export type SpectateInput = { scenarioId: string; difficulty: string | null; names: [string, string]; link: string };
export type SpectateOutcome = { ok: true; channelId: string; messageId: string } | { ok: false; reason: "not-configured" | "unknown-id" | "unavailable"; message: string };

const LINK = /^https?:\/\/[A-Za-z0-9.-]+(?::\d+)?\/[A-Za-z0-9\-._~/%?=&#]{1,200}$/;
const ROLE = /^\d{1,25}$/;
const DIFFICULTY = /^[A-Za-z0-9 _-]{1,24}$/;
const NAME_MAX = 40;
export const SPECTATE_NOTE = "The post is removed when the game ends.";
export const WATCH_LABEL = "Watch";

const validName = (name: unknown): name is string => typeof name === "string" && name.length > 0 && [...name].length <= NAME_MAX && !/\p{C}/u.test(name);

/** The message of a game: the embed's title and text. Plain, so a test reads it. */
export function spectateMessage(scenarioName: string, input: SpectateInput): { title: string; description: string; footer: string } {
  const level = input.difficulty ? ` ${input.difficulty} difficulty.` : "";
  return { title: `Watch: ${scenarioName}`, description: `${input.names[0]} and ${input.names[1]} play.${level}`, footer: SPECTATE_NOTE };
}

export async function postSpectate(env: Env, input: SpectateInput): Promise<SpectateOutcome> {
  const channel = env.SPECTATE_CHANNEL_ID;
  if (!channel) return { ok: false, reason: "not-configured", message: "The bot has no spectate channel set" };
  const scenario = Object.prototype.hasOwnProperty.call(SCENARIO_NAMES, input.scenarioId) ? SCENARIO_NAMES[input.scenarioId] : undefined;
  const names: unknown = input.names;
  const named = Array.isArray(names) && names.length === 2 && names.every(validName);
  const level = input.difficulty === null || (typeof input.difficulty === "string" && DIFFICULTY.test(input.difficulty));
  if (!scenario || !named || !level || typeof input.link !== "string" || !LINK.test(input.link)) return { ok: false, reason: "unknown-id", message: "The scenario, a name or the link is not one the bot knows" };
  const text = spectateMessage(scenario[0], input);
  // A role id that is not a number is as good as none: the post then mentions nobody.
  const role = env.SPECTATE_ROLE_ID && ROLE.test(env.SPECTATE_ROLE_ID) ? env.SPECTATE_ROLE_ID : null;
  const payload = {
    ...(role ? { content: `<@&${role}>` } : {}),
    embeds: [{ title: text.title, description: text.description, footer: { text: text.footer } }],
    components: [{ type: 1, components: [{ type: 2, style: 5, label: WATCH_LABEL, url: input.link }] }],
    allowed_mentions: role ? { roles: [role] } : { parse: [] },
  };
  try {
    const response = await checkDiscord(await discordFetch(env, "POST", `/channels/${channel}/messages`, { body: JSON.stringify(payload), headers: { "content-type": "application/json" } }), "the spectate post");
    return { ok: true, channelId: channel, messageId: ((await response.json()) as { id: string }).id };
  } catch (error) {
    console.error("Posting the spectate post failed", error);
    return { ok: false, reason: "unavailable", message: error instanceof Error ? error.message : "The post failed" };
  }
}

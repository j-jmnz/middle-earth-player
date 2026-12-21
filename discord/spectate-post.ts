// Posts a game that spectators can watch to the spectate channel and takes the post back (docs/architecture.md, Accounts, Public tables). The account server asks through the Worker's RPC entrypoint (rpc.ts) when the
// game of a public table with Spectators and Announce on starts, with the scenario id, difficulty, the two players' display names and the table's link; this file words the post from its own lists: an embed with the
// game, one line that says when the post goes, and a link button Watch. With `SPECTATE_ROLE_ID` set the post's content mentions that role and only that role may be pinged; without it every mention is off. Unset
// `SPECTATE_CHANNEL_ID`, nothing is posted. The post is never deleted for a game: `editSpectate` edits it to its last state and takes the Watch button off once the game is not in play (user instruction, 2026-12-16).
import type { Env } from "./env.ts";
import { levelOf } from "./level.ts";
import { SCENARIO_NAMES } from "./share-names.generated.ts";
import { editEmbed, LINK, postEmbed, STATE_WORDS, type EditOutcome } from "./table-post.ts";

export type SpectateInput = { scenarioId: string; difficulty: string | null; startingResources?: number; names: [string, string]; link: string };
export type SpectateOutcome = { ok: true; channelId: string; messageId: string } | { ok: false; reason: "not-configured" | "unknown-id" | "unavailable"; message: string };

const ROLE = /^\d{1,25}$/;
const DIFFICULTY = /^[A-Za-z0-9 _-]{1,24}$/;
// The shape of a display name the account server accepts (accounts/name-rules.ts): letters and digits, inside the name a space, a hyphen and an apostrophe, at most 20 characters.
const NAME_MAX = 20;
const NAME = /^[\p{L}\p{Nd}][\p{L}\p{Nd} '-]*$/u;
export const SPECTATE_NOTE = "This post shows the game's last state.";
/** What a post for watchers says it is: a game in play, or the one state it ends in. */
export type SpectateState = "playing" | "over" | "closed";
export const SPECTATE_STATES: readonly SpectateState[] = ["playing", "over", "closed"];
export type SpectateEdit = { channelId: string; messageId: string; state: SpectateState; game: SpectateInput };
export const WATCH_LABEL = "Watch";

const validName = (name: unknown): name is string => typeof name === "string" && name.length > 0 && [...name].length <= NAME_MAX && NAME.test(name);

/** A name with the characters Discord reads as markdown made plain, so a name is never a link or a style. */
const escapeMarkdown = (text: string): string => text.replace(/[\\*_~`|[\]()<>#:@]/g, "\\$&");

/** The message of a game: the embed's title and text. Plain, so a test reads it. */
export function spectateMessage(scenarioName: string, input: SpectateInput, state: SpectateState = "playing"): { title: string; description: string; footer: string } {
  const level = levelOf(input.difficulty, input.startingResources);
  const who = `${escapeMarkdown(input.names[0])} and ${escapeMarkdown(input.names[1])}`;
  if (state !== "playing") return { title: `Game: ${scenarioName}`, description: `${who} played.${level} ${STATE_WORDS[state]}`, footer: SPECTATE_NOTE };
  return { title: `Watch: ${scenarioName}`, description: `${who} play.${level}`, footer: SPECTATE_NOTE };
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
  return postEmbed(env, channel, payload, "the spectate post");
}

/** Edits a game's message in the spectate channel to a state, with no Watch button once the game is not in play. The role's mention is left as it was (an edit sends no ping). `gone` for a message Discord no longer has. */
export async function editSpectate(env: Env, edit: SpectateEdit): Promise<EditOutcome> {
  const input = edit.game;
  const scenario = Object.prototype.hasOwnProperty.call(SCENARIO_NAMES, input.scenarioId) ? SCENARIO_NAMES[input.scenarioId] : undefined;
  const names: unknown = input.names;
  const named = Array.isArray(names) && names.length === 2 && names.every(validName);
  const level = input.difficulty === null || (typeof input.difficulty === "string" && DIFFICULTY.test(input.difficulty));
  const known = SPECTATE_STATES.includes(edit.state) && /^\d{15,25}$/.test(edit.messageId) && edit.channelId === env.SPECTATE_CHANNEL_ID;
  if (!scenario || !named || !level || !known || typeof input.link !== "string" || !LINK.test(input.link)) return { ok: false, reason: "unknown-id", message: "The game, the message or the state is not one the bot knows" };
  const text = spectateMessage(scenario[0], input, edit.state);
  const payload = {
    embeds: [{ title: text.title, description: text.description, footer: { text: text.footer } }],
    components: edit.state === "playing" ? [{ type: 1, components: [{ type: 2, style: 5, label: WATCH_LABEL, url: input.link }] }] : [],
    allowed_mentions: { parse: [] },
  };
  return editEmbed(env, edit.channelId, edit.messageId, payload, "the spectate post");
}

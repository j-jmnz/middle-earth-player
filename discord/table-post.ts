// Posts an open public table to `#tables` and takes the post back (docs/architecture.md, Accounts, Public tables). The account server asks through the Worker's RPC entrypoint (rpc.ts) with the scenario id, difficulty, the
// host's display name, whether Spectators is on and the invite link, and this file words the post from its own lists: an embed with the table, one line that says when the post goes, and a link button that opens the invite link.
// Every mention is turned off, so a display name pings no one. Unset `TABLES_CHANNEL_ID`, nothing is posted. The post is never deleted for a table: `editTable` edits it to the table's last state (full, started, over, closed) and takes the Join button off once the seat cannot be taken (user instruction, 2026-12-16); only an account's deletion deletes it (`removePost`, feat-post.ts).
import { checkDiscord, discordFetch, type Env } from "./env.ts";
import { LINK } from "./direct.ts";
import { levelOf } from "./level.ts";
import { SCENARIO_NAMES } from "./share-names.generated.ts";

export type TableInput = { scenarioId: string; difficulty: string | null; startingResources?: number; hostName: string; spectators: boolean; link: string };
export type TableOutcome = { ok: true; channelId: string; messageId: string } | { ok: false; reason: "not-configured" | "unknown-id" | "unavailable"; message: string };

export { LINK };
export const POST_NOTE = "This post shows the table's last state.";
export const JOIN_LABEL = "Join the table";

/** What a table post says it is: a seat to take, or the one state a table ends in. */
export type TableState = "open" | "full" | "started" | "over" | "closed";
export const TABLE_STATES: readonly TableState[] = ["open", "full", "started", "over", "closed"];
/** The one sentence of each state after the table was open. */
export const STATE_WORDS: Record<Exclude<TableState, "open">, string> = {
  full: "This table is full.",
  started: "The game started.",
  over: "The game is over.",
  closed: "This table is closed.",
};
/** What the bot answers to an edit: `gone` is a message Discord no longer has (the bot does nothing more), `unavailable` a failure worth trying again. */
export type EditOutcome = { ok: true } | { ok: false; reason: "gone" | "unknown-id" | "unavailable"; message: string };
export type TableEdit = { channelId: string; messageId: string; state: TableState; table: TableInput };

/** The message of a table in a state: the embed's title and text. An open table says who waits; every other state keeps the scenario, difficulty and host and says its one state in words. Plain, so a test reads it. */
export function tableMessage(scenarioName: string, input: TableInput, state: TableState = "open"): { title: string; description: string; footer: string } {
  const level = levelOf(input.difficulty, input.startingResources);
  if (state !== "open") return { title: `Table: ${scenarioName}`, description: `Hosted by ${input.hostName}.${level} ${STATE_WORDS[state]}`, footer: POST_NOTE };
  const watch = input.spectators ? " Spectators can watch." : "";
  return { title: `Open table: ${scenarioName}`, description: `${input.hostName} waits for a second player.${level}${watch}`, footer: POST_NOTE };
}

const NAME = /^[\p{L}\p{Nd}][\p{L}\p{Nd} '-]*$/u;
const IDENTIFIER = /^\d{15,25}$/;

/** The embed and buttons of a table in a state: a Join button only while the seat can be taken. */
function tablePayload(scenarioName: string, input: TableInput, state: TableState) {
  const text = tableMessage(scenarioName, input, state);
  return {
    embeds: [{ title: text.title, description: text.description, footer: { text: text.footer } }],
    components: state === "open" ? [{ type: 1, components: [{ type: 2, style: 5, label: JOIN_LABEL, url: input.link }] }] : [],
    allowed_mentions: { parse: [] },
  };
}

export async function postTable(env: Env, input: TableInput): Promise<TableOutcome> {
  const channel = env.TABLES_CHANNEL_ID;
  if (!channel) return { ok: false, reason: "not-configured", message: "The bot has no tables channel set" };
  const scenario = Object.prototype.hasOwnProperty.call(SCENARIO_NAMES, input.scenarioId) ? SCENARIO_NAMES[input.scenarioId] : undefined;
  if (!scenario || !LINK.test(input.link)) return { ok: false, reason: "unknown-id", message: "The scenario or the link is not one the bot knows" };
  return postEmbed(env, channel, tablePayload(scenario[0], input, "open"), "the table post");
}

/** Edits a table's message in its channel to a state. The bot edits only a message in its own tables channel; a message Discord no longer has answers `gone`, and the bot does nothing more. */
export async function editTable(env: Env, edit: TableEdit): Promise<EditOutcome> {
  const input = edit.table;
  const scenario = Object.prototype.hasOwnProperty.call(SCENARIO_NAMES, input.scenarioId) ? SCENARIO_NAMES[input.scenarioId] : undefined;
  const named = typeof input.hostName === "string" && input.hostName.length > 0 && [...input.hostName].length <= 20 && NAME.test(input.hostName);
  const known = TABLE_STATES.includes(edit.state) && IDENTIFIER.test(edit.messageId) && edit.channelId === env.TABLES_CHANNEL_ID;
  if (!scenario || !named || !known || !LINK.test(input.link)) return { ok: false, reason: "unknown-id", message: "The table, the message or the state is not one the bot knows" };
  return editEmbed(env, edit.channelId, edit.messageId, tablePayload(scenario[0], input, edit.state), "the table post");
}

/** Edits a message to a payload and answers with `gone` for a 404. */
export async function editEmbed(env: Env, channel: string, messageId: string, payload: unknown, what: string): Promise<EditOutcome> {
  try {
    const response = await discordFetch(env, "PATCH", `/channels/${channel}/messages/${messageId}`, { body: JSON.stringify(payload), headers: { "content-type": "application/json" } });
    if (response.status === 404) {
      console.error(`Editing ${what} found no message`);
      return { ok: false, reason: "gone", message: "Discord has no such message" };
    }
    await checkDiscord(response, what);
    return { ok: true };
  } catch (error) {
    console.error(`Editing ${what} failed`, error);
    return { ok: false, reason: "unavailable", message: error instanceof Error ? error.message : "The edit failed" };
  }
}

/** Posts a payload to a channel and answers with its message, or why not. */
export async function postEmbed(env: Env, channel: string, payload: unknown, what: string): Promise<TableOutcome> {
  try {
    const response = await checkDiscord(await discordFetch(env, "POST", `/channels/${channel}/messages`, { body: JSON.stringify(payload), headers: { "content-type": "application/json" } }), what);
    return { ok: true, channelId: channel, messageId: ((await response.json()) as { id: string }).id };
  } catch (error) {
    console.error(`Posting ${what} failed`, error);
    return { ok: false, reason: "unavailable", message: error instanceof Error ? error.message : "The post failed" };
  }
}

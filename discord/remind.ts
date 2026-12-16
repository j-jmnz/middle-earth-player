// Sends one reminder as a direct message (docs/architecture.md, Accounts, Reminders; docs/discord-issues.md, Reminders). The account server asks through the Worker's RPC entrypoint (rpc.ts) after a player tapped Remind on
// Discord, with the Discord id of the player who gets it, the scenario id, the name of the player who waits and the invite link. This file words the message from its own lists: an embed that says who waits and for which
// scenario, one line that says why the player got it and how to stop, and a link button to the table. A direct message has no mention to turn on, and `allowed_mentions` is off all the same. The bot needs no permission for
// it; Discord refuses (50007) when the player has no server with the bot or takes no direct messages from server members, which the answer names `dms-closed`.
import { DiscordError, checkDiscord, discordFetch, type Env } from "./env.ts";
import { SCENARIO_NAMES } from "./share-names.generated.ts";

/** The words of the phases a reminder may name, by the word the account server passes (accounts/remind-at.ts, `REMIND_PHASES`: scripts/accounts/remind-at-contract.test.ts holds the lists equal). The bot prints only these. */
export const REMIND_PHASE_WORDS = {
  beginning: "the start of the round",
  resource: "the resource phase",
  planning: "the planning phase",
  quest: "the quest phase",
  travel: "the travel phase",
  encounter: "the encounter phase",
  combat: "the combat phase",
  refresh: "the refresh phase",
  end: "the end of the round",
} as const;
export type RemindPhase = keyof typeof REMIND_PHASE_WORDS;
export type RemindInput = { discordId: string; scenarioId: string; senderName: string; link: string; at?: { round: number; phase: RemindPhase } };
export type RemindOutcome = { ok: true } | { ok: false; reason: "unknown-id" | "dms-closed" | "unavailable"; message: string };

const SNOWFLAKE = /^\d{15,25}$/;
const LINK = /^https?:\/\/[A-Za-z0-9.-]+(?::\d+)?\/[A-Za-z0-9\-._~/%?=&#]{1,200}$/;
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} '-]{1,38}$/u;
/** Discord's code for "Cannot send messages to this user". */
const CLOSED = 50007;
export const REMIND_NOTE = "You get this message because Let players remind me on Discord is on in the app's Settings.";
export const REMIND_LABEL = "Open the table";

/** Where the table stands as one sentence, or null for a round or a phase the bot does not know: its own words for the phase, and the round as a number. */
export function remindAtWords(at: RemindInput["at"]): string | null {
  if (!at || !Number.isInteger(at.round) || at.round < 1 || at.round > 99 || !Object.prototype.hasOwnProperty.call(REMIND_PHASE_WORDS, at.phase)) return null;
  return `It is round ${at.round}, ${REMIND_PHASE_WORDS[at.phase]}.`;
}

/** The message of a reminder. Plain, so a test reads it. */
export function remindMessage(scenarioName: string, senderName: string, at?: RemindInput["at"]): { title: string; description: string; footer: string } {
  const where = remindAtWords(at);
  return { title: `${senderName} waits for you`, description: `Your table in ${scenarioName} waits for your decision.${where === null ? "" : ` ${where}`}`, footer: REMIND_NOTE };
}

export async function remind(env: Env, input: RemindInput): Promise<RemindOutcome> {
  const scenario = Object.prototype.hasOwnProperty.call(SCENARIO_NAMES, input.scenarioId) ? SCENARIO_NAMES[input.scenarioId] : undefined;
  if (!scenario || !SNOWFLAKE.test(input.discordId) || !NAME.test(input.senderName) || !LINK.test(input.link)) return { ok: false, reason: "unknown-id", message: "The player, the scenario, the name or the link is not one the bot knows" };
  const text = remindMessage(scenario[0], input.senderName, input.at);
  const json = { "content-type": "application/json" };
  try {
    const channel = (await (await checkDiscord(await discordFetch(env, "POST", "/users/@me/channels", { body: JSON.stringify({ recipient_id: input.discordId }), headers: json }), "the direct message channel")).json()) as { id?: string };
    if (typeof channel.id !== "string" || !SNOWFLAKE.test(channel.id)) return { ok: false, reason: "unavailable", message: "Discord gave no channel" };
    const payload = {
      embeds: [{ title: text.title, description: text.description, footer: { text: text.footer } }],
      components: [{ type: 1, components: [{ type: 2, style: 5, label: REMIND_LABEL, url: input.link }] }],
      allowed_mentions: { parse: [] },
    };
    await checkDiscord(await discordFetch(env, "POST", `/channels/${channel.id}/messages`, { body: JSON.stringify(payload), headers: json }), "the reminder");
    return { ok: true };
  } catch (error) {
    if (error instanceof DiscordError && error.status === 403 && error.message.includes(String(CLOSED))) return { ok: false, reason: "dms-closed", message: "The player takes no direct message from the bot" };
    console.error("Sending the reminder failed", error);
    return { ok: false, reason: "unavailable", message: error instanceof Error ? error.message : "The message failed" };
  }
}

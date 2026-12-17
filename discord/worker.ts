// The Discord issue bot: a Cloudflare Worker that Discord calls at its Interactions Endpoint URL. A moderator runs
// /issue in a thread, or Apps > Create GitHub issue on a message; the bot answers with a form filled from the report (a
// bug report or an improvement idea),
// and on submit it creates the issue in GITHUB_REPO and links it in the channel. GitHub's webhook calls /github, and the
// bot posts each issue update beside the report (docs/discord-issues.md). The commands are answered in one server only
// (GUILD_ID) and for a member who may manage messages there, whatever the server's command settings say.
import { drawDark } from "./assets-lazy.ts";
import { discord, DiscordError, editOriginal, type Context, type Env } from "./env.ts";
import { answerFeats, isFeatsComponent, type Draw } from "./feats-command.ts";
import { handleGitHub } from "./github.ts";
import { answerButton, answerCommand, buttonCall, commandCall, isModButton } from "./moderate.ts";
import { createIssue, failureReason, IDEA, issueBody, issueForm, readForm } from "./issue.ts";
import { loadReport, nameOf, postAt, sourceFromId, sourceToId, type SourceRef } from "./source.ts";
import { verifyDiscordRequest } from "./verify.ts";

// Interaction and response types (https://discord.com/developers/docs/interactions/receiving-and-responding).
const PING = 1;
const APPLICATION_COMMAND = 2;
const MESSAGE_COMPONENT = 3;
const MODAL_SUBMIT = 5;
const PONG = 1;
const CHANNEL_MESSAGE = 4;
const DEFERRED_CHANNEL_MESSAGE = 5;
const DEFERRED_UPDATE_MESSAGE = 6;
const MODAL = 9;
const EPHEMERAL = 64;
// A slash command's type, and the message command's.
const CHAT_INPUT = 1;
const MESSAGE_COMMAND = 3;
// Channel types of a thread: announcement, public and private.
const THREADS = new Set([10, 11, 12]);
// The permission bits of a member who may file an issue: Administrator, or Manage Messages (the commands' own
// `default_member_permissions` in commands.json).
const ADMINISTRATOR = 8n;
const MANAGE_MESSAGES = 8192n;

interface Interaction {
  type: number;
  token: string;
  guild_id?: string;
  channel?: { id: string; type: number };
  /** The message a button sits on. */
  message?: { content?: string };
  /** `permissions` is the member's permission bits in the interaction's channel, as a decimal string. */
  member?: { nick?: string | null; user: { id: string; username: string; global_name?: string | null }; permissions?: string };
  data?: {
    type?: number;
    name?: string;
    target_id?: string;
    custom_id?: string;
    /** The chosen options of a select menu. */
    values?: string[];
    options?: { name: string; value: unknown }[];
    components?: Parameters<typeof readForm>[0];
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

/** A reply only the moderator sees. */
function note(content: string): Response {
  return json({ type: CHANNEL_MESSAGE, data: { content, flags: EPHEMERAL, allowed_mentions: { parse: [] } } });
}

// Why the bot refuses the interaction, or null. Discord's own command permissions are a server setting an admin can
// widen, and a bot added to a second server would answer there too, so the Worker checks both itself. With GUILD_ID
// unset it refuses every command. `serverRefusal` is the check every member's command needs; `moderatorRefusal` adds the permission an issue needs.
function serverRefusal(env: Env, interaction: Interaction): string | null {
  return !env.GUILD_ID || interaction.guild_id !== env.GUILD_ID ? "I only work on the Middle-Earth Player server." : null;
}

function moderatorRefusal(env: Env, interaction: Interaction, what = "create an issue"): string | null {
  const refused = serverRefusal(env, interaction);
  if (refused) return refused;
  const permissions = interaction.member?.permissions;
  const bits = permissions && /^\d+$/.test(permissions) ? BigInt(permissions) : 0n;
  if ((bits & (ADMINISTRATOR | MANAGE_MESSAGES)) === 0n) return `Only members with the Manage Messages permission can ${what}.`;
  return null;
}

// Who may moderate chat: an Administrator anywhere in the server, or a member with Manage Messages in the moderation channel (`MODERATION_CHANNEL_ID`) where the reports are posted. Manage Messages elsewhere in
// the server is not enough, so the commands are not open to every channel moderator (PRIVACY.md).
function chatModeratorRefusal(env: Env, interaction: Interaction): string | null {
  const refused = serverRefusal(env, interaction);
  if (refused) return refused;
  const permissions = interaction.member?.permissions;
  const bits = permissions && /^\d+$/.test(permissions) ? BigInt(permissions) : 0n;
  if ((bits & ADMINISTRATOR) !== 0n) return null;
  const channel = env.MODERATION_CHANNEL_ID;
  if ((bits & MANAGE_MESSAGES) !== 0n && channel && interaction.channel?.id === channel) return null;
  return "Only an administrator, or a member with the Manage Messages permission in the moderation channel, can moderate chat.";
}

// Whether the channel or thread a submitted form names is in the interaction's server. The id travels in the form's
// custom id, which a changed client can rewrite, so the bot asks Discord where it is before it reads or posts there.
// A channel the bot may not see (403) is treated as one that is not in the server.
async function inGuild(env: Env, source: SourceRef, guildId: string): Promise<boolean> {
  try {
    const channel = await discord<{ guild_id?: string }>(env, "GET", `/channels/${source.kind === "message" ? source.channelId : source.threadId}`);
    return channel?.guild_id === guildId;
  } catch (error) {
    if (error instanceof DiscordError && error.status === 403) return false;
    throw error;
  }
}

// The command's source: the message it was run on, or the thread it was run in.
function sourceOf(interaction: Interaction): SourceRef | null {
  const { data, channel } = interaction;
  if (data?.type === MESSAGE_COMMAND && data.target_id && channel) return { kind: "message", channelId: channel.id, messageId: data.target_id };
  if (data?.type === CHAT_INPUT && channel && THREADS.has(channel.type)) {
    const replies = data.options?.find((option) => option.name === "replies")?.value === true;
    return { kind: "thread", threadId: channel.id, replies };
  }
  return null;
}

// The command opens the form. It must answer within three seconds, so it reads the report once and does no more.
async function openForm(env: Env, interaction: Interaction): Promise<Response> {
  const source = sourceOf(interaction);
  if (!source || !interaction.guild_id) return note("`/issue` only works inside a thread or forum post. To report a single message, right-click it and choose **Apps → Create GitHub issue**.");
  const report = await loadReport(env, interaction.guild_id, source);
  if (!report) return note("I couldn't read that message. Check that I can see this channel and that the Message Content intent is on in the Developer Portal.");
  return json({ type: MODAL, data: issueForm(sourceToId(source), report) });
}

// After the deferred answer: read the report again for its attachments, create the issue, link it where the report is,
// and tell the moderator. A failure is told to the moderator only.
async function fileIssue(env: Env, interaction: Interaction, source: SourceRef, values: NonNullable<ReturnType<typeof readForm>>): Promise<void> {
  try {
    if (!(await inGuild(env, source, interaction.guild_id!))) {
      await editOriginal(env, interaction.token, { content: "Sorry, I couldn't create the issue: that report isn't in a channel of this server that I can see." });
      return;
    }
    const report = await loadReport(env, interaction.guild_id!, source);
    const filedBy = interaction.member ? nameOf(interaction.member.user) : "a moderator";
    const issue = await createIssue(env, values, issueBody(values, report, filedBy, source));
    const number = `**[#${issue.number}](<${issue.url}>)**`;
    const what = values.kind === IDEA ? "idea" : "report";
    const thanks = report ? `Thanks for the ${what}, **${report.author}**!` : `Thanks for the ${what}!`;
    const posted = await postLink(env, source, `${thanks} It's now tracked as ${number} on GitHub. I'll post updates here.`, `#${issue.number} ${values.title}`);
    await editOriginal(env, interaction.token, { content: doneMessage(number, posted) });
  } catch (error) {
    console.error("Creating the issue failed", error);
    await editOriginal(env, interaction.token, { content: `Sorry, I couldn't create the issue: ${failureReason(error)}` });
  }
}

// What the moderator hears once the issue exists, by where the link went.
function doneMessage(number: string, posted: "thread" | "reply" | null): string {
  if (posted === "thread") return `Done! I created ${number} and posted it in a thread on the report.`;
  if (posted === "reply") return `Done! I created ${number} and posted it as a reply to the report.`;
  return `I created ${number}, but I couldn't post in that channel. Check that I have Send Messages there.`;
}

// The issue link beside the report. A channel the bot cannot post in still keeps the issue.
async function postLink(env: Env, source: SourceRef, content: string, threadName: string): Promise<"thread" | "reply" | null> {
  try {
    return await postAt(env, source, content, threadName);
  } catch {
    return null;
  }
}

function submitForm(env: Env, interaction: Interaction, context: Context): Response {
  const source = sourceFromId(interaction.data?.custom_id ?? "");
  const values = readForm(interaction.data?.components ?? []);
  if (!source || !values || !interaction.guild_id) return note("Something was missing from the form. Please run the command again.");
  context.waitUntil(fileIssue(env, interaction, source, values));
  return json({ type: DEFERRED_CHANNEL_MESSAGE, data: { flags: EPHEMERAL } });
}

const isFeatsRequest = (interaction: Interaction): boolean =>
  (interaction.type === APPLICATION_COMMAND && interaction.data?.type === CHAT_INPUT && interaction.data.name === "feats") || (interaction.type === MESSAGE_COMPONENT && isFeatsComponent(interaction.data?.custom_id));

// Answers at once with a private "thinking" reply and does the work after it (feats-command.ts): the three seconds Discord allows hold no matter how long the account server takes.
function feats(env: Env, interaction: Interaction, context: Context, draw: Draw): Response {
  const refused = serverRefusal(env, interaction);
  if (refused) return note(refused);
  context.waitUntil(answerFeats(env, interaction, draw));
  return json({ type: DEFERRED_CHANNEL_MESSAGE, data: { flags: EPHEMERAL } });
}

const MOD_COMMANDS = new Set(["ban", "unban", "reset-name"]);
const isModRequest = (interaction: Interaction): boolean =>
  (interaction.type === APPLICATION_COMMAND && interaction.data?.type === CHAT_INPUT && MOD_COMMANDS.has(interaction.data.name ?? "")) || (interaction.type === MESSAGE_COMPONENT && isModButton(interaction.data?.custom_id));

// A moderator's command or button on a chat report (moderate.ts): the answer is deferred and private, the work follows it, so the three seconds hold.
function moderation(env: Env, interaction: Interaction, context: Context): Response {
  const refused = chatModeratorRefusal(env, interaction);
  if (refused) return note(refused);
  if (interaction.type === MESSAGE_COMPONENT) {
    const call = buttonCall(interaction.data?.custom_id ?? "");
    if (!call) return note("That button is not one I know.");
    context.waitUntil(answerButton(env, interaction.token, interaction.message?.content ?? "", call, interaction.member ? nameOf(interaction.member.user) : "a moderator"));
    return json({ type: DEFERRED_UPDATE_MESSAGE });
  }
  const call = commandCall(interaction.data?.name, interaction.data?.options);
  if (typeof call === "string") return note(call);
  context.waitUntil(answerCommand(env, interaction.token, call));
  return json({ type: DEFERRED_CHANNEL_MESSAGE, data: { flags: EPHEMERAL } });
}

/** The Worker with the function that draws a card: the real one below, a stub in a test that must not load the renderer. */
export const makeWorker = (draw: Draw) => ({
  async fetch(request: Request, env: Env, context: Context): Promise<Response> {
    if (request.method !== "POST") return new Response("The Discord issue bot answers Discord interactions only.", { status: 405 });
    if (new URL(request.url).pathname === "/github") return handleGitHub(request, env);
    const body = await request.text();
    const signed = await verifyDiscordRequest(env.DISCORD_PUBLIC_KEY, request.headers.get("x-signature-ed25519"), request.headers.get("x-signature-timestamp"), body, Date.now());
    if (!signed) return new Response("Bad request signature.", { status: 401 });
    const interaction = JSON.parse(body) as Interaction;
    if (interaction.type === PING) return json({ type: PONG });
    // `/feats` and its buttons are for every member of the server: the guild check stays, the Manage Messages check does not.
    if (isFeatsRequest(interaction)) return feats(env, interaction, context, draw);
    if (isModRequest(interaction)) return moderation(env, interaction, context);
    const refused = interaction.type === APPLICATION_COMMAND || interaction.type === MODAL_SUBMIT ? moderatorRefusal(env, interaction) : null;
    if (refused) return note(refused);
    if (interaction.type === APPLICATION_COMMAND) return openForm(env, interaction);
    if (interaction.type === MODAL_SUBMIT) return submitForm(env, interaction, context);
    return new Response("Unknown interaction type.", { status: 400 });
  },
});

export default makeWorker(drawDark);

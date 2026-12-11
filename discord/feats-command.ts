// The `/feats` command and its buttons (docs/discord-issues.md, The /feats command). A member runs it and gets a reply only they see: their latest feat, their earned feats by family with each family's count,
// and the date of the last upload, with three buttons: Achievements (the ticked printed achievements by list), Show one feat (a menu, then that feat's card) and Show in #feats (a public copy in the feats channel).
// The member is always the one Discord names in the interaction (`member.user.id`), read again on every click: the buttons' custom ids hold no id, there is no member option, so no member reads another's feats.
// Every interaction is answered at once with a deferred, private reply and the work follows in `waitUntil`, because Discord wants an answer in three seconds.
import { discord, DiscordError, editOriginal, memberName, type Env } from "./env.ts";
import type { ShareFields } from "../src/campaign/feats/share/fields.ts";
import { CARD_FILE, embedOf, fieldsOf, plainName } from "./feat-card.ts";
import { readAccount, type ReadOutcome } from "./feats-read.ts";
import { achievementsEmbed, CUSTOM, dayOf, earnedAtOf, pickerRows, summaryButtons, summaryEmbed, type AccountFeats } from "./feats-view.ts";
import { FEAT_NAMES } from "./share-names.generated.ts";

/** The part of an interaction `/feats` reads. */
export interface FeatsInteraction {
  token: string;
  guild_id?: string;
  member?: { nick?: string | null; user: { id: string; username: string; global_name?: string | null } };
  data?: { custom_id?: string; values?: string[] };
}

export const NOT_LINKED = "Your Discord account is not linked to a Middle-Earth Player account. In the app, open Settings, then Saves. Under Online save, sign in with Discord, or link Discord to your account. Then upload your saves there.";
const UNAVAILABLE = "I could not read your feats just now. Try again in a minute.";
const NOT_SET_UP = "The feats are not set up on this server yet.";
const NO_FEATS = "You have no feats on your account yet. Earn one in the app, then let it upload.";

/** Whether a custom id is one of the buttons or menus of `/feats`. */
export const isFeatsComponent = (customId: string | undefined): boolean => customId === CUSTOM.achievements || customId === CUSTOM.one || customId === CUSTOM.show || (customId?.startsWith(CUSTOM.pick) ?? false);

const minutes = (seconds: number): string => `${Math.max(1, Math.ceil(seconds / 60))} minute${Math.ceil(seconds / 60) === 1 ? "" : "s"}`;

// What to say for a read that gave no account, or null when it did.
function noAccount(read: ReadOutcome): string | null {
  if (read.kind === "unlinked") return NOT_LINKED;
  if (read.kind === "unset") return NOT_SET_UP;
  if (read.kind === "unavailable") return UNAVAILABLE;
  if (read.kind === "limited") return `You showed your feats in #feats a few times already. Try again in ${minutes(read.retryAfter)}.`;
  return null;
}

type Step = "summary" | "achievements" | "picker" | "pick" | "show";

function stepOf(interaction: FeatsInteraction): Step {
  const id = interaction.data?.custom_id;
  if (id === CUSTOM.achievements) return "achievements";
  if (id === CUSTOM.one) return "picker";
  if (id === CUSTOM.show) return "show";
  if (id?.startsWith(CUSTOM.pick)) return "pick";
  return "summary";
}

/** Draws a card as PNG bytes. The Worker passes its renderer, so this file and its tests load no drawing code. */
export type Draw = (fields: ShareFields) => Promise<Uint8Array>;

async function card(env: Env, account: AccountFeats, featId: string, token: string, draw: Draw): Promise<void> {
  const earnedAt = FEAT_NAMES[featId] ? earnedAtOf(account, featId) : null;
  const fields = earnedAt === null ? null : fieldsOf({ kind: "feat", id: featId, earnedOn: dayOf(earnedAt), game: null });
  if (!fields) return editOriginal(env, token, { content: "That feat is not one you have earned." });
  const png = await draw(fields);
  await editOriginal(env, token, { embeds: [embedOf(fields)], attachments: [{ id: 0, filename: CARD_FILE }] }, { name: CARD_FILE, bytes: png });
}

// The public copy: read fresh for this member (and counted), posted to the feats channel as the bot with every mention off, then the member is told where it is.
async function show(env: Env, interaction: FeatsInteraction, account: AccountFeats, member: NonNullable<FeatsInteraction["member"]>): Promise<void> {
  const channel = env.FEATS_CHANNEL_ID;
  if (!channel) return editOriginal(env, interaction.token, { content: "The bot has no #feats channel set." });
  if (account.feats.length === 0) return editOriginal(env, interaction.token, { content: NO_FEATS });
  const posted = await discord<{ id: string }>(env, "POST", `/channels/${channel}/messages`, {
    content: `**${plainName(memberName(member)) || "A player"}** shows their feats`,
    embeds: [summaryEmbed(account, "Feats")],
    allowed_mentions: { parse: [] },
  });
  const link = posted && interaction.guild_id ? ` [Go to the post](https://discord.com/channels/${interaction.guild_id}/${channel}/${posted.id})` : "";
  await editOriginal(env, interaction.token, { content: `Shown in <#${channel}>.${link}` });
}

async function work(env: Env, interaction: FeatsInteraction, step: Step, draw: Draw): Promise<void> {
  const member = interaction.member;
  if (!member) return editOriginal(env, interaction.token, { content: UNAVAILABLE });
  try {
    if (!env.ACCOUNTS_URL || !env.ACCOUNTS_READ_KEY) return await editOriginal(env, interaction.token, { content: NOT_SET_UP });
    // The id comes from the interaction every time, never from a custom id.
    const read = await readAccount(env, member.user.id, step === "show");
    const refused = noAccount(read);
    if (refused !== null || read.kind !== "linked") return await editOriginal(env, interaction.token, { content: refused ?? UNAVAILABLE });
    const account = read.account;
    if (step === "summary") await editOriginal(env, interaction.token, { embeds: [summaryEmbed(account, "Your feats")], components: summaryButtons(account) });
    else if (step === "achievements") await editOriginal(env, interaction.token, { embeds: [achievementsEmbed(account, "Your achievements")] });
    else if (step === "picker") await editOriginal(env, interaction.token, pickerRows(account).length > 0 ? { content: "Choose a feat to see its card.", components: pickerRows(account) } : { content: NO_FEATS });
    else if (step === "pick") await card(env, account, interaction.data?.values?.[0] ?? "", interaction.token, draw);
    else await show(env, interaction, account, member);
  } catch (error) {
    console.error("The /feats reply failed", error);
    const text = error instanceof DiscordError && error.status === 403 ? "I may not post in the #feats channel. Ask a moderator to check my permissions there." : UNAVAILABLE;
    await editOriginal(env, interaction.token, { content: text }).catch(() => undefined);
  }
}

/** The work of one `/feats` interaction, for `waitUntil`. The caller has already answered Discord with a deferred, private reply. */
export const answerFeats = (env: Env, interaction: FeatsInteraction, draw: Draw): Promise<void> => work(env, interaction, stepOf(interaction), draw);

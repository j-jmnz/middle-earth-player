// What `/feats` shows (docs/discord-issues.md, The /feats command): a member's earned feats by family, their ticked printed achievements by list, and the picker for one feat, built from the account's rows and
// the app's own lists (share-names.generated.ts). Pure: no request, no clock. Counts are per family and per list only: no total across feats, no percentage and no rank (docs/brief.md, Feats).
import type { ShareDay } from "../src/campaign/feats/share/fields.ts";
import { EMBED_COLOR, plainName, type EmbedField } from "./feat-card.ts";
import { FEAT_FAMILIES, FEAT_NAMES, PRINTED_LIST_NAMES, PRINTED_NAMES } from "./share-names.generated.ts";

/** What the account server answers for a linked Discord id (accounts/routes-bot.ts). */
export type AccountFeats = {
  feats: { id: string; earnedAt: number }[];
  printed: { id: string; tickedAt: number }[];
  lastUpload: number | null;
};

// Discord's limits (https://docs.discord.com/developers/resources/message): 6000 characters in all of an embed, 1024 in a field's value, 25 options in a select, 5 rows of components, 80 in a label.
const EMBED_TOTAL = 5800;
const VALUE_MAX = 1024;
const OPTIONS_PER_SELECT = 25;
const SELECT_ROWS = 5;

/** The ids of the buttons and menus. They carry no member and no feat: the bot reads the member from the interaction each time. */
export const CUSTOM = { achievements: "feats:achievements", one: "feats:one", show: "feats:show", pick: "feats:pick:" } as const;

/** The feats the lists know, in the catalogue's order, with the time each was earned. Ids the lists do not hold (a newer app's feat) are left out. */
function earnedFeats(account: AccountFeats): { id: string; name: string; family: string; earnedAt: number }[] {
  const at = new Map(account.feats.map((row) => [row.id, row.earnedAt]));
  return Object.entries(FEAT_NAMES).flatMap(([id, [name, , family]]) => {
    const earnedAt = at.get(id);
    return earnedAt === undefined ? [] : [{ id, name, family, earnedAt }];
  });
}

/** The day a time falls on in UTC, for the card's date. */
export function dayOf(ms: number): ShareDay {
  const date = new Date(ms);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

/** Whether the account earned the feat. */
export const earnedAtOf = (account: AccountFeats, id: string): number | null => earnedFeats(account).find((feat) => feat.id === id)?.earnedAt ?? null;

const stamp = (ms: number): string => `<t:${Math.floor(ms / 1000)}:D>`;
const escape = (text: string): string => text.replace(/[\\*_~`|>#[\]()<@]/g, (char) => `\\${char}`);

/** Names joined by commas, as many as fit in `cap` characters, then "and N more". */
export function listOf(names: readonly string[], cap: number): string {
  let out = "";
  for (let at = 0; at < names.length; at += 1) {
    const next = out ? `${out}, ${names[at]}` : (names[at] ?? "");
    const rest = names.length - at - 1;
    const tail = rest > 0 ? `, and ${rest} more` : "";
    if (next.length + tail.length > cap) return `${out}${at === 0 ? "" : ", "}and ${names.length - at} more`;
    out = next;
  }
  return out;
}

/** An embed with no picture: a title, a few lines and fields. */
export type ListEmbed = { title: string; color: number; description: string; fields: EmbedField[] };

const sizeOf = (embed: ListEmbed): number => embed.title.length + (embed.description.length) + embed.fields.reduce((sum, field) => sum + field.name.length + field.value.length, 0);

/** The embed with its lists cut until it holds at most EMBED_TOTAL characters, whatever the lists grow to. */
function fitted(make: (cap: number) => ListEmbed): ListEmbed {
  let cap = VALUE_MAX;
  for (;;) {
    const embed = make(cap);
    if (sizeOf(embed) <= EMBED_TOTAL || cap <= 60) return embed;
    cap -= 100;
  }
}

/** Where the lists keep a feat's family word: the families, in the Feats screen's order, with the count of the feats in each. */
function familyTotals(): Map<string, number> {
  const totals = new Map(FEAT_FAMILIES.map((family) => [family, 0]));
  for (const [, , family] of Object.values(FEAT_NAMES)) totals.set(family, (totals.get(family) ?? 0) + 1);
  return totals;
}

/** The summary of a member's feats: the latest feat, then each family that holds an earned feat with its count ("Slayer · 5 of 11") and the names, and the date of the last upload. */
export function summaryEmbed(account: AccountFeats, title: string): ListEmbed {
  const earned = earnedFeats(account);
  const latest = earned.reduce<(typeof earned)[number] | null>((best, feat) => (best === null || feat.earnedAt >= best.earnedAt ? feat : best), null);
  const lines = [latest ? `Latest: **${plainName(latest.name)}** · ${latest.family} · ${stamp(latest.earnedAt)}` : "No feats earned yet."];
  lines.push(account.lastUpload ? `Synced from the app: ${stamp(account.lastUpload)}` : "Not synced from the app yet.");
  const totals = familyTotals();
  return fitted((cap) => {
    const fields: EmbedField[] = [];
    for (const family of FEAT_FAMILIES) {
      const own = earned.filter((feat) => feat.family === family);
      if (own.length > 0) fields.push({ name: `${family} · ${own.length} of ${totals.get(family) ?? own.length}`, value: listOf(own.map((feat) => plainName(feat.name)), cap) });
    }
    return { title, color: EMBED_COLOR, description: lines.join("\n"), fields };
  });
}

/** The printed achievements the account holds, in the lists' order, with each list's count ("Ered Mithrin · 3 of 30") and the ticked names. */
export function achievementsEmbed(account: AccountFeats, title: string): ListEmbed {
  const held = new Set(account.printed.map((row) => row.id));
  const byList = new Map(PRINTED_LIST_NAMES.map((list) => [list, { all: 0, names: [] as string[] }]));
  for (const [id, [name, , list]] of Object.entries(PRINTED_NAMES)) {
    const entry = byList.get(list);
    if (!entry) continue;
    entry.all += 1;
    if (held.has(id)) entry.names.push(escape(name));
  }
  return fitted((cap) => ({
    title,
    color: EMBED_COLOR,
    description: account.lastUpload ? `Synced from the app: ${stamp(account.lastUpload)}` : "Not synced from the app yet.",
    fields: [...byList].map(([list, entry]) => ({ name: `${list} · ${entry.names.length} of ${entry.all}`, value: entry.names.length > 0 ? listOf(entry.names, cap) : "None ticked yet." })),
  }));
}

export type Button = { type: 2; style: number; label: string; custom_id: string; disabled?: boolean };
export type Row = { type: 1; components: unknown[] };

/** The three buttons under the member's own summary. A button with nothing behind it is disabled. */
export function summaryButtons(account: AccountFeats): Row[] {
  const hasFeats = earnedFeats(account).length > 0;
  const hasPrinted = account.printed.some((row) => row.id in PRINTED_NAMES);
  const button = (label: string, custom_id: string, disabled: boolean): Button => ({ type: 2, style: 2, label, custom_id, ...(disabled ? { disabled: true } : {}) });
  return [{ type: 1, components: [button("Achievements", CUSTOM.achievements, !hasPrinted), button("Show one feat", CUSTOM.one, !hasFeats), button("Show in #feats", CUSTOM.show, !hasFeats)] }];
}

/** Menus of the earned feats, newest first, 25 to a menu, at most five menus: Discord's limits for one message. */
export function pickerRows(account: AccountFeats): Row[] {
  const feats = earnedFeats(account).sort((a, b) => b.earnedAt - a.earnedAt).slice(0, OPTIONS_PER_SELECT * SELECT_ROWS);
  const rows: Row[] = [];
  for (let at = 0; at < feats.length; at += OPTIONS_PER_SELECT) {
    const part = feats.slice(at, at + OPTIONS_PER_SELECT);
    rows.push({
      type: 1,
      components: [{ type: 3, custom_id: `${CUSTOM.pick}${rows.length}`, placeholder: rows.length === 0 && feats.length <= OPTIONS_PER_SELECT ? "Choose a feat" : `Feats ${at + 1} to ${at + part.length}, newest first`, min_values: 1, max_values: 1, options: part.map((feat) => ({ label: feat.name.slice(0, 100), value: feat.id, description: feat.family })) }],
    });
  }
  return rows;
}

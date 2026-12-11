// The lists the share to Discord reads (docs/architecture.md, Accounts, `POST /feats/post`), written by the data build because the account server and the bot's Worker import nothing from src/. The account
// server checks every id of a request against `accounts/share-ids.generated.ts`; the bot names the card's fields from `discord/share-names.generated.ts`. Only the fields the two need are kept.
// Heroes are every hero card of the catalogue, fan-made ones included; a scenario or a hero is fan-made when its file carries an origin (docs/design-system.md, Fan-made content).
import type { Card } from "../../src/catalog/card-facts.ts";
import { PRINTED_LISTS } from "../../src/campaign/achievements/lists.ts";
import { FEATS, TIERS } from "../../src/campaign/feats/catalogue.ts";
import { printedScenarioName } from "../../src/campaign/printed-name.ts";
import type { AchievementEntry } from "./rules/achievements.ts";

/** A feat of one game (its test reads one run) or of many games (docs/brief.md, Feats). The same rule as `isOneGame` in src/screens/feats/share/share-fields.ts, held equal by a test. */
export type FeatForm = "game" | "many";

export type ShareScenario = { id: string; name: string; origin?: unknown };
export type ShareCampaign = { id: string; name: string };

/** The glyphs a printed text holds as private-use characters, in words (src/screens/feats/printed-words.ts, `spokenText`; a test holds them equal). */
export const SPOKEN_GLYPHS: Readonly<Record<string, string>> = { "\u{f2090}": "Sailing success symbol", "\u{f2093}": "Rain heading" };

const spoken = (text: string): string => [...text].map((char) => SPOKEN_GLYPHS[char] ?? char).join("");
const capital = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);
const formOf = (form: string): FeatForm => (form === "run" || form === "earlier" ? "game" : "many");

export type ShareLists = {
  /** The families' words in the order the Feats screen lists them (the tiers), and the printed lists' names in the order the Achievements part lists them: what `/feats` groups by. */
  families: string[];
  printedLists: string[];
  feats: { id: string; name: string; condition: string; label: string; form: FeatForm }[];
  printed: { id: string; name: string; text: string; list: string; campaign: string | null; seal: string }[];
  scenarios: { id: string; name: string; fanMade: boolean }[];
  heroes: { code: string; name: string; fanMade: boolean }[];
};

export function shareLists(cards: readonly Card[], scenarios: readonly ShareScenario[], campaigns: readonly ShareCampaign[], achievements: readonly AchievementEntry[]): ShareLists {
  const listOf = new Map(PRINTED_LISTS.map((list) => [list.id, list]));
  return {
    families: TIERS.map(capital),
    printedLists: PRINTED_LISTS.map((list) => list.name),
    feats: FEATS.map((feat) => ({ id: feat.id, name: feat.name, condition: feat.description, label: capital(feat.tier), form: formOf(feat.condition.form) })),
    printed: achievements.map((one) => {
      const list = listOf.get(one.list);
      if (!list) throw new Error(`share lists: achievement ${one.id} names the list ${one.list}, which has no PRINTED_LISTS entry`);
      const campaign = campaigns.find((c) => c.id === list.campaignId)?.name ?? null;
      // As the app's printedFields: the campaign is left out when it is only the list's own name.
      return { id: one.id, name: one.name, text: spoken(one.text), list: list.name, campaign: campaign !== null && campaign.toLowerCase() !== list.name.toLowerCase() ? campaign : null, seal: list.seal };
    }),
    scenarios: scenarios.map((s) => ({ id: s.id, name: printedScenarioName(s.name), fanMade: s.origin != null })).sort((a, b) => a.id.localeCompare(b.id)),
    heroes: cards.filter((card) => card.type === "hero").map((card) => ({ code: card.code, name: card.name, fanMade: card.origin != null })).sort((a, b) => a.code.localeCompare(b.code)),
  };
}

const HEAD = "// Written by pnpm data build (scripts/data/share-lists.ts). Do not edit.\n";
const q = JSON.stringify;

/** `accounts/share-ids.generated.ts`: the ids the account server accepts. */
export function renderIds(lists: ShareLists): string {
  const words = (items: readonly string[]) => `new Set(${q(items.join(" "))}.split(" "))`;
  return [
    HEAD + "// The ids `POST /feats/post` and `POST /feats` accept (accounts/routes-post.ts, accounts/feat-ids.ts). A feat's form says whether its card holds a game.",
    "",
    "export const FEAT_FORMS: Readonly<Record<string, \"game\" | \"many\">> = {",
    ...lists.feats.map((feat) => `  ${q(feat.id)}: ${q(feat.form)},`),
    "};",
    "",
    `export const PRINTED_IDS: ReadonlySet<string> = ${words(lists.printed.map((one) => one.id))};`,
    `export const SCENARIO_IDS: ReadonlySet<string> = ${words(lists.scenarios.map((one) => one.id))};`,
    `export const HERO_CODES: ReadonlySet<string> = ${words(lists.heroes.map((one) => one.code))};`,
    "",
  ].join("\n");
}

/** `discord/share-names.generated.ts`: the words the bot's card and embed use. */
export function renderNames(lists: ShareLists): string {
  const row = (key: string, value: unknown) => `  ${q(key)}: ${q(value)},`;
  return [
    HEAD + "// The names, conditions and lists the bot's share card is made from (discord/feat-card.ts), by id. A tuple is [name, fan-made] unless its type says otherwise.",
    "",
    "/** [name, condition, tier word, form]. */",
    'export type FeatName = readonly [name: string, condition: string, label: string, form: "game" | "many"];',
    "/** [printed name, printed line, list name, campaign name or null, seal key]. */",
    "export type PrintedName = readonly [name: string, text: string, list: string, campaign: string | null, seal: string];",
    "export type PlainName = readonly [name: string, fanMade: boolean];",
    "",
    "/** The families' words in the Feats screen's order; a feat's tier word is one of them. */",
    `export const FEAT_FAMILIES: readonly string[] = ${q(lists.families)};`,
    "/** The printed lists' names in the Achievements part's order; a printed achievement's list name is one of them. */",
    `export const PRINTED_LIST_NAMES: readonly string[] = ${q(lists.printedLists)};`,
    "",
    "export const FEAT_NAMES: Readonly<Record<string, FeatName>> = {",
    ...lists.feats.map((feat) => row(feat.id, [feat.name, feat.condition, feat.label, feat.form])),
    "};",
    "",
    "export const PRINTED_NAMES: Readonly<Record<string, PrintedName>> = {",
    ...lists.printed.map((one) => row(one.id, [one.name, one.text, one.list, one.campaign, one.seal])),
    "};",
    "",
    "export const SCENARIO_NAMES: Readonly<Record<string, PlainName>> = {",
    ...lists.scenarios.map((one) => row(one.id, [one.name, one.fanMade])),
    "};",
    "",
    "export const HERO_NAMES: Readonly<Record<string, PlainName>> = {",
    ...lists.heroes.map((one) => row(one.code, [one.name, one.fanMade])),
    "};",
    "",
  ].join("\n");
}

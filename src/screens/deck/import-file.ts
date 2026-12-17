import octgnJson from "../../../data/decks/octgn.json";
import { motkHeroCode } from "../groups/motk";
import { DECK_SECTIONS } from "./deck-sections";
import { NAME_MAX, readDecklistBody, type DecklistBody, type DecklistCounts } from "./import";

// A deck from a file RingsDB lets the player download, read with no network (docs/brief.md, Deck import from a file): the OCTGN file
// (`.o8d`, each card by its OCTGN id), the text file (`3x Name (Pack)` lines under type headings, as export-text.ts writes it) or the
// JSON of RingsDB's public API (each card by its code). The deck it gives goes through buildDecklist like a fetched one.

/** What the reader needs of a player card: its code, its name, its type and the names of the packs that print it. */
export type FileCard = { code: string; name: string; typeCode: string; packNames: readonly string[] };

/** The deck a file holds, the name of each code it named (for the dropped-card toast), and the lines that name no card. */
export type DeckFile = { body: DecklistBody; names: ReadonlyMap<string, string>; unknown: readonly string[] };

export type DeckFileRefusal = "too-large" | "not-a-deck" | "empty" | "no-known-card";

export type DeckFileResult = { deck: DeckFile } | { refusal: DeckFileRefusal };

/** A picked file (pick-deck-file.ts): its name, its size in bytes and its text (empty when it is over DECK_FILE_MAX_BYTES, which is not read). */
export type PickedDeckFile = { name: string; bytes: number; text: string };

/** The largest file the reader takes: a deck file is a few kilobytes. */
export const DECK_FILE_MAX_BYTES = 1024 * 1024;

/** The file types the chooser offers (the web's `accept`). A phone's chooser offers every file: a provider gives an .o8d no type it could filter on. */
export const DECK_FILE_ACCEPT = ".o8d,.txt,.json,text/plain,application/json,application/xml,text/xml";

const OCTGN: ReadonlyMap<string, string> = new Map(Object.entries(octgnJson as Record<string, string>));

// A name as the reader compares it: no accents, no case, one kind of apostrophe and quote, single spaces.
function key(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

// The type a heading names: the text file's ("Heroes (3)", "Player Side Quests (1)") and the OCTGN file's sections ("Hero", "Side Quest").
const HEADINGS: ReadonlyMap<string, string> = new Map(
  DECK_SECTIONS.flatMap((section) => [section.title, ...section.aliases].map((heading) => [key(heading), section.type] as const)),
);

type Section = { kind: "deck"; type: string | null } | { kind: "side" };

// What a heading line or an OCTGN section name starts: the side deck, a type's section, or nothing (a line that is no heading).
function sectionOf(heading: string): Section | null {
  const name = key(heading.replace(/\(\d+\)\s*$/, ""));
  if (name === "sideboard" || name === "side deck") return { kind: "side" };
  const type = HEADINGS.get(name);
  return type ? { kind: "deck", type } : null;
}

type Index = ReadonlyMap<string, readonly FileCard[]>;

function indexOf(cards: readonly FileCard[]): Index {
  const out = new Map<string, FileCard[]>();
  for (const card of cards) {
    const name = key(card.name);
    out.set(name, [...(out.get(name) ?? []), card]);
  }
  return out;
}

// The card a name stands for: the one with that name, narrowed by its pack and then by its section's type when more than one has it. With
// cards still tied (two printings of one name the file does not tell apart), the first by code, so the same file always gives the same deck.
function cardNamed(index: Index, name: string, pack: string | null, type: string | null): FileCard | null {
  let found = index.get(key(name)) ?? [];
  const narrow = (keep: (card: FileCard) => boolean): void => {
    const kept = found.filter(keep);
    if (kept.length > 0) found = kept;
  };
  if (pack) narrow((card) => card.packNames.some((packName) => key(packName) === key(pack)));
  if (type) narrow((card) => card.typeCode === type);
  return [...found].sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0))[0] ?? null;
}

// Counts and names a file builds; a card's copies add up over its lines.
class Collected {
  readonly slots: DecklistCounts = {};
  readonly side: DecklistCounts = {};
  readonly names = new Map<string, string>();
  readonly unknown: string[] = [];
  lines = 0;

  add(card: FileCard | null, written: string, count: number, side: boolean): void {
    this.lines += 1;
    if (!card) {
      if (!this.unknown.includes(written)) this.unknown.push(written);
      return;
    }
    const counts = side ? this.side : this.slots;
    counts[card.code] = Math.min(99, (counts[card.code] ?? 0) + count);
    this.names.set(card.code, card.name);
  }

  deck(name: string): DeckFileResult {
    // A side deck alone is no deck, as in a JSON file with only `sideslots`.
    if (Object.keys(this.slots).length === 0) return { refusal: this.unknown.length === 0 ? "empty" : "no-known-card" };
    const body: DecklistBody = { name: name.slice(0, NAME_MAX), heroes: {}, slots: this.slots, ...(Object.keys(this.side).length > 0 ? { side: this.side } : {}) };
    return { deck: { body, names: this.names, unknown: this.unknown } };
  }
}

// The deck's name from its file name: "Dwarves of Erebor.o8d" is "Dwarves of Erebor".
function nameOfFile(fileName: string): string {
  const base = fileName.replace(/^.*[\\/]/, "").replace(/\.[^.]*$/, "").trim();
  return base === "" ? "Imported deck" : base;
}

const XML_ENTITIES: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function xmlText(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (whole: string, entity: string) => {
      if (!entity.startsWith("#")) return XML_ENTITIES[entity.toLowerCase()] ?? whole;
      const hex = entity.startsWith("#x") || entity.startsWith("#X");
      const point = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
      // A number past the last code point is no character: the text stays as written.
      return point <= 0x10ffff ? String.fromCodePoint(point) : whole;
    })
    .trim();
}

function attribute(tag: string, name: string): string | null {
  const match = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i").exec(tag);
  return match ? xmlText(match[2] ?? match[3] ?? "") : null;
}

// The card an OCTGN id names. A Messenger of the King hero shares its ally's id, and RingsDB writes its name with the tag ("(MotK) Halfast
// Gamgee"), so the tag picks the hero (motkHeroCode).
function octgnCard(id: string, written: string, byCode: ReadonlyMap<string, FileCard>): FileCard | undefined {
  const code = OCTGN.get(id);
  if (code === undefined) return undefined;
  const hero = written.startsWith("(MotK)") ? byCode.get(motkHeroCode(code)) : undefined;
  return hero ?? byCode.get(code);
}

// An OCTGN deck: `<section name="Hero">` blocks of `<card qty="1" id="<octgn id>">Name</card>`. The file names no deck, so its file name does.
function readOctgn(fileName: string, text: string, index: Index, byCode: ReadonlyMap<string, FileCard>): DeckFileResult {
  const collected = new Collected();
  for (const section of text.matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section>/gi)) {
    const heading = sectionOf(attribute(section[1] ?? "", "name") ?? "");
    for (const card of (section[2] ?? "").matchAll(/<card\b([^>]*)>([\s\S]*?)<\/card>/gi)) {
      const count = Number.parseInt(attribute(card[1] ?? "", "qty") ?? "1", 10);
      if (!Number.isInteger(count) || count < 1) continue;
      const id = (attribute(card[1] ?? "", "id") ?? "").toLowerCase();
      const written = xmlText(card[2] ?? "");
      const type = heading?.kind === "deck" ? heading.type : null;
      collected.add(octgnCard(id, written, byCode) ?? cardNamed(index, written, null, type), written || id, count, heading?.kind === "side");
    }
  }
  return collected.deck(nameOfFile(fileName));
}

// "3x Gandalf (Core Set)", "3 Gandalf", "1x (MotK) Faramir (Messenger of the King Allies)": the count, the name and the pack, the last bracket when it is not the whole name.
const CARD_LINE = /^(\d{1,2})\s*x?\s+(.+?)\s*$/i;

function splitPack(rest: string): { name: string; pack: string | null } {
  const match = /^(.+?)\s*\(([^()]+)\)$/.exec(rest);
  return match?.[1] && match[2] ? { name: match[1], pack: match[2] } : { name: rest, pack: null };
}

// A text deck: the name on the first line ("Deck: " before it in the app's own export), a Packs line, type headings, card lines, a Sideboard heading.
function readText(fileName: string, text: string, index: Index): DeckFileResult {
  const collected = new Collected();
  let name: string | null = null;
  let section: Section = { kind: "deck", type: null };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "") continue;
    // The first line names the deck unless it is a heading, so a name that starts with a number ("3 Hunters of Rohan") is no card line.
    if (name === null) {
      name = sectionOf(line) ? "" : line.replace(/^deck:\s*/i, "");
      if (name !== "") continue;
    }
    const card = CARD_LINE.exec(line);
    if (card?.[1] && card[2]) {
      const { name: written, pack } = splitPack(card[2]);
      const type = section.kind === "deck" ? section.type : null;
      collected.add(cardNamed(index, written, pack, type), written, Number.parseInt(card[1], 10), section.kind === "side");
      continue;
    }
    const heading = sectionOf(line);
    if (heading) {
      section = heading;
      continue;
    }
  }
  // A text with not one card line is not a deck file (a photo, a PDF read as text): say so, not "no cards".
  if (collected.lines === 0) return { refusal: "not-a-deck" };
  return collected.deck(name || nameOfFile(fileName));
}

// RingsDB's answer names no card, so the catalog does, for the toast's dropped cards.
function readJson(text: string, byCode: ReadonlyMap<string, FileCard>): DeckFileResult {
  let payload: unknown;
  try {
    payload = JSON.parse(text) as unknown;
  } catch {
    return { refusal: "not-a-deck" };
  }
  const body = readDecklistBody(payload);
  if (!body) return { refusal: "not-a-deck" };
  if (Object.keys(body.heroes).length === 0 && Object.keys(body.slots).length === 0) return { refusal: "empty" };
  const codes = [...Object.keys(body.heroes), ...Object.keys(body.slots), ...Object.keys(body.side ?? {})];
  const names = new Map(codes.flatMap((code) => byCode.get(code) ?? []).map((card) => [card.code, card.name]));
  return { deck: { body, names, unknown: [] } };
}

/** The deck a file holds: JSON when it starts with a brace, an OCTGN deck when it holds a `<deck>`, else a text deck. `bytes` is the file's size. */
export function readDeckFile(fileName: string, text: string, bytes: number, cards: readonly FileCard[]): DeckFileResult {
  if (bytes > DECK_FILE_MAX_BYTES) return { refusal: "too-large" };
  const body = text.replace(/^\uFEFF/, "");
  const byCode = new Map(cards.map((card) => [card.code, card]));
  if (/^\s*\{/.test(body)) return readJson(body, byCode);
  const index = indexOf(cards);
  if (/<deck\b/i.test(body)) return readOctgn(fileName, body, index, byCode);
  return readText(fileName, body, index);
}

/** What the screen says when a file gives no deck. */
export function deckFileRefusal(refusal: DeckFileRefusal): string {
  if (refusal === "too-large") return "That file is too large to be a deck file.";
  if (refusal === "empty") return "That deck file has no cards.";
  if (refusal === "no-known-card") return "None of the cards in that file are in the app.";
  return "That file is not a RingsDB deck file. Choose the OCTGN file, the text file or the JSON from RingsDB.";
}

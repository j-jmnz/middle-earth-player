import prebuiltJson from "../../../data/decks/prebuilt.json";
import { sideRefusedType } from "../../catalog/deck-save";
import { prebuiltDecksSchema, type PrebuiltDeck } from "../../catalog/prebuilt-deck";

import { motkAllyCode } from "../groups/motk";
import { notAppliedCards } from "./status";

export type DecklistCounts = Record<string, number>;

export type DecklistBody = {
  name: string;
  heroes: DecklistCounts;
  slots: DecklistCounts;
  // RingsDB's `sideslots`: the side deck. Empty when the list has none.
  side?: DecklistCounts;
};

export type PoolFact = {
  name: string;
  typeCode: string;
  deckLegal: boolean;
};

export type BuiltDecklist = {
  name: string;
  heroes: string[];
  cards: { code: string; count: number }[];
  // The side deck's cards (no heroes or contracts: those belong in the deck).
  side: { code: string; count: number }[];
  droppedCodes: string[];
  heroLimit: { cardCode: string; cardName: string } | null;
};

/** What an import names on RingsDB: a published decklist, or a player's own deck (shown only while its owner shares it). */
export type RingsDbRef = { kind: "decklist" | "deck"; id: string };

/**
 * A decimal id (a decklist), a ringsdb.com decklist or deck view URL (with or without its slug), the public decklist or
 * deck JSON URL, or the deck load URL.
 */
export function parseDecklistRef(input: string): RingsDbRef | null {
  const trimmed = input.trim();
  if (/^\d+$/.test(trimmed)) return { kind: "decklist", id: trimmed };
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.hostname !== "ringsdb.com" && url.hostname !== "www.ringsdb.com") return null;
  // The link RingsDB shows carries the slug: /decklist/view/68989/thegoodthebadandtheugly-1.0, /deck/view/4821/road.
  const view = /^\/(decklist|deck)\/view\/(\d+)(?:\/[^/]+)?\/?$/.exec(url.pathname);
  if (view?.[1] && view[2]) return { kind: view[1] === "deck" ? "deck" : "decklist", id: view[2] };
  const api = /^\/api\/public\/(decklist|deck)\/(\d+)\.json$/.exec(url.pathname);
  if (api?.[1] && api[2]) return { kind: api[1] === "deck" ? "deck" : "decklist", id: api[2] };
  const load = /^\/api\/oauth2\/deck\/load\/(\d+)\/?$/.exec(url.pathname);
  if (load?.[1]) return { kind: "deck", id: load[1] };
  return null;
}

/**
 * The JSON for a ref. A decklist comes from the public API. RingsDB answers 404 on /api/public/deck for every deck, shared
 * or not, so a deck comes from the deck load URL, which needs no sign-in for a shared deck. Both payloads have `name`,
 * `heroes` and `slots`.
 */
export function ringsDbUrl(ref: RingsDbRef): string {
  if (ref.kind === "deck") return `https://ringsdb.com/api/oauth2/deck/load/${ref.id}`;
  return `https://ringsdb.com/api/public/decklist/${ref.id}.json`;
}

/** Why RingsDB refused a deck: its owner does not share their decks, or there is no deck with that id. */
export type DeckRefusal = "private" | "missing";

/**
 * The deck load URL refuses with status 200 and `{ success: false, error }`: "Deck not found." for an unknown id, and a
 * sentence asking the owner to enable "Share my decks" otherwise. Null for anything else, a deck included.
 */
export function deckRefusal(payload: unknown): DeckRefusal | null {
  if (typeof payload !== "object" || payload === null) return null;
  const record = payload as { success?: unknown; error?: unknown };
  if (record.success !== false) return null;
  return typeof record.error === "string" && /not found/i.test(record.error) ? "missing" : "private";
}

/** How a RingsDB request went wrong: no answer at all, or an answer with an error status. */
export type FetchFailure = { kind: "no-answer" } | { kind: "status"; status: number };

/**
 * What the import screen says when RingsDB answers with no deck or decklist at all. A deck's own refusals come back with
 * status 200 (`deckRefusal`); a 401, 403 or 404 on a deck is read as a refusal too, so it names both fixes. Only a refusal
 * mentions sharing: a request that got no answer, or a server error, says so instead.
 */
export function fetchFailureMessage(ref: RingsDbRef, failure: FetchFailure): string {
  if (failure.kind === "no-answer") return "RingsDB didn't answer. Check your connection and try again.";
  const refused = failure.status === 401 || failure.status === 403 || failure.status === 404;
  if (!refused) return `RingsDB couldn't send that ${ref.kind} (error ${failure.status}). Try again later.`;
  if (ref.kind === "decklist") return "RingsDB has no published decklist with that number.";
  return "RingsDB won't send that deck. Check the link goes to your own deck, and that Share my decks is on and saved in your RingsDB account settings.";
}

// A card code is five to eight digits (01073, 141002, the MotK heroes' 9901014 and 99131006). A decklist's codes are RingsDB's answer, so
// one is checked before it is put into a URL.
const CARD_CODE = /^\d{5,8}$/;
// The most cards outside the pool whose names one import asks RingsDB for; the rest are named by their code.
export const DROPPED_LOOKUPS_MAX = 20;
// The bounds of what a decklist may hold: more copies or more entries than any deck has is not a deck.
const COUNT_MAX = 99;
const ENTRIES_MAX = 500;
export const NAME_MAX = 200;
/** How long one RingsDB request may take before the import gives up on it. */
export const REQUEST_TIMEOUT_MS = 15_000;

/** The card's public JSON, or null for a code that is not a card code. */
export function cardUrl(code: string): string | null {
  return CARD_CODE.test(code) ? `https://ringsdb.com/api/public/card/${code}.json` : null;
}

/** The dropped codes whose names the import looks up: card codes only, each once, at most DROPPED_LOOKUPS_MAX. */
export function droppedLookups(codes: readonly string[]): ReadonlySet<string> {
  return new Set([...new Set(codes)].filter((code) => CARD_CODE.test(code)).slice(0, DROPPED_LOOKUPS_MAX));
}

/** A dropped card as the import names it: the name RingsDB gave, or its code, cut to a length a sentence can hold. */
export function droppedLabel(code: string, name: unknown): string {
  const named = typeof name === "string" ? name.trim() : "";
  return (named || code).slice(0, 80);
}

// Counts are whole numbers, held to 0..COUNT_MAX.
function countRecord(value: unknown): DecklistCounts | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const entries = Object.entries(value);
  if (entries.length > ENTRIES_MAX) return null;
  const counts: DecklistCounts = {};
  for (const [code, count] of entries) {
    if (!Number.isInteger(count) || typeof count !== "number") return null;
    counts[code] = Math.min(Math.max(count, 0), COUNT_MAX);
  }
  return counts;
}

/** Reads name, heroes, slots and sideslots (the side deck), each count held to a deck's range. A sideslots that is not a count record (an empty list) is no side deck. */
export function readDecklistBody(payload: unknown): DecklistBody | null {
  if (typeof payload !== "object" || payload === null) return null;
  const record = payload as { name?: unknown; heroes?: unknown; slots?: unknown; sideslots?: unknown };
  if (typeof record.name !== "string") return null;
  const heroes = countRecord(record.heroes ?? {});
  const slots = countRecord(record.slots ?? {});
  if (!heroes || !slots) return null;
  const side = countRecord(record.sideslots ?? {});
  return { name: record.name.slice(0, NAME_MAX), heroes, slots, ...(side && Object.keys(side).length > 0 ? { side } : {}) };
}

// RingsDB lists the ally a Messenger of the King deck turns into a hero (22134:A:2) as a "(MotK)" hero, coded 99 and the ally's code
// (9901014 is Faramir, 01014). Those stand-ins are not cards (data/overrides.json, outOfScope): the import reads each as its ally, a
// copy in the deck for the contract's Setup to put into play.
/** The ally a RingsDB "(MotK)" hero stands for, when the pool holds it, else null. */
export function motkAlly(code: string, pool: ReadonlyMap<string, PoolFact>): string | null {
  const ally = motkAllyCode(code);
  const fact = ally ? pool.get(ally) : undefined;
  return ally && fact?.deckLegal && fact.typeCode === "ally" ? ally : null;
}

export function buildDecklist(
  body: DecklistBody,
  pool: ReadonlyMap<string, PoolFact>,
): BuiltDecklist {
  const heroes: string[] = [];
  const cards: { code: string; count: number }[] = [];
  const side: { code: string; count: number }[] = [];
  const droppedCodes: string[] = [];
  let heroLimit: BuiltDecklist["heroLimit"] = null;
  const heroCounts = new Map<string, number>();

  function takeHero(code: string, count: number, fact: PoolFact): void {
    heroCounts.set(code, (heroCounts.get(code) ?? 0) + count);
    if (!heroes.includes(code)) heroes.push(code);
    if ((heroCounts.get(code) ?? 0) > 1 && !heroLimit) {
      heroLimit = { cardCode: code, cardName: fact.name };
    }
  }

  function take(code: string, count: number): void {
    const fact = pool.get(code);
    const ally = !fact || !fact.deckLegal ? motkAlly(code, pool) : null;
    if (ally) {
      take(ally, 1);
      return;
    }
    if (!fact || !fact.deckLegal) {
      droppedCodes.push(code);
      return;
    }
    if (fact.typeCode === "hero") {
      takeHero(code, count, fact);
      return;
    }
    const existing = cards.find((card) => card.code === code);
    if (existing) {
      existing.count += count;
      return;
    }
    cards.push({ code, count });
  }

  for (const [code, count] of Object.entries(body.heroes)) take(code, count);
  // RingsDB's public decklist repeats each hero in `slots`. That entry is the same hero, not a second copy.
  for (const [code, count] of Object.entries(body.slots)) {
    // A code the pool does not hold was already dropped from `heroes`, so it is not dropped twice.
    const fact = pool.get(code);
    if (code in body.heroes && (!fact || fact.typeCode === "hero")) continue;
    take(code, count);
  }
  // The side deck keeps the deck-legal cards that are not heroes, contracts or player objectives. A hero, a contract or a player objective there is left out without a word
  // (a product's sideboard holds its spare heroes); a card outside the pool is dropped and named like the deck's, once.
  for (const [code, count] of Object.entries(body.side ?? {})) {
    const fact = pool.get(code);
    if (count < 1) continue;
    if (!fact || !fact.deckLegal) {
      if (!droppedCodes.includes(code)) droppedCodes.push(code);
    } else if (!sideRefusedType(fact.typeCode)) side.push({ code, count });
  }

  return { name: body.name, heroes, cards, side, droppedCodes, heroLimit };
}

/** "Dropped A, B and 3 more cards.": the dropped cards by name, then how many more were dropped without one (`more`, none when absent). */
export function droppedSentence(names: readonly string[], more: number = 0): string | null {
  const rest = more > 0 ? `${more}${names.length > 0 ? " more" : ""} ${more === 1 ? "card" : "cards"}` : null;
  if (names.length === 0) return rest ? `Dropped ${rest}.` : null;
  return `Dropped ${names.join(", ")}${rest ? ` and ${rest}` : ""}.`;
}

let decks: readonly PrebuiltDeck[] | null = null;

/** The pre-built player decks from data/decks/prebuilt.json, in the order the index lists them. Parsed on the first call, then kept. */
export function prebuiltDecks(): readonly PrebuiltDeck[] {
  decks ??= prebuiltDecksSchema.parse(prebuiltJson);
  return decks;
}

/** A pre-built deck as a decklist body, read like an import: the product's remaining cards (its sideboard) are the side deck. */
export function prebuiltBody(deck: PrebuiltDeck): DecklistBody {
  return {
    name: deck.name,
    heroes: Object.fromEntries(deck.heroes.map((code) => [code, 1])),
    slots: Object.fromEntries(deck.cards.map((slot) => [slot.code, slot.count])),
    ...(deck.sideboard.length > 0 ? { side: Object.fromEntries(deck.sideboard.map((slot) => [slot.code, slot.count])) } : {}),
  };
}

// The product's own title, when the group heading and the deck's name do not already say it: "Angmar Awakened" for a
// Dúnedain deck, nothing for "The Road Darkens I" or a Starter Deck.
function productTitle(deck: PrebuiltDeck): string | null {
  const title = deck.productName.replace(/^The Hobbit: /, "").replace(/ (Hero|Saga) Expansion$| Starter Deck$/, "");
  if (deck.group === "Core Set" || deck.group === "Community Deck Lists" || deck.name.startsWith(title)) return null;
  return title;
}

/** The heroes, after the product when the row does not already name it, so a row says what the player is choosing. */
export function prebuiltDetail(deck: PrebuiltDeck, heroName: (code: string) => string): string {
  const heroes = deck.heroes.map(heroName).join(", ");
  const title = productTitle(deck);
  return title ? `${title} · ${heroes}` : heroes;
}

export type PrebuiltRow = { kind: "group"; title: string } | { kind: "deck"; deck: PrebuiltDeck };

/** The list the import screen draws: each group's heading, then its decks. */
export function prebuiltRows(decks: readonly PrebuiltDeck[]): PrebuiltRow[] {
  const rows: PrebuiltRow[] = [];
  for (const deck of decks) {
    const last = rows.at(-1);
    if (!last || (last.kind === "deck" ? last.deck.group : last.title) !== deck.group) rows.push({ kind: "group", title: deck.group });
    rows.push({ kind: "deck", deck });
  }
  return rows;
}

/**
 * "12 of 47 cards with text not applied": the copies of a pre-built deck (heroes included) whose printed text the app does not
 * fully apply (notAppliedCards, as the deck screens count them), against the deck's total; null when it applies every card
 * (docs/brief.md, Three layers).
 */
export function prebuiltNotApplied(deck: PrebuiltDeck, inactive: ReadonlySet<string>): string | null {
  const total = deck.heroes.length + deck.cards.reduce((sum, card) => sum + card.count, 0);
  const off = notAppliedCards(deck, inactive).reduce((sum, card) => sum + card.copies, 0);
  return off === 0 ? null : `${off} of ${total} cards with text not applied`;
}

/** A row's detail with the not-applied count after it. */
export function withNotApplied(detail: string, notApplied: string | null): string {
  return notApplied ? `${detail} · ${notApplied}` : detail;
}

let list: { rows: PrebuiltRow[]; sticky: number[] } | null = null;

/** The import screen's list, and the indexes of its group headings (they stay at the top while the decks scroll under them). Built on the first call, then kept. */
export function prebuiltList(): { rows: readonly PrebuiltRow[]; sticky: readonly number[] } {
  if (!list) {
    const rows = prebuiltRows(prebuiltDecks());
    list = { rows, sticky: rows.flatMap((row, at) => (row.kind === "group" ? [at] : [])) };
  }
  return list;
}

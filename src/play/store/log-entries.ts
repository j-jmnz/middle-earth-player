// A round of the Log as the panel draws it (docs/design-system-table.md, Reading panels): the steps (log.ts) and the player's own moves (log-moves.ts) under the phase they happened in, with
// what belongs together in one entry: the resources of a Resource phase, a commitment, the quest and its progress, an ability and what it did, an attack from its start to its end. An entry
// keeps every line it stands for in `details`, so a number can still be checked against its cause. Pure.
import type { EngineStep } from "../../rules/engine/reduce.ts";

import { plural } from "../words/list.ts";
import { seatName, seatSubject } from "../words/seat.ts";
import { causeText, logLines, type LogLine, type LogMark, type LogNames } from "./log.ts";
import { moveWords, namesOf } from "./log-moves.ts";
import { NO_NOTES, type LogMove, type Phase, type Place } from "./round-notes.ts";
import type { RoundLog } from "./rounds.ts";

export type LogDetail = { text: string; cause: string | null };

/** `bad`: a hero left play, an attack destroyed a character or the quest failed. `cards`: a card drawn, played or used, or a resource. `details`: the lines the entry sums up, none when it says all of them itself. */
export type LogEntry = { key: string; text: string; sub: string | null; cause: string | null; mark: LogMark; bad: boolean; cards: boolean; details: readonly LogDetail[] };

/** The entries of one phase, in order. A phase the round ran twice has a section each time. `phase` is null for a list kept with no notes. */
export type LogSection = { phase: Phase | null; entries: readonly LogEntry[] };

export type LogFilter = "all" | "quest" | "combat" | "threat" | "cards";

type Item = { key: string; place: Place | null } & ({ line: LogLine; step: EngineStep; move: null } | { line: LogLine; step: null; move: LogMove });

const table = (names: Pick<LogNames, "ally">) => (names.ally != null ? { ally: names.ally } : {});
const isHero = (id: string, names: LogNames): boolean => names.typeOf?.(id) === "hero";
const isCharacter = (id: string, names: LogNames): boolean => ["hero", "ally"].includes(names.typeOf?.(id) ?? "");
const joined = (parts: readonly string[], by: string): string | null => (parts.length === 0 ? null : parts.join(by));

function itemsOf(log: RoundLog, names: LogNames): Item[] {
  const notes = log.notes ?? NO_NOTES;
  const moves = notes.moves.map((move, at): Item => ({ key: `m${at}`, place: move, line: { key: `m${at}`, ...moveWords(move, names), mark: null }, step: null, move }));
  const items: Item[] = [];
  let next = 0;
  const upTo = (at: number) => {
    for (; next < moves.length && (notes.moves[next]?.at ?? 0) <= at; next += 1) items.push(moves[next]!);
  };
  for (const line of logLines(log.steps, names)) {
    // A line's key starts with the index of its step (logLines).
    const at = Number.parseInt(line.key, 10);
    const step = log.steps[at];
    if (!step) continue;
    upTo(at);
    items.push({ key: line.key, place: notes.places[at] ?? null, line, step, move: null });
  }
  upTo(log.steps.length);
  return items;
}

/** "Player 2 threat +3, now 38". The new total is left out where it was not kept. */
const threatWords = (item: Item): string => `${item.line.text}${item.place?.threat != null ? `, now ${item.place.threat}` : ""}`;
const textOf = (item: Item): string => (item.step?.kind === "threat" ? threatWords(item) : item.line.text);
const detailOf = (item: Item): LogDetail => ({ text: textOf(item), cause: item.line.cause });

const CARD_STEPS: ReadonlySet<EngineStep["kind"]> = new Set(["draw", "gainResource", "placeUnder", "discardedRandom", "deckDiscard", "reshuffleDeck", "resetEncounterDeck"]);
const CARD_MOVES: ReadonlySet<LogMove["intent"]["type"]> = new Set(["Keep", "Mulligan", "PlayCard", "Trigger"]);

function single(item: Item, names: LogNames): LogEntry {
  const bad = item.step?.kind === "eliminate" || (item.step?.kind === "destroy" && isHero(item.step.targetId, names));
  const cards = item.step ? CARD_STEPS.has(item.step.kind) : CARD_MOVES.has(item.move.intent.type);
  return { key: item.key, text: textOf(item), sub: null, cause: item.line.cause, mark: item.line.mark, bad, cards, details: [] };
}

// The items from `from` on that share its kind of step and its cause.
function alike(items: readonly Item[], from: number): Item[] {
  const first = items[from];
  let to = from + 1;
  while (to < items.length && items[to]?.step?.kind === first?.step?.kind && items[to]?.line.cause === first?.line.cause && items[to]?.key.includes("-") === false) to += 1;
  return items.slice(from, to);
}

function gains(run: readonly Item[], names: LogNames): LogEntry {
  const counts = new Map<string, number>();
  for (const { step } of run) if (step?.kind === "gainResource") counts.set(step.heroId, (counts.get(step.heroId) ?? 0) + 1);
  const heroes = [...counts.keys()];
  const each = new Set(counts.values()).size === 1 ? (counts.get(heroes[0] ?? "") ?? 1) : null;
  const base = single(run[0]!, names);
  if (heroes.length === 1) return { ...base, text: `${names.card(heroes[0]!)} gains ${plural(run.length, "resource")}` };
  const text = each != null ? `${heroes.length} heroes gain ${plural(each, "resource")}${each > 1 ? " each" : ""}` : `${heroes.length} heroes gain ${run.length} resources`;
  return { ...base, text, details: [{ text: [...counts].map(([id, count]) => (each == null && count > 1 ? `${names.card(id)} (${count})` : names.card(id))).join(", "), cause: null }] };
}

// Draws with one cause: "Each player draws a card" when every player drew as many, else one entry for each player.
function draws(run: readonly Item[], names: LogNames, seatCount: number): LogEntry[] {
  const bySeat = new Map<number, Item[]>();
  for (const item of run) if (item.step?.kind === "draw") bySeat.set(item.step.seat, [...(bySeat.get(item.step.seat) ?? []), item]);
  const cards = (count: number) => (count === 1 ? "a card" : `${count} cards`);
  const lots = [...bySeat.values()];
  if (seatCount > 1 && lots.length === seatCount && lots.every((lot) => lot.length === lots[0]?.length)) return [{ ...single(run[0]!, names), text: `Each player draws ${cards(lots[0]?.length ?? 1)}` }];
  return [...bySeat].map(([seat, lot]) => ({ ...single(lot[0]!, names), text: `${seatSubject(table(names), seat)} ${names.ally === seat ? "draw" : "draws"} ${cards(lot.length)}` }));
}

type Raise = { key: string; seat: number; amount: number; now: number | undefined };
const raisesOf = (run: readonly Item[]): Raise[] => run.flatMap(({ key, step, place }) => (step?.kind === "threat" ? [{ key, seat: step.seat, amount: step.amount, now: place?.threat }] : []));
const signed = (amount: number): string => (amount >= 0 ? `+${amount}` : String(amount));
/** The totals by seat when the raises reached every player alike, else null. */
function allAlike(steps: readonly Raise[], seatCount: number): string[] | null {
  const together = seatCount > 1 && steps.length === seatCount && new Set(steps.map((step) => step.seat)).size === seatCount && new Set(steps.map((step) => step.amount)).size === 1;
  return together ? [...steps].sort((a, b) => a.seat - b.seat).flatMap((step) => (step.now != null ? [String(step.now)] : [])) : null;
}

// Raises with one cause that reached every player alike: "Each player's threat +1, now 44 and 45".
function threats(run: readonly Item[], names: LogNames, seatCount: number): LogEntry[] {
  const steps = raisesOf(run);
  const totals = allAlike(steps, seatCount);
  if (!totals) return run.map((item) => single(item, names));
  return [{ ...single(run[0]!, names), text: `Each player's threat ${signed(steps[0]?.amount ?? 0)}${totals.length === seatCount ? `, now ${namesOf(totals, (total) => total)}` : ""}` }];
}

const causedBy = (item: Item, card: string, names: LogNames): boolean => {
  if (!item.step || !("cause" in item.step) || !item.step.cause || !("effect" in item.step.cause)) return false;
  const code = names.effectCard(item.step.cause.effect, item.step.cause.line);
  return code != null && names.code(code) === card;
};

// A card played or used, with what its own text did right after it.
function ability(items: readonly Item[], from: number, move: LogMove, names: LogNames, seatCount: number): { entry: LogEntry; next: number } {
  const card = "cardId" in move.intent ? names.card(move.intent.cardId) : "";
  let next = from + 1;
  while (next < items.length && causedBy(items[next]!, card, names)) next += 1;
  const did = items.slice(from + 1, next);
  const base = single(items[from]!, names);
  const results = grouped(did, names, seatCount);
  // A play's cause is what paid for it, so the card's own text is a detail; an ability's cause is that text already. A cause that only names the card adds nothing.
  const details = move.intent.type === "PlayCard" && did.some((item) => item.line.cause !== card) ? did.map(detailOf) : [];
  return { entry: { ...base, sub: joined(results.map((one) => one.text), ", "), mark: results.find((one) => one.mark)?.mark ?? null, details }, next };
}

// The quest: its numbers, then the progress it placed or the threat it raised.
function quest(items: readonly Item[], from: number, names: LogNames, seatCount: number): { entry: LogEntry; next: number } {
  const first = items[from]!;
  let next = from + 1;
  const settles = (item: Item) => item.step != null && item.step.kind !== "quest" && (("cause" in item.step && item.step.cause != null && item.line.cause === first.line.cause) || (item.step.kind === "destroy" && names.typeOf?.(item.step.targetId) === "location"));
  while (next < items.length && settles(items[next]!)) next += 1;
  const run = items.slice(from + 1, next);
  const step = first.step?.kind === "quest" ? first.step : null;
  return { entry: { ...single(first, names), sub: joined(grouped(run, names, seatCount).map((one) => one.text), ", "), bad: step != null && step.willpower < step.threat }, next };
}

// One attack, from its declaration to the end of its damage.
function attack(run: readonly Item[], names: LogNames): LogEntry {
  const head = run[0]!;
  const step = head.step?.kind === "attack" ? head.step : null;
  const strikes = run.flatMap(({ step: one }) => (one?.kind === "strike" ? [one] : []));
  const targets = [...new Set(strikes.map((strike) => strike.targetId))];
  const fell = (id: string) => run.some(({ step: one }) => one?.kind === "destroy" && one.targetId === id);
  const hurt = (id: string) => run.reduce((sum, { step: one }) => sum + (one?.kind === "damage" && one.targetId === id ? one.amount : 0), 0);
  const parts: string[] = [];
  for (const item of run.slice(1)) {
    const one = item.step;
    if (one?.kind === "strike") {
      const numbers = one.undefended ? `Attack ${one.attack}, undefended` : `Attack ${one.attack} against defense ${one.defense}`;
      parts.push(`${numbers}: ${fell(one.targetId) ? `${names.card(one.targetId)} is destroyed` : hurt(one.targetId) > 0 ? `${hurt(one.targetId)} damage` : "no damage"}`);
    } else if ((one?.kind === "damage" || one?.kind === "destroy") && targets.includes(one.targetId)) continue;
    // An attachment that leaves with its host is told in the details alone.
    else if (one?.kind === "destroy" && names.typeOf != null && !isCharacter(one.targetId, names) && names.typeOf(one.targetId) !== "enemy") continue;
    else parts.push(textOf(item));
  }
  const attackers = step?.side === "player" && step.attackerIds?.length ? ` with ${namesOf(step.attackerIds, names.card)}` : "";
  const text = step?.side === "enemy" && targets.length > 0 ? `${names.card(step.enemyId)} attacks ${namesOf(targets, names.card)}` : `${head.line.text}${attackers}`;
  const bad = run.some(({ step: one }) => one?.kind === "destroy" && isCharacter(one.targetId, names));
  return { key: head.key, text, sub: joined(parts, ". "), cause: null, mark: "attack", bad, cards: false, details: run.length > 1 ? run.map(detailOf) : [] };
}

function grouped(items: readonly Item[], names: LogNames, seatCount: number): LogEntry[] {
  const entries: LogEntry[] = [];
  for (let at = 0; at < items.length; ) {
    const item = items[at]!;
    const kind = item.step?.kind;
    if (kind === "attack" && item.place) {
      let next = at + 1;
      while (next < items.length && items[next]?.place?.fight && items[next]?.step?.kind !== "attack") next += 1;
      entries.push(attack(items.slice(at, next), names));
      at = next;
    } else if (item.move && (item.move.intent.type === "PlayCard" || item.move.intent.type === "Trigger")) {
      const { entry, next } = ability(items, at, item.move, names, seatCount);
      entries.push(entry);
      at = next;
    } else if (kind === "quest") {
      const { entry, next } = quest(items, at, names, seatCount);
      entries.push(entry);
      at = next;
    } else if (kind === "gainResource" || kind === "draw" || kind === "threat" || kind === "commit") {
      const run = alike(items, at);
      if (kind === "gainResource" && run.length > 1) entries.push(gains(run, names));
      else if (kind === "draw") entries.push(...draws(run, names, seatCount));
      else if (kind === "threat") entries.push(...threats(run, names, seatCount));
      else if (kind === "commit" && run.length > 1) entries.push({ ...single(item, names), text: `${run.length} characters commit to the quest`, details: [{ text: run.flatMap(({ step }) => (step?.kind === "commit" ? [names.card(step.cardId)] : [])).join(", "), cause: null }] });
      else entries.push(single(item, names));
      at += run.length;
    } else {
      entries.push(single(item, names));
      at += 1;
    }
  }
  return entries;
}

const PHASES_SHOWN: Readonly<Record<"quest" | "combat", readonly Phase[]>> = { quest: ["Quest", "Travel"], combat: ["Encounter", "Combat"] };

/** The round's entries under their phases, those the filter keeps: "quest" the Quest and Travel phases, "combat" the Encounter and Combat phases, "cards" the cards and resources of every phase. */
export function logSections(log: RoundLog, names: LogNames, filter: LogFilter = "all"): LogSection[] {
  const seatCount = log.notes?.start?.seatCount ?? 1;
  const parts: { phase: Phase | null; items: Item[] }[] = [];
  for (const item of itemsOf(log, names)) {
    const phase = item.place?.phase ?? null;
    const last = parts.at(-1);
    if (last && last.phase === phase) last.items.push(item);
    else parts.push({ phase, items: [item] });
  }
  return parts
    .filter(({ phase }) => (filter !== "quest" && filter !== "combat") || (phase != null && PHASES_SHOWN[filter].includes(phase)))
    .map(({ phase, items }) => ({ phase, entries: grouped(items, names, seatCount).filter((entry) => filter !== "cards" || entry.cards) }))
    .filter((section) => section.entries.length > 0);
}

/** What a screen reader hears of an entry, as one element: what happened, what came of it and its cause. */
export const entrySpeech = (entry: Pick<LogEntry, "text" | "sub" | "cause">): string => [entry.text, entry.sub, entry.cause].filter(Boolean).join(". ");

export type ThreatRow = { key: string; text: string; why: string; now: string | null };

/** Every change of threat of the rounds, by round, with the total it left: the Log's Threat view. A change that reached every player alike is one row. */
export function threatTrack(rounds: readonly RoundLog[], names: LogNames): { round: number; rows: readonly ThreatRow[] }[] {
  return rounds.flatMap((log) => {
    const seatCount = log.notes?.start?.seatCount ?? 1;
    const items = itemsOf(log, names).filter((item) => item.step?.kind === "threat");
    const rows: ThreatRow[] = [];
    for (let at = 0; at < items.length; ) {
      const run = alike(items, at);
      const steps = raisesOf(run);
      const totals = allAlike(steps, seatCount);
      const first = run[0]?.step;
      const why = first?.kind === "threat" ? causeName(first.cause, names) : "";
      if (totals) rows.push({ key: `${log.round}-${steps[0]?.key ?? at}`, text: `Each player ${signed(steps[0]?.amount ?? 0)}`, why, now: totals.length === seatCount ? totals.join(", ") : null });
      else for (const step of steps) rows.push({ key: `${log.round}-${step.key}`, text: `${seatName(table(names), step.seat)} ${signed(step.amount)}`, why, now: step.now != null ? String(step.now) : null });
      at += run.length;
    }
    return rows.length > 0 ? [{ round: log.round, rows }] : [];
  });
}

// The card or the rule alone, without the printed line.
function causeName(cause: Parameters<typeof causeText>[0], names: LogNames): string {
  if ("rule" in cause) return names.rule(cause.rule) ?? cause.rule;
  return causeText(cause, { ...names, line: () => null });
}

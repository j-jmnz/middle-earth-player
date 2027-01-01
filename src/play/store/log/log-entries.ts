// A round of the Log as the panel draws it (docs/design-system-table.md, Reading panels): the steps (log.ts) and the player's own moves (log-moves.ts) under the phase they happened in, with
// what belongs together in one entry: the resources of a Resource phase, a commitment, the quest and its progress, an ability and what it did, an attack from its start to its end. Pure.
import type { EngineStep } from "../../../rules/engine/reduce.ts";

import { plural } from "../../words/list.ts";
import { seatName, seatSubject } from "../../words/seat.ts";
import { causeText, logLines, seatsOf, signed, type LogLine, type LogMark, type LogNames } from "./log.ts";
import { moveWords, namesOf } from "./log-moves.ts";
import { progressOfQuest } from "./quest-progress.ts";
import { NO_NOTES, type DialSet, type LogMove, type Phase, type Place } from "./round-notes.ts";
import type { RoundLog } from "./rounds.ts";

/** `sub`: what came of it. `cause`: the card that did it, where the words do not name it; the steps of the round itself need none. `bad`: a hero left play, an attack destroyed a character or the quest failed. `cards`: a card drawn, played or used, or a resource. */
export type LogEntry = { key: string; text: string; sub: string | null; cause: string | null; mark: LogMark; bad: boolean; cards: boolean };

/** The entries of one phase, in order. A phase the round ran twice has a section each time. `phase` is null for a list kept with no notes. */
export type LogSection = { phase: Phase | null; entries: readonly LogEntry[] };

export type LogFilter = "all" | "quest" | "combat" | "threat" | "cards";

// One line with where it stands. `at`: the index of its step, or of the step after it. `step`, `move` and `set` say what it is of; a line with none of them is a scenario's own, kept with the last
// step of its move (logLines), which it says nothing of.
type Item = { key: string; at: number; place: Place | null; line: LogLine; step: EngineStep | null; move: LogMove | null; set: DialSet | null };

const isHero = (id: string, names: LogNames): boolean => names.typeOf?.(id) === "hero";
const isCharacter = (id: string, names: LogNames): boolean => ["hero", "ally"].includes(names.typeOf?.(id) ?? "");
/** The players at the table: an extra seat of the scenario (Fangs in the Dark's Bree-landers) is none. */
const playersOf = (log: RoundLog, names: LogNames): number => (log.notes?.start?.seatCount ?? 1) - (names.ally != null ? 1 : 0);
const joined = (parts: readonly string[], by: string): string | null => (parts.length === 0 ? null : parts.join(by));

function itemsOf(log: RoundLog, names: LogNames): Item[] {
  const notes = log.notes ?? NO_NOTES;
  const moves = notes.moves.map((move, at): Item => ({ key: `m${at}`, at: move.at, place: move, line: { key: `m${at}`, text: moveWords(move, names), cause: null, mark: null }, step: null, move, set: null }));
  const dials = notes.sets.map((set, at): Item => ({ key: `t${at}`, at: set.at, place: { phase: set.phase, fight: set.fight, threat: set.now }, line: { key: `t${at}`, text: `${seatName(seatsOf(names), set.seat)} threat set to ${set.now}`, cause: causeText(set.cause, names), mark: "threat" }, step: null, move: null, set }));
  const items: Item[] = [];
  // A move comes before what it did, so it stands before a dial set at the same place.
  const waiting = [...moves, ...dials].sort((a, b) => a.at - b.at);
  const upTo = (at: number) => {
    while (waiting.length > 0 && (waiting[0]?.at ?? 0) <= at) items.push(waiting.shift()!);
  };
  for (const line of logLines(log.steps, names)) {
    // A line's key starts with the index of its step (logLines).
    const at = Number.parseInt(line.key, 10);
    const step = log.steps[at];
    if (!step) continue;
    const own = !line.key.includes("-");
    upTo(at);
    items.push({ key: line.key, at, place: notes.places[at] ?? null, line, step: own ? step : null, move: null, set: null });
  }
  upTo(log.steps.length);
  return items;
}

/** "Player 2 threat +3, now 38". The new total is left out where it was not kept. */
const threatWords = (item: Item): string => `${item.line.text}${item.place?.threat != null ? `, now ${item.place.threat}` : ""}`;
const textOf = (item: Item): string => (item.step?.kind === "threat" ? threatWords(item) : item.line.text);
/** The card a cause names, or null for a rule. */
const cardIn = (cause: Parameters<typeof causeText>[0], names: LogNames): string | null => ("rule" in cause ? null : causeText(cause, { ...names, line: () => null }));
const causeOf = (item: Item) => item.set?.cause ?? (item.step && "cause" in item.step ? item.step.cause : null);
/** The card that caused the line, or null for the round's own rules and for a card the words name already. */
function cardOf(item: Item, names: LogNames): string | null {
  const cause = causeOf(item);
  const card = cause ? cardIn(cause, names) : null;
  return card == null || item.line.text.includes(card) ? null : card;
}

const CARD_STEPS: ReadonlySet<EngineStep["kind"]> = new Set(["draw", "gainResource", "placeUnder", "search", "discardedRandom", "deckDiscard", "reshuffleDeck", "resetEncounterDeck"]);
const CARD_MOVES: ReadonlySet<LogMove["intent"]["type"]> = new Set(["Mulligan", "PlayCard", "Trigger"]);

function single(item: Item, names: LogNames): LogEntry {
  const bad = item.step?.kind === "eliminate" || (item.step?.kind === "destroy" && isHero(item.step.targetId, names));
  const cards = item.step ? CARD_STEPS.has(item.step.kind) : item.move != null && CARD_MOVES.has(item.move.intent.type);
  return { key: item.key, text: textOf(item), sub: null, cause: cardOf(item, names), mark: item.line.mark, bad, cards };
}

// The items from `from` on that share its kind of step and its cause.
function alike(items: readonly Item[], from: number): Item[] {
  const first = items[from];
  let to = from + 1;
  while (to < items.length && items[to]?.step?.kind === first?.step?.kind && items[to]?.line.cause === first?.line.cause) to += 1;
  return items.slice(from, to);
}

function gains(run: readonly Item[], names: LogNames): LogEntry {
  const counts = new Map<string, number>();
  for (const { step } of run) if (step?.kind === "gainResource") counts.set(step.heroId, (counts.get(step.heroId) ?? 0) + 1);
  const heroes = [...counts.keys()];
  const each = new Set(counts.values()).size === 1 ? (counts.get(heroes[0] ?? "") ?? 1) : null;
  const base = single(run[0]!, names);
  // The heroes a card gave to are named; the Resource phase gives to them all.
  const who = base.cause != null || heroes.length === 1 ? namesOf(heroes, names.card) : `${heroes.length} heroes`;
  if (heroes.length === 1) return { ...base, text: `${who} gains ${plural(run.length, "resource")}` };
  return { ...base, text: each != null ? `${who} gain ${plural(each, "resource")} each` : `${who} gain ${run.length} resources` };
}

// Draws with one cause: "Each player draws a card" when every player drew as many, else one entry for each player.
function draws(run: readonly Item[], names: LogNames, players: number): LogEntry[] {
  const bySeat = new Map<number, Item[]>();
  for (const item of run) if (item.step?.kind === "draw") bySeat.set(item.step.seat, [...(bySeat.get(item.step.seat) ?? []), item]);
  const cards = (count: number) => (count === 1 ? "a card" : `${count} cards`);
  const lots = [...bySeat.values()];
  if (players > 1 && lots.length === players && !bySeat.has(names.ally ?? -1) && lots.every((lot) => lot.length === lots[0]?.length)) return [{ ...single(run[0]!, names), text: `Each player draws ${cards(lots[0]?.length ?? 1)}` }];
  return [...bySeat].map(([seat, lot]) => ({ ...single(lot[0]!, names), text: `${seatSubject(seatsOf(names), seat)} ${names.ally === seat ? "draw" : "draws"} ${cards(lot.length)}` }));
}

type Raise = { key: string; seat: number; amount: number; now: number | undefined };
const raisesOf = (run: readonly Item[]): Raise[] => run.flatMap(({ key, step, place }) => (step?.kind === "threat" ? [{ key, seat: step.seat, amount: step.amount, now: place?.threat }] : []));
/** The raises by seat, with their totals, when they reached every player alike, else null. */
function allAlike(steps: readonly Raise[], players: number, ally: number | undefined): { seat: number; now: number }[] | null {
  const seats = new Set(steps.map((step) => step.seat));
  const together = players > 1 && steps.length === players && seats.size === players && !seats.has(ally ?? -1) && new Set(steps.map((step) => step.amount)).size === 1;
  return together ? [...steps].sort((a, b) => a.seat - b.seat).flatMap(({ seat, now }) => (now != null ? [{ seat, now }] : [])) : null;
}

// Raises with one cause that reached every player alike: "Each player's threat +1, now 44 and 45".
function threats(run: readonly Item[], names: LogNames, players: number): LogEntry[] {
  const steps = raisesOf(run);
  const totals = allAlike(steps, players, names.ally);
  if (!totals) return run.map((item) => single(item, names));
  return [{ ...single(run[0]!, names), text: `Each player's threat ${signed(steps[0]?.amount ?? 0)}${totals.length === players ? `, now ${namesOf(totals.map(({ now }) => String(now)), (total) => total)}` : ""}` }];
}

const causedBy = (item: Item, card: string, names: LogNames): boolean => {
  const cause = causeOf(item);
  if (!cause || !("effect" in cause)) return false;
  const code = names.effectCard(cause.effect, cause.line);
  return code != null && names.code(code) === card;
};

// A card played or used, with what its own text did right after it.
function ability(items: readonly Item[], from: number, move: LogMove, log: RoundLog, names: LogNames, players: number): { entry: LogEntry; next: number } {
  const card = "cardId" in move.intent ? names.card(move.intent.cardId) : "";
  let next = from + 1;
  while (next < items.length && causedBy(items[next]!, card, names)) next += 1;
  const results = grouped(items.slice(from + 1, next), log, names, players);
  // The player named by the move is not named again: "Player 1 plays Daeron's Runes", "draws 2 cards".
  const who = `${seatSubject(seatsOf(names), move.seat)} `;
  return { entry: { ...single(items[from]!, names), sub: joined(results.map(({ text }) => (text.startsWith(who) ? text.slice(who.length) : text)), ", "), mark: results.find((one) => one.mark)?.mark ?? null }, next };
}

// The quest: its numbers, then the progress it placed or the threat it raised, and who that eliminated.
function quest(items: readonly Item[], from: number, log: RoundLog, names: LogNames, players: number): { entry: LogEntry; next: number } {
  const first = items[from]!;
  let next = from + 1;
  const made = new Set(progressOfQuest(log, first.at));
  const settles = ({ at, step, line }: Item) =>
    step != null && step.kind !== "quest" && (made.has(at) || ("cause" in step && step.cause != null && line.cause === first.line.cause) || step.kind === "eliminate" || (step.kind === "destroy" && names.typeOf?.(step.targetId) === "location"));
  while (next < items.length && settles(items[next]!)) next += 1;
  const run = items.slice(from + 1, next);
  const step = first.step?.kind === "quest" ? first.step : null;
  return { entry: { ...single(first, names), sub: joined(grouped(run, log, names, players).map((one) => one.text), ", "), bad: step != null && step.willpower < step.threat }, next };
}

const STRIKE_RULES: ReadonlySet<string> = new Set(["rr.step-6-4-3", "rr.step-6-8-3"]);
const isStrikeDamage = ({ step }: Item): boolean => step?.kind === "damage" && "rule" in step.cause && STRIKE_RULES.has(step.cause.rule);

// Where the attack that starts at `from` ends: with the engine's attack, or after it with the last of its damage a player assigned point by point (Gang of Ruffians) and what that destroyed.
function attackEnd(items: readonly Item[], from: number): number {
  let end = from + 1;
  while (end < items.length && items[end]?.place?.fight && items[end]?.step?.kind !== "attack") end += 1;
  for (let next = end; next < items.length && items[next]?.step?.kind !== "attack"; next += 1) if (isStrikeDamage(items[next]!)) end = next + 1;
  const hurt = new Set(items.slice(from, end).flatMap(({ step }) => (step?.kind === "damage" ? [step.targetId] : [])));
  for (let step = items[end]?.step; step?.kind === "destroy" && hurt.has(step.targetId); step = items[end]?.step) end += 1;
  return end;
}

// One attack, from its declaration to the end of its damage.
function attack(run: readonly Item[], names: LogNames): LogEntry {
  const head = run[0]!;
  const step = head.step?.kind === "attack" ? head.step : null;
  const strikes = run.flatMap(({ step: one }) => (one?.kind === "strike" ? [one] : []));
  const targets = [...new Set(strikes.map((strike) => strike.targetId))];
  const fell = (id: string) => run.some(({ step: one }) => one?.kind === "destroy" && one.targetId === id);
  const hurt = (id: string) => run.reduce((sum, { step: one }) => sum + (one?.kind === "damage" && one.targetId === id ? one.amount : 0), 0);
  // What came of a strike, or null where its damage went to other characters, whose own words say it.
  const result = (strike: { targetId: string; attack: number; defense: number }): string | null => {
    if (fell(strike.targetId)) return targets.length === 1 ? "destroyed" : `${names.card(strike.targetId)} is destroyed`;
    if (hurt(strike.targetId) > 0) return `${hurt(strike.targetId)} damage`;
    return strike.attack <= strike.defense || !run.some((item) => isStrikeDamage(item)) ? "no damage" : null;
  };
  const parts: string[] = [];
  const told = new Set(targets);
  for (const item of run.slice(1)) {
    const one = item.step;
    if (one?.kind === "strike") {
      const came = result(one);
      parts.push(`${one.undefended ? `Attack ${one.attack}, undefended` : `Attack ${one.attack} against defense ${one.defense}`}${came ? `: ${came}` : ""}`);
    } else if ((one?.kind === "damage" || one?.kind === "destroy") && told.has(one.targetId)) continue;
    else if (one?.kind === "damage" && isStrikeDamage(item)) {
      // The attack's damage on another character, all of it at once.
      told.add(one.targetId);
      parts.push(`${hurt(one.targetId)} damage on ${names.card(one.targetId)}${fell(one.targetId) ? ", destroyed" : ""}`);
    }
    // An attachment that leaves with its host goes without saying.
    else if (one?.kind === "destroy" && names.typeOf != null && !isCharacter(one.targetId, names) && !["enemy", "location"].includes(names.typeOf(one.targetId) ?? "")) continue;
    else parts.push(textOf(item));
  }
  const attackers = step?.side === "player" && step.attackerIds?.length ? ` with ${namesOf(step.attackerIds, names.card)}` : "";
  const text = step?.side === "enemy" && targets.length > 0 ? `${names.card(step.enemyId)} attacks ${namesOf(targets, names.card)}` : `${head.line.text}${attackers}`;
  const bad = run.some(({ step: one }) => one?.kind === "eliminate" || (one?.kind === "destroy" && isCharacter(one.targetId, names)));
  return { key: head.key, text, sub: joined(parts, ". "), cause: null, mark: "attack", bad, cards: false };
}

// `apart`: each attack line by line, for the Cards filter, which shows the cards of an attack without it.
function grouped(items: readonly Item[], log: RoundLog, names: LogNames, players: number, apart = false): LogEntry[] {
  const entries: LogEntry[] = [];
  for (let at = 0; at < items.length; ) {
    const item = items[at]!;
    const kind = item.step?.kind;
    if (kind === "attack" && item.place && !apart) {
      const next = attackEnd(items, at);
      entries.push(attack(items.slice(at, next), names));
      at = next;
    } else if (item.move && (item.move.intent.type === "PlayCard" || item.move.intent.type === "Trigger")) {
      const { entry, next } = ability(items, at, item.move, log, names, players);
      entries.push(entry);
      at = next;
    } else if (kind === "quest") {
      const { entry, next } = quest(items, at, log, names, players);
      entries.push(entry);
      at = next;
    } else if (kind === "gainResource" || kind === "draw" || kind === "threat" || kind === "commit") {
      const run = alike(items, at);
      if (kind === "gainResource" && run.length > 1) entries.push(gains(run, names));
      else if (kind === "draw") entries.push(...draws(run, names, players));
      else if (kind === "threat") entries.push(...threats(run, names, players));
      else if (kind === "commit" && run.length > 1) entries.push({ ...single(item, names), text: `${run.length} characters commit to the quest`, sub: run.flatMap(({ step }) => (step?.kind === "commit" ? [names.card(step.cardId)] : [])).join(", ") });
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
  const players = playersOf(log, names);
  const parts: { phase: Phase | null; items: Item[] }[] = [];
  for (const item of itemsOf(log, names)) {
    const phase = item.place?.phase ?? null;
    const last = parts.at(-1);
    if (last && last.phase === phase) last.items.push(item);
    else parts.push({ phase, items: [item] });
  }
  return parts
    .filter(({ phase }) => (filter !== "quest" && filter !== "combat") || (phase != null && PHASES_SHOWN[filter].includes(phase)))
    .map(({ phase, items }) => ({ phase, entries: grouped(items, log, names, players, filter === "cards").filter((entry) => filter !== "cards" || entry.cards) }))
    .filter((section) => section.entries.length > 0);
}

/** What a screen reader hears of an entry, as one element: what happened, what came of it and its cause. */
export const entrySpeech = (entry: Pick<LogEntry, "text" | "sub" | "cause">): string => [entry.text, entry.sub, entry.cause].filter(Boolean).join(". ");

/** `why`: the card that moved the dial, or the phase whose rules did. */
export type ThreatRow = { key: string; text: string; why: string; now: string | null };

const whyOf = (item: Item, names: LogNames): string => {
  const cause = causeOf(item);
  return (cause && cardIn(cause, names)) ?? item.place?.phase ?? "";
};

/** Every change of threat of the rounds, by round, with the total it left: the Log's Threat view. A change that reached every player alike is one row, with each player's total. */
export function threatTrack(rounds: readonly RoundLog[], names: LogNames): { round: number; rows: readonly ThreatRow[] }[] {
  return rounds.flatMap((log) => {
    const players = playersOf(log, names);
    const items = itemsOf(log, names).filter((item) => item.step?.kind === "threat" || item.set);
    const rows: ThreatRow[] = [];
    for (let at = 0; at < items.length; ) {
      const set = items[at]?.set;
      if (set) {
        rows.push({ key: `${log.round}-t${set.at}-${set.seat}`, text: `${seatName(seatsOf(names), set.seat)} set to ${set.now}`, why: whyOf(items[at]!, names), now: String(set.now) });
        at += 1;
        continue;
      }
      const run = alike(items, at);
      const steps = raisesOf(run);
      const totals = allAlike(steps, players, names.ally);
      const why = whyOf(run[0]!, names);
      if (totals) rows.push({ key: `${log.round}-${steps[0]?.key ?? at}`, text: `Each player ${signed(steps[0]?.amount ?? 0)}`, why, now: totals.length === players ? totals.map(({ seat, now }) => `P${seat + 1} ${now}`).join(", ") : null });
      else for (const step of steps) rows.push({ key: `${log.round}-${step.key}`, text: `${seatName(seatsOf(names), step.seat)} ${signed(step.amount)}`, why, now: step.now != null ? String(step.now) : null });
      at += run.length;
    }
    return rows.length > 0 ? [{ round: log.round, rows }] : [];
  });
}

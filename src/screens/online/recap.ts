// The recap of an Online tables row (docs/architecture.md, Online session, The recap; docs/plans/online-ux.md, 6): the other player's last move in the table's words and what the table asks of the player, kept in the device's row of
// the game each time its copy is written, so the list reads one small column and replays nothing. It is a cache of facts, not of the log: a row with none shows what it showed before. The reminder's round and phase
// (`remind/at.ts`) are kept with it, for the row's Remind on Discord. Pure.
import { lastOtherMove, gameOver, turnOf, type Session } from "../../campaign/online";
import type { Entry } from "../../campaign/online/protocol";
import { nameOfCard } from "../../play/store/signal-facts";
import { YOUR_LINES } from "../../play/words/online/online-dock";
import { moveWordsOf } from "./decision/words";
import { REMIND_PHASES, remindAtOf, type RemindAt } from "./remind/at";

/** What a row remembers of its table: the other player's last move and what the table asks of the player (words, or null), and the round and phase a reminder names. */
export type RecapFacts = { move: string | null; ask: string | null; at: RemindAt | null };

/** The longest text a fact may hold: a move names a few cards. */
const MAX_WORDS = 240;

/** The facts of the table the session holds, for the copy it is about to keep (`entries`), or null when the game has ended, the session holds no seat or there is nothing to say. */
export function recapOf(session: Session, entries: readonly Entry[]): RecapFacts | null {
  const game = session.confirmed;
  const seat = session.seat;
  if (!game || seat === null || gameOver(session)) return null;
  const last = lastOtherMove(entries, seat);
  const move = last ? moveWordsOf(last.intent, (cardId) => nameOfCard(game, session.config.ctx, cardId)) : null;
  const ask = turnOf(session) === "mine" && game.window ? YOUR_LINES[game.window.kind] : null;
  const at = remindAtOf(game);
  return move === null && ask === null && at === null ? null : { move: move === null ? null : move.slice(0, MAX_WORDS), ask, at };
}

/** The facts as the row's column keeps them, or null for none. */
export const recapJson = (facts: RecapFacts | null): string | null => (facts === null ? null : JSON.stringify(facts));

const words = (value: unknown): string | null | undefined => (value === null ? null : typeof value === "string" && value.length > 0 && value.length <= MAX_WORDS ? value : undefined);

/** The facts a column holds, or null when there are none or the text does not read (a strict check: the column is a cache). */
export function parseRecap(text: string | null): RecapFacts | null {
  if (text === null) return null;
  try {
    const row: unknown = JSON.parse(text);
    if (typeof row !== "object" || row === null || Array.isArray(row)) return null;
    const { move, ask, at } = row as Record<string, unknown>;
    if (Object.keys(row).length !== 3) return null;
    const [m, a] = [words(move), words(ask)];
    if (m === undefined || a === undefined) return null;
    if (at === null) return { move: m, ask: a, at: null };
    const parts = at as Record<string, unknown> | undefined;
    if (typeof parts !== "object" || Array.isArray(parts) || Object.keys(parts).length !== 2) return null;
    const { round, phase } = parts;
    if (typeof round !== "number" || !Number.isInteger(round) || round < 1 || round > 99 || typeof phase !== "string" || !(REMIND_PHASES as readonly string[]).includes(phase)) return null;
    return { move: m, ask: a, at: { round, phase: phase as RemindAt["phase"] } };
  } catch {
    return null;
  }
}

/**
 * The row's one line under its state: the other player's last move with their name, then what the table asks of the player, or null when the facts hold neither. The player's own decision gets the asked line; while the other
 * player decides the row's state line already says so.
 */
export function recapLine(other: string | null, facts: RecapFacts | null): string | null {
  if (facts === null) return null;
  const move = facts.move === null ? null : other === null ? facts.move : `${other}: ${facts.move}`;
  if (move !== null && facts.ask !== null) return `${move}. ${facts.ask}`;
  return move ?? facts.ask;
}

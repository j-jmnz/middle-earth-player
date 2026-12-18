// The rows of the Scenarios tab's Online tables list (docs/brief.md, Screens): the tables the account server lists for the player (`GET /rooms`) joined with the games this device holds (`online_games`, columns only), which know the
// other player's name and whose turn it was. Pure: the screen fetches, this decides each row's words.
import type { TableRow } from "../account/answers";
import type { OnlineGameRow } from "../data/online-games";
import { ThanksSchema } from "../../campaign/online/protocol";
import { thankedYou } from "./after/words";
import { parseRecap, recapLine } from "./recap";
import type { RemindAt } from "./remind/at";
import { waitingFor } from "./words";
import { wordsNow, type Words } from "../../ui/words";

export type TableListRow = {
  code: string;
  scenarioId: string;
  /** The other player's name, or null while no one else sits. */
  other: string | null;
  /** The state in words: Your turn, Waiting for <name>, Waiting room, Finished or Stopped. */
  line: string;
  /** The line with the other player's name when the state does not hold it ("Finished · Anna"): the row's one detail line. */
  detail: string;
  /** Whether the player is the one to act, so the list can mark it. */
  mine: boolean;
  /** Whether a game in play waits for the other player's decision: the row then offers Remind on Discord. */
  waiting: boolean;
  /** The one line under the state: the other player's last move and what the table asks, from the copy the device holds; null for a table with none, and for a table that is not in play. */
  recap: string | null;
  /** The thanks the other player gave after the game, as a line ("Sam thanks you: Good partner."), for a table that is over; null for none. */
  thanks: string | null;
  /** The round and phase a reminder from this row names, from the same copy; null when the device knows none. */
  at: RemindAt | null;
  updatedAt: number;
};

const detailOf = (line: string, other: string | null): string => (other === null || line.includes(other) ? line : `${line} · ${other}`);

function lineOf(state: "lobby" | "playing" | "over" | "stopped", turn: OnlineGameRow["turn"], other: string | null, w: Words): { line: string; mine: boolean; waiting: boolean } {
  if (state === "lobby") return { line: other === null ? w.onNoOther : w.onWaitingRoomState, mine: false, waiting: false };
  if (state === "over") return { line: w.onTableOver, mine: false, waiting: false };
  if (state === "stopped") return { line: w.onTableStopped, mine: false, waiting: false };
  if (turn === "mine") return { line: w.onYourTurn, mine: true, waiting: false };
  return { line: other === null ? w.onNoOther : waitingFor(other, w), mine: false, waiting: other !== null && turn === "theirs" };
}

const thanksLine = (state: "lobby" | "playing" | "over" | "stopped", other: string | null, thanked: string | null): string | null => {
  const say = ThanksSchema.safeParse(thanked);
  return state === "over" && other !== null && say.success ? thankedYou(other, say.data) : null;
};

const rowLine = (state: "lobby" | "playing" | "over" | "stopped", turn: OnlineGameRow["turn"], other: string | null, recap: string | null, thanked: string | null, w: Words): { line: string; detail: string; mine: boolean; waiting: boolean; recap: string | null; thanks: string | null; at: RemindAt | null } => {
  const made = lineOf(state, turn, other, w);
  const facts = state === "playing" ? parseRecap(recap) : null;
  return { ...made, detail: detailOf(made.line, other), recap: recapLine(other, facts), thanks: thanksLine(state, other, thanked), at: facts?.at ?? null };
};

/** The row's lines in one text: the state line (with a note after it when the row has one), the recap under it and, for a finished table, the thanks the other player gave. */
export const rowDetail = (row: Pick<TableListRow, "detail" | "recap" | "thanks">, note: string | null = null): string => [note === null ? row.detail : `${row.detail} \u00B7 ${note}`, row.recap, row.thanks].filter((line): line is string => line !== null).join("\n");

/** The list, the player's own turns first and then the newest. A table the server lists is shown by its state; a game only this device holds (a finished one not yet left) by its own row. */
export function tableRows(rooms: readonly TableRow[], games: readonly OnlineGameRow[], w: Words = wordsNow()): TableListRow[] {
  const held = new Map(games.map((game) => [game.roomCode, game]));
  const rows: TableListRow[] = rooms.map((room) => {
    const game = held.get(room.code);
    const other = room.other?.displayName ?? game?.other?.displayName ?? null;
    // The room stays playing until a resign is agreed, so a game this device saw end (or stop) is listed by its own row.
    const ended = game?.state === "over" || game?.state === "stopped" ? game.state : null;
    const state = room.state === "playing" ? (ended ?? "playing") : room.state === "closed" ? (game?.state ?? "over") : "lobby";
    return { code: room.code, scenarioId: room.scenarioId, other, ...rowLine(state, game?.turn ?? null, other, game?.recap ?? null, game?.thanked ?? null, w), updatedAt: room.updatedAt };
  });
  const listed = new Set(rooms.map((room) => room.code));
  for (const game of games) {
    if (listed.has(game.roomCode) || game.state === "lobby") continue;
    rows.push({ code: game.roomCode, scenarioId: game.scenarioId, other: game.other?.displayName ?? null, ...rowLine(game.state, game.turn, game.other?.displayName ?? null, game.recap, game.thanked, w), updatedAt: game.updatedAt });
  }
  return rows.sort((a, b) => Number(b.mine) - Number(a.mine) || b.updatedAt - a.updatedAt);
}

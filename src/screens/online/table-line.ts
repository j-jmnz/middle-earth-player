// The online table dock's one line (docs/architecture.md, The table and the result): the other player's decision while they decide, or why no move can go. A finished game has none: both players get the table's outcome sheet.
import { otherLine } from "../../play/words/online/online-dock";

export type DockLineInput = { game: Parameters<typeof otherLine>[0]; watching: boolean; seatNames: readonly string[]; stuck: string | null };

export function dockLine({ game, watching, seatNames, stuck }: DockLineInput): string | null {
  if (game.lost || game.stageCleared) return null;
  return watching ? otherLine(game, seatNames) : stuck;
}

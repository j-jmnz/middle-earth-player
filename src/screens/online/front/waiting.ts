// Which tables wait for the player's decision (docs/design-system.md, Online play, The front door): pure, so the card, the list and the Scenarios tab's count agree. A table waits when its game is in play and the stored copy says the table asks the player.
import type { OnlineGameRow } from "../../data/online-games";
import type { TableListRow } from "../table-list";

/** How many stored games wait for the player: the number the Scenarios tab carries. It reads the device's rows only, so it needs no network. */
export const waitingCount = (games: readonly OnlineGameRow[]): number => games.filter((game) => game.state === "playing" && game.turn === "mine").length;

/**
 * The table the card's Go to the table opens: of the tables that wait for the player, the one that has waited longest (the oldest `updatedAt`), since the other player waits for it the longest too. The code breaks a tie, so the choice
 * never changes between two draws. Null when no table waits.
 */
export function doorOf(rows: readonly TableListRow[]): TableListRow | null {
  let door: TableListRow | null = null;
  for (const row of rows) {
    if (!row.mine) continue;
    if (door === null || row.updatedAt < door.updatedAt || (row.updatedAt === door.updatedAt && row.code < door.code)) door = row;
  }
  return door;
}

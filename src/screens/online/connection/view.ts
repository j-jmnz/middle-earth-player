// What the connection and the presence show, as pure reads of the store's snapshot and the clock (docs/architecture.md, Online session, The connection and presence). The hooks and the components only draw these.
import type { Status } from "../../../campaign/online";

/** How long the connection must stay down before the banner shows: a socket closed by the app going to the background and back, or a fast reconnect, never flashes it. */
export const DOWN_GRACE_MS = 1_500;
/** How long the line "The connection is back." shows. */
export const BACK_MS = 4_000;

/** The statuses where the player's own connection is down: the socket closed after the table was joined once. The first connect of a fresh open (`connecting`) keeps its line. */
export const connectionDown = (status: Status): boolean => status.kind === "disconnected";

/** What the screen draws: nothing, the banner, or the line that the connection is back. */
export type ConnectionPhase = "up" | "down" | "back";

/** The next phase when the connection goes down or comes back. A down connection shows the banner only after the grace (`after`); a banner that was shown says it is back. */
export function phaseAfter(phase: ConnectionPhase, event: "down-for-grace" | "up" | "back-done" | "down"): ConnectionPhase {
  switch (event) {
    case "down":
      return phase === "back" ? "up" : phase;
    case "down-for-grace":
      return "down";
    case "up":
      return phase === "down" ? "back" : phase;
    case "back-done":
      return phase === "back" ? "up" : phase;
  }
}

/** The whole seconds to the link's next try, or null when it has none waiting. */
export function retrySeconds(retryAt: number | null, now: number): number | null {
  return retryAt === null ? null : Math.max(0, Math.ceil((retryAt - now) / 1000));
}

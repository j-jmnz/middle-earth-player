// The rules of a choice made on a table or result screen (the stale sheet's Continue and Restart, the menu's Restart, Restart on a Defeat screen), apart from the
// screens and the hook that run them (use-stale-choice.ts). Pure of React.
import { cannotRestart, type StaleChoice } from "./stale-words";

/**
 * Runs a choice. One that throws (a write the database refuses) is a refused one, so the screen that waits for it comes back and says so. The stale sheet draws the
 * sentence itself; `told` shows it for a choice made where no sheet stands.
 */
export function carriedOut(work: () => StaleChoice | null, told?: (message: string) => void): StaleChoice | null {
  try {
    return work();
  } catch {
    const message = cannotRestart();
    told?.(message);
    return { ok: false, message };
  }
}

/**
 * What a result screen whose Restart has dealt may still write: nothing. Back to path and Undo stay on screen until the table replaces it, and either would put the
 * old game back over the new deal. `write` runs its work only before `dealt`.
 */
export type DealGuard = { dealt: () => void; isDealt: () => boolean; write: (work: () => void) => void };

export function dealGuard(): DealGuard {
  let done = false;
  return {
    dealt: () => {
      done = true;
    },
    isDealt: () => done,
    write: (work) => {
      if (!done) work();
    },
  };
}

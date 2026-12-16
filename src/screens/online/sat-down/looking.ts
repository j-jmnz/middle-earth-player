// Which waiting room the player is looking at (docs/architecture.md, Online session, The sat-down notice): the waiting room sets its code while it shows and clears it when it goes. A module value, read by the watcher when
// it decides, never in a render.
let code: string | null = null;

/** The waiting room of `next` shows (or none, with null). */
export function setLookingAt(next: string | null): void {
  code = next;
}

/** The code of the waiting room on screen, or null. */
export const lookingAt = (): string | null => code;

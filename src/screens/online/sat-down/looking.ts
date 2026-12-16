// Which waiting room the player is looking at (docs/architecture.md, Online session, The sat-down notice): the waiting room sets its code while it shows and clears it when it goes. A module value, read by the watcher when
// it decides, never in a render.
let code: string | null = null;
const listeners = new Set<() => void>();

/** The waiting room of `next` shows (or none, with null). */
export function setLookingAt(next: string | null): void {
  code = next;
  for (const listener of listeners) listener();
}

/** Calls `listener` when the waiting room on screen changes (one shows, or it goes). Returns the way to stop. */
export function onLookingChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The code of the waiting room on screen, or null. */
export const lookingAt = (): string | null => code;

// Whether the player has left the screen alone (docs/design-system.md, Backdrops): the fog holds still after IDLE_MS with no touch, key or
// pointer, and drifts again on the next one, so a game left open on a table draws nothing. The store counts from the last note with one
// timer, which runs only while something reads it; the app's one store and what feeds it are use-player-idle.ts.

/** How long the fog keeps drifting after the player's last touch. */
export const IDLE_MS = 30_000;

export type IdleClock = { now: () => number; set: (run: () => void, ms: number) => unknown; clear: (handle: unknown) => void };

export type IdleStore = {
  /** The player did something: the count starts again, and an idle store wakes. */
  note: () => void;
  subscribe: (listener: () => void) => () => void;
  /** True once `idleMs` passed with no note. */
  idle: () => boolean;
};

export function idleStore(clock: IdleClock, idleMs: number = IDLE_MS): IdleStore {
  const listeners = new Set<() => void>();
  let last = clock.now();
  let idle = false;
  let timer: unknown = null;

  const tell = (): void => {
    for (const listener of [...listeners]) listener();
  };
  // One timer, armed for the moment the last note turns `idleMs` old: a note does not touch it, so a moving pointer costs a clock read.
  const arm = (ms: number): void => {
    timer = clock.set(() => {
      timer = null;
      const left = last + idleMs - clock.now();
      if (left > 0) return arm(left);
      idle = true;
      tell();
    }, ms);
  };

  return {
    note() {
      last = clock.now();
      if (!idle) return;
      idle = false;
      if (listeners.size > 0 && timer === null) arm(idleMs);
      tell();
    },
    subscribe(listener) {
      // The first reader starts the count from now: a screen that opens is the player's doing.
      if (listeners.size === 0) {
        last = clock.now();
        idle = false;
        arm(idleMs);
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && timer !== null) {
          clock.clear(timer);
          timer = null;
        }
      };
    },
    idle: () => idle,
  };
}

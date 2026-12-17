// The clocks the online store hands the link (docs/architecture.md, Online session, The store): timers, the next frame and a frame's share. The replay of a long log runs in slices of about `FRAME_BUDGET_MS`
// (`.claude/rules/code-standards.md`, Rendering the table and screens), so a table that catches up never holds a frame. Every function is injected, so a test runs it with a virtual clock.

/** About how much of one frame a slice of the replay may use. */
export const FRAME_BUDGET_MS = 6;

/** What the scheduler runs on. The defaults are the platform's own (`browserClocks`). */
export interface Clocks {
  /** Calls `run` after `ms`; the function it returns cancels it. */
  setTimer: (ms: number, run: () => void) => () => void;
  /** Calls `run` before the next paint; the function it returns cancels it. */
  nextFrame: (run: () => void) => () => void;
  /** A clock for measuring a slice, in milliseconds. */
  tick: () => number;
}

/** The platform's clocks: `setTimeout`, `requestAnimationFrame` (a 16 ms timer where there is none) and `performance.now`. */
export function platformClocks(): Clocks {
  return {
    setTimer: (ms, run) => {
      const id = setTimeout(run, ms);
      return () => clearTimeout(id);
    },
    nextFrame: (run) => {
      if (typeof requestAnimationFrame === "function") {
        const id = requestAnimationFrame(() => run());
        return () => cancelAnimationFrame(id);
      }
      const id = setTimeout(run, 16);
      return () => clearTimeout(id);
    },
    tick: () => (typeof performance === "object" ? performance.now() : Date.now()),
  };
}

export interface Scheduler {
  setTimer: Clocks["setTimer"];
  requestFrame: Clocks["nextFrame"];
  /** Starts a slice: the function it returns says whether the slice's share of the frame is spent. */
  frameYield: () => () => boolean;
}

export function createScheduler(clocks: Clocks = platformClocks(), budgetMs: number = FRAME_BUDGET_MS): Scheduler {
  return {
    setTimer: clocks.setTimer,
    requestFrame: clocks.nextFrame,
    frameYield: () => {
      const started = clocks.tick();
      return () => clocks.tick() - started >= budgetMs;
    },
  };
}

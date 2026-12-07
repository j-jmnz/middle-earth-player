// The round as the Pauses panel draws it (play/chrome/pauses-panel.tsx; docs/design-system-table.md, Pauses and Always use): one row for each phase, its steps in round
// order. A step is one of the action windows the table can pass (STOP_POINTS), or one of the two moments that always ask (planning and the quest commit), which the
// panel shows locked. Each step has a one-word label under its mark; its full title is the rail's (rail.ts) and is what a screen reader hears.
import { STOP_POINTS } from "../../ui/table-settings.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { pointTitle, windowPoint } from "./rail.ts";

export type PauseStep = { id: string; short: string; title: string; locked: boolean };
export type PauseRow = { phase: string; steps: readonly PauseStep[] };

// Under this window height (a phone in landscape) the screen is short: the panel's rows stand in two columns, and the dock offers no Don't pause here (use-table-choice.ts).
export const PAUSES_SHORT = 600;

// The ids of the two locked steps: they are not window points, so no setting holds them.
export const PLAN_STEP = "plan";
export const COMMIT_STEP = "commit";

const LOCKED: Readonly<Record<string, string>> = { [PLAN_STEP]: "Planning", [COMMIT_STEP]: "The quest commit" };

const ROWS: readonly { phase: string; steps: readonly (readonly [id: string, short: string])[] }[] = [
  { phase: "Resource", steps: [["resourceActions", "Start"]] },
  { phase: "Planning", steps: [[PLAN_STEP, "Play"]] },
  {
    phase: "Quest",
    steps: [
      [COMMIT_STEP, "Commit"],
      ["3.3", "Resolve"],
      ["3.4", "End"],
    ],
  },
  { phase: "Travel", steps: [["4.2", "End"]] },
  {
    phase: "Encounter",
    steps: [
      ["5.2", "Engage"],
      ["5.3", "End"],
    ],
  },
  {
    phase: "Combat",
    steps: [
      ["6.2", "Start"],
      ["defense", "Defend"],
      ["shadow", "Shadow"],
      ["damage", "Damage"],
      ["end", "After"],
      ["strike", "Strike"],
    ],
  },
  { phase: "Refresh", steps: [["7.4", "End"]] },
];

export const PAUSE_ROWS: readonly PauseRow[] = ROWS.map((row) => ({
  phase: row.phase,
  steps: row.steps.map(([id, short]) => ({ id, short, title: LOCKED[id] ?? pointTitle(id) ?? id, locked: id in LOCKED })),
}));

/** What a screen reader hears for a step: its phase, its title, and that it always asks when it is locked. Two steps share the title "Before damage", so the phase and the label tell them apart. */
export function stepSaid(row: PauseRow, step: PauseStep): string {
  return step.locked ? `${row.phase}. ${step.title}. The table always asks here` : `${row.phase}, ${step.short}. ${step.title}`;
}

/** The step the game is at, as the panel marks it: a window point of STOP_POINTS, planning, the quest commit, or null. */
export function stepNow(game: ScenarioState): string | null {
  const id = windowPoint(game)?.id;
  if (id != null && (STOP_POINTS as readonly string[]).includes(id)) return id;
  if (game.mode === "planning") return PLAN_STEP;
  return game.mode === "questCommit" ? COMMIT_STEP : null;
}

// The end of one enemy's attack is not the end of the phase: its words say so.
const WORDS: Readonly<Record<string, string>> = { end: "Attack end" };

// A label that is not clear without its row.
const BARE: ReadonlySet<string> = new Set(["Start", "End"]);

/** A pause in a few words, for the top bar and the dock: the step's label ("Shadow"), with its phase where the label alone is not clear ("Combat start"), or "Planning" for null. */
export function pauseWord(point: string | null): string {
  for (const row of PAUSE_ROWS) {
    const step = row.steps.find((one) => one.id === point);
    if (step) return WORDS[step.id] ?? (BARE.has(step.short) ? `${row.phase} ${step.short.toLowerCase()}` : step.short);
  }
  return "Planning";
}

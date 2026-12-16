// Where the table stands, as the app that sends a reminder says it (docs/architecture.md, Accounts, Reminders; docs/plans/online-ux.md, 6). The servers run no rules, so the round and the phase come from the sender's app: a whole number
// and one word of a fixed list, never free text. The route checks it strictly and the bot (discord/remind.ts) checks it again and prints only its own words for the word. The app writes the list too
// (src/screens/online/remind/at.ts) and the bot has its own; scripts/accounts/remind-at-contract.test.ts holds the three equal.
export const REMIND_PHASES = ["beginning", "resource", "planning", "quest", "travel", "encounter", "combat", "refresh", "end"] as const;
export type RemindPhase = (typeof REMIND_PHASES)[number];
export interface RemindAt {
  round: number;
  phase: RemindPhase;
}
/** The most rounds a game can be told to have reached: a round past it is a refused request, not a long game. */
export const MAX_REMIND_ROUND = 99;

/** The `at` of a reminder request: `null` when the request names none, the value when it is exactly `{ round, phase }` with a whole round from 1 to `MAX_REMIND_ROUND` and a listed phase, and `undefined` for anything else. */
export function readRemindAt(value: unknown): RemindAt | null | undefined {
  if (value === undefined) return null;
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const keys = Object.keys(value);
  const { round, phase } = value as Record<string, unknown>;
  if (keys.length !== 2 || !keys.includes("round") || !keys.includes("phase")) return undefined;
  if (typeof round !== "number" || !Number.isInteger(round) || round < 1 || round > MAX_REMIND_ROUND) return undefined;
  if (typeof phase !== "string" || !(REMIND_PHASES as readonly string[]).includes(phase)) return undefined;
  return { round, phase: phase as RemindPhase };
}

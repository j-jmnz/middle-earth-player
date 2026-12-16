// Where the table stands, for the Discord reminder's body (docs/architecture.md, Accounts, Reminders; docs/plans/online-ux.md, 6). The servers run no rules and so cannot say the round or the phase; the app that sends the reminder
// does, as a whole round and one word of a fixed list, never free text. The account server checks it strictly and the bot prints only its own words (accounts/remind-at.ts, discord/remind.ts:
// scripts/accounts/remind-at-contract.test.ts holds the lists equal). Pure.
import type { ScenarioState } from "../../../play/store/store";

type Phase = ScenarioState["phase"];

export const REMIND_PHASES = ["beginning", "resource", "planning", "quest", "travel", "encounter", "combat", "refresh", "end"] as const;
export type RemindPhase = (typeof REMIND_PHASES)[number];
export type RemindAt = { round: number; phase: RemindPhase };

const WORD: Readonly<Partial<Record<Phase, RemindPhase>>> = {
  "Beginning of round": "beginning",
  Resource: "resource",
  Planning: "planning",
  Quest: "quest",
  Travel: "travel",
  Encounter: "encounter",
  Combat: "combat",
  Refresh: "refresh",
  "End of round": "end",
};

/** What the reminder says of the table: the game's round and phase, or null in the setup and the mulligan, which have no round. A round past the server's limit is not sent. */
export function remindAtOf(game: { round: number; phase: Phase }): RemindAt | null {
  const phase = WORD[game.phase];
  return phase !== undefined && Number.isInteger(game.round) && game.round >= 1 && game.round <= 99 ? { round: game.round, phase } : null;
}

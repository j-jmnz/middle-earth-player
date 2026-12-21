// The run an online table writes on the device of one player (docs/architecture.md, Run facts): both decks as dealt, the seat that was this device's in `setup.own`, so the feats read the player's own deck and heroes and the
// game's own facts (`src/campaign/feats/run-checks.ts`). It is a two-handed run: seatCount 2, both seats' threats. The room's code is its game. A repaired game (the log starts from a state copy) has no play facts,
// as a rebased game has none; the facts job (`factsJobOf`) says so itself.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { dealtHeroes, runOf, standaloneRunId, type RunRecord } from "../../campaign/runs";
import { isContinued, ENGINE_VERSION, type ActiveScenario } from "../../campaign/replay";
import type { RunSetup } from "../../campaign/run-facts/run-setup";
import { mirrorLogOf, type StandaloneLoadout } from "../../campaign/standalone";
import type { World } from "../../campaign/world";
import type { ScenarioState } from "../../play/store/store";
import { boxOf } from "./campaign-data";
import { factsOfRun } from "./run-facts";
import { recorded, setupOfLoadout } from "./run-writers";

type UserDb<TRun> = BaseSQLiteDatabase<"sync", TRun>;

export type OnlineRunInput = {
  code: string;
  seat: 0 | 1;
  world: World;
  loadout: StandaloneLoadout;
  /** The final state of the table. */
  state: ScenarioState;
  /** The game as the session keeps it: when it was dealt and how long the table was on screen. */
  active: ActiveScenario | null;
  endedAt: number;
};

// The setup with the Mirror logs the game ended with, when it has any.
function withMirror(setup: RunSetup | null, state: ScenarioState): RunSetup | null {
  const { mirror } = mirrorLogOf(state);
  return setup && mirror ? { ...setup, mirror } : setup;
}

/** The id of the run of a room's game. */
export const onlineRunId = (code: string): string => standaloneRunId(code);

/** The run of a finished online game, built and not written (the result judges it for feats before the player leaves it). Null while the game is on. */
export function onlineRunOf(input: OnlineRunInput): RunRecord | null {
  const { code, seat, world, loadout, state, active } = input;
  const id = onlineRunId(code);
  return runOf({
    id,
    kind: "standalone",
    refId: code,
    campaignId: null,
    box: boxOf(world.scenario.id)?.id ?? "",
    state,
    cards: world.cards,
    heroes: dealtHeroes(loadout.seats, loadout.ringBearer),
    reward: null,
    startedAt: active?.startedAt ?? null,
    endedAt: input.endedAt,
    activeMs: active?.activeMs ?? null,
    engineVersion: ENGINE_VERSION,
    rebased: active != null && isContinued(active),
    // The deck ids of an online table are the deal's placeholder: no saved deck of this device stands behind the other seat, and the own seat's is not kept across a relaunch, so a feat that counts saved decks counts none here.
    // The Mirror logs the game ended with, for the next briefing (src/campaign/alep-standalone/mirror-log.ts, mirrorResultsOf).
    setup: withMirror(setupOfLoadout({ ...loadout, seats: loadout.seats.map((one) => ({ ...one, deckId: null })) }, world, seat), state),
    play: factsOfRun(id),
  });
}

/** Writes the run once the player leaves the result. Writing it again changes nothing. */
export function recordOnlineRun<TRun>(user: UserDb<TRun>, input: OnlineRunInput): RunRecord | null {
  const run = onlineRunOf(input);
  if (run) recorded(user, run, input.world);
  return run;
}

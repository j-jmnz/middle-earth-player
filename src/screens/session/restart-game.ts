// Rules: brief, Rules engine (a lost scenario). Restart from the table menu, or from a campaign Defeat screen: the game is resigned, so its loss and its run are written as a
// Resign's are, and the scenario is dealt again with the same loadout and a new seed (docs/architecture.md, Continue, Restart and the checkpoint). The order matters, and
// all of it is synchronous: the deal is made first and nothing is written, so a refused deal leaves the game on; the resign goes through the table's own store, so a
// later pause of its clock sees a lost game and cannot write it over the new deal; the new deal is written last. Each write is one statement, so a kill leaves the
// resigned game or the new one. Pure of React.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { seatsWithMirrorLog } from "../../campaign/alep-standalone/mirror-log";
import { factsJobOf } from "../../campaign/run-facts/play-facts-job";
import { standaloneRunId } from "../../campaign/runs";
import { contextOf, isWon, restartSave, startOfSave } from "../../campaign/session";
import { mirrorLogOf, restartStandalone, startOfStandalone, type StandaloneGame } from "../../campaign/standalone";
import type { TableStore } from "../../play/store/store";

import { writeReplaced } from "../data/campaign-store";
import { heroOfWorld } from "../data/feat-store";
import { openRunId, recordCampaignRun } from "../data/run-writers";
import { newStandaloneId, writeStandaloneDealt } from "../data/standalone-store";
import { dealSeed } from "../nav/e2e";
import { settleStandalone, type StandaloneSession, type StandaloneTable } from "./standalone-open";
import { cannotRestart, restartProblems } from "./stale-words";
import type { SessionStore, TableSession } from "./table-open";
import type { FactsPlan } from "./use-play-facts";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

type Refused = { ok: false; message: string };

/** `id` is the game to open: the same save, or the standalone game's new row. `facts` replays the resigned game for its run (play-facts.ts). */
export type Restarted = { ok: true; id: string; facts: FactsPlan } | Refused;

const refused = (message: string = cannotRestart()): Refused => ({ ok: false, message });

// The deal of a restart, written nowhere, or null when the loadout makes the deal throw.
function attempt<D>(deal: () => D): D | null {
  try {
    return deal();
  } catch {
    return null;
  }
}

// Gives the game up on its table's own store, unless it is lost already. False when the reducer refuses.
function resigned(store: TableStore): boolean {
  return store.getState().game.lost || store.getState().dispatch({ type: "Resign" });
}

/** Restart on the open scenario of a campaign save: the log and the decks stay, and the row is the same. */
export function restartOpenSave<TRun>(user: Db<TRun>, session: Extract<TableSession, { ok: true }>, opened: SessionStore): Restarted {
  if (isWon(opened.store.getState().game)) return refused();
  const deal = attempt(() => restartSave(opened.save(), session.world, dealSeed(), Date.now()));
  if (!deal?.ok) return refused(restartProblems(deal?.briefing?.problems ?? null));
  if (!resigned(opened.store)) return refused();
  const over = opened.save();
  const { game } = opened.store.getState();
  const { world } = session;
  const runId = openRunId(over, game.scenarioId);
  const { active } = over;
  if (runId == null || !active) return refused();
  // The loss wrote its run already (game-store.ts, `onLost`); a game lost before that was written is recorded here, and a second write changes nothing.
  recordCampaignRun(user, over, over, world, game);
  writeReplaced(user, deal.save);
  return { ok: true, id: over.id, facts: { runId, job: () => factsJobOf(active, startOfSave(over, world), contextOf(world)), hero: heroOfWorld(world) } };
}

// The game as the new deal takes it: a new row, with each seat's Mirror log as the game being given up leaves it (a boon earned in a lost game stays).
function toDealAgain(game: StandaloneGame, state: Parameters<typeof mirrorLogOf>[0]): StandaloneGame {
  const { loadout } = game;
  const id = newStandaloneId();
  return loadout ? { ...game, id, loadout: { ...loadout, seats: [...seatsWithMirrorLog(loadout.seats, mirrorLogOf(state).mirror)] } } : { ...game, id };
}

/** Restart on a standalone game: a run is one to a row, so the old row is settled as lost and the new deal takes a new id. */
export function restartOpenStandalone<TRun>(user: Db<TRun>, session: Extract<StandaloneSession, { ok: true }>, opened: StandaloneTable): Restarted {
  if (isWon(opened.store.getState().game)) return refused();
  const deal = attempt(() => restartStandalone(toDealAgain(opened.game(), opened.store.getState().game), session.world, dealSeed(), Date.now()));
  if (!deal?.ok) return refused(restartProblems(deal?.briefing?.problems ?? null));
  if (!resigned(opened.store)) return refused();
  const over = opened.game();
  const { active } = over;
  if (!active) return refused();
  const { game, destroyedHeroes } = opened.store.getState();
  settleStandalone(user, { ...session, stamp: null, stored: over, game, destroyedHeroes });
  writeStandaloneDealt(user, deal.game);
  const { world } = session;
  return { ok: true, id: deal.game.id, facts: { runId: standaloneRunId(over.id), job: () => factsJobOf(active, startOfStandalone(over, world), contextOf(world)), hero: heroOfWorld(world) } };
}

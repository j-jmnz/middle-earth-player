// A repair's state copy as it goes over the wire and into the session (docs/architecture.md, Online session, Repair). The room keeps it as opaque JSON with its number: here it is the stored state and the state
// version it was written under, so a client on another build can migrate it before it checks it (`migrateState`, `checkState`). Pure.
import type { Base, Json } from "../protocol/index.ts";
import type { ScenarioState } from "../../../rules/engine/reduce.ts";
import { checkState, migrateState, restoredState, STATE_VERSION, storedState, type StoredState } from "../../../rules/engine/state-version.ts";
import type { ActiveScenario } from "../../replay.ts";
import { CATALOG_VERSION } from "../../../catalog/version.ts";

import type { SessionConfig } from "./types.ts";

/** The base the host sends after number `n`: its confirmed table without the Undo log. */
export function baseOfState(n: number, state: ScenarioState): Base {
  return { n, state: { v: STATE_VERSION, state: storedState(state) } as unknown as Json };
}

export type OpenedBase = { ok: true; state: ScenarioState; version: number; stored: StoredState } | { ok: false; reason: string };

/** The table a base restores, migrated to this build's state version and checked against this build's world. A base that fails says why. */
export function openBase(base: Base, config: SessionConfig): OpenedBase {
  const wrapped = base.state as { v?: unknown; state?: unknown } | null;
  if (typeof wrapped !== "object" || wrapped === null || typeof wrapped.v !== "number" || typeof wrapped.state !== "object" || wrapped.state === null) return { ok: false, reason: "not a state copy" };
  const migrated = migrateState(wrapped.v, wrapped.state as StoredState);
  if (!migrated) return { ok: false, reason: `state version ${wrapped.v} is not known` };
  const state = restoredState(migrated);
  const problems = checkState(state, config.ctx, config.expected);
  return problems.length > 0 ? { ok: false, reason: problems.join("; ") } : { ok: true, state, version: STATE_VERSION, stored: migrated };
}

/** The local game record of a table that starts at the deal. */
export function freshActive(config: SessionConfig, seed: number): ActiveScenario {
  return { engineVersion: config.stamp.engine, dataHash: CATALOG_VERSION, world: config.stamp.world, seed, intents: [], checks: [] };
}

/** The local game record of a table that starts at a repair's state copy: it is marked as a continued game is, and Undo stops there (`ActiveScenario.from`). */
export function rebasedActive(config: SessionConfig, seed: number, opened: Extract<OpenedBase, { ok: true }>): ActiveScenario {
  return { ...freshActive(config, seed), from: { stateVersion: opened.version, state: opened.stored }, continued: true };
}

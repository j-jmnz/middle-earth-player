// The tables an online session's tests play on: a scenario dealt to two seats as the encounter smoke deals it (scripts/card-smoke/encounter-world.ts), and a session's configuration for it.
import { ENGINE_VERSION } from "../../../src/rules/engine/version.ts";
import { legalIntents, reduceChecked, startScenario, type PlayerIntent, type ScenarioState } from "../../../src/rules/engine/reduce.ts";
import { withThreat } from "../../../src/rules/core/state.ts";
import type { OpenSpec } from "../../../src/campaign/online/protocol/index.ts";
import type { SessionConfig } from "../../../src/campaign/online/session/types.ts";

import { encounterStart, encounterWorld, type EncounterWorld } from "../../../scripts/card-smoke/encounter-world.ts";
import { Net, type Faults } from "./double.ts";

export const SCENARIO = "a-shadow-of-the-past";

export interface Kit {
  world: EncounterWorld;
  ctx: SessionConfig["ctx"];
  /** The configuration of one session; `patch` changes it (a newer build, another reducer). */
  config(name: string, patch?: Partial<SessionConfig>): SessionConfig;
  spec: OpenSpec;
  /** Two sessions on a room double, both joined and the game dealt. */
  net(options?: { seed?: number; faults?: Faults; patches?: [Partial<SessionConfig>, Partial<SessionConfig>]; phrases?: readonly [boolean, boolean]; results?: readonly [boolean, boolean]; startingResources?: number }): Net;
}

export async function onlineKit(scenarioId = SCENARIO): Promise<Kit> {
  const world = await encounterWorld(scenarioId);
  const ctx = world.contexts.strong;
  const spec: OpenSpec = { scenarioId, difficulty: "Normal", engineVersion: ENGINE_VERSION, isPublic: false, announce: false, options: { openHands: false, spectators: false } };
  const config = (name: string, patch: Partial<SessionConfig> = {}): SessionConfig => ({
    ctx,
    open: (deal) => startScenario(encounterStart(world, 2, deal.seed), ctx),
    expected: { scenarioId, seatCount: 2 },
    stamp: { engine: ENGINE_VERSION, world: 1 },
    nonce: name,
    ...patch,
  });
  const net = (options: { seed?: number; faults?: Faults; patches?: [Partial<SessionConfig>, Partial<SessionConfig>]; phrases?: readonly [boolean, boolean]; results?: readonly [boolean, boolean]; startingResources?: number } = {}): Net => {
    const made = new Net([config("a1", options.patches?.[0]), config("b1", options.patches?.[1])], options.startingResources === undefined ? spec : { ...spec, startingResources: options.startingResources }, options.seed ?? 1);
    if (options.phrases) made.phrases = options.phrases;
    if (options.results) made.results = options.results;
    made.start();
    // The faults start with the game: the waiting room is not under test.
    if (options.faults) made.faults = options.faults;
    return made;
  };
  return { world, ctx, config, spec, net };
}

/** The first intent of `type` the engine offers on the table. */
export function offered(state: ScenarioState, ctx: SessionConfig["ctx"], type: PlayerIntent["type"]): PlayerIntent {
  const found = legalIntents(state, ctx).find((intent) => intent.type === type);
  if (!found) throw new Error(`The table offers no ${type}`);
  return found as PlayerIntent;
}

/** A reducer that gives a table that differs by one threat point for the intents `when` names: a build whose rules differ from the other player's. */
export function differing(when: (state: ScenarioState, intent: PlayerIntent) => boolean): SessionConfig["reduce"] {
  return (state, intent, ctx, online) => {
    const done = reduceChecked(state, intent, ctx, online);
    if (!done.ok || !when(state, intent)) return done;
    return { ...done, state: withThreat(done.state, 0, done.state.seats[0].threat + 1) };
  };
}

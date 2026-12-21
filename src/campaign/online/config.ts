// The session's configuration for a table of the app (docs/architecture.md, Online session, The configuration): the engine's context, the opening a deal makes, what a state copy must be, and the stamp this build replays on.
// A table is made before its game is known: a host knows the scenario, a guest learns it from the room, and the cards of both decks are known only at the deal. The configuration therefore reads the world it holds now, and the deal (`open`, given the room's picture) names the scenario and difficulty and loads the world for the two decks' cards, the way a standalone deal loads it for the briefing's. Nothing here reads a catalog: `worldFor` does.
import type { ReduceContext, ScenarioState } from "../../rules/engine/reduce.ts";
import { startScenario } from "../../rules/engine/reduce.ts";
import { ENGINE_VERSION } from "../../rules/engine/version.ts";
import { DIFFICULTIES, isHouseRule, startingResourceChoices, startingResourcesSchema, type Difficulty, type StartingResources } from "../../catalog/scenario-data.ts";
import { storedSeat } from "../briefing.ts";
import { contextOf } from "../session.ts";
import { standaloneStart, type StandaloneLoadout } from "../standalone.ts";
import { dealtCodes, worldHash, type World } from "../world.ts";

import { OnlineDeckSchema, seatOfOnlineDeck, type OnlineDeck } from "./deck.ts";
import type { Deal, OpenSpec, Options, RoomView } from "./protocol/index.ts";
import type { GameName } from "./session/copy.ts";
import type { SessionConfig } from "./session/types.ts";

/** The world of a scenario with these cards loaded (the screens' `loadWorld` over the catalog). */
export type WorldFor = (scenarioId: string, codes: readonly string[]) => World | null;

/** The id a dealt online deck holds in the loadout: the briefing deals only a saved deck, and a deck sent to the room is not saved on the other device. A run keeps no deck id for it (`src/screens/data/online-run.ts`). */
export const ONLINE_DECK_ID = "online";

/** The loadout of two decks: both seats' lists as dealt, the first seat's Ring-bearer slot, and the house rule number of starting resources when the table deals one (the room's, so both seats deal the same game). */
export function onlineLoadout(scenarioId: string, difficulty: Difficulty, decks: readonly [OnlineDeck, OnlineDeck], startingResources?: StartingResources): StandaloneLoadout {
  return { scenarioId, difficulty, ...(startingResources !== undefined ? { startingResources } : {}), seats: decks.map((deck) => storedSeat({ ...seatOfOnlineDeck(deck), deckId: ONLINE_DECK_ID })), ringBearer: decks[0].ringBearer };
}

/** The number when it is a house rule number the difficulty allows (the room's rule, `houseRuleAllowed`): not the printed one, and none at Nightmare. */
const houseNumber = (difficulty: Difficulty, count: StartingResources | undefined): StartingResources | undefined => (count !== undefined && isHouseRule(difficulty, count) && startingResourceChoices(difficulty).includes(count) ? count : undefined);

/** What a host says when it opens a room: the scenario and difficulty, this build's engine version, private or public (and, for a public table, whether the bot announces it on Discord) and the table options. */
export const openSpecOf = (scenarioId: string, difficulty: Difficulty, options: Options, isPublic = false, announce = false, startingResources?: StartingResources): OpenSpec => ({
  scenarioId,
  difficulty,
  ...(houseNumber(difficulty, startingResources) !== undefined ? { startingResources } : {}),
  engineVersion: ENGINE_VERSION,
  isPublic,
  announce: isPublic && announce,
  options,
});

/** The difficulty a room names, or Normal when it names none this build knows. */
export const difficultyOfRoom = (name: string | null): Difficulty => ((DIFFICULTIES as readonly (string | null)[]).includes(name) ? (name as Difficulty) : "Normal");

/** The house rule number a room names for its difficulty, or undefined for a table as printed (a number the difficulty prints or does not allow is read as none). */
export function resourcesOfRoom(difficulty: Difficulty, count: number | undefined): StartingResources | undefined {
  const read = startingResourcesSchema.safeParse(count);
  return read.success ? houseNumber(difficulty, read.data) : undefined;
}

const NO_CONTEXT: ReduceContext = { effects: [], cards: new Map() };

/** The game the last deal opened: its world, its loadout (both decks) and its difficulty. The table's screens read it for the cards, the run and the replay of the finished game. */
export type DealtGame = { world: World; loadout: StandaloneLoadout; difficulty: Difficulty; startingResources?: StartingResources };

/** The configuration of an online table: the session's, and the game it dealt. */
export type OnlineSessionConfig = SessionConfig & { dealt: () => DealtGame | null };

export type OnlineConfigDeps = { worldFor: WorldFor; nonce: string; openSpec?: OpenSpec; difficulty?: Difficulty; startingResources?: StartingResources };

/** The configuration of one table. It holds the world of the last deal it opened. */
export function onlineConfig(deps: OnlineConfigDeps): OnlineSessionConfig {
  const held = { scenarioId: deps.openSpec?.scenarioId ?? "", difficulty: deps.difficulty ?? ("Normal" as Difficulty), startingResources: deps.startingResources as StartingResources | undefined, ctx: NO_CONTEXT, world: 0, dealt: null as DealtGame | null };
  const config: OnlineSessionConfig = {
    dealt: () => held.dealt,
    get ctx() {
      return held.ctx;
    },
    get expected() {
      return { scenarioId: held.scenarioId, seatCount: 2 };
    },
    get stamp() {
      return { engine: ENGINE_VERSION, world: held.world };
    },
    nonce: deps.nonce,
    ...(deps.openSpec ? { openSpec: deps.openSpec } : {}),
    open(deal: Deal, room: RoomView | null, game?: GameName): ScenarioState {
      // A guest learns the scenario and its difficulty from the room's picture, which comes with the deal; a table opened from a stored copy has the copy's name of the game instead.
      const named = room ?? game;
      if (named) {
        held.scenarioId = named.scenarioId;
        held.difficulty = difficultyOfRoom(named.difficulty);
        held.startingResources = resourcesOfRoom(held.difficulty, named.startingResources);
      }
      const decks = deal.decks.map((deck) => OnlineDeckSchema.safeParse(deck));
      const first = decks[0];
      const second = decks[1];
      if (!first?.success || !second?.success) throw new Error("A deck of this table is not one this app can deal.");
      const loadout = onlineLoadout(held.scenarioId, held.difficulty, [first.data, second.data], held.startingResources);
      const world = deps.worldFor(held.scenarioId, dealtCodes(loadout));
      if (!world) throw new Error("This scenario is not on this device.");
      const ctx = contextOf(world);
      const state = startScenario(standaloneStart(world, 2, loadout, deal.seed), ctx);
      // The world the table replays on: the stamp and the rules context move together, and only after the opening worked.
      held.ctx = ctx;
      held.world = worldHash(world, dealtCodes(loadout));
      held.dealt = { world, loadout, difficulty: held.difficulty, ...(held.startingResources !== undefined ? { startingResources: held.startingResources } : {}) };
      return state;
    },
  };
  return config;
}

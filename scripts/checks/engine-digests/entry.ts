// The bundle the browsers and Hermes run (scripts/checks/engine-digests.ts): the engine, the authored records and `traceGame`, behind one global function.
import { EFFECTS } from "../../../src/effects/index.ts";
import type { Effect } from "../../../src/catalog/boundary.ts";

import { traceGame, type RecordedGame } from "./trace.ts";

(globalThis as { engineTrace?: (games: readonly RecordedGame[]) => string[][] }).engineTrace = (games) => games.map((game) => traceGame(game, EFFECTS as readonly Effect[]));

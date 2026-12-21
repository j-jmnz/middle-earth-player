import type { ScenarioState } from "../../../src/rules/core/state.ts";
import { spawn } from "../../../src/rules/core/zones.ts";
import type { WaveName } from "../../../src/rules/families/alep-standalone/mirror/types.ts";

// Test helper. The pieces The Mirror of Galadriel's Setup and stages leave on the table (`Layout.mirror`, families/alep-standalone/mirror/): the current wave deck, each seat's Mirror log, Gandalf's faceup deck tops and the second player's active location. The deck piles are `Layout.piles` (`wave1Deck`, `wave2Deck`, `villainDeck`).

/** `current` the wave deck Siege reveals from; `log` the boon codes each seat has earned; `topFaceup` Gandalf shows his Villain side; `second` the code of the active location of the second seat. */
export type MirrorLayout = { current?: WaveName; log?: readonly (readonly string[])[]; topFaceup?: true; second?: string };

/** The state with the layout's pieces, and the `mirror` record the Setup creates. */
export function withMirror(initial: ScenarioState, layout: MirrorLayout): ScenarioState {
  let state: ScenarioState = { ...initial, mirror: { modules: {}, begun: true, resolved: true, ...(layout.current ? { current: layout.current } : {}), ...(layout.log ? { log: layout.log } : {}), ...(layout.topFaceup ? { topFaceup: true as const } : {}) } };
  if (layout.second) {
    const spawned = spawn(state, layout.second, { zone: "secondActiveLocation" });
    state = { ...spawned.state, secondActiveLocation: spawned.id };
  }
  return state;
}

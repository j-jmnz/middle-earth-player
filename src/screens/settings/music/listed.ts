// The scenarios Music by scenario lists (docs/design-system.md, The music pages): every one the app deals, by box in the Scenarios tab's order, with the fan-made boxes last and only where the
// app shows fan-made content. The list, Your choices, the count on the Sound page and a scenario's link all read it, so none names a scenario the others leave out.
import type { ScenarioMusic } from "../../../ui/sound/scenario-music";
import { playableBoxes } from "../../campaign/playable-boxes";
import { fanMadeShown } from "../../data/fan-made";

export type MusicBox = ReturnType<typeof playableBoxes>[number];

export function musicBoxes(fanMade: boolean): readonly MusicBox[] {
  return [...playableBoxes("Official"), ...(fanMade ? playableBoxes("Fan-made") : [])];
}

let shown: readonly MusicBox[] | undefined;
/** This build's boxes, which never change while it runs: made once, as the list is first read. */
export const shownBoxes = () => (shown ??= musicBoxes(fanMadeShown()));

const holds = ({ playable }: MusicBox, scenarioId: string) => playable.some(({ id }) => id === scenarioId);

/** The box that lists a scenario, or undefined for one the list does not have. */
export function musicBoxOf(scenarioId: string, boxes: readonly MusicBox[] = shownBoxes()): MusicBox["box"] | undefined {
  return boxes.find((entry) => holds(entry, scenarioId))?.box;
}

/** The listed scenarios with a piece of the player's own, in the list's order. A choice for one that is not listed (a fan-made one in another device's save) is kept and not shown. */
export function ownScenarios(choices: ScenarioMusic, boxes: readonly MusicBox[] = shownBoxes()): readonly { id: string; fanMade: boolean }[] {
  return boxes.flatMap(({ box, playable }) => playable.filter(({ id }) => Object.hasOwn(choices, id)).map(({ id }) => ({ id, fanMade: box.publisher != null })));
}

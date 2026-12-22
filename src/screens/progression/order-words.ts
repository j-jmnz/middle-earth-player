// How a release order is worded (docs/design-system.md, Progression): the setup screen's choice and the name on the Release order screen. Pure.
import type { ProgressionPath } from "../../campaign/progression/schema";
import type { Words } from "../../ui/words";

/** What the setup screen says of a path: its name in the switch, the line under the switch and the detail of the Saga Expansions switch. */
export type OrderWords = { name: string; note: string; sagas: string };

/** The words of a path. A path with no words of its own (a newer data file) reads by the name in the data. */
export function orderWords(path: Pick<ProgressionPath, "id" | "name">, w: Words): OrderWords {
  if (path.id === "original") return { name: w.progOrderOriginal, note: w.progOrderOriginalNote, sagas: w.progSagasDetail };
  if (path.id === "repackaged") return { name: w.progOrderRepackaged, note: w.progOrderRepackagedNote, sagas: w.progSagasDetailRepackaged };
  return { name: path.name, note: "", sagas: w.progSagasDetail };
}

/** A progression's name with its release order, "Progression 2 · Repackaged"; the original order, which every progression had first, is not named. */
export function nameWithOrder(name: string, path: Pick<ProgressionPath, "id" | "name">, w: Words): string {
  return path.id === "original" ? name : w.progNameOrder({ name, order: orderWords(path, w).name });
}

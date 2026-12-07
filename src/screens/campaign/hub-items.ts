// The Scenarios hub's catalog as the flat items of one FlashList (docs/design-system.md, Scenarios; Performance: a list is a FlashList):
// the search field, Collapse all, a heading over each group's first box (Cycles, Sagas, Standalone), each box's fold header and the rows of
// its tiles, then Coming later's header and its locked tiles. A folded box adds
// its header alone, so its tiles are never mounted. A row holds one tile on a phone (`posters` 0) and `posters` tiles across on a
// tablet. A search (`searchHub`) keeps the boxes, scenarios and locked tiles whose words loosely hold every word typed, opens every
// fold and leaves Collapse all out; when it keeps nothing the list says so. Pure, so a test reads it in Node.
import { holdsWords, looselyAnswers, searchWords } from "../kit/fold";

/** A box's playable scenario: its id and its number in the book. */
export type HubEntry = { id: string; number: number };

export type HubItem =
  | { type: "search"; id: "scenarios-search" }
  | { type: "source"; id: "scenarios-source" }
  | { type: "publisher"; id: string; publisher: string }
  | { type: "empty"; id: "scenarios-empty" }
  | { type: "fold-all"; id: "scenarios-fold-all" }
  | { type: "group"; id: string; title: string }
  | { type: "box"; id: string; boxId: string; name: string; count: number; folded: boolean }
  | { type: "tiles"; id: string; boxId: string; entries: readonly HubEntry[]; first: boolean }
  | { type: "coming"; id: "scenarios-coming"; count: number; folded: boolean }
  | { type: "locked"; id: "locked-scenarios" };

export type HubItemsInput = {
  boxes: readonly { box: { id: string; name: string; group?: string; publisher?: string }; playable: readonly HubEntry[] }[];
  // The Official / Fan-made control, as the item right under the search; left out where the build offers no fan-made content.
  source?: boolean;
  // The Fan-made side: the publishers in order, each a panel (`publisher`) before its own boxes, whether it has a playable box or none. Left out for the Official side.
  publishers?: readonly string[];
  // The groups' headings by group id, in no order: a box's group heads the list before its first box (BOX_GROUPS). A box with none is not headed.
  groups?: readonly { id: string; title: string }[];
  // How many scenarios wait under Coming later (0 leaves the fold out).
  waiting: number;
  // Poster tiles across a row; 0 for a phone's rows, one tile each.
  posters: number;
  // Whether the fold with this id is folded now.
  folded: (id: string) => boolean;
  // True while a search narrows the list: every fold is open and Collapse all is left out.
  searching?: boolean;
};

type HubBox = { box: { id: string; name: string }; playable: readonly HubEntry[] };

/**
 * What a search keeps, by the forgiving word test (`looselyAnswers`): a box whose name holds the words keeps every scenario, otherwise
 * a scenario stays when its name and its box's hold them together ("core mirkwood"); a locked tile stays when its name and its
 * `find` words (its box) hold them, never by its caption's fixed words. An empty search keeps everything.
 */
export function searchHub<B extends HubBox, W extends { name: string; find?: string }>(boxes: readonly B[], waiting: readonly W[], text: string, nameOf: (scenarioId: string) => string): { searching: boolean; boxes: readonly B[]; waiting: readonly W[] } {
  const words = searchWords(text);
  if (words.length === 0) return { searching: false, boxes, waiting };
  const holds = (found: string) => holdsWords(found, words, looselyAnswers);
  const kept = boxes.flatMap((entry): B[] => {
    if (holds(entry.box.name)) return [entry];
    const playable = entry.playable.filter(({ id }) => holds(`${entry.box.name} ${nameOf(id)}`));
    return playable.length > 0 ? [{ ...entry, playable }] : [];
  });
  return { searching: true, boxes: kept, waiting: waiting.filter((tile) => holds(`${tile.name} ${tile.find ?? ""}`)) };
}

/** The fold id of a box (`settings.sections`). */
export const boxFoldId = (boxId: string) => `box-${boxId}`;

export function hubItems({ boxes, waiting, posters, folded, groups = [], searching = false, source = false, publishers }: HubItemsInput): HubItem[] {
  const across = Math.max(1, posters);
  const folds = boxes.length + (waiting > 0 ? 1 : 0);
  const items: HubItem[] = [{ type: "search", id: "scenarios-search" }];
  if (source) items.push({ type: "source", id: "scenarios-source" });
  if (folds === 0 && searching) items.push({ type: "empty", id: "scenarios-empty" });
  if (folds > 1 && !searching) items.push({ type: "fold-all", id: "scenarios-fold-all" });
  // The official side is one run of boxes; the fan-made side is one run for each publisher, under its panel (a search keeps the panel of a publisher that keeps a box).
  const runs = publishers ? publishers.map((publisher) => ({ publisher, boxes: boxes.filter((entry) => entry.box.publisher === publisher) })).filter((run) => !searching || run.boxes.length > 0) : [{ publisher: undefined, boxes }];
  for (const run of runs) {
    if (run.publisher !== undefined) items.push({ type: "publisher", id: `publisher-${run.publisher}`, publisher: run.publisher });
    let group: string | undefined;
    for (const { box, playable } of run.boxes) {
      // The boxes come grouped (the campaigns table's order), so a group's heading goes before its first box, a search's kept ones included.
      const heading = box.group !== group ? groups.find((entry) => entry.id === box.group) : undefined;
      group = box.group;
      if (heading) items.push({ type: "group", id: run.publisher === undefined ? `group-${heading.id}` : `group-${run.publisher}-${heading.id}`, title: heading.title });
      const id = boxFoldId(box.id);
      const shut = !searching && folded(id);
      items.push({ type: "box", id, boxId: box.id, name: box.name, count: playable.length, folded: shut });
      if (shut) continue;
      for (let start = 0; start < playable.length; start += across) {
        const entries = playable.slice(start, start + across);
        items.push({ type: "tiles", id: `${id}-${entries[0]?.id ?? start}`, boxId: box.id, entries, first: start === 0 });
      }
    }
  }
  if (waiting > 0) {
    const shut = !searching && folded("scenarios-coming");
    items.push({ type: "coming", id: "scenarios-coming", count: waiting, folded: shut });
    if (!shut) items.push({ type: "locked", id: "locked-scenarios" });
  }
  return items;
}

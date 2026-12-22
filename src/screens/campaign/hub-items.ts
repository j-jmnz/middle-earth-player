// The Scenarios hub's catalog as the flat items of one FlashList (docs/design-system.md, Scenarios; Performance: a list is a FlashList):
// the search field (unless the head row holds it), Collapse all, a heading over each group's first box (Cycles, Sagas, Standalone), each box's fold header and the rows of
// its tiles, then Coming later's header and its locked tiles; on the Fan-made side, one fold for each source that holds all of that source. A folded box adds
// its header alone, so its tiles are never mounted. A row holds one tile on a phone (`posters` 0) and `posters` tiles across on a
// tablet. On a small phone the search leads, Play online follows and Collapse all shares the first heading's line. A search (`searchHub`) keeps the boxes, scenarios and locked tiles whose words loosely hold every word typed, opens every
// fold and leaves Collapse all out; when it keeps nothing the list says so. Pure, so a test reads it in Node.
import { holdsWords, looselyAnswers, searchWords } from "../kit/fold";

/** A box's playable scenario: its id and its number in the book. */
export type HubEntry = { id: string; number: number };

export type HubItem =
  // The Play online card (online/front/card.tsx), at the head where online play is live.
  | { type: "online"; id: "scenarios-online" }
  | { type: "search"; id: "scenarios-search" }
  | { type: "source"; id: "scenarios-source" }
  // A fan-made source's fold header; everything of the source is the items after it, left out while it is folded.
  // `count` is its playable scenarios, left out when it has none (a source whose scenarios all wait under Coming later) and while a search shows its one box, whose heading says the same count.
  | { type: "publisher"; id: string; publisher: string; count?: number; folded: boolean; defaultFolded: boolean }
  | { type: "notice"; id: string; publisher: string }
  | { type: "pictures"; id: string; publisher: string; place: PicturesPlace }
  | { type: "empty"; id: "scenarios-empty" }
  | { type: "fold-all"; id: "scenarios-fold-all" }
  // `foldAll`: Collapse all stands at the end of this heading's line (a small phone's first group), not on a line of its own.
  | { type: "group"; id: string; title: string; foldAll?: boolean }
  // `plain`: the only box of its source, a heading that does not fold. `headed`: right under its group's heading.
  | { type: "box"; id: string; boxId: string; name: string; count: number; folded: boolean; plain: boolean; headed?: boolean }
  | { type: "tiles"; id: string; boxId: string; entries: readonly HubEntry[]; first: boolean }
  | { type: "coming"; id: string; publisher?: string; count: number; folded: boolean; defaultFolded: boolean }
  | { type: "locked"; id: string; publisher?: string };

/** Where a source's Card pictures row sits: over its boxes while pictures are still to come, under them once the device holds them all. */
export type PicturesPlace = "top" | "bottom";

/** The place of a source's Card pictures row, from how many of its pictures are still to come and whether a download runs. */
export const picturesPlace = (wanted: number, running: boolean): PicturesPlace => (wanted > 0 || running ? "top" : "bottom");

export type HubItemsInput = {
  // Online play is live: the Online tables section heads the list.
  online?: boolean;
  // False where the search field sits in the hub's head row (beside a rail or sidebar), not in the list.
  search?: boolean;
  boxes: readonly { box: { id: string; name: string; group?: string; publisher?: string }; playable: readonly HubEntry[] }[];
  // The Official / Fan-made control, as the item right under the search; left out where the build offers no fan-made content.
  source?: boolean;
  // The Fan-made side: the sources in order, each a fold that holds its own boxes and its own Coming later (`waiting` scenarios), whether it has a playable box or none. Left out for the Official side.
  publishers?: readonly { id: string; waiting: number }[];
  // The groups' headings by group id, in no order: a box's group heads the list before its first box (CAMPAIGN_GROUPS). A box with none is not headed. The Fan-made side has no group headings.
  groups?: readonly { id: string; title: string }[];
  // How many scenarios wait under the Official side's Coming later (0 leaves the fold out).
  waiting: number;
  // Poster tiles across a row; 0 for a phone's rows, one tile each.
  posters: number;
  // Whether the fold with this id is folded now; `defaultFolded` is what it is until the viewer changes it (false when left out).
  folded: (id: string, defaultFolded?: boolean) => boolean;
  // A small phone: the search comes before the Play online row, which a search leaves out, and Collapse all shares the first group heading's line.
  small?: boolean;
  // True while a search narrows the list: every fold is open and Collapse all is left out.
  searching?: boolean;
};

type HubBox = { box: { id: string; name: string; find?: string }; playable: readonly HubEntry[] };

/**
 * What a search keeps, by the forgiving word test (`looselyAnswers`): a box whose name (with its `find` words, its source's names) holds the words keeps every scenario, otherwise
 * a scenario stays when its name and its box's hold them together ("core mirkwood"); a locked tile stays when its name and its
 * `find` words (its box) hold them, never by its caption's fixed words. An empty search keeps everything.
 */
export function searchHub<B extends HubBox, W extends { name: string; find?: string }>(boxes: readonly B[], waiting: readonly W[], text: string, nameOf: (scenarioId: string) => string): { searching: boolean; boxes: readonly B[]; waiting: readonly W[] } {
  const words = searchWords(text);
  if (words.length === 0) return { searching: false, boxes, waiting };
  const holds = (found: string) => holdsWords(found, words, looselyAnswers);
  const kept = boxes.flatMap((entry): B[] => {
    const box = `${entry.box.find ?? ""} ${entry.box.name}`;
    if (holds(box)) return [entry];
    const playable = entry.playable.filter(({ id }) => holds(`${box} ${nameOf(id)}`));
    return playable.length > 0 ? [{ ...entry, playable }] : [];
  });
  return { searching: true, boxes: kept, waiting: waiting.filter((tile) => holds(`${tile.name} ${tile.find ?? ""}`)) };
}

/** The fold id of a box (`settings.sections`). */
export const boxFoldId = (boxId: string) => `box-${boxId}`;

/** The fold id of a fan-made source, and of its own Coming later. */
export const sourceFoldId = (publisher: string) => `publisher-${publisher}`;
export const sourceComingId = (publisher: string) => `scenarios-coming-${publisher}`;

export function hubItems({ boxes, waiting, posters, folded, groups = [], searching = false, source = false, publishers, online = false, search = true, small = false }: HubItemsInput): HubItem[] {
  const across = Math.max(1, posters);
  const head: HubItem[] = [...(online && !(small && searching) ? [{ type: "online", id: "scenarios-online" } as const] : []), ...(search ? [{ type: "search", id: "scenarios-search" } as const] : [])];
  const items: HubItem[] = small ? head.reverse() : head;
  if (source) items.push({ type: "source", id: "scenarios-source" });
  // A box's header, then the rows of its tiles unless it is folded.
  const addBox = ({ box, playable }: HubItemsInput["boxes"][number], plain: boolean, headed = false) => {
    const id = boxFoldId(box.id);
    const shut = !plain && !searching && folded(id);
    items.push({ type: "box", id, boxId: box.id, name: box.name, count: playable.length, folded: shut, plain, ...(headed ? { headed } : {}) });
    if (shut) return;
    for (let start = 0; start < playable.length; start += across) {
      const entries = playable.slice(start, start + across);
      items.push({ type: "tiles", id: `${id}-${entries[0]?.id ?? start}`, boxId: box.id, entries, first: start === 0 });
    }
  };
  if (publishers) {
    // The fan-made side is one fold for each source (docs/design-system.md, Fan-made content): its line, its Card pictures while some are to come, its boxes, its Coming later,
    // then its Card pictures once the device holds them. The first source starts open and the others folded. A search keeps the sources that keep a box or a waiting scenario, and leaves the pictures out.
    const kept = publishers.map((publisher) => ({ ...publisher, boxes: boxes.filter((entry) => entry.box.publisher === publisher.id) })).filter((run) => !searching || run.boxes.length + run.waiting > 0);
    if (kept.length === 0 && searching) items.push({ type: "empty", id: "scenarios-empty" });
    for (const run of kept) {
      const id = sourceFoldId(run.id);
      const defaultFolded = run.id !== publishers[0]?.id;
      const shut = !searching && folded(id, defaultFolded);
      const playable = run.boxes.reduce((sum, entry) => sum + entry.playable.length, 0);
      items.push({ type: "publisher", id, publisher: run.id, count: playable > 0 && !(searching && run.boxes.length === 1) ? playable : undefined, folded: shut, defaultFolded });
      if (shut) continue;
      items.push({ type: "notice", id: `notice-${run.id}`, publisher: run.id });
      if (!searching) items.push({ type: "pictures", id: `pictures-top-${run.id}`, publisher: run.id, place: "top" });
      for (const entry of run.boxes) addBox(entry, run.boxes.length === 1);
      if (run.waiting > 0) {
        const comingId = sourceComingId(run.id);
        const comingShut = !searching && folded(comingId, true);
        items.push({ type: "coming", id: comingId, publisher: run.id, count: run.waiting, folded: comingShut, defaultFolded: true });
        if (!comingShut) items.push({ type: "locked", id: `locked-scenarios-${run.id}`, publisher: run.id });
      }
      if (!searching) items.push({ type: "pictures", id: `pictures-bottom-${run.id}`, publisher: run.id, place: "bottom" });
    }
    return items;
  }
  const folds = boxes.length + (waiting > 0 ? 1 : 0);
  if (folds === 0 && searching) items.push({ type: "empty", id: "scenarios-empty" });
  let foldAll = folds > 1 && !searching;
  const headed = groups.some((each) => each.id === boxes[0]?.box.group);
  if (foldAll && !(small && headed)) {
    items.push({ type: "fold-all", id: "scenarios-fold-all" });
    foldAll = false;
  }
  let group: string | undefined;
  for (const entry of boxes) {
    // The boxes come grouped (the campaigns table's order), so a group's heading goes before its first box, a search's kept ones included.
    const heading = entry.box.group !== group ? groups.find((each) => each.id === entry.box.group) : undefined;
    group = entry.box.group;
    if (heading) items.push({ type: "group", id: `group-${heading.id}`, title: heading.title, ...(foldAll ? { foldAll } : {}) });
    foldAll = false;
    addBox(entry, false, heading != null);
  }
  if (waiting > 0) {
    const shut = !searching && folded("scenarios-coming");
    items.push({ type: "coming", id: "scenarios-coming", count: waiting, folded: shut, defaultFolded: false });
    if (!shut) items.push({ type: "locked", id: "locked-scenarios" });
  }
  return items;
}

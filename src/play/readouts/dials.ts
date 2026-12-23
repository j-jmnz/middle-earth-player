// The shape every scenario's extra top-bar dial shares (The Road to Isengard's readouts/isengard.ts, The Passage of the Marshes' readouts/marshes.ts) and what the top bar hands the ThreatRing for one. The engine decided each number; nothing here changes one. Pure, so a test reads it.
import { useMemo } from "react";

import { inPlay, type ScenarioState } from "../../rules/core/state.ts";
import type { IconName } from "../../ui/icon-map.ts";

/** One dial of the top bar: its label, what a screen reader calls it, its number, and what it counts toward. `goal`: the limit is the players' way out (the ring fills in the accent, never warms). `warms`: the limit loses or discards, so the ring warms toward it as the pursuit dial does. `warn`: the dial's own level and words (a last card, one mire token from a discard). `filled`: the number the ring fills with when it is not the disc's (the gate's damage). */
/** A mark on a tile of a dial's grid: a player's token (`hollow` once it has moved), Helm's token, progress, a searched cave, a clue, the Horn or an attached card. `text` is what the tile shows; `sub` a second line under it (Helm's side). */
export type GridMark = { kind: "token" | "helm" | "progress" | "searched" | "clue" | "horn" | "attached" | "here" | "tokens" | "cards" | "reach" | "near" | "threat" | "damage" | "shown"; text: string; hollow?: true; sub?: string; /** The mark is boxed: its number is one short of the limit that loses a card (the damage on a main quest of The Siege of Erebor). */ warn?: true };
/** The four borders of a tile: 0 shows no path, 1 a path that leads nowhere, 2 a path that connects to the next tile. */
export type GridEdges = { N: 0 | 1 | 2; E: 0 | 1 | 2; S: 0 | 1 | 2; W: 0 | 1 | 2 };
/** One tile of a dial's grid (The Glittering Caves' map): `id` is the card a tap on it shows, `words` what a screen reader hears. */
export type GridCell = { id: string; name: string; marks: readonly GridMark[]; edges: GridEdges; searched: boolean; words: string; /** A gap of the grid (no card lies there): drawn as empty room, never a control. */ gap?: true };
/** The tiles a dial's panel draws before its lists, row by row, `cols` to a row, with the legend lines under them. */
export type DialGrid = { cols: number; cells: readonly GridCell[]; legend: readonly string[]; /** The test id of a tile is `<cellId>-<row>-<column>`: absent, `caves-map-cell`. */ cellId?: string; /** What a tile is called in the line that asks for a pick: absent, "cave". */ noun?: string };

/** One headed list of names in a dial's panel. */
export type DialList = { heading: string; lines: readonly string[] };

export type TableDial = {
  id: string;
  // The dial's test id when it is not `isengard-<id>` (The Passage of the Marshes' dials).
  testID?: string;
  label: string;
  // The name the dial's caption shows when the label is too long for it (`captionOf`, play/chrome/top-bar-layout.ts): a few letters, the same word the label says.
  short?: string;
  name: string;
  // The title of the dial's panel when the name (a sentence ending in a colon) is not one: absent, the name without its colon.
  title?: string;
  value: number;
  limit?: number;
  filled?: number;
  goal?: true;
  warms?: true;
  warn?: { level: "near" | "critical"; words: string };
  limitWords?: string;
  // The stage the quest is at among several in play together: the dial wears an accent ring (the note says it in words).
  current?: true;
  note?: string;
  // A value the ring marks with a short radial bar (the lap line of the Lead dial of Challenge of the Wainriders).
  notch?: number;
  // The disc says this word in place of the number (the Day and Night dial: "Day"); the number only tells the dial that it changed.
  word?: string;
  // The icon under the number (the damage token on a Battleground location's dial): absent, none.
  icon?: IconName;
  // The card a tap on the dial shows large (the Night objective's, Derufin's): absent, the dial does nothing.
  cardId?: string;
  // Cards a tap shows after that card, in the same preview (the staging cards of a stage no player is at): absent, the card alone.
  extra?: readonly string[];
  // The lists a tap on the dial reads in a panel (the Investigation List's checked off and not checked off names): absent, the dial opens none. `said` is what a screen reader hears of the panel.
  lists?: readonly DialList[];
  // A grid of tiles the panel draws above the lists (the Caves Map): absent, none.
  grid?: DialGrid;
  said?: string;
  // The line at the foot of that panel.
  foot?: string;
  // The pile a tap on the dial opens, as its list (the victory display's, on The Old Forest's stage 2): absent, the dial does nothing.
  pile?: string;
};

/** The cards of a code that are in play (the staging area, the active location, a play area): what a scenario's dial reads its tokens from. */
export const cardsOf = (game: ScenarioState, code: string) => Object.values(game.cards).filter((card) => card.code === code && inPlay(card.zone));

/** What a tap on a dial opens: its panel when it holds lists (a card it also names is one tap away inside the panel), else its card, else its pile; null when it does nothing. */
export function dialTap(dial: Pick<TableDial, "lists" | "cardId" | "pile">): "panel" | "card" | "pile" | null {
  return dial.lists ? "panel" : dial.cardId ? "card" : dial.pile ? "pile" : null;
}

/** The panel of a dial whose words a sighted player must read, as `TableDial` fields: the warning first, then what the dial counts and what follows from it. */
export function dialPanel(note: string, warning?: string): { lists: readonly DialList[]; said: string } {
  const lists = [...(warning ? [{ heading: "Warning", lines: [warning] }] : []), { heading: "Now", lines: [note] }];
  return { lists, said: lists.flatMap((list) => list.lines).join(" ") };
}

/** What a screen reader hears of a tap on the dial: the panel (never the threat dial's "each enemy's engagement cost"), the card, or the cards. */
export function dialHint(dial: Pick<TableDial, "lists" | "cardId" | "extra" | "pile">): string | undefined {
  const tap = dialTap(dial);
  if (tap === "panel") return "Shows the dial's panel";
  if (tap === "card") return dial.extra && dial.extra.length > 0 ? "Shows the stage and its cards" : "Shows the card";
  return tap === "pile" ? "Shows the cards" : undefined;
}

/** The ThreatRing props one dial gets: only a `warms` dial counts toward an elimination-like limit; a goal dial never warms. */
export function dialProps(dial: TableDial) {
  return {
    threat: { seat: 0, threat: dial.value, eliminated: false },
    label: dial.label,
    short: dial.short,
    accessibilityName: dial.name,
    testID: dial.testID ?? `isengard-${dial.id}`,
    icon: dial.icon ?? null,
    elimination: dial.warms === true,
    limit: dial.limit,
    filled: dial.filled,
    limitWords: dial.limitWords,
    goal: dial.goal,
    warn: dial.warn,
    current: dial.current,
    note: dial.note,
    notch: dial.notch,
    word: dial.word,
    hint: dialHint(dial),
  } as const;
}

/** The same list while no dial's words or number changed, so the bar re-renders only when a token, a hit point or a card moves. */
export function useStableDials(dials: readonly TableDial[]): readonly TableDial[] {
  const key = JSON.stringify(dials);
  return useMemo((): readonly TableDial[] => JSON.parse(key), [key]);
}

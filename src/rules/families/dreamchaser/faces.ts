// Rules: dcce.scalable-upgradable, dcce.campaign-mode (data/rules/entries.json). A two-sided card shows one side: an upgraded card is dealt on
// its Upgraded side, side B (dreamchaser/facts.ts `dealtFace`), and only the abilities printed on the side it shows work. A record names the
// ledger lines it implements ("<code>:<side>:<n>"); a record whose lines are all on one side belongs to that side, and a record with lines on
// both sides to both.
import type { Effect } from "../../../catalog/boundary.ts";

import type { CardInstance } from "../../core/state.ts";

// Cards whose face does not choose between their sides' records here: a quest stage that shows side B keeps the A-side lines it was revealed with (one that
// still shows side A has only those, families/quest/order.ts `unflippedStage`), and the campaign and Nightmare cards read their sides through their own zones.
const FACE_FREE: ReadonlySet<string> = new Set(["questStage", "questDeck", "campaign", "nightmare"]);

const SIDES = new WeakMap<Effect, "A" | "B" | null>();

/** The side a ledger line is printed on ("41004:B:1" is on side B). */
export function lineSide(line: string): string | undefined {
  return line.split(":")[1];
}

/** The side every line of the record is on, or null when it implements lines of both sides. */
export function recordSide(effect: Effect): "A" | "B" | null {
  const known = SIDES.get(effect);
  if (known !== undefined) return known;
  const sides = new Set(effect.lines.map(lineSide));
  const side = sides.size === 1 ? (sides.has("B") ? "B" : sides.has("A") ? "A" : null) : null;
  SIDES.set(effect, side);
  return side;
}

/** The side the card shows: B when it is dealt or turned to its side B, A otherwise. */
export function shownSide(instance: Pick<CardInstance, "face">): "A" | "B" {
  return instance.face === "B" ? "B" : "A";
}

// What a record list holds, per list: whether it has records on both sides, and the list kept for each side. A list comes from the effect index and is
// never changed, so the answer and the filtered lists are kept for it (a card shows the same side for many states, and the scans ask each time).
type Faces = { both: boolean; A?: readonly Effect[]; B?: readonly Effect[] };
const FACES = new WeakMap<readonly Effect[], Faces>();

const ONE_SIDE: Faces = { both: false };

function facesOf(records: readonly Effect[]): Faces {
  // Records on both sides take at least two records.
  if (records.length < 2) return ONE_SIDE;
  let faces = FACES.get(records);
  if (!faces) {
    faces = { both: records.some((effect) => recordSide(effect) === "A") && records.some((effect) => recordSide(effect) === "B") };
    FACES.set(records, faces);
  }
  return faces;
}

/** The records of the list that work on the side `shown`: those printed on it and those that implement lines of both sides. The list itself when it has records on one side only. */
function recordsOfSide(records: readonly Effect[], shown: "A" | "B"): readonly Effect[] {
  const faces = facesOf(records);
  if (!faces.both) return records;
  return (faces[shown] ??= records.filter((effect) => {
    const side = recordSide(effect);
    return side == null || side === shown;
  }));
}

/** The records of the list without those printed on side B alone: what a quest stage that still shows side A has (families/quest/order.ts). */
export function withoutSideB(records: readonly Effect[]): readonly Effect[] {
  // A list whose records are all on side B has none on side A: `facesOf` reads it as one-sided, so it is filtered here.
  if (facesOf(records).both) return recordsOfSide(records, "A");
  return records.some((effect) => recordSide(effect) === "B") ? records.filter((effect) => recordSide(effect) !== "B") : records;
}

/** The records of the card that work on the side it shows. A card in a zone that has no sides to choose between keeps every record. */
export function recordsOfFace(instance: Pick<CardInstance, "face" | "zone">, records: readonly Effect[]): readonly Effect[] {
  if (FACE_FREE.has(instance.zone)) return records;
  // Only a card that has records on both sides is filtered: a card whose records are all on one side keeps them whatever its face (a contract flipped
  // to its side B, whose side-A records carry their own `faceUp` condition).
  return recordsOfSide(records, shownSide(instance));
}

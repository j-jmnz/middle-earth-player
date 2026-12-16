// The facts of the two players' fellowship, read from the two seats' faces in the waiting room (docs/design-system.md, Online play; docs/brief.md, Screens): the heroes of each sphere, the two starting threats, the heroes both
// decks hold and the unique cards both decks hold. Facts only. A face lists a deck's cards only at a table with Open hands on (`FaceSchema`), so the unique cards are null without them. Pure.
import type { Face } from "./protocol/index.ts";

/** What the panel needs of a card (the world's printed card has all of it). */
export type FellowshipCard = { name: string; type: string; sphere: string | null; isUnique: boolean };

export type Fellowship = {
  /** The heroes of both decks by sphere, in the order Leadership, Lore, Spirit, Tactics, Fellowship, Baggins, Neutral, with no empty sphere. A hero the world does not know is not counted here. */
  spheres: readonly { sphere: string; count: number }[];
  /** Each seat's starting threat, in seat order. */
  threats: readonly [number, number];
  /** The titles of the heroes both decks hold, in the first seat's order. */
  sharedHeroes: readonly string[];
  /** The titles of the unique cards both decks hold, by name; null while a face lists no cards (Open hands is off). A hero is not one of them. */
  uniques: readonly string[] | null;
};

const ORDER = ["leadership", "lore", "spirit", "tactics", "fellowship", "baggins", "neutral"] as const;

export function fellowshipOf(faces: readonly [Face, Face], cardOf: (code: string) => FellowshipCard | undefined): Fellowship {
  const nameOf = (code: string): string => cardOf(code)?.name ?? code;
  const counts = new Map<string, number>();
  for (const face of faces) {
    for (const code of face.heroes) {
      const sphere = cardOf(code)?.sphere;
      if (sphere) counts.set(sphere, (counts.get(sphere) ?? 0) + 1);
    }
  }
  const known = [...ORDER].filter((sphere) => counts.has(sphere));
  const other = [...counts.keys()].filter((sphere) => !(ORDER as readonly string[]).includes(sphere)).sort();
  const spheres = [...known, ...other].map((sphere) => ({ sphere, count: counts.get(sphere) ?? 0 }));

  const second = new Set(faces[1].heroes.map(nameOf));
  const sharedHeroes = [...new Set(faces[0].heroes.map(nameOf))].filter((name) => second.has(name));

  const [a, b] = faces;
  let uniques: string[] | null = null;
  if (a.cards && b.cards) {
    const uniqueNames = (face: Face): Set<string> => new Set((face.cards ?? []).flatMap(([code]) => (cardOf(code)?.isUnique && cardOf(code)?.type !== "hero" ? [nameOf(code)] : [])));
    const mine = uniqueNames(b);
    uniques = [...uniqueNames(a)].filter((name) => mine.has(name)).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
  }
  return { spheres, threats: [a.threat, b.threat], sharedHeroes, uniques };
}

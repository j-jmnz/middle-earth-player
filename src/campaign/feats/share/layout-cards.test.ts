// The game card and the family card under a fake measure: every look and size, the cases that stress the fitting, and the words of the copy text.
import { describe, expect, it } from "vitest";
import { CARD_SIZES, LOOK_NAMES, SIZE_NAMES, layoutCard, type Measure, type Op, type SizeName } from "./layout.ts";
import { CARD_SAMPLES, FAMILY_EMPTY, FAMILY_FULL, FAMILY_LARGE, FAMILY_ONE, GAME_ENDED, GAME_LOST, GAME_MANY, GAME_WON } from "./samples.ts";
import { cardText } from "./text.ts";
import { familyCount } from "./card-fields.ts";

const measure: Measure = (text, _role, size, spacing) => text.length * (size * 0.4 + spacing);

type Rect = { x1: number; x2: number; y1: number; y2: number };

const textRect = (o: Extract<Op, { op: "text" }>): Rect => {
  const w = measure(o.text, o.role, o.size, o.letterSpacing);
  const x1 = o.align === "left" ? o.x : o.align === "right" ? o.x - w : o.x - w / 2;
  return { x1, x2: x1 + w, y1: o.y - o.size * 0.8, y2: o.y + o.size * 0.2 };
};
const overlaps = (a: Rect, b: Rect) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;

function check(ops: Op[], size: SizeName) {
  const { width, height } = CARD_SIZES[size];
  expect(ops[0]?.op).toBe("ground");
  const order = ["ground", "shadow", "badge", "line", "text"];
  const ranks = ops.map((o) => order.indexOf(o.op));
  expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
  const inside = (r: Rect) => r.x1 >= 0 && r.y1 >= 0 && r.x2 <= width && r.y2 <= height;
  const texts = ops.filter((o): o is Extract<Op, { op: "text" }> => o.op === "text");
  const badges = ops.filter((o): o is Extract<Op, { op: "badge" }> => o.op === "badge").map((o): Rect => ({ x1: o.x, x2: o.x + o.size, y1: o.y, y2: o.y + o.size }));
  for (const o of ops) if (o.op === "line") expect(inside({ x1: Math.min(o.x1, o.x2), x2: Math.max(o.x1, o.x2), y1: Math.min(o.y1, o.y2) - o.width / 2, y2: Math.max(o.y1, o.y2) + o.width / 2 })).toBe(true);
  for (const b of badges) expect(inside(b)).toBe(true);
  for (const o of texts) {
    expect(measure(o.text, o.role, o.size, o.letterSpacing)).toBeLessThanOrEqual(o.maxWidth);
    expect(inside(textRect(o))).toBe(true);
  }
  const rects = texts.map(textRect);
  rects.forEach((a, i) => rects.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false)));
  // The badges never cover each other or a line of text (the legend's small badges sit beside their words, not on them).
  badges.forEach((a, i) => badges.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false)));
  for (const b of badges) rects.forEach((r) => expect(overlaps(r, b)).toBe(false));
  expect(JSON.parse(JSON.stringify(ops))).toEqual(ops);
}

const ops = (card: Parameters<typeof layoutCard>[0], look: "light" | "dark" = "light", size: SizeName = "post") => layoutCard(card, look, size, measure);
const words = (card: Parameters<typeof layoutCard>[0], look: "light" | "dark" = "light", size: SizeName = "post") => ops(card, look, size).flatMap((o) => (o.op === "text" ? [o.text] : []));
const badges = (card: Parameters<typeof layoutCard>[0], look: "light" | "dark" = "light", size: SizeName = "post") => ops(card, look, size).filter((o): o is Extract<Op, { op: "badge" }> => o.op === "badge");

describe("the game card and the family card", () => {
  for (const name of ["gameWon", "gameLost", "gameMany", "gameEnded", "familyLarge", "familyEmpty", "familyOne", "familyFull"]) {
    for (const look of LOOK_NAMES) {
      for (const size of SIZE_NAMES) {
        it(`${name}, ${look}, ${size}`, () => check(ops(CARD_SAMPLES[name]!, look, size), size));
      }
    }
  }

  it("says the result, the scenario, the score, the rounds, the heroes and each feat of a won game", () => {
    const light = words(GAME_WON, "light");
    expect(light).toEqual(expect.arrayContaining(["VICTORY", "Passage Through Mirkwood", "SCORE", "164", "True solo · Normal · 9 rounds", "Aragorn · Legolas · Gimli", "FEATS EARNED", "10 December 2026"]));
    // A name that wraps is two lines of one name.
    for (const feat of GAME_WON.feats) expect(light.join(" ")).toContain(feat.name);
    const dark = words(GAME_WON, "dark");
    expect(dark).toEqual(expect.arrayContaining(["VICTORY", "SCORE", "164", "Passage Through Mirkwood", "True solo · Normal · 9 rounds"]));
  });

  it("shows a lost game with no score and no feats, and Dark has no big numeral for it", () => {
    const light = words(GAME_LOST, "light");
    expect(light).toContain("DEFEAT");
    expect(light).not.toContain("SCORE");
    expect(light).not.toContain("FEATS EARNED");
    expect(badges(GAME_LOST, "light")).toHaveLength(0);
    const dark = words(GAME_LOST, "dark");
    expect(dark).toEqual(expect.arrayContaining(["DEFEAT", "True solo · Normal · 6 rounds"]));
    expect(dark).not.toContain("ROUNDS");
    expect(dark).not.toContain("SCORE");
  });

  it("says that a scenario that ends when the last player falls ends", () => {
    expect(words(GAME_ENDED, "light")).toContain("THE END");
  });

  it("marks a fan-made scenario and hero, a line a seat", () => {
    const text = words(GAME_MANY, "dark").join(" ");
    expect(text).toContain("(fan-made)");
    expect(words(GAME_MANY, "dark").filter((t) => t.includes("Prince Imrahil") || t.includes("Elfhelm"))).toHaveLength(2);
  });

  it("keeps the fan-made mark when a scenario's name is cut, on every card kind and both looks", () => {
    const longName = { name: "The Long Dark Road Through the Mountains of Shadow and Beyond ".repeat(6).trim(), fanMade: true };
    const game = { ...GAME_WON.game, scenario: longName };
    const cards = [
      { ...GAME_WON, game },
      { ...GAME_LOST, game },
      { ...CARD_SAMPLES["feat"]!, game },
    ] as Parameters<typeof layoutCard>[0][];
    for (const card of cards) {
      for (const look of LOOK_NAMES) {
        for (const size of SIZE_NAMES) {
          const all = words(card, look, size);
          const cut = all.filter((t) => t.includes("…"));
          expect(cut.length, `${card.kind} ${look} ${size}`).toBeGreaterThan(0);
          expect(cut.some((t) => t.endsWith("… (fan-made)")), `${card.kind} ${look} ${size}`).toBe(true);
        }
      }
    }
  });

  it("sets a game card and a family card on the story in the middle of the free height", () => {
    const span = (card: Parameters<typeof layoutCard>[0], look: "light" | "dark") => {
      const body = ops(card, look, "story").filter((o) => o.op === "text" && o.y < CARD_SIZES.story.height - 300);
      const ys = body.map((o) => (o.op === "text" ? o.y : 0));
      return { first: Math.min(...ys), last: Math.max(...ys) };
    };
    for (const look of LOOK_NAMES) {
      for (const card of [GAME_WON, FAMILY_ONE]) {
        const { first, last } = span(card, look);
        const above = first - 250;
        const below = CARD_SIZES.story.height - 250 - 40 - 48 - last;
        expect(Math.abs(above - below), `${card.kind} ${look}`).toBeLessThan(260);
      }
    }
  });

  it("lists only the kinds of badge a family has, and draws a family of few feats large", () => {
    expect(words(FAMILY_FULL, "light")).toContain("Earned");
    expect(words(FAMILY_FULL, "light")).not.toContain("Not earned");
    expect(words(FAMILY_EMPTY, "dark")).toContain("Not earned");
    expect(words(FAMILY_EMPTY, "dark")).not.toContain("Earned");
    const one = Math.max(...badges(FAMILY_ONE, "dark", "story").map((b) => b.size));
    const many = Math.max(...badges(FAMILY_LARGE, "dark", "story").map((b) => b.size));
    expect(one).toBeGreaterThan(340);
    expect(one).toBeGreaterThan(many);
    // A badge not earned is drawn lighter on Dark than the Light card's, so it reads on the felt.
    const dim = (look: "light" | "dark") => badges(FAMILY_EMPTY, look).find((b) => b.dimmed === true)?.alpha;
    expect(dim("dark")).toBeGreaterThan(dim("light") ?? 1);
  });

  it("cuts the feats to the room there is and says how many more", () => {
    const shown = badges(GAME_MANY, "light", "post").length;
    expect(shown).toBeGreaterThan(0);
    expect(shown).toBeLessThan(GAME_MANY.feats.length);
    expect(words(GAME_MANY, "light")).toContain(`and ${GAME_MANY.feats.length - shown} more`);
    // A story has more room, so it shows more (with one seat of three heroes, as a game with fewer lines of heroes does).
    const lighter = { ...GAME_MANY, game: GAME_WON.game };
    expect(badges(lighter, "light", "story").length).toBeGreaterThan(badges(lighter, "light", "post").length);
    expect(words(GAME_WON, "light").some((t) => t.startsWith("and "))).toBe(false);
  });

  it("draws every badge of the family, each earned one in colour and each other dimmed, with the count and the meter", () => {
    for (const look of LOOK_NAMES) {
      const all = badges(FAMILY_LARGE, look).filter((b) => b.size > 80);
      expect(all).toHaveLength(18);
      expect(all.filter((b) => b.dimmed === true)).toHaveLength(11);
      expect(words(FAMILY_LARGE, look)).toEqual(expect.arrayContaining(["7 of 18 earned", "Earned", "Not earned", "Silver", "MANY PATHS"]));
    }
    const lines = ops(FAMILY_LARGE).filter((o) => o.op === "line" && o.y1 === o.y2 && o.width > 10);
    // The track and the earned part of it.
    expect(lines).toHaveLength(2);
    const [track, fill] = lines as Extract<Op, { op: "line" }>[];
    expect((fill!.x2 - fill!.x1) / (track!.x2 - track!.x1)).toBeCloseTo(7 / 18, 5);
  });

  it("draws no earned part of the meter for a family with none earned, and no dimmed badge for one with all", () => {
    expect(ops(FAMILY_EMPTY).filter((o) => o.op === "line" && o.width > 10)).toHaveLength(1);
    expect(badges(FAMILY_EMPTY).filter((b) => b.size > 80).every((b) => b.dimmed === true)).toBe(true);
    expect(badges(FAMILY_FULL).filter((b) => b.size > 80).some((b) => b.dimmed === true)).toBe(false);
    expect(familyCount(FAMILY_ONE).words).toBe("1 of 1 earned");
  });

  it("keeps the largest family's badges large enough to read on both sizes", () => {
    for (const look of LOOK_NAMES) for (const size of SIZE_NAMES) expect(Math.min(...badges(FAMILY_LARGE, look, size).map((b) => b.size))).toBeGreaterThanOrEqual(44);
    for (const look of LOOK_NAMES) for (const size of SIZE_NAMES) expect(Math.max(...badges(FAMILY_LARGE, look, size).map((b) => b.size))).toBeGreaterThanOrEqual(110);
  });

  it("writes the copy text of both", () => {
    expect(cardText(GAME_WON).split("\n")).toEqual([
      "Victory · Passage Through Mirkwood",
      "Score 164 · True solo · Normal · 9 rounds",
      "Heroes: Aragorn · Legolas · Gimli",
      "Feats earned: The Road Goes Ever On, A Light in Dark Places, Gathering of the Company",
      "10 December 2026",
      "Middle-Earth Player · ringsplayer.app",
    ]);
    expect(cardText(GAME_LOST)).not.toContain("Feats earned");
    expect(cardText(GAME_LOST)).not.toContain("Score");
    const family = cardText(FAMILY_FULL).split("\n");
    expect(family.slice(0, 2)).toEqual(["Gold · Songs of renown", "9 of 9 earned"]);
    expect(family.some((l) => l.startsWith("Not earned"))).toBe(false);
    expect(cardText(FAMILY_EMPTY)).not.toMatch(/^Earned:/m);
  });
});

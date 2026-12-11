// The card's layout under a fake measure: every look and size, and the cases that stress the fitting.
import { describe, expect, it } from "vitest";
import { CARD_SIZES, LOOK_NAMES, SIZE_NAMES, layoutCard, type Look, type Measure, type Op, type SizeName } from "./layout.ts";
import type { ShareFields } from "./fields.ts";
import { ALL_SAMPLES, FEAT, FEAT_NO_GAME, PRINTED, TWO_SEATS } from "./samples.ts";

const measure: Measure = (text, _role, size, spacing) => text.length * (size * 0.4 + spacing);

type Rect = { x1: number; x2: number; y1: number; y2: number };

// A text op's box: its measured width, and the line from the top of the glyphs to the bottom of the descenders around the baseline.
function textRect(o: Extract<Op, { op: "text" }>): Rect {
  const w = measure(o.text, o.role, o.size, o.letterSpacing);
  const x1 = o.align === "left" ? o.x : o.align === "right" ? o.x - w : o.x - w / 2;
  return { x1, x2: x1 + w, y1: o.y - o.size * 0.8, y2: o.y + o.size * 0.2 };
}

const overlaps = (a: Rect, b: Rect) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;

function check(ops: Op[], size: SizeName) {
  const { width, height } = CARD_SIZES[size];
  expect(ops[0]?.op).toBe("ground");
  expect(ops.filter((o) => o.op === "ground")).toHaveLength(1);
  const order = ["ground", "shadow", "badge", "line", "text"];
  const ranks = ops.map((o) => order.indexOf(o.op));
  expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
  const inside = (r: Rect) => r.x1 >= 0 && r.y1 >= 0 && r.x2 <= width && r.y2 <= height;
  const texts = ops.filter((o): o is Extract<Op, { op: "text" }> => o.op === "text");
  for (const o of ops) {
    if (o.op === "line") expect(inside({ x1: Math.min(o.x1, o.x2), x2: Math.max(o.x1, o.x2), y1: Math.min(o.y1, o.y2), y2: Math.max(o.y1, o.y2) })).toBe(true);
    if (o.op === "badge") expect(inside({ x1: o.x, x2: o.x + o.size, y1: o.y, y2: o.y + o.size })).toBe(true);
    if (o.op === "shadow") expect(inside({ x1: o.x, x2: o.x + o.width, y1: o.y, y2: o.y + o.height })).toBe(true);
  }
  for (const o of texts) {
    expect(measure(o.text, o.role, o.size, o.letterSpacing)).toBeLessThanOrEqual(o.maxWidth);
    expect(inside(textRect(o))).toBe(true);
  }
  const rects = texts.map(textRect);
  rects.forEach((a, i) => rects.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false)));
  // The text never covers the badge.
  for (const o of ops) {
    if (o.op !== "badge") continue;
    const box = { x1: o.x, x2: o.x + o.size, y1: o.y, y2: o.y + o.size };
    rects.forEach((r) => expect(overlaps(r, box)).toBe(false));
  }
  expect(JSON.parse(JSON.stringify(ops))).toEqual(ops);
}

describe("layoutCard", () => {
  for (const [name, fields] of Object.entries(ALL_SAMPLES)) {
    for (const look of LOOK_NAMES) {
      for (const size of SIZE_NAMES) {
        it(`${name}, ${look}, ${size}`, () => check(layoutCard(fields, look, size, measure), size));
      }
    }
  }

  const texts = (f: ShareFields, look: Look, size: SizeName = "post") =>
    layoutCard(f, look, size, measure).flatMap((o) => (o.op === "text" ? [o.text] : []));

  it("draws the sample feat's words on Light", () => {
    const t = texts(FEAT, "light");
    expect(t).toContain("SILVER FEAT · EARNED");
    expect(t).toContain("The Three Hunters");
    expect(t).toContain("SCENARIO");
    expect(t).toContain("Passage Through Mirkwood");
    expect(t).toContain("True solo · Normal · 9 rounds");
    expect(t).toContain("Aragorn · Legolas · Gimli");
    expect(t).toContain("10 December 2026");
    expect(t).toContain("Middle-Earth Player · ringsplayer.app");
  });

  it("draws the game and the heroes on one line each on Dark", () => {
    const t = texts(FEAT, "dark");
    expect(t).toContain("Passage Through Mirkwood · True solo · Normal · 9 rounds");
    expect(t).toContain("Aragorn · Legolas · Gimli");
    expect(t).not.toContain("SCENARIO");
  });

  it("gives Light two measuring lines with ticks and Dark none", () => {
    const lines = (look: Look) => layoutCard(FEAT, look, "post", measure).filter((o) => o.op === "line");
    expect(lines("light")).toHaveLength(7);
    expect(lines("dark")).toHaveLength(0);
  });

  it("leaves out the rule and rows without a game, and keeps the badge", () => {
    const light = layoutCard(FEAT_NO_GAME, "light", "post", measure);
    expect(light.filter((o) => o.op === "line")).toHaveLength(6);
    expect(texts(FEAT_NO_GAME, "light")).not.toContain("HEROES");
    expect(light.some((o) => o.op === "badge")).toBe(true);
    expect(texts(FEAT_NO_GAME, "dark")).toHaveLength(5);
  });

  it("calls a printed achievement an achievement and uses its seal", () => {
    expect(texts(PRINTED, "dark").join(" ")).not.toMatch(/\bfeat\b/i);
    const badge = layoutCard(PRINTED, "light", "post", measure).find((o) => o.op === "badge");
    expect(badge).toMatchObject({ source: "printed", badge: "seal-hobbit" });
  });

  it("gives a two-handed game a heroes line a seat and marks fan-made names", () => {
    const dark = texts(TWO_SEATS, "dark");
    expect(dark.filter((t) => t.includes("Prince Imrahil") || t.includes("Elfhelm"))).toHaveLength(2);
    expect(dark.join(" ")).toContain("(fan-made)");
  });

  it("makes the story badge larger than the post's", () => {
    const size = (s: SizeName) => {
      const b = layoutCard(FEAT, "dark", s, measure).find((o) => o.op === "badge");
      return b?.op === "badge" ? b.size : 0;
    };
    expect(size("story")).toBeGreaterThan(size("post"));
  });

  it("shrinks the name, then wraps it to two lines, then cuts it", () => {
    const name = (f: ShareFields) => layoutCard(f, "light", "post", measure).filter((o) => o.op === "text" && o.role === "display");
    expect(name(FEAT)).toHaveLength(1);
    const long = name({ ...FEAT, name: "The Unbroken Fellowship Who Walked Beneath the Mountain" });
    expect(long).toHaveLength(2);
    const longest = name({ ...FEAT, name: "x ".repeat(80) });
    expect(longest).toHaveLength(2);
    expect(longest.at(-1)).toMatchObject({ text: expect.stringMatching(/…$/) });
  });

  it("lets a story's name take a third line and cuts it between words", () => {
    const name = (f: ShareFields, size: SizeName) => layoutCard(f, "light", size, measure).filter((o) => o.op === "text" && o.role === "display");
    const base = "The Unbroken Fellowship Who Walked Beneath the Mountain and Returned Unharmed to the Shire";
    const long = { ...FEAT, name: `${base} ${base}` };
    const post = name(long, "post");
    const story = name(long, "story");
    expect(post).toHaveLength(2);
    expect(story).toHaveLength(3);
    for (const lines of [post, story]) {
      const last = lines.at(-1);
      const text = last?.op === "text" ? last.text : "";
      expect(text).toMatch(/…$/);
      // Every word kept is a whole word of the name.
      for (const word of text.slice(0, -1).split(" ")) expect(long.name.split(" ")).toContain(word);
    }
  });

  it("sets Light's rows full width, with no labels, when the label column would make them too tall", () => {
    const light = texts(TWO_SEATS, "light");
    expect(light).not.toContain("HEROES");
    expect(light.join(" ")).toContain("Prince Imrahil");
    expect(texts(FEAT, "light")).toContain("HEROES");
    const badge = (f: ShareFields) => layoutCard(f, "light", "post", measure).find((o) => o.op === "badge");
    expect(badge(TWO_SEATS)?.op === "badge" && badge(TWO_SEATS)?.size).toBeGreaterThan(300);
  });

  it("breaks a printed achievement's eyebrow into near-equal lines", () => {
    const eyebrow = layoutCard(PRINTED, "light", "post", measure).filter((o) => o.op === "text" && o.role === "bodySemi" && o.size === 32);
    expect(eyebrow.length).toBeLessThanOrEqual(2);
    const lines = eyebrow.flatMap((o) => (o.op === "text" ? [o.text] : []));
    expect(lines.join(" ")).toBe("ACHIEVEMENT · HERO ACHIEVEMENTS · THE HOBBIT");
  });

  it("keeps the condition to four lines", () => {
    const c = layoutCard({ ...FEAT, condition: "word ".repeat(300) }, "light", "post", measure).filter((o) => o.op === "text" && o.role === "body" && o.size === 40);
    expect(c).toHaveLength(4);
  });
});

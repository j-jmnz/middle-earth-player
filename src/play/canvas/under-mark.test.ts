// Rules: mec108.captured-cards (data/rules/entries.json). The pill of the cards captured under a card lies clear of the foot row (the engagement cost, the combat number) and the quest strip, inside the card at every size, and says a bare count where its words do not fit.
import { describe, expect, it } from "vitest";

import { TOKEN } from "./token-spots.ts";
import { BADGE_TOP, NAME_LINE } from "./badge-room.ts";
import { FOOT_ROW, NAME_BOTTOM, STRIP, countInStrip, stripCountBox, underMarkBox, underMarkText, underMarkTop, underRect, snugNameLines, snugUnderBox } from "./under-mark.ts";

const card = (w: number) => ({ x: 100, y: 50, w, h: w * 1.4 });
// The badge font's width: about 5.5 pt a character at Medium.
const width = (text: string, s = 1) => text.length * 5.5 * s;

// The foot row an enemy host's engagement cost (FootPill) and its combat number stand in, and the strip of a stage or an active location.
const footRow = (rect: ReturnType<typeof card>, s = 1) => ({ top: rect.y + rect.h - TOKEN * s - FOOT_ROW * s, bottom: rect.y + rect.h - FOOT_ROW * s });
const strip = (rect: ReturnType<typeof card>, s = 1) => ({ top: rect.y + rect.h - STRIP * s, bottom: rect.y + rect.h });

describe("the captured pill", () => {
  it("stands above the engagement cost's foot row on an enemy host in staging, and above the combat number, at every card width", () => {
    for (const w of [34, 44, 56, 70, 90, 120]) {
      const rect = card(w);
      const box = underMarkBox(rect, width("3 captured"), width("3"), 1, { counted: true });
      expect(box.y + box.height, `w ${w}`).toBeLessThanOrEqual(footRow(rect).top);
      // The combat number's pill is 15 pt high at 3 pt from the bottom edge.
      expect(box.y + box.height, `w ${w}`).toBeLessThanOrEqual(rect.y + rect.h - 18);
      expect(box.x, `w ${w}`).toBeGreaterThanOrEqual(rect.x);
      expect(box.x + box.width, `w ${w}`).toBeLessThanOrEqual(rect.x + rect.w);
    }
  });

  it("stands above the progress strip of a stage, Stop the Executioners, Loot or an active Prison Cell, at the UI scales", () => {
    for (const s of [0.85, 1, 1.25, 1.5]) {
      for (const w of [34, 56, 90, 120]) {
        const rect = card(w * s);
        const box = underMarkBox(rect, width("10 captured", s), width("10", s), s, { counted: true });
        expect(box.y + box.height, `w ${w} s ${s}`).toBeLessThanOrEqual(strip(rect, s).top);
        expect(box.y, `w ${w} s ${s}`).toBeGreaterThanOrEqual(rect.y);
      }
    }
  });

  it("says the words where they fit and a bare count with a glyph where they do not, even for two digits, on the smallest card", () => {
    expect(underMarkBox(card(120), width("3 captured"), width("3"), 1, { counted: true }).kind).toBe("words");
    for (const w of [34, 44, 56]) {
      const box = underMarkBox(card(w), width("10 captured"), width("10"), 1, { counted: true });
      expect(box.kind, `w ${w}`).not.toBe("words");
      expect(box.width, `w ${w}`).toBeLessThanOrEqual(w - 4);
    }
    expect(underMarkBox(card(44), width("3 captured"), width("3"), 1, { counted: true }).kind).toBe("count");
  });

  it("keeps the foot row for the pills that count nothing captured (Havens Burn's 2/5, a held card)", () => {
    const rect = card(70);
    const box = underMarkBox(rect, width("2/5"), 0, 1);
    expect(box.y).toBe(footRow(rect).top);
    expect(box.kind).toBe("words");
  });
});

describe("the pill of a poisoned character turned sideways (hob.venom-poison)", () => {
  it("stands at the right end of the card with the glyph and the count, clear of the name at its left, inside the card at every width", () => {
    for (const w of [56, 70, 90, 120]) {
      const rect = card(w);
      const middle = underMarkBox(rect, width("2 poison"), width("2"), 1, { counted: true });
      const end = underMarkBox(rect, width("2 poison"), width("2"), 1, { counted: true, atEnd: true });
      expect(end.kind, `w ${w}`).not.toBe("words");
      expect(end.x + end.width, `w ${w}`).toBeLessThanOrEqual(rect.x + rect.w);
      expect(end.x, `w ${w}`).toBeGreaterThanOrEqual(rect.x + rect.w / 2 - 1);
      expect(end.y, `w ${w}`).toBe(middle.y);
    }
  });

  it("says the short word Out on a card of any width: it fits the card, which the word Unconscious does not", () => {
    for (const w of [34, 44, 56]) {
      const box = underMarkBox(card(w), width("Out"), 0, 1);
      expect(box.width, `w ${w}`).toBeLessThanOrEqual(w - 4);
      expect(box.width, `w ${w}`).toBeGreaterThanOrEqual(width("Out"));
    }
  });

  it("lifts a pill with no count one row when the card wears the progress strip, and no other", () => {
    const rect = card(70);
    const flat = underMarkBox(rect, width("1 held"), 0, 1);
    const lifted = underMarkBox(rect, width("1 held"), 0, 1, { strip: true });
    expect(flat.y).toBe(footRow(rect).top);
    expect(lifted.y).toBe(flat.y - (TOKEN + 2));
    expect(lifted.x).toBe(flat.x);
  });
});

describe("the pill of a card in the hand", () => {
  it("stands inside the strip of the card that shows above the bottom edge, at every UI scale, and leaves another zone's card whole", () => {
    for (const s of [0.85, 1, 1.25, 1.5]) {
      for (const w of [34, 56, 90, 120]) {
        const rect = card(w * s);
        const box = underMarkBox(underRect(rect, true, s), width("held", s), width("", s), s);
        // The strip is no more than 0.56 of the card or the 52 pt target, and the pill is clear of its lower edge.
        expect(box.y + box.height, `w ${w} s ${s}`).toBeLessThanOrEqual(rect.y + underRect(rect, true, s).h);
        expect(box.y + box.height, `w ${w} s ${s}`).toBeLessThan(rect.y + rect.h);
        expect(box.y, `w ${w} s ${s}`).toBeGreaterThanOrEqual(rect.y);
        expect(underRect(rect, false, s)).toBe(rect);
      }
    }
  });
});

describe("the pill's top edge", () => {
  it("is the box's top below the rect's, in the foot row or one row up, at every height and UI scale", () => {
    for (const s of [0.85, 1, 1.25, 1.5]) {
      for (const h of [34, 44, 53, 62, 70, 84, 101]) {
        const rect = { x: 10, y: 20, w: 44 * s, h };
        for (const [counted, lifted] of [[false, false], [false, true], [true, false]] as const) {
          const box = underMarkBox(rect, width("1 held", s), width("1", s), s, { counted, strip: lifted });
          expect(box.y - rect.y, `h ${h} s ${s}`).toBeCloseTo(underMarkTop(h, s, counted, lifted), 6);
          expect(underMarkTop(h, s, counted, lifted)).toBeLessThanOrEqual(underMarkTop(h, s, false, false));
        }
      }
    }
  });
});

describe("the counted pill and a two-line name", () => {
  it("NAME_BOTTOM is the bottom of a two-line name", () => {
    expect(NAME_BOTTOM).toBe(BADGE_TOP + NAME_LINE);
  });

  it("belowName: a counted pill on a card with nothing at its foot stands below the name's last line, lifted only when the lift clears it", () => {
    for (const s of [0.85, 1, 1.25, 1.5]) {
      for (const h of [34, 44, 53, 62, 70, 84, 101]) {
        const top = underMarkTop(h, s, true, false, true);
        expect(top, `h ${h} s ${s}`).toBeGreaterThanOrEqual(Math.min(NAME_BOTTOM * s, underMarkTop(h, s, false, false)));
        // Without the flag, or with a number at the foot, the pill is lifted as before.
        expect(underMarkTop(h, s, true, false), `h ${h} s ${s}`).toBeLessThan(underMarkTop(h, s, false, false));
        expect(underMarkTop(h, s, true, true, true), `h ${h} s ${s}`).toBeLessThan(underMarkTop(h, s, false, false));
      }
    }
    // The phone's 62 pt card holds no lift under a two-line name.
    expect(underMarkTop(62, 1, true, false, true)).toBe(underMarkTop(62, 1, false, false));
  });
});

describe("the counted pill and a name of three lines", () => {
  it("belowName: a third line of the name lowers the line the lifted pill must clear, and a name of two lines or fewer is as before", () => {
    const height = 2 * TOKEN + 2 + FOOT_ROW + (NAME_BOTTOM + 14 + NAME_BOTTOM) / 2;
    const foot = underMarkTop(height, 1, false, false);
    // The lifted row stands one pill and 2 pt above the foot row: it clears a two-line name here but not a three-line one.
    expect(underMarkTop(height, 1, true, false, true, 2)).toBeLessThan(foot);
    expect(underMarkTop(height, 1, true, false, true, 3)).toBe(foot);
    expect(underMarkTop(height, 1, true, false, true, 1)).toBe(underMarkTop(height, 1, true, false, true));
    expect(underMarkTop(height, 1, true, false, true, 2)).toBe(underMarkTop(height, 1, true, false, true));
    // The box reads the same count.
    expect(underMarkBox({ x: 0, y: 0, w: 60, h: height }, 40, 6, 1, { counted: true, belowName: true, nameRows: 3 }).y).toBe(foot);
  });
});

describe("the count of a card with the progress strip and a name the lifted pill would cover", () => {
  // The lifted row of a card h tall starts at h - 42: it clears the two-line name (31) from 73 pt up.
  it("stands in the strip's row on a short card, and keeps the lifted pill on a tall one", () => {
    expect(countInStrip(66, 1, true, true)).toBe(true);
    expect(countInStrip(72, 1, true, true)).toBe(true);
    expect(countInStrip(73, 1, true, true)).toBe(false);
    expect(countInStrip(120, 1, true, true)).toBe(false);
    // A pill that counts nothing, a card with no strip and a belowName card keep their places.
    expect(countInStrip(66, 1, false, true)).toBe(false);
    expect(countInStrip(66, 1, true, false)).toBe(false);
    expect(countInStrip(66, 1, true, true, true)).toBe(false);
    // The limit scales with the UI scale and a name of three lines.
    expect(countInStrip(73 * 1.25, 1.25, true, true)).toBe(false);
    expect(countInStrip(73 * 1.25 - 1, 1.25, true, true)).toBe(true);
    expect(countInStrip(80, 1, true, true, false, 3)).toBe(true);
  });

  it("underMarkBox returns the strip's box: inside the strip and the card at the right end, never over the name, at every scale", () => {
    for (const s of [0.85, 1, 1.25, 1.5]) {
      for (const w of [44, 56, 70]) {
        const rect = { x: 100, y: 50, w: w * s, h: 66 * s };
        const box = underMarkBox(rect, width("10 steeds", s), width("10", s), s, { counted: true, strip: true, stripRow: true });
        expect(box.y, `w ${w} s ${s}`).toBeGreaterThanOrEqual(strip(rect, s).top);
        expect(box.y + box.height, `w ${w} s ${s}`).toBeLessThanOrEqual(strip(rect, s).bottom);
        expect(box.y, `w ${w} s ${s}`).toBeGreaterThanOrEqual(rect.y + NAME_BOTTOM * s);
        expect(box.x, `w ${w} s ${s}`).toBeGreaterThanOrEqual(rect.x);
        expect(box.x + box.width, `w ${w} s ${s}`).toBeLessThanOrEqual(rect.x + rect.w - 2 * s + 0.001);
        expect(box.kind, `w ${w} s ${s}`).not.toBe("words");
      }
    }
  });

  it("stands left of the progress token at the strip's right end, and says the bare number on a card too narrow for the glyph", () => {
    const rect = card(60);
    const plain = stripCountBox(rect, width("3"), 1);
    const beside = stripCountBox(rect, width("3"), 1, rect.x + rect.w - TOKEN);
    expect(beside.x + beside.width).toBeLessThanOrEqual(rect.x + rect.w - TOKEN - 2);
    expect(beside.x).toBeLessThan(plain.x);
    expect(plain.kind).toBe("count");
    expect(stripCountBox(card(24), width("3"), 1).kind).toBe("number");
    // The box says it is in the strip's row: no reader works it out from the box's height.
    expect([plain.inStrip, beside.inStrip, underMarkBox(rect, width("3 captured"), width("3"), 1, { counted: true }).inStrip, underMarkBox(rect, width("2/5"), width("3"), 1).inStrip]).toEqual([true, true, false, false]);
  });
});

describe("underMarkText", () => {
  const mark = { text: "Under: Borlach", short: "Borlach" };
  const say = (card: number, withMark = mark) => underMarkText(withMark, width(withMark.text), width(withMark.short ?? ""), card, 1);
  it("says the short form when the full words are wider than the card, and the full words otherwise", () => {
    expect(say(100)).toBe("Under: Borlach");
    expect(say(60)).toBe("Borlach");
  });
  it("says nothing when even the short form would pass the card's edge", () => {
    expect(say(46)).toBeNull();
  });
  it("keeps the words of a counted pill and of a pill with no short form", () => {
    expect(say(46, { ...mark, count: 2 } as typeof mark)).toBe("Under: Borlach");
    expect(underMarkText({ text: "1 held" }, width("1 held"), 0, 20, 1)).toBe("1 held");
  });
});

describe("a pill that starts at the card's left edge (The Hobbit's poison and barrels)", () => {
  it("stands at the left edge, clear of the glyph at the right of the foot, and is centred without the option", () => {
    const rect = { x: 100, y: 0, w: 56, h: 78 };
    const centred = underMarkBox(rect, 24, 0, 1);
    const left = underMarkBox(rect, 24, 0, 1, { startAt: true });
    expect(left.x).toBe(102);
    expect(left.x + left.width).toBeLessThan(centred.x + centred.width);
    expect(left.y).toBe(centred.y);
  });
});

describe("the snug pill of a turned ally on a small table", () => {
  const rect = { x: 10, y: 20, w: 42, h: 44 };

  it("says the whole word inside the card, above the stat band and below the name's lines", () => {
    const box = snugUnderBox(rect, 40, 1)!;
    expect(box.x).toBeGreaterThanOrEqual(rect.x);
    expect(box.x + box.width).toBeLessThanOrEqual(rect.x + rect.w);
    expect(box.y + box.height).toBe(rect.y + rect.h);
    expect(snugNameLines(rect.h, 1)).toBe(2);
    expect(15 + (snugNameLines(rect.h, 1) - 1) * 14).toBeLessThanOrEqual(box.y - rect.y);
  });

  it("is not drawn on a card narrower than the word", () => {
    expect(snugUnderBox(rect, 42, 1)).toBeNull();
  });
});

// The card's draw list as an SVG (card-svg.ts): every text glyph at the advance table's offset, the colours, the shadow, and a picture the renderer lacks left out.
import { describe, expect, it } from "vitest";

import { layoutCard, type Op } from "../src/campaign/feats/share/layout.ts";
import { FAMILY_LARGE, FEAT, PRINTED } from "../src/campaign/feats/share/samples.ts";
import { glyphOffsets, tableMeasure } from "../src/campaign/feats/share/table-measure.ts";
import { badgeName, groundName, opsToSvg, paintOf, PICTURE_HOST } from "./card-svg.ts";

const measure = tableMeasure();
const canvas = { width: 1080, height: 1350 };
const all = () => true;

describe("paintOf", () => {
  it("reads the layout's two colour forms", () => {
    expect(paintOf("#EEF2EC")).toEqual({ fill: "#EEF2EC", opacity: 1 });
    expect(paintOf("rgba(0,0,0,0.7)")).toEqual({ fill: "rgb(0,0,0)", opacity: 0.7 });
  });

  it("refuses a colour it cannot draw", () => {
    expect(() => paintOf("red")).toThrow(/cannot draw/);
  });
});

describe("opsToSvg", () => {
  const ops = layoutCard(FEAT, "dark", "post", measure);
  const svg = opsToSvg(ops, canvas, all, measure);

  it("is one SVG of the canvas's size that names the ground and the badge by the address the renderer resolves", () => {
    expect(svg).toMatch(/^<svg [^>]*width="1080" height="1350"/);
    expect(svg).toContain(`href="${PICTURE_HOST}${groundName("dark", "post")}"`);
    expect(svg).toContain(`href="${PICTURE_HOST}${badgeName("feat", "the-three-hunters")}"`);
  });

  it("sets each text op's glyphs at the advance table's offsets, left edge from the alignment", () => {
    const text = ops.find((op): op is Extract<Op, { op: "text" }> => op.op === "text" && op.align === "right");
    expect(text).toBeDefined();
    if (!text) return;
    const left = text.x - measure(text.text, text.role, text.size, text.letterSpacing);
    const xs = glyphOffsets(text.text, text.role, text.size, text.letterSpacing).map((offset) => Math.round((left + offset) * 100) / 100).join(" ");
    expect(svg).toContain(`<text x="${xs}"`);
    expect(xs.split(" ")).toHaveLength([...text.text].length);
  });

  it("draws a dimmed badge of a family card at the dimmed opacity and the others at full strength", () => {
    const family = opsToSvg(layoutCard(FAMILY_LARGE, "light", "post", measure), canvas, all, measure);
    expect(family.match(/ opacity="0\.32"/g)).toHaveLength(12);
    expect(svg).not.toContain(' opacity="0.32"');
  });

  it("escapes the text of a name", () => {
    const tricky = layoutCard({ ...FEAT, name: 'A <b> & "C"' }, "dark", "post", measure);
    const out = opsToSvg(tricky, canvas, all, measure);
    expect(out).toContain("A &lt;b&gt; &amp; &quot;C&quot;");
    expect(out).not.toContain("<b>");
  });

  it("draws the shadow as a radial gradient with no blur filter", () => {
    expect(svg).toContain("<radialGradient");
    expect(svg).not.toContain("feGaussianBlur");
  });

  it("leaves a picture the renderer lacks out, as the phone does", () => {
    const bare = opsToSvg(ops, canvas, () => false, measure);
    expect(bare).not.toContain("<image");
    expect(bare).toContain("<text");
  });

  it("draws the lines of the Light look, which the bot does not post, without error", () => {
    expect(opsToSvg(layoutCard(PRINTED, "light", "post", measure), canvas, all, measure)).toContain("<line");
  });
});

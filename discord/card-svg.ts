// The share card's draw list as an SVG (docs/discord-issues.md, Feats): the bot runs the same ops the phone's Skia drawing runs (src/campaign/feats/share/ops.ts), so the two cards come from one layout.
// Every text op is set glyph by glyph at the offsets of the advance table, as the phone sets it, so a line has the width the layout measured and no kerning or ligature moves it. The pictures
// are named here and handed to the renderer as bytes (card-render.ts), so the SVG holds no data URI and no address. The shadow is a radial gradient, not a blur, which costs the Worker less.
import { glyphOffsets } from "../src/campaign/feats/share/table-measure.ts";
import { DIMMED_ALPHA, type FontRole, type Measure, type Op } from "../src/campaign/feats/share/layout.ts";

/** The typeface of each role: the family names the TTFs carry and the weight that picks the file. */
const FACES: Record<FontRole, { family: string; weight: number }> = {
  display: { family: "Marcellus SC", weight: 400 },
  body: { family: "Barlow Semi Condensed", weight: 400 },
  bodySemi: { family: "Barlow Semi Condensed", weight: 600 },
  bodyBold: { family: "Barlow Semi Condensed", weight: 700 },
};

/** The address an image is named by in the SVG. resvg's WebAssembly build lists the addresses of a web link it must resolve and takes their bytes from the caller; it does neither for a bare file name. `.invalid` never resolves. */
export const PICTURE_HOST = "https://card.invalid/";
export const groundName = (look: string, size: string): string => `ground-${look}-${size}.jpg`;
export const badgeName = (source: string, key: string): string => `badge-${source}-${key}.png`;

const escape = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const num = (value: number): string => String(Math.round(value * 100) / 100);

/** A colour as the SVG's fill and its opacity: the layout writes `#rrggbb` or `rgba(r,g,b,a)`. */
export function paintOf(color: string): { fill: string; opacity: number } {
  const rgba = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(color);
  if (rgba) return { fill: `rgb(${rgba[1]},${rgba[2]},${rgba[3]})`, opacity: Number(rgba[4]) };
  if (/^#[0-9a-f]{6}$/i.test(color)) return { fill: color, opacity: 1 };
  throw new Error(`The share card has a colour the bot cannot draw: ${color}`);
}

// The share of a blurred disc's strength at a distance from its centre, as a share of its radius plus two sigma: a normal blur of a hard edge, in steps.
const SHADOW_STEPS = 9;
function shadowStops(radius: number, blur: number, color: string, opacity: number): string {
  const reach = radius + 2 * blur;
  const stops: string[] = [];
  for (let i = 0; i <= SHADOW_STEPS; i += 1) {
    const at = i / SHADOW_STEPS;
    const distance = at * reach;
    // 1 - Phi((distance - radius) / blur), with Phi from the error function's logistic stand-in.
    const z = (distance - radius) / blur;
    const strength = 1 / (1 + Math.exp(1.702 * z));
    stops.push(`<stop offset="${num(at)}" stop-color="${color}" stop-opacity="${num(strength * opacity)}"/>`);
  }
  return stops.join("");
}

function textOf(op: Extract<Op, { op: "text" }>, lineWidth: number): string {
  const face = FACES[op.role];
  const offsets = glyphOffsets(op.text, op.role, op.size, op.letterSpacing);
  const left = op.align === "centre" ? op.x - lineWidth / 2 : op.align === "right" ? op.x - lineWidth : op.x;
  const paint = paintOf(op.color);
  const xs = offsets.map((offset) => num(left + offset)).join(" ");
  return `<text x="${xs}" y="${num(op.y)}" font-family="${face.family}" font-weight="${face.weight}" font-size="${num(op.size)}" fill="${paint.fill}" fill-opacity="${num(paint.opacity)}" xml:space="preserve">${escape(op.text)}</text>`;
}

/**
 * The SVG of a draw list on a canvas. `hasPicture` says which pictures the renderer holds (an op whose picture is missing is left out, as the phone leaves it); `measure` gives a line's width for
 * the alignment (the table the layout used).
 */
export function opsToSvg(ops: readonly Op[], canvas: { width: number; height: number }, hasPicture: (name: string) => boolean, measure: Measure): string {
  const defs: string[] = [];
  const body: string[] = [];
  ops.forEach((op, i) => {
    if (op.op === "ground") {
      const name = groundName(op.look, op.size);
      if (hasPicture(name)) body.push(`<image href="${PICTURE_HOST}${name}" x="${num(op.x)}" y="${num(op.y)}" width="${num(op.width)}" height="${num(op.height)}" preserveAspectRatio="none"/>`);
    } else if (op.op === "shadow") {
      const paint = paintOf(op.color);
      const rx = op.width / 2;
      const ry = op.height / 2;
      const reach = Math.max(rx, ry) + 2 * op.blur;
      defs.push(`<radialGradient id="s${i}" cx="0.5" cy="0.5" r="0.5">${shadowStops(Math.max(rx, ry), op.blur, paint.fill, paint.opacity)}</radialGradient>`);
      body.push(`<ellipse cx="${num(op.x + rx + op.dx)}" cy="${num(op.y + ry + op.dy)}" rx="${num((rx / Math.max(rx, ry)) * reach)}" ry="${num((ry / Math.max(rx, ry)) * reach)}" fill="url(#s${i})"/>`);
    } else if (op.op === "badge") {
      const name = badgeName(op.source, op.badge);
      if (hasPicture(name)) body.push(`<image href="${PICTURE_HOST}${name}" x="${num(op.x)}" y="${num(op.y)}" width="${num(op.size)}" height="${num(op.size)}"${op.dimmed === true ? ` opacity="${op.alpha ?? DIMMED_ALPHA}"` : ""}/>`);
    } else if (op.op === "line") {
      const paint = paintOf(op.color);
      body.push(`<line x1="${num(op.x1)}" y1="${num(op.y1)}" x2="${num(op.x2)}" y2="${num(op.y2)}" stroke="${paint.fill}" stroke-opacity="${num(paint.opacity)}" stroke-width="${num(op.width)}"/>`);
    } else {
      body.push(textOf(op, measure(op.text, op.role, op.size, op.letterSpacing)));
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}"><defs>${defs.join("")}</defs>${body.join("")}</svg>`;
}

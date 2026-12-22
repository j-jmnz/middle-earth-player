// The icons drawn for the app, where no source has a mark: the Nightmare eye and the sidebar's six (docs/design-system.md,
// Icons). Each is an SVG path drawn y down on a 512 grid with nonzero fill (an outline turns clockwise, a hole the other way) in
// moves, lines and curves only, since icons.ts flips it into a font glyph's y up and an arc would not survive that.

// A circle as four curves, `hole` to cut it out of the shape around it.
function circle(cx: number, cy: number, r: number, hole = false): string {
  const k = Math.round(r * 0.5523);
  const side = hole ? -r : r;
  const bend = hole ? -k : k;
  return (
    `M${cx + r} ${cy}C${cx + r} ${cy + bend} ${cx + k * Math.sign(side)} ${cy + side} ${cx} ${cy + side}` +
    `C${cx - k * Math.sign(side)} ${cy + side} ${cx - r} ${cy + bend} ${cx - r} ${cy}` +
    `C${cx - r} ${cy - bend} ${cx - k * Math.sign(side)} ${cy - side} ${cx} ${cy - side}` +
    `C${cx + k * Math.sign(side)} ${cy - side} ${cx + r} ${cy - bend} ${cx + r} ${cy}Z`
  );
}

// Shoulders under a head: flat at the foot, round above.
function shoulders(cx: number, top: number, half: number, foot: number): string {
  const rise = Math.round(half * 0.55);
  return `M${cx - half} ${foot}C${cx - half} ${top + rise} ${cx - rise} ${top} ${cx} ${top}C${cx + rise} ${top} ${cx + half} ${top + rise} ${cx + half} ${foot}Z`;
}

export const DRAWN_ICONS: readonly { name: string; d: string; source: string }[] = [
  {
    // The Eye of Sauron that marks Nightmare (user request, 2026-10-30), after the mark FFG prints on every Nightmare card: an
    // almond eye, the iris cut out of it, a slit pupil, a crown of flame.
    name: "nightmare",
    source: "drawn for the app (scripts/data/icons-drawn.ts), after the Nightmare mark FFG prints",
    d:
      "M40 300C140 170 372 170 472 300C372 430 140 430 40 300Z" +
      "M336 300C336 256 300 220 256 220C212 220 176 256 176 300C176 344 212 380 256 380C300 380 336 344 336 300Z" +
      "M256 232C274 264 274 336 256 368C238 336 238 264 256 232Z" +
      "M128 240L104 118L168 196L184 66L230 184L256 14L282 184L328 66L344 196L408 118L384 240C330 205 182 205 128 240Z",
  },
  // Online tables: two players side by side.
  { name: "players", source: "drawn for the app (scripts/data/icons-drawn.ts)", d: circle(150, 176, 80) + shoulders(150, 274, 132, 440) + circle(362, 176, 80) + shoulders(362, 274, 132, 440) },
  // Collection: the game's boxes, a lid over a box with a slot to lift it by.
  {
    name: "box",
    source: "drawn for the app (scripts/data/icons-drawn.ts)",
    d: "M40 76H472V188H40Z" + "M72 220H440V444H72Z" + "M192 260V316H320V260Z",
  },
  // News: a horn, its call beside the bell.
  {
    name: "news",
    source: "drawn for the app (scripts/data/icons-drawn.ts)",
    d: "M40 176H140L340 64V416L140 304H40Z" + "M100 332H176L212 456H136Z" + "M384 152C444 184 444 296 384 328Z",
  },
  // History: a clock.
  {
    name: "clock",
    source: "drawn for the app (scripts/data/icons-drawn.ts)",
    d: circle(256, 256, 232) + circle(256, 256, 174, true) + "M228 120H284V240L374 300L343 346L228 270Z",
  },
  // Feats: a cup with two handles on a foot.
  {
    name: "trophy",
    source: "drawn for the app (scripts/data/icons-drawn.ts)",
    d:
      "M128 48H384V176C384 260 330 316 284 328V400H368V464H144V400H228V328C182 316 128 260 128 176Z" +
      "M140 92H40C40 196 90 256 176 260L160 212C120 204 96 180 90 140H140Z" +
      "M372 92V140H422C416 180 392 204 352 212L336 260C422 256 472 196 472 92Z",
  },
  // Profile: one player.
  { name: "person", source: "drawn for the app (scripts/data/icons-drawn.ts)", d: circle(256, 148, 108) + shoulders(256, 280, 200, 464) },
];

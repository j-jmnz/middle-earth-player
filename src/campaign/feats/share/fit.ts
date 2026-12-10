// Fitting text to a width, written once for both looks (leaf of src/campaign/feats/share). `Width` measures one line in the role and size
// the caller fixed.

export type Width = (text: string) => number;

const ELLIPSIS = "…";

/** The text cut so that it and an ellipsis fit in `maxWidth`; the text itself when it fits. The cut falls between words; a first word wider than the line is cut inside the word. */
export function ellipsize(text: string, maxWidth: number, w: Width): string {
  if (w(text) <= maxWidth) return text;
  let s = text.trimEnd();
  while (s.length > 0 && w(s + ELLIPSIS) > maxWidth) {
    const space = s.lastIndexOf(" ");
    s = (space > 0 ? s.slice(0, space) : s.slice(0, -1)).trimEnd();
  }
  return s + ELLIPSIS;
}

// A word wider than the line, cut into pieces that each fit (at least one character a piece).
function breakWord(word: string, maxWidth: number, w: Width): string[] {
  const pieces: string[] = [];
  let rest = word;
  while (rest.length > 1 && w(rest) > maxWidth) {
    let k = 1;
    while (k < rest.length && w(rest.slice(0, k + 1)) <= maxWidth) k += 1;
    pieces.push(rest.slice(0, k));
    rest = rest.slice(k);
  }
  pieces.push(rest);
  return pieces;
}

/** Greedy word wrap. A word wider than the line is broken. */
export function wrap(text: string, maxWidth: number, w: Width): string[] {
  const lines: string[] = [];
  let cur = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${word}` : word;
    if (w(next) <= maxWidth) {
      cur = next;
      continue;
    }
    if (cur) lines.push(cur);
    const pieces = breakWord(word, maxWidth, w);
    cur = pieces[pieces.length - 1] ?? "";
    lines.push(...pieces.slice(0, -1));
  }
  if (cur) lines.push(cur);
  return lines;
}

/** At most `maxLines` lines: the rest is joined into the last line and cut with an ellipsis. */
export function clampLines(lines: string[], maxLines: number, maxWidth: number, w: Width): string[] {
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines - 1);
  return [...kept, ellipsize(lines.slice(maxLines - 1).join(" "), maxWidth, w)];
}

/** The text wrapped to `maxLines` lines. */
export function block(text: string, maxWidth: number, maxLines: number, w: Width): string[] {
  return clampLines(wrap(text, maxWidth, w), maxLines, maxWidth, w);
}

/**
 * The text wrapped to the narrowest width that still gives the lines the full width gives, so the lines are of near one length and no line holds one word alone
 * (a centred top line of a card). Text that fits one line, or that is cut at `maxLines`, is the plain `block`.
 */
export function balancedBlock(text: string, maxWidth: number, maxLines: number, w: Width): string[] {
  const plain = wrap(text, maxWidth, w);
  if (plain.length < 2 || plain.length > maxLines) return block(text, maxWidth, maxLines, w);
  let low = 0;
  let high = maxWidth;
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (wrap(text, mid, w).length <= plain.length) high = mid;
    else low = mid;
  }
  return wrap(text, high, w);
}

/** A name on one line at the largest size from `size` down to `floor` (steps of `step`) that fits; at the floor it wraps, and past `maxLines` it is cut. */
export function fitName(
  name: string,
  maxWidth: number,
  o: { size: number; floor: number; step: number; maxLines: number },
  widthAt: (size: number) => Width,
): { size: number; lines: string[] } {
  for (let size = o.size; size > o.floor; size -= o.step) {
    if (widthAt(size)(name) <= maxWidth) return { size, lines: [name] };
  }
  const w = widthAt(o.floor);
  return { size: o.floor, lines: block(name, maxWidth, o.maxLines, w) };
}

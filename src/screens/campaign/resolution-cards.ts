// The cards the Resolution screen opens in the card preview (issue #358; docs/design-system.md, Resolution and standalone outcome): a
// choice tile's card, with the hero a boon goes on after it in the preview's strip, and the card names in the settled sentence, each
// a segment that opens its card (log-facts.ts), as the path's pool and the campaign log draw them.
import type { ResolutionTile, ResolutionView } from "../../campaign/resolution-view";
import type { CardSide } from "../pool/list-preview";
import type { Line } from "./log-facts";

/** The sides a choice tile opens: its card, then the hero it goes on; none for a tile with no card (a campaign log line). */
export function tileSides(tile: ResolutionTile): readonly CardSide[] | null {
  if (!tile.code) return null;
  return tile.heroCode ? [{ code: tile.code, side: "A" }, { code: tile.heroCode, side: "A" }] : [{ code: tile.code, side: "A" }];
}

/** Every card the settled sentence names (settledSentence, resolution-view.ts), each code once. */
export function settledCodes(view: Extract<ResolutionView, { kind: "settled" }>): readonly string[] {
  const codes = [
    ...view.earned.flatMap((card) => (card.hero ? [card.code, card.hero] : [card.code])),
    ...(view.used ?? []),
    ...view.fallen,
    ...view.captives,
    ...(view.prisoner ? [view.prisoner] : []),
    ...(view.treasures ?? []),
    ...(view.poolAdded ?? []),
    ...(view.poolRemoved ?? []),
    ...(view.carried ?? []).map((card) => card.code),
  ];
  return [...new Set(codes)];
}

const LETTER = /\p{L}/u;

/**
 * The sentence as one line whose card names open their card: each name the codes give is a segment with its code wherever it stands as
 * a whole word, the longest name first, so "Mendor's Support" is not read as "Mendor". The rest of the sentence is plain text.
 */
export function linkedSentence(sentence: string, codes: readonly string[], nameOf: (code: string) => string): Line {
  const names = codes
    .map((code) => ({ code, name: nameOf(code) }))
    .filter((entry) => entry.name.length > 0 && entry.name !== entry.code)
    .sort((a, b) => b.name.length - a.name.length);
  const line: { text: string; code?: string }[] = [];
  let plain = "";
  let at = 0;
  while (at < sentence.length) {
    const before = at > 0 ? sentence.charAt(at - 1) : "";
    const found = LETTER.test(before) ? undefined : names.find((entry) => sentence.startsWith(entry.name, at) && !LETTER.test(sentence.charAt(at + entry.name.length)));
    if (!found) {
      plain += sentence.charAt(at);
      at += 1;
      continue;
    }
    if (plain) line.push({ text: plain });
    plain = "";
    line.push({ text: found.name, code: found.code });
    at += found.name.length;
  }
  if (plain) line.push({ text: plain });
  return line;
}

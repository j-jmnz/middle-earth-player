// One card as the reading aid prints it: the card, each printed ledger line, and the records that name the line rendered in English beneath it.
// A line no record names, and a record that names no line of the card, are shown as such; a line owned by the card's keywords or by the scenario's piles says so. The text is a reading aid, not a gate.
import type { Effect } from "../../../../src/catalog/boundary.ts";
import type { Card } from "../../../../src/catalog/card-facts.ts";
import { parseKeywordTokens, stripKeywords } from "../../normalize/keywords.ts";
import type { Segment } from "../generate.ts";
import { newCtx, type Obj, type Tally } from "./kit.ts";
import { checkLines } from "./checks.ts";
import { renderRecord } from "./record.ts";

// The keyword sentences that end a line after its ability ("X is 2 per player. Indestructible."), joined; null when the line ends in none or is all keywords.
function trailingKeywords(line: string): string | null {
  const sentences = stripKeywords(line).split(/(?<=\.)\s+/);
  const isKeyword = (sentence: string): boolean => {
    const parsed = parseKeywordTokens([sentence]);
    return parsed.unknown.length === 0 && Object.keys(parsed.keywords).length > 0;
  };
  let at = sentences.length;
  while (at > 1 && isKeyword(sentences[at - 1] ?? "")) at -= 1;
  return at < sentences.length ? sentences.slice(at).join(" ") : null;
}

export type CardRender = { text: string; tally: Tally };

// `rawLines`: every printed ledger line of the card in order (the ones generate.ts drops as keyword-only included). `pile`: where the scenario deals the card (encounter, quest, staging...), which places it with no record. `perPlayer`: the pile places that many copies for each player (the other copies stay in the encounter deck). `copies`: how many copies the staging pile places, when it is not one.
export type CardExtras = { rawLines?: readonly { lineId: string; line: string }[]; pile?: string; perPlayer?: number; copies?: string; finalStage?: boolean; checks?: boolean; nameOf?: (code: string) => string | undefined };

// `checks`: print under each line the checks that apply to it (checks.ts), which the reading judge answers.
// `inert`: the ledger line ids marked inert (a reminder or keyword the engine applies by rule), which need no record.
export function renderCard(card: Card, segments: readonly Segment[], effects: readonly Effect[], inert: ReadonlySet<string>, extras: CardExtras = {}): CardRender {
  const own = effects.filter((effect) => effect.cardCode === card.code);
  const rows = extras.rawLines ?? segments.map((segment) => ({ lineId: segment.lineId, line: segment.line }));
  const ctx = newCtx({ effects: effects as unknown as readonly Obj[], cardCode: card.code, cardName: card.name, cardType: card.type, ...((card.type === "objective" || card.type === "treasure") && card.health != null ? { allyLike: true } : {}), lineTexts: new Map(rows.map((row) => [row.lineId, row.line])), ...(extras.nameOf ? { nameOf: extras.nameOf } : {}), ...(extras.finalStage ? { finalStage: true } : {}) });
  const known = new Set([...segments.map((segment) => segment.lineId), ...rows.map((row) => row.lineId)]);
  const bySegment = new Map(segments.map((segment) => [segment.lineId, segment]));
  const out: string[] = [`## ${card.code} ${card.name}`];
  if (extras.pile) {
    const each = extras.perPlayer != null ? `, ${extras.perPlayer} cop${extras.perPlayer === 1 ? "y" : "ies"} for each player, the other copies stay in the encounter deck` : extras.copies ? `, ${extras.copies}` : "";
    out.push(`(the scenario deals it into the ${extras.pile} pile${each}; the piles place it, no record does)`);
  }
  for (const row of rows) {
    const segment = bySegment.get(row.lineId);
    out.push("", `${row.lineId}${segment ? ` (${segment.side})` : ""}: ${row.line}`);
    if (!segment) {
      // A record may name a keyword line to say how the engine reads it (Frostbite X: its Forced effect at the beginning of the round).
      const named = own.filter((effect) => effect.lines.includes(row.lineId));
      if (named.length === 0) out.push("  (keyword line: the card's keywords own it, read by the engine from the card; no record)");
      else out.push("  (keyword line: the card's keywords own it; the records below say how the engine reads it)");
      for (const effect of named) out.push(...renderRecord(effect as unknown as Obj, ctx).map((line) => `  ${line}`));
      continue;
    }
    const trailing = trailingKeywords(segment.line);
    if (trailing) out.push(`  (the keyword ${trailing} at the end of the line is owned by the card's keywords)`);
    if (stripKeywords(segment.line) !== segment.line) out.push(`  (the keyword part is owned by the card's keywords; the records cover: ${stripKeywords(segment.line)})`);
    // Restricted in the middle of a line is a keyword too ("... attach her to a hero you control. Restricted. ...", 307071:A:1), which neither note above reaches.
    else if (card.keywords?.restricted && stripKeywords(segment.line) === segment.line && /(?<=\. )Restricted\.(?= )/.test(segment.line)) out.push("  (the keyword Restricted in the line is owned by the card's keywords)");
    const owners = own.filter((effect) => effect.lines.includes(row.lineId));
    if (owners.length === 0) out.push(inert.has(row.lineId) ? "  (inert: the engine applies it by rule, no record)" : "  NO RECORD NAMES THIS LINE");
    for (const effect of owners) {
      const shared = effect.lines.length > 1 ? ` (record also names ${effect.lines.filter((id) => id !== row.lineId).join(", ")})` : "";
      out.push(...renderRecord(effect as unknown as Obj, ctx).map((line, at) => `  ${line}${at === 0 ? shared : ""}`));
    }
    if (extras.checks) out.push(...checkLines(row.line, owners));
  }
  const stray = own.filter((effect) => !effect.lines.some((id) => known.has(id)));
  for (const effect of stray) out.push("", `RECORD NAMING NO LINE OF THIS CARD (${effect.lines.join(", ")})`, ...renderRecord(effect as unknown as Obj, ctx).map((line) => `  ${line}`));
  return { text: out.join("\n"), tally: ctx.tally };
}

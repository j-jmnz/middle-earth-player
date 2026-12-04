// Rules: ltp.commit-characters, rr.cannot (data/rules/entries.json); ledger line 04118:B:2.
// The commit sheet under a table that lets a player commit no more allies than heroes (Out of the Depths): a tap that would break it is refused with the engine's words, the ally rows
// are listed as refused while no hero picked has room, the note counts what is picked, and unpicking a hero names the allies it puts back. The reducer's own refusal stays the last word.
// The commit picked on the table is also kept aside while a sheet is opened over the window (keptAside and the helpers by it).
import { commitCounts, commitLimitReason } from "../../rules/families/play/commit-limit.ts";
import { characterLimit } from "../../rules/families/nightmare/hobbit.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import type { ReduceContext } from "../../rules/engine/reduce.ts";
import type { Sheet, SheetNames, SheetOption, Unavailable } from "./sheet-types.ts";
import type { Choice, TapContext, TapResult } from "./table-choice.ts";

/** The set a tap on a character leaves picked, the allies it put back, or why the tap is refused. */
export type CommitToggle = { ids: readonly string[]; dropped: readonly string[] } | { refused: string };

/**
 * A tap on a character of a commit: the set offered stays one the reducer accepts. A tap that would break the limit is refused with its reason, and unpicking a hero also drops the last allies picked
 * that it leaves over.
 */
export function toggleCommit(ids: readonly string[], id: string, table: TapContext): CommitToggle {
  const reason = (set: readonly string[]) => commitLimitReason(table.game, table.game.activeSeat, set, table.ctx.cards);
  if (!ids.includes(id)) {
    const added = [...ids, id];
    const refused = reason(added);
    return refused != null ? { refused } : { ids: added, dropped: [] };
  }
  const kept = ids.filter((item) => item !== id);
  if (reason(kept) == null) return { ids: kept, dropped: [] };
  // Drop the allies picked last until the rest is legal (only allies can break the limit).
  const trimmed = [...kept];
  const dropped: string[] = [];
  while (trimmed.length > 0 && reason(trimmed) != null) {
    const last = trimmed.findLastIndex((item) => table.game.cards[item]?.zone !== "heroes");
    if (last < 0) break;
    dropped.push(...trimmed.splice(last, 1));
  }
  return { ids: trimmed, dropped };
}

/** A tap on a character of a commit as the table answers it: the choice (with what it put back, said on the dock) or the refusal. */
export function commitTap(choice: Choice, id: string, table: TapContext): TapResult {
  const toggled = toggleCommit(choice.ids, id, table);
  if ("refused" in toggled) return { kind: "refused", reason: toggled.refused };
  const back = toggled.dropped.map((item) => table.names.card(item));
  const said = back.length > 0 ? `${back.join(" and ")} ${back.length === 1 ? "goes" : "go"} back: a player cannot commit more allies than the heroes he commits.` : null;
  return { kind: "choice", choice: { ...choice, ids: toggled.ids }, ...(said ? { said } : {}) };
}

/** The rows of a commit the sheet offers: a commit sheet's own (List), or the commit window's. */
export function commitOptions(sheet: Sheet): readonly SheetOption[] {
  if (sheet.kind === "window") return sheet.commit?.options ?? [];
  return sheet.kind === "multi" && sheet.build.kind === "Commit" ? sheet.options : [];
}

// The ids of a commit the sheet still offers.
function offeredIds(sheet: Sheet, ids: readonly string[]): readonly string[] {
  const offered = new Set(commitOptions(sheet).map((item) => item.id));
  return ids.filter((id) => offered.has(id));
}

// The characters picked on the table for the quest commit stay the player's until the commit is sent: a sheet opened over
// the window (Actions, a hand card, a card ability, List) keeps them aside, and Cancel or a send it makes gives them back
// (issue #410). Only the commit window's picks are kept: any other sheet's pick ends with the sheet opened over it.

/** A held commit keeps only the characters the window still offers: an Action sent meanwhile may have exhausted one. */
export function stillOffered(sheet: Sheet, held: Choice): Choice {
  if (sheet.kind !== "window" || held.ids.length === 0) return held;
  const ids = offeredIds(sheet, held.ids);
  return ids.length === held.ids.length ? held : { ...held, ids };
}

/** The pick a sheet opened over `base` keeps aside: the commit window's picks, or null for any other sheet. */
export function keptAside(base: Sheet, held: Choice | null): Choice | null {
  return base.kind === "window" && base.commit != null && held?.key === base.key && held.ids.length > 0 ? held : null;
}

/** The choice a sheet opened over the commit window starts with: the commit list (List) starts from the picks kept aside; any other sheet starts fresh. */
export function openedChoice(next: Sheet, kept: Choice | null): Choice | null {
  if (!kept || next.kind !== "multi" || next.build.kind !== "Commit") return null;
  const ids = offeredIds(next, kept.ids);
  return ids.length > 0 ? { key: next.key, ids, shares: [] } : null;
}

/**
 * The commit a character dropped on the quest joins: with no sheet open, the window's picks; with the commit list open, the
 * list's picks; with another sheet open, the picks it kept aside.
 */
export function dropOnto(base: Sheet, open: { sheet: Sheet; kept: Choice | null } | null, held: Choice | null): Choice | null {
  if (!open) return held;
  const listing = open.sheet.kind === "multi" && open.sheet.build.kind === "Commit" && held?.key === open.sheet.key;
  return listing ? { key: base.key, ids: held.ids, shares: [] } : open.kept;
}

const counted = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

/**
 * What the limit adds to a commit: the note's sentence with the count picked, and the ally rows that cannot be picked now (no hero picked has room), each with the engine's reason. Nothing while
 * the table holds no limit.
 */
export function commitLimitWords(game: ScenarioState, ctx: ReduceContext, sheet: Sheet, ids: readonly string[], names: SheetNames): { note: string; refused: readonly Unavailable[] } | null {
  const options = commitOptions(sheet);
  const counts = options.length > 0 ? commitCounts(game, game.activeSeat, ids, ctx.cards) : null;
  // Narrow Ledge (905602:A:1): no more than this many characters, whatever they are.
  const limit = options.length > 0 ? characterLimit(game) : null;
  if (!counts && !limit) return null;
  const refused: Unavailable[] = [];
  for (const item of options) {
    if (ids.includes(item.id)) continue;
    const reason = commitLimitReason(game, game.activeSeat, [...ids, item.id], ctx.cards);
    if (reason != null) refused.push({ id: item.id, label: item.label, code: item.code, reason });
  }
  const allies = counts ? `${names.card(counts.source)}: no more allies than heroes (${counted(counts.heroes, "hero", "heroes")}, ${counted(counts.allies, "ally", "allies")} picked).` : "";
  const characters = limit ? `${names.card(limit.source)}: no more than ${counted(limit.amount, "character", "characters")} for each player (${ids.length} picked).` : "";
  return { note: [allies, characters].filter((part) => part !== "").join(" "), refused };
}

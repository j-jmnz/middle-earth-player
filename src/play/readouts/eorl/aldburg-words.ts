// Rules: rr.objective-cards, rr.damage, rr.quest-advancement (data/rules/entries.json); ledger lines 301035:B:3, 301036:B:1, 301037:B:1, 301037:B:3, 301021:A:1, 301029:A:1, 301029:A:2, 301030:A:1, 301018:B:1 (docs/scenarios/oaths-of-the-rohirrim/the-aldburg-plot.md, Table).
// The words of the pieces The Aldburg Plot holds on the table (aldburg.ts beside it): the Clues dial and what each stage does with the count, Ossian's damage cap, the ally Misty Street holds, the progress Well-lit Hall allows, and the Clue cards themselves. Pure.
const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

/** What the Clues dial's ring counts toward: the eight Clue objectives that exist. */
export const cluesLimitWords = (total: number): string => `${total} Clue objectives in all`;

/** The panel lines of the Clues dial: the count, then what the stage does with it (`points` is the quest points of stage 3B now, null before it). */
export function cluesLines(count: number, loose: number, stage: string, name: string, points: number | null): readonly string[] {
  const held = `${plural(count, "Clue objective", "Clue objectives")} attached to ${count === 1 ? "a hero" : "heroes"}`;
  const stageLine =
    stage === "301035"
      ? `${name} advances to the next stage as soon as the players control 1 or more`
      : stage === "301036"
        ? count >= 4
          ? `${name}: at the end of the round the players may advance, with 4 or more Clue objectives`
          : `${name}: at the end of the round the players may advance with 4 or more Clue objectives (${4 - count} more needed)`
        : `${name} has 5 fewer quest points for each${points != null ? `, ${points} now` : ""}. It can be defeated only at the end of the round`;
  return [held, stageLine, ...(loose > 0 ? [`${plural(loose, "Clue", "Clues")} in the staging area ${loose === 1 ? "counts" : "count"} for nothing until a hero holds ${loose === 1 ? "it" : "them"}`] : [])];
}

/** Ossian's cap (301021:A:1): the damage he took this round against the Clue objectives the players control. */
export const ossianLimitWords = (cap: number): string => `No more than ${cap} damage each round: 1 for each Clue objective`;
export const ossianWords = (taken: number, cap: number): string => `Ossian took ${taken} of ${cap} damage this round (1 for each Clue objective the players control).${taken >= cap ? " He takes no more until the round ends." : ""}`;
export const ossianNoneWords = "Ossian takes no damage while the players control no Clue objective.";
export const ossianPreview = (taken: number, cap: number): string => `Takes at most ${cap} damage each round, 1 for each Clue objective the players control (${Math.max(0, cap - taken)} more this round). Immune to player card effects.`;

/** The pill of Misty Street (301029:A:1): the ally lying facedown under it, with its owner. */
export const heldPill = (name: string, owner: string): { text: string; loses: boolean; speech: string; count: number } => ({ text: "1 held", loses: false, count: 1, speech: `1 ally held facedown underneath: ${name}, ${owner} ally` });

/** The preview of the ally under Misty Street (301029:A:2): where it lies, whose it is, and when it returns. */
export const heldAllyWords = (host: string, owner: string): string => `Held facedown under ${host}, out of play, ${owner} ally. When ${host} leaves play it returns to its owner's control, faceup and ready.`;

/** The preview of Misty Street itself (301029:A:2): the ally it holds, whose it is, and that it returns when the location leaves play. */
export const hostHoldsWords = (host: string, ally: string, owner: string): string => `Holds ${ally}, ${owner} ally, facedown. It returns to its owner's control, faceup and ready, when ${host} leaves play.`;

/** The line of the quest result while Well-lit Hall is in the staging area (301030:A:1): the progress a successful quest can place. */
export const hallCapWords = (cap: number, margin: number): string => `Well-lit Hall allows ${cap} of the ${margin} progress on the quest card`;

/** The preview of a Clue card (301018:B:1 and its seven twins): attached to a hero it counts, loose in the staging area it counts for nothing. */
export const clueAttachedWords = (hero: string, owner: string): string => `A Clue objective attached to ${hero}, ${owner} hero. It counts toward the Clue objectives the players control.`;
export const clueLooseWords = "A Clue objective in the staging area: it counts for nothing. It attaches to the hero with the fewest Clue objectives; the first player chooses among heroes tied.";

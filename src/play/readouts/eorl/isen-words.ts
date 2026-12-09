// Rules: rr.objective-cards, rr.cannot, rr.replacement-effects, rr.damage, rr.destroy, rr.quest-advancement (data/rules/entries.json); ledger lines 306192:A:2, 306192:A:3, 306193:A:1, 306193:A:2, 306193:B:1, 306193:B:2, 306194:A:1, 306194:A:2, 306195:A:2, 306207:B:1, 306208:B:1, 306208:B:2, 306208:B:3 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Table).
// The words of the pieces Blood in the Isen holds on the table (isen.ts beside it): the Fords dial for each side of the objective, Ealdwulf's tokens, Grimrede's tax, engagement and the quest points left before he is destroyed, and the threat cut each player has left. Pure.
const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;
const tokens = (count: number): string => plural(count, "resource token", "resource tokens");

/** The side of the Fords objective that is up, by its printed name. */
export const sideName = (back: boolean): string => (back ? "Hasty Pursuit" : "Narrow Crossing");

/** The dial's caption for each side (a few letters: the top bar draws it under the disc). */
export const sideCaption = (back: boolean): string => (back ? "Hasty" : "Narrow");

/** What the ring counts toward: the cap of side A, from West Bank or from stage 2B. */
export const capLimitWords = (cap: number): string => `At most ${cap} resource tokens`;

/** The line that says the side, the tokens and the cap. `cap` is 0 for none; `bank`: West Bank is in play. */
export function fordsLead(back: boolean, held: number, cap: number, bank: boolean, stage2: boolean): string {
  if (back) return `${sideName(true)} is up with ${tokens(held)}. It holds no cap.`;
  if (cap === 0) return `${sideName(false)} is up with ${tokens(held)}. Nothing caps it now.`;
  return `${sideName(false)} is up with ${tokens(held)}, at most ${cap}${bank && !stage2 ? " while West Bank is in play" : stage2 ? " in stage 2B" : ""}.`;
}

/** What the end of the planning phase does to the objective, for the side up; `placed` is the number the first player places. */
export function fordsRule(back: boolean, ealdwulf: boolean): string {
  return back
    ? `At the end of the planning phase the first player removes 1 token${ealdwulf ? ", and it goes to Ealdwulf" : ""}. Then each player raises their threat by their printed cost in play above the tokens left.`
    : "At the end of the planning phase the first player places 3 tokens. Then each player raises their threat by their printed cost in play above the tokens.";
}

/** Grimrede's tax while he is in play (306194:A:2). */
export const TAX_WORDS = "Grimrede's tax: each placement is 1 token short unless every player deals 1 damage to an undamaged character they control. The first player decides.";

/** The warning of a dial at its cap: the tokens placed now are lost. */
export const capWarn = (cap: number): string => `The cap of ${cap} is reached. Tokens placed now are lost.`;

/** The warning of a Hasty Pursuit with no token left. */
export const emptyWarn = "No tokens are left. Each player raises their threat by their whole printed cost in play.";

/** The line of one seat in the check: what its cards in play cost against the tokens, and the threat it would raise by. */
export function checkLine(cost: number, held: number, threat: number, out: number): string {
  const raise = Math.max(0, cost - held);
  const lead = `Cards in play cost ${cost}, ${plural(held, "token", "tokens")}`;
  if (raise === 0) return `${lead}: no threat raised`;
  return threat + raise >= out ? `${lead}: threat ${threat} to ${out}: eliminated` : `${lead}: threat +${raise} (${threat} to ${threat + raise})`;
}

/** The heading of one seat's list in the check: "Player 1" in a game of several, else the end of planning it is about. */
export const checkHeading = (seatCount: number, seat: number): string => (seatCount > 1 ? `Player ${seat + 1}` : "End of planning");

/** Ealdwulf's panel, led by what the disc cannot say: his tokens, hit points and damage (306192:A:2). */
export function ealdwulfLines(held: number, hitPoints: number, damage: number, hastyUp: boolean): readonly string[] {
  const lead = `${plural(held, "token", "tokens")} \u00b7 ${hitPoints} hit points \u00b7 ${damage} damage.`;
  const own = `He has 8 hit points and 2 more for each token.${damage > 0 ? ` ${Math.max(0, hitPoints - damage)} more damage destroys him.` : ""}`;
  return [lead, "The disc counts his tokens and the ring fills with his damage.", own, hastyUp ? "While Hasty Pursuit is up, each token removed from it goes to him." : "A token that leaves him leaves his hit points with it; his damage stays."];
}

/** What the ring of Ealdwulf's dial counts toward: the disc is his tokens, the ring his damage against his hit points. */
export const ealdwulfLimitWords = (hitPoints: number): string => `the ring is his damage against his ${hitPoints} hit points (8, and 2 more for each token)`;

/** The quest points left before Grimrede is destroyed, said for stage 2B (306208:B:3). */
export function grimredeLines(left: number, points: number, damage: number, hitPoints: number, engaged: string | null, taxed: boolean, seatCount: number): readonly string[] {
  const reach = `${plural(left, "quest point", "quest points")} left of ${points}. Grimrede is destroyed when the last one is placed, and the stage then advances.`;
  const hurt = `Damage on Grimrede ${damage} of ${hitPoints}. He cannot be destroyed before that.`;
  const where = engaged == null ? "He is in the staging area." : seatCount > 1 ? `He is engaged with ${engaged}, the first player, and returns there at once if he moves.` : "He is engaged with you, and returns there at once if he moves.";
  return [reach, hurt, where, ...(taxed ? [TAX_WORDS] : []), CUT_RULE];
}

/** Grimrede before stage 2B (and after it, in stage 3B he is gone): the tax, and what the stage says of his engagement and damage. */
export function grimredeEarlyLines(stage1: boolean): readonly string[] {
  return [TAX_WORDS, stage1 ? "No player may choose to engage him and he takes no damage while stage 1B is up." : "He is in the staging area.", CUT_RULE];
}

/** The disc of Grimrede's dial: the quest points left, or his tax. */
export const grimredeWord = (left: number): string => `${left} left`;

/** The limit words of the ring: the quest points of stage 2B. */
export const grimredeLimitWords = (points: number): string => `${points} quest points on stage 2B`;

/** What the seat mark under each threat dial counts, said on Grimrede's panel (306194:A:1). */
export const CUT_RULE = "While he is in play, no player can lower their threat by more than 1 each round. The mark under each threat dial counts what is left.";

/** The seat mark of Grimrede's threat cut (306194:A:1): what is left of the 1 threat a player may lower this round. */
export const cutNote = (left: number): string => `Grimrede: your threat can be lowered by at most 1 each round. ${left > 0 ? "1 left this round." : "None left this round."}`;
export const cutLabel = (left: number): string => (left > 0 ? "Cut 1 left" : "Cut used");

/** The caption of the mark: the seat and the cut ("P1 \u00b7 Cut"), so the dial keeps its seat while Grimrede is in play; solo, the cut alone. */
export const cutShort = (seat: number | null, left: number): string => `${seat == null ? "" : `P${seat + 1} \u00b7 `}${left > 0 ? "Cut" : "Used"}`;

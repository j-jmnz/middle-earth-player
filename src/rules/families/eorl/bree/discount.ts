// Rules: rr.cost, rr.attachment-cards, rr.initiating-abilities-playing-cards (data/rules/entries.json); ledger line 303072:A:1.
// Nob's constant (docs/brief.md, The Gap of Rohan player card readings): "Reduce the cost of the first Item attachment you play on another Bree or Hobbit character each round by 1". "The first ... you play on another Bree or Hobbit character" is one
// noun phrase: an attachment played on any other card, or on Nob himself, is not "the first" and does not use the reduction up. Each play is remembered with the character it went on (`played.host`, noted in costs/play.ts afterPlay while a record reads
// this verb), so an attachment that was discarded since still counts.
import type { Instruction } from "../../../../catalog/boundary.ts";
import { constantInstructions, verbCodes } from "../../../interpret/constant-records.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { matchesPick } from "../../../interpret/pick.ts";
import type { ScenarioState } from "../../../core/state.ts";

type Reduction = Extract<Instruction, { verb: "ReduceFirstOnOtherHost" }>;

/** How much less the card costs when it is played on `hostId`: the amounts of the seat's Nob-like constants whose card and host match, unless this round's first such play is already spent. 0 in a game with no such record. */
export function firstOnOtherDiscount(state: ScenarioState, cardId: string, seat: number, ctx: ReduceContext, hostId: string | null | undefined): number {
  if (hostId == null || verbCodes(ctx, "ReduceFirstOnOtherHost", "constant").size === 0) return 0;
  let total = 0;
  for (const { source, instruction } of constantInstructions(state, ctx)) {
    if (instruction.verb !== "ReduceFirstOnOtherHost" || (source.controller ?? state.firstPlayer) !== seat) continue;
    if (!goesOn(state, cardId, hostId, instruction, source.id, seat, ctx)) continue;
    const spent = (state.played ?? []).some((entry) => entry.round === state.round && entry.seat === seat && entry.id !== cardId && entry.host != null && goesOn(state, entry.id, entry.host, instruction, source.id, seat, ctx));
    if (!spent) total += instruction.amount;
  }
  return total;
}

// The card is one the reduction names and the host is another character than the source that it names.
function goesOn(state: ScenarioState, cardId: string, hostId: string, rule: Reduction, sourceId: string, seat: number, ctx: ReduceContext): boolean {
  const at = { seat, sourceId, counting: true };
  return hostId !== sourceId && matchesPick(state, cardId, rule.pick, at, ctx) && matchesPick(state, hostId, rule.host, at, ctx);
}

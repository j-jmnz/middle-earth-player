// Rules: rr.attachment-cards, rr.play-and-put-into-play, rr.limits (data/rules/entries.json), alep.faq-505062; ledger line 505062:B:2.
// "Response: When you play or put into play an attachment, exhaust either Galadriel or The Gifts of Galadriel to attach it to a character that would be ineligible due to its Traits or resource icons." A constant `AttachBeyondTraits` on the contract (src/catalog/families/fellsummer.ts) widens the hosts
// offered to its controller (`giftedHosts`, called by attachmentHostIds) while a payer is ready and the Forced record that pays has uses left; that record hears the "attached" event and runs when the host is one of the added ones (`giftedAttach`). A character already eligible is not a gift (alep.faq-505062, "would be ineligible").
import type { PickSpec } from "../../../catalog/boundary.ts";
import { gameReads } from "../../core/game-reads.ts";
import { printedOf, scenarioOwned } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { updateCard } from "../../core/state.ts";
import { constantInstructions } from "../../interpret/constant-records.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { pickCandidates } from "../../interpret/pick.ts";
import { attachmentHostIds, relaxedHostIds } from "../../player/attach.ts";
import { limitSpent } from "../../player/usage.ts";
import { effectById } from "../../windows/listen.ts";

const READS = '"AttachBeyondTraits"';

// A pick without what it asks of Traits and printed resource icons: a host that fails only on those passes it.
export function withoutTraitsAndIcons(filter: PickSpec): PickSpec {
  const { trait: _trait, traits: _traits, notTraits: _notTraits, printedTrait: _printedTrait, sphere: _sphere, spheres: _spheres, printedIcon: _printedIcon, exceptSphere: _exceptSphere, heroSphere: _heroSphere, nonNeutral: _nonNeutral, ...rest } = filter;
  return rest;
}

// The contracts of the seat that can pay now: a payer is ready and the paying record has a use left this round.
function offering(state: ScenarioState, seat: number, ctx: ReduceContext): boolean {
  return constantInstructions(state, ctx).some(({ source, instruction }) => {
    if (instruction.verb !== "AttachBeyondTraits" || source.controller !== seat) return false;
    const response = effectById(ctx, instruction.response);
    if (!response || limitSpent(state, response, source.id, seat)) return false;
    return pickCandidates(state, instruction.payers, seat, [], source.id, ctx).length > 0;
  });
}

/** The hosts for an attachment card the seat plays or puts into play: its eligible ones, and while a gift is on offer the ones that fail only on Traits or resource icons too. `relaxed` is read only then. */
export function giftedHosts(state: ScenarioState, seat: number, ctx: ReduceContext, strict: string[], relaxed: () => string[]): string[] {
  if (!gameReads(state, ctx, READS) || !offering(state, seat, ctx)) return strict;
  const extra = relaxed().filter((id) => !strict.includes(id));
  return extra.length === 0 ? strict : [...strict, ...extra];
}

/** The answered "attached" event's attachment is a player card that went on a host it could not go on but for the gift: it is not among its eligible hosts, and it is among those that fail only on Traits or resource icons. */
export function giftedAttach(state: ScenarioState, subjectId: string | undefined, hostId: string | undefined, seat: number | null | undefined, ctx: ReduceContext): boolean {
  const card = subjectId ? state.cards[subjectId] : undefined;
  const host = hostId ? state.cards[hostId] : undefined;
  if (!card || !host || seat == null || printedOf(ctx.cards, card.code).type !== "attachment" || scenarioOwned(printedOf(ctx.cards, card.code))) return false;
  // The card is read as if it were not on the host yet: its own copy must not bar a "Limit 1 per hero" host.
  const detached = updateCard(updateCard(state, host.id, { attachments: host.attachments.filter((id) => id !== card.id) }), card.id, { host: null });
  return !attachmentHostIds(detached, seat, card.code, ctx, { byEffect: true }).includes(host.id) && relaxedHostIds(detached, seat, card.code, ctx).includes(host.id);
}

/** Whether another player than the source's controller controls the event's card ("If another player now controls that attachment"). */
export function otherControls(state: ScenarioState, subjectId: string | undefined, sourceId: string | null): boolean {
  const controller = sourceId ? state.cards[sourceId]?.controller : null;
  const held = subjectId ? state.cards[subjectId]?.controller : null;
  return controller != null && held != null && held !== controller;
}

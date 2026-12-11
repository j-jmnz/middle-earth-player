// Rules: rr.attachment-cards, rr.blank (data/rules/entries.json); ledger line 307003:A:2.
// "Attach it to a Minstrel character. It counts as a Song attachment with a blank text box.": the played event, in the discard pile once its effects are done, leaves it for the character the effect picked and holds `countsAsSong`
// and `blankText` as long as it is in play.
import type { ScenarioState } from "../../core/state.ts";
import { addModifier } from "../../core/modified-stat.ts";
import type { Focus } from "../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { attachSelf } from "../../interpret/effect-targeted.ts";
import { lastPicked } from "../../interpret/player-verbs.ts";
import { topFrame } from "../../windows/windows.ts";

/** AttachSubjectEvent: the event the answered event is about is attached to the last picked character. */
export function attachSubjectEvent(state: ScenarioState, focus: Focus, ctx: ReduceContext): ScenarioState {
  const data = topFrame(state)?.data;
  const eventId = data?.kind === "effect" ? data.subject : undefined;
  const hostId = lastPicked(state);
  const event = eventId ? state.cards[eventId] : undefined;
  if (!eventId || !event || event.zone !== "discard" || !state.cards[hostId] || focus.seat < 0) return state;
  const attached = attachSelf(state, eventId, hostId, ctx);
  return addModifier(addModifier(attached, eventId, eventId, "countsAsSong", 1, "whileSourceInPlay"), eventId, eventId, "blankText", 1, "whileSourceInPlay");
}

// Rules: wor.guarded-x, rr.then (data/rules/entries.json); ledger line 306187:A:4.
// "Exhaust Aragorn to discard the location guarding Elendilmir. Then, attach Elendilmir to Aragorn." The card leaves its guard first, out of play and with no `unguarded` event: the discard that follows would otherwise
// make the owner put it into play on a hero of their choice at once (wor.guarded-x), where the card names Aragorn as the host (docs/brief.md, Blood in the Isen player card readings).
import type { ScenarioState } from "../../../core/state.ts";
import { updateCard } from "../../../core/state.ts";
import type { Focus } from "../../index.ts";
import { isGuarded } from "../../attachments/hold.ts";

/** LeaveGuard: the source attachment, waiting on the encounter card that guards it, stops hanging on it; it stays set aside and nothing is announced. */
export function leaveGuard(state: ScenarioState, focus: Focus): ScenarioState {
  const id = focus.sourceId;
  if (!id || !isGuarded(state, id)) return state;
  const guard = state.cards[state.cards[id]?.host ?? ""];
  const released = guard ? updateCard(state, guard.id, { attachments: guard.attachments.filter((other) => other !== id) }) : state;
  return updateCard(released, id, { host: null });
}

import { parseIntent } from "../../src/rules/core/intent-schema.ts";
import { reduce, reduceChecked, type LegalIntent, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../src/rules/engine/reduce.ts";
import { isWindowOf, senderOf } from "../../src/rules/engine/sender.ts";
import { decidingSeat, humanSeats } from "../../src/rules/families/fellsummer/fangs/seat.ts";

import type { Dice } from "./policy.ts";

// The online checks of the random-intent games (docs/architecture.md, Engine). They run beside a game on its tables and change nothing: each reads the
// table it is given, and a refused call hands back the very table it was passed. A game plays the same intents with or without them.

const MALFORMED: readonly unknown[] = [null, 7, "Pass", [], {}, { type: "Nope" }, { type: "Pass", seat: 1 }, { type: "Commit" }, { type: "Commit", cardIds: [7] }, { type: "Travel", locationId: "" }];

// A legal intent made malformed: a key the type lacks, or a field of the wrong type.
function spoiled(intent: PlayerIntent, roll: Dice): unknown {
  const fields = Object.keys(intent).filter((key) => key !== "type");
  const field = roll.pick(fields);
  if (field == null || roll.roll() < 0.5) return { ...intent, unexpected: true };
  return { ...intent, [field]: { nested: [field] } };
}

/** The first thing the online rules got wrong on this table, as a sentence, or null. `intent` is one the engine offers and completed (null when none could be). */
export function onlineFault(state: ScenarioState, ctx: ReduceContext, intent: PlayerIntent | null, legal: readonly LegalIntent[], roll: Dice): string | null {
  const asked = senderOf(state);
  const sends = decidingSeat(state, state.activeSeat);
  if (asked !== sends) return `senderOf names seat ${asked} but the engine asks seat ${state.activeSeat} (window ${state.window?.kind})`;
  if (!isWindowOf(state, sends) || isWindowOf(state, 1 - sends)) return "isWindowOf does not name the active seat alone";
  const window = state.window;
  // A tied engagement's chooseEnemy window names the seat that engages; the first player (activeSeat) chooses.
  if (window && window.kind !== "chooseEnemy" && "seat" in window && window.seat != null && window.seat !== state.activeSeat) return `The ${window.kind} window is seat ${window.seat}'s and the engine asks seat ${state.activeSeat}`;
  const raws = [...MALFORMED, ...(intent ? [spoiled(intent, roll), spoiled(intent, roll)] : [])];
  for (const raw of raws) {
    const parsed = parseIntent(raw);
    if (parsed.ok) return `The shape check accepted ${JSON.stringify(raw)}`;
  }
  // The session's path: a malformed intent never reaches reduce, and a throw on one that did would still be a refusal.
  if (reduceChecked(state, raws[0] as PlayerIntent, ctx).state !== state) return "A refused malformed intent returned another table";
  if (intent) {
    const wrong = humanSeats(state) === 2 ? 1 - sends : sends + 1;
    const refused = reduceChecked(state, intent, ctx, { sender: wrong });
    if (refused.ok) return `An offered ${intent.type} from seat ${wrong} was accepted while the engine asks seat ${state.activeSeat}`;
    if (refused.state !== state) return `A refused ${intent.type} from the wrong seat returned another table`;
    const right = reduceChecked(state, intent, ctx, { sender: sends });
    const local = reduce(state, intent, ctx);
    if (right.ok !== local.ok) return `An offered ${intent.type} from the right seat was ${right.ok ? "accepted" : "refused"} online and ${local.ok ? "accepted" : "refused"} locally`;
  }
  if (legal.length > 0) {
    const resign = reduceChecked(state, { type: "Resign" }, ctx, { sender: sends });
    if (resign.ok || resign.state !== state) return "A Resign with no agreed proposal was not refused";
  }
  return null;
}

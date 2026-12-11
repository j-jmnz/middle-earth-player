// Rules: alep.faq-309050, rr.doomed-x, rr.immune, rr.response (data/rules/entries.json); ledger line 309050:B:1.
// Tower of Orthanc, side B: "When you trigger the doomed X keyword on a player card (even if it is gained by a card effect), you can choose to make all other players and the cards they control immune to the effects of that card
// (including the doomed X keyword)." The Doomed X of a player card is raised by an effect frame holding the instruction `Doomed`: the frame of the card's own effect (a record that gives it Doomed), or one the family pushes for the Doomed
// the card prints or gains as it is played (`doomedPending`). Before the raise the player that may use the Response is asked (an optional Choose built from the record, the Response being heard at no other moment); the answer `shield` puts a
// `towerShield` on the card, which families/player-objectives/immunity.ts reads until the ability has resolved: the settle sweep drops it once no effect frame holds the card as its source (alep.faq-309050, all three answers).
import type { Effect } from "../../../catalog/boundary.ts";
import { ruleCause } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { isPlayerCardEffect } from "../../core/keywords.ts";
import type { QueueItem, ScenarioState } from "../../core/state.ts";
import { livingSeats } from "../../core/state.ts";
import type { Focus } from "../../interpret/family-manifest.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { effectsOf } from "../../windows/listen.ts";
import { patchTop, topFrame } from "../../windows/windows.ts";
import { TOWER_OF_ORTHANC } from "./immunity.ts";
import { optedIn } from "./opt-in.ts";

type Instruction = QueueItem["instruction"];
type ChooseOption = Extract<Instruction, { verb: "Choose" }>["options"][number];

// The Response of the Tower of Orthanc seat `seat` opted in to, with the card: none when no Tower is in play or the seat stayed out.
function towerOf(state: ScenarioState, seat: number, ctx: ReduceContext): { id: string; record: Effect } | null {
  const tower = Object.values(state.cards).find((card) => card.code === TOWER_OF_ORTHANC && card.zone === "play" && optedIn(state, card.id, seat));
  const record = tower ? effectsOf(ctx, tower.code).find((effect) => effect.timing === "response" && effect.trigger === "doomedTriggered") : undefined;
  return tower && record ? { id: tower.id, record } : null;
}

// The question for the seat when it triggers the Doomed of the player card `cardId`: null when the Response cannot be used. It needs another player to shield, a card that holds no shield yet, and, for an attachment, a host that is
// not another player's character (attaching to it is part of playing the card, a moment in which the others are immune, so the Response and that host exclude each other).
function doomedChoice(state: ScenarioState, seat: number, cardId: string | null, hostId: string | null | undefined, ctx: ReduceContext): Instruction | null {
  const card = cardId ? state.cards[cardId] : undefined;
  if (!card || !isPlayerCardEffect(state, ctx.cards, cardId)) return null;
  if (livingSeats(state).every((other) => other === seat) || state.modifiers.some((modifier) => modifier.stat === "towerShield" && modifier.instanceId === card.id)) return null;
  const host = state.cards[hostId ?? card.host ?? ""];
  if (host?.controller != null && host.controller !== seat) return null;
  const tower = towerOf(state, seat, ctx);
  return tower ? { verb: "Choose", who: "actor", options: [{ id: "shield", instructions: [...tower.record.instructions] as ChooseOption["instructions"] }, { id: "pass", instructions: [] }] } : null;
}

/** The hook of an effect frame's item: a `Doomed` the seats were not asked about yet becomes the question, then the same `Doomed` marked asked. Null for any other item. */
export function towerAsk(state: ScenarioState, item: QueueItem, cardId: string | null, ctx: ReduceContext): ScenarioState | null {
  const instruction = item.instruction;
  if (instruction.verb !== "Doomed" || instruction.asked === true || state.modifiers.length === 0) return null;
  const data = topFrame(state)?.data;
  const choice = data?.kind === "effect" ? doomedChoice(state, item.seat, cardId, undefined, ctx) : null;
  if (data?.kind !== "effect" || !choice) return null;
  const cause = item.cause ? { cause: item.cause } : {};
  return patchTop(state, { data: { ...data, queue: [{ instruction: choice, seat: item.seat, chosen: null, ...cause }, { ...item, instruction: { ...instruction, asked: true } }, ...data.queue] } });
}

/** The Doomed X of the card being played, when the seat can answer Tower of Orthanc: it waits as a `doomedPending` mark for the sweep to raise it after the question. Null when nothing is asked (the caller raises it as before). */
export function deferDoomed(state: ScenarioState, seat: number, cardId: string, hostId: string | undefined, amount: number, ctx: ReduceContext): ScenarioState | null {
  if (amount <= 0 || state.modifiers.length === 0 || !doomedChoice(state, seat, cardId, hostId, ctx)) return null;
  // The Doomed a discount gives comes on top of the printed one (it stacks): one question for the card.
  const waiting = state.modifiers.find((modifier) => modifier.stat === "doomedPending" && modifier.instanceId === cardId);
  if (waiting) return { ...state, modifiers: state.modifiers.map((modifier) => (modifier === waiting ? { ...modifier, amount: modifier.amount + amount } : modifier)) };
  return { ...state, modifiers: [...state.modifiers, { instanceId: cardId, sourceId: `seat:${seat}`, stat: "doomedPending", amount, until: "endOfGame" }] };
}

/** ShieldOthers: the source card holds a shield made by the acting seat. */
export function shieldOthers(state: ScenarioState, focus: Focus): ScenarioState {
  if (!focus.sourceId) return state;
  return { ...state, modifiers: [...state.modifiers, { instanceId: focus.sourceId, sourceId: focus.sourceId, stat: "towerShield", amount: focus.seat + 1, until: "endOfGame" }] };
}

/** A played card's Doomed X still waits for its question and raise: the events of the play wait behind it, so a Response to the played card hears the threat after the raise (rr.doomed-x). */
export function doomedWaiting(state: ScenarioState): boolean {
  return state.modifiers.length > 0 && state.modifiers.some((modifier) => modifier.stat === "doomedPending");
}

// The settle sweep: each `doomedPending` becomes the frame that asks and raises (the window a play interrupts opens again after it), and a shield whose card no frame holds any more is dropped.
export function settleDoomed(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (!state.modifiers.some((modifier) => modifier.stat === "towerShield" || modifier.stat === "doomedPending")) return state;
  let next = state;
  for (const pending of state.modifiers.filter((modifier) => modifier.stat === "doomedPending")) {
    const seat = Number(pending.sourceId.slice("seat:".length));
    const rest = { ...next, modifiers: next.modifiers.filter((modifier) => modifier !== pending), window: null };
    next = pushEffectFrame(
      rest,
      {
        frame: "ResolveEffect",
        sourceId: pending.instanceId,
        actor: seat,
        peril: false,
        effectId: "rr.doomed-x",
        instructions: [{ verb: "Doomed", amount: pending.amount }],
        cancel: null,
        blockCancel: null,
        holdsEvents: true,
        cause: ruleCause("rr.doomed-x"),
        ...(next.window ? { resume: { window: next.window, seat: next.activeSeat } } : {}),
      },
      steps,
    );
  }
  const held = (card: string) => next.stack.some((frame) => frame.data.kind === "effect" && frame.cardId === card);
  const kept = next.modifiers.filter((modifier) => modifier.stat !== "towerShield" || held(modifier.instanceId));
  return kept.length === next.modifiers.length ? next : { ...next, modifiers: kept };
}

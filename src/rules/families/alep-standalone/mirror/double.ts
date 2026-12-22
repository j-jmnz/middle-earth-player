// Rules: alep.faq-the-mirror-of-galadriel-the-one-ring (data/rules/entries.json); ledger line 505044:A:3.
// "Choose a numerical value in that hero's text box (not its attributes). It is considered to be double that value while The One Ring is attached." The numbers a hero prints are the literal amounts of its own effect records
// (each printed line is one or more records; the numbers of a record's cost count too, rr.cost); the Ring-lord player chooses one, and every such amount of that value in the hero's records is read as twice itself (interpret/amounts.ts resolveAmount calls `doubledAmount`).
import type { Effect, Instruction, InstructionOf } from "../../../../catalog/boundary.ts";
import { inPlay, type ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { queueFront } from "../../play/refs.ts";
import type { Focus } from "../../index.ts";
import { mirrorOf } from "./types.ts";

const RING = "505044";

// Every literal `amount` number under an instruction list, nested instructions and choice options included.
function numbersIn(node: unknown, found: Set<number>): void {
  if (Array.isArray(node)) {
    for (const item of node) numbersIn(item, found);
    return;
  }
  if (node === null || typeof node !== "object") return;
  for (const [key, value] of Object.entries(node)) {
    if (key === "amount" && typeof value === "number" && Number.isInteger(value) && value > 0) found.add(value);
    else numbersIn(value, found);
  }
}

/** The numbers the hero's own records print, smallest first (the hero's text box, not its attributes). */
export function printedNumbers(effects: readonly Effect[], code: string): number[] {
  const found = new Set<number>();
  // A cost is text-box text too (rr.cost): Boromir's "raise your threat by 1" can be the number doubled.
  for (const effect of effects) if (effect.cardCode === code) numbersIn([effect.cost ?? [], effect.instructions], found);
  return [...found].sort((left, right) => left - right);
}

/** DoubleHeroValue: with no `value`, the Ring-lord player is asked which number to double; with one, the host hero holds it doubled. */
export function doubleHeroValue(state: ScenarioState, instruction: InstructionOf<"DoubleHeroValue">, focus: Focus, ctx: ReduceContext): ScenarioState {
  const host = focus.sourceId ? state.cards[focus.sourceId]?.host : undefined;
  const hero = host ? state.cards[host] : undefined;
  if (!host || !hero) return state;
  if (instruction.value != null) return { ...state, mirror: { ...mirrorOf(state), doubled: { ...mirrorOf(state).doubled, [host]: instruction.value } } };
  const numbers = printedNumbers(ctx.effects, hero.code);
  if (numbers.length === 0) return state;
  const choose: Instruction = { verb: "Choose", who: "actor", options: numbers.map((value) => ({ id: `double${value}`, instructions: [{ verb: "DoubleHeroValue" as const, value }] })) };
  return queueFront(state, [{ instruction: choose, seat: hero.controller ?? focus.seat, chosen: null }]);
}

// The One Ring lies on the hero on its side A, the side that says the number is doubled ("while The One Ring is attached", 505044:A:3). Off the hero, or turned to side B, the choice holds no longer.
const ringOn = (state: ScenarioState, heroId: string): boolean => Object.values(state.cards).some((card) => card.code === RING && card.host === heroId && card.face !== "B" && inPlay(card.zone));

/** The amount a record of this card reads: twice itself when the card is a hero that holds that number doubled and The One Ring is still attached to it on side A. */
export function doubledAmount(state: ScenarioState, sourceId: string, amount: number): number {
  return state.mirror?.doubled?.[sourceId] === amount && ringOn(state, sourceId) ? amount * 2 : amount;
}

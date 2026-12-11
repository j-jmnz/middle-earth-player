// Rules: rr.effects, rr.first-player, rr.damage, rr.replacement-effects (data/rules/entries.json); ledger lines 306194:A:2, 306203:A:1, 306204:A:1 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Table).
// The questions the engine of Blood in the Isen asks that no record holds, so no asks entry words them (src/rules/families/eorl/isen/): Grimrede's tax (the first player decides for the group, then each player picks the character that pays), Coordinated Assault's
// kinds of thing to discard one at a time, and Heavy Losses' characters discarded one at a time. Each is told apart by the shape of its Choose or Pick. Pure.
import type { Instruction } from "../../../../catalog/boundary.ts";
import { eliminationLevel } from "../../../../rules/core/eliminate.ts";
import type { ScenarioState } from "../../../../rules/core/state.ts";
import { flagged, livingSeats } from "../../../../rules/core/state.ts";
import type { ReduceContext } from "../../../../rules/engine/reduce.ts";
import { controlledCost } from "../../../../rules/families/eorl/isen/amount.ts";
import { FORDS_FORCED, fordsArriving, fordsOf } from "../../../../rules/families/eorl/isen/fords.ts";
import { seatSays } from "../../seat.ts";

type Choose = Extract<Instruction, { verb: "Choose" }>;

const KIND_ROWS: Readonly<Record<string, string>> = {
  resource: "Discard 1 resource from one of your heroes",
  ally: "Discard 1 ally you control",
  "character attachment": "Discard 1 attachment you control on a character",
  "enemy attachment": "Discard 1 attachment you control on an enemy",
  "location attachment": "Discard 1 attachment you control on a location",
  "player side quest": "Discard 1 player side quest in the staging area",
  "card from hand": "Discard 1 random card from your hand",
};

const tokens = (count: number): string => (count === 0 ? "no token" : `${count} ${count === 1 ? "token" : "tokens"}`);

/** The tokens Grimrede's tax is asked about: the placement the `pay` branch makes, or null when the Choose is not the tax. */
function taxAmount(choose: Choose): number | null {
  const place = choose.options.find((option) => option.id === "pay")?.instructions.find((step) => step.verb === "PlaceFordsTokens");
  return choose.options.length === 2 && choose.options[1]?.id === "reduce" && place?.verb === "PlaceFordsTokens" && typeof place.amount === "number" ? place.amount : null;
}

/** The DiscardKinds step of a kinds question: its count and the kinds chosen before this one, or null. */
function kindsStep(choose: Choose): { count: number; taken: number } | null {
  const step = choose.options[0]?.instructions[0];
  return step?.verb === "DiscardKinds" ? { count: step.count, taken: Math.max(0, (step.kinds ?? []).length - 1) } : null;
}

const isDiscardAny = (choose: Choose): boolean => choose.options.length === 2 && choose.options[0]?.id === "stop" && choose.options[1]?.instructions.some((step) => step.verb === "DiscardAnyCharacters") === true;

// Dunland Axe-hand's shadow (306197:A:2): keep the hand, or discard 1 to 3 cards to reduce the +3 Attack. The ids "discard 1" to "discard 3" cannot be keys of an asks entry.
const isAxeHandShadow = (choose: Choose): boolean => choose.options.some((option) => /^discard \d$/.test(option.id) && option.instructions[0]?.verb === "DiscardFromHand");

/** The sentence over one of these questions, or null for any other Choose. `title` names the card that asks. */
export function isenChooseNote(choose: Choose, game: ScenarioState, ctx: ReduceContext, title: string, effectId?: string): string | null {
  const says = seatSays(game);
  const tax = taxAmount(choose);
  if (tax != null) {
    const atCheck = effectId === FORDS_FORCED;
    const threat = atCheck ? ` The check after it: ${taxThreat(game, ctx, tax, true)}; ${taxThreat(game, ctx, tax, false)}.` : "";
    const fords = fordsOf(game);
    const same = fords != null && fordsArriving(game, fords, tax) === fordsArriving(game, fords, tax - 1);
    const capped = same ? " The cap leaves the same tokens either way." : "";
    return says.say(`${atCheck ? "End of the planning phase. " : ""}Grimrede's tax: the first player decides for every player. Each player deals 1 damage to an undamaged character they control, or ${tax === 1 ? "the token is" : "1 token is"} not placed.${capped}${threat}`);
  }
  const kinds = kindsStep(choose);
  if (kinds) return says.say(`${title}: choose a kind of thing you control to discard, ${kinds.taken + 1} of ${kinds.count}. The kinds must differ. All ${kinds.count} are discarded together.`);
  if (isDiscardAny(choose)) return says.say(`${title}: discard a character you control, or stop. Each damaged character you keep then raises your threat by 1.`);
  return null;
}

/** What the end of planning's check (306193:A:2) raises for each player with the tokens a tax answer leaves: "with 3 tokens placed, threat P1 +7, P2 +8". Empty when the objective is not in play. */
function taxThreat(game: ScenarioState, ctx: ReduceContext, tax: number, pay: boolean): string {
  const fords = fordsOf(game);
  if (!fords) return "";
  const wanted = pay ? tax : tax - 1;
  const held = fords.resources + fordsArriving(game, fords, wanted);
  const raises = livingSeats(game).map((seat) => ({ seat, raise: Math.max(0, controlledCost(game, seat, ctx) - held), threat: game.seats[seat]?.threat ?? 0 }));
  const said = raises.map(({ seat, raise }) => `${game.seatCount > 1 ? `P${seat + 1} ` : ""}${raise > 0 ? `+${raise}` : "0"}`);
  const doomed = raises.some(({ seat, raise, threat }) => raise > 0 && threat + raise >= eliminationLevel(game, seat));
  return `with ${tokens(fordsArriving(game, fords, wanted))} placed, threat ${said.join(", ")}${doomed ? " (a player is eliminated)" : ""}`;
}

/** The row of one answer of these questions, or null for any other. */
export function isenBranchWords(choose: Choose, optionId: string, game: ScenarioState): string | null {
  const tax = taxAmount(choose);
  if (tax != null) {
    // The cap can make both answers place the same tokens; the rows then show the same count, so the damage is the only difference.
    const fords = fordsOf(game);
    const stay = (wanted: number): number => (fords ? fordsArriving(game, fords, wanted) : wanted);
    return optionId === "pay" ? `Deal 1 damage each: ${tokens(stay(tax))}` : `No damage: ${tokens(stay(tax - 1))}`;
  }
  if (kindsStep(choose)) return KIND_ROWS[optionId] ?? null;
  if (isDiscardAny(choose)) return optionId === "stop" ? "Stop: discard no more characters" : "Discard a character you control";
  const cards = /^discard (\d)$/.exec(optionId)?.[1];
  if (cards != null && isAxeHandShadow(choose)) return `Discard ${cards} ${cards === "1" ? "card" : "cards"}: ${cards === "3" ? "no extra Attack" : `+${3 - Number(cards)} Attack instead of +3`}`;
  return null;
}

/** The sentence over the card Dunland Axe-hand's shadow has the defending player discard from the hand, or null for any other instruction. */
export function axeHandDiscardWords(instruction: Instruction, game: ScenarioState, sourceCode: string | undefined): { verb: string; prompt: string; owned?: true; bare?: true } | null {
  if (instruction.verb !== "DiscardFromHand" || sourceCode !== "306197") return null;
  const says = seatSays(game);
  return { verb: "Discard", prompt: says.say("Shadow of Dunland Axe-hand: choose a card from your hand to discard. Each one takes 1 off the attacker's +3 Attack."), ...says.owned, bare: true };
}

type Words = { verb: string; prompt: string; owned?: true; bare?: true; cautions?: Readonly<Record<string, string>> };

// The warning on the row of a hero that is the player's last: its discard eliminates the player (rr.player-elimination).
function lastHeroCautions(game: ScenarioState, seat: number, options: readonly string[], name: (id: string) => string): Readonly<Record<string, string>> | undefined {
  const heroes = Object.values(game.cards).filter((card) => card.zone === "heroes" && card.controller === seat);
  if (heroes.length !== 1) return undefined;
  const only = options.find((id) => id === heroes[0]?.id);
  return only ? { [only]: `Tap again: ${name(only)} is discarded and you are eliminated` } : undefined;
}

/** The sentence over the pick of a character that pays Grimrede's tax (a Pick of an undamaged character that deals it 1 damage) or that Heavy Losses has the player discard (a Pick of a character with DiscardPicked after it), or null for any other pick. */
export function isenPickWords(pick: Instruction, next: Instruction | undefined, game: ScenarioState, sourceCode: string | undefined, options: readonly string[], name: (id: string) => string): Words | null {
  if (pick.verb !== "Pick" || pick.pick.control !== "you") return null;
  const says = seatSays(game);
  if (pick.pick.damaged === false && next?.verb === "DamageCard" && flagged(game, "table", "placementTax") && next.amount === 1) return { verb: "Pay", prompt: "Grimrede's tax: 1 damage to an undamaged character.", ...says.owned, bare: true };
  if (sourceCode === "306204" && pick.pick.type === "character" && next?.verb === "DiscardPicked") {
    const cautions = lastHeroCautions(game, says.seat, options, name);
    return { verb: "Discard", prompt: says.say("Heavy Losses: choose a character you control to discard. A damaged character you keep raises your threat by 1."), ...says.owned, bare: true, ...(cautions ? { cautions } : {}) };
  }
  return null;
}

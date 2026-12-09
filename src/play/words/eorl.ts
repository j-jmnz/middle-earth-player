// Rules: alep.vast (data/rules/entries.json). What the choices of the vast keyword ask (src/rules/families/eorl/vast.ts).
import type { Instruction } from "../../catalog/boundary.ts";
import type { RowStat } from "./asks.ts";
import { capital } from "./list.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { shufflesIntoTopFor } from "../../rules/families/eorl/top-shuffle.ts";
import { lastPicked } from "../../rules/interpret/player-verbs.ts";
import { topFrame } from "../../rules/windows/windows.ts";

/** What an eorl instruction that asks for a card is asking, or null when it is not one of them. */
export function eorlPickWords(instruction: Instruction): { verb: string; prompt: string; bare?: true; rowStats?: readonly RowStat[] } | null {
  // The Gap of Rohan: Frostbite asks each player for one ready character at a time, `amount` the number still to exhaust (alep.frostbite); a Snowbank takes the progress of questing whole, or one point of the Escort's damage at a time (303088:A:1, 303085:A:2).
  // The Frostbite rows show willpower and attack, as the other picks of a character do; the printed line "Frostbite 1." after the sentence says nothing more (bare).
  if (instruction.verb === "ExhaustCharacters") {
    const left = typeof instruction.amount === "number" ? instruction.amount : 1;
    return { verb: "Exhaust", prompt: `Frostbite: choose a ready character to exhaust${left > 1 ? ` (${left} still to exhaust, this one included)` : ""}.`, bare: true, rowStats: ["willpower", "attack"] };
  }
  // The progress of questing goes whole on one copy and what the copy cannot hold is lost (snowbank.ts putOnCopy); the damage is split one point at a time, `amount` the points still to place.
  if (instruction.verb === "PlaceSnowbankProgress") {
    const left = instruction.amount;
    return instruction.damage === true
      ? { verb: "Place", prompt: `Choose the Snowbank that takes 1 point of the Escort's damage as progress.${left > 1 ? ` ${left} points are still to place, this one included.` : ""}` }
      : { verb: "Place", prompt: `Place the ${left} progress on one Snowbank. It is explored at 3; any more is lost.` };
  }
  if (instruction.verb === "ExhaustMountOrHero") return { verb: "Exhaust", prompt: "Choose a Mount attachment or a hero you control to exhaust to travel here." };
  if (instruction.verb === "PlaceVastProgress") return { verb: "Place", prompt: `Choose a vast location to place ${instruction.amount} progress token${instruction.amount === 1 ? "" : "s"} on.` };
  if (instruction.verb === "TakeAllyFromCollection") return { verb: "Take", prompt: `Choose a ${instruction.trait} ally from your collection to add to your hand.${instruction.reduceCost == null ? "" : ` It costs ${instruction.reduceCost} less to play in the first round.`}` };
  // Without My Hat (305154:A:2): the title that was in the player's deck at Setup goes nowhere, so the player is told what the pick leads to.
  if (instruction.verb === "TakeAttachmentFromCollection") return { verb: "Search", prompt: "Choose an attachment from your collection. If no copy of it was in your deck during setup, it is added to your hand; if one was, nothing is added." };
  if (instruction.verb === "AttachFromCollection") return { verb: "Attach", prompt: `Choose a ${instruction.trait} attachment with a printed cost of ${instruction.cost} from your collection to attach to this hero.` };
  return null;
}

/** The two options of a pile card its owner chooses for (alep.loot-piles, PlayFromLoot): "Leave <card> in your discard pile" and "Play <card> for no cost", the card being the one the running effect picked. */
function lootBranchWords(choose: Extract<Instruction, { verb: "Choose" }>, optionId: string, game: ScenarioState, name: (id: string) => string): string | null {
  const play = choose.options.find((option) => option.id === "play")?.instructions[0];
  if (play?.verb !== "PlayFrom" || play.free !== true || !choose.options.some((option) => option.id === "discard")) return null;
  const data = topFrame(game)?.data;
  const id = data?.kind === "effect" ? data.picked?.at(-1) : undefined;
  const card = id ? name(id) : "the card";
  return optionId === "discard" ? `Leave ${card} in your discard pile` : optionId === "play" ? `Play ${card} for no cost` : null;
}

/** The eorl instructions of The Aldburg Plot's player cards in words, or null when the instruction is not one of them. */
export function eorlWords(instruction: Instruction): string | null {
  switch (instruction.verb) {
    case "TakeAllyFromCollection":
      return `take a ${instruction.trait} ally from your collection into your hand${instruction.reduceCost == null ? "" : `, costing ${instruction.reduceCost} less in the first round`}`;
    case "TakeAttachmentFromCollection":
      return "search your collection for an attachment; add it to your hand if no copy of it was in your deck during setup";
    case "LeaveGuard":
      return "this card leaves the location that guards it";
    case "AttachFromCollection":
      return `search your collection for a ${instruction.trait} attachment with a printed cost of ${instruction.cost} and attach it to this hero`;
    case "GrantNextSecrecy":
      return `the next card you play this phase gains Secrecy ${instruction.amount}`;
    case "TravelAsSecond":
      return "travel to the location as a second active location";
    default:
      return null;
  }
}

/**
 * The answer that does nothing in a Choose of Fire on the Eastemnet's player cards, said as what stays: Faunith's ally stays ready when it neither commits nor damages (302039:A:2), and Roving Herbmaster stays with its controller when it is not given (302044:A:1). Null for any other option.
 */
export function eorlStayWords(choose: Extract<Instruction, { verb: "Choose" }>, optionId: string, game: ScenarioState, name: (id: string) => string, sourceId: string | null): string | null {
  if (choose.options.find((option) => option.id === optionId)?.instructions.length !== 0) return null;
  const others = choose.options.filter((option) => option.id !== optionId).flatMap((option) => option.instructions);
  if (others.some((instruction) => instruction.verb === "CommitToQuest")) {
    const id = lastPicked(game);
    return `Keep ${game.cards[id] ? name(id) : "the ally"} ready`;
  }
  if (others.some((instruction) => instruction.verb === "ChangeControl" && (instruction.card === undefined || instruction.card === "self"))) return `Keep control of ${sourceId ? name(sourceId) : "this card"}`;
  return null;
}

/**
 * A Stout Heart's answers (303081:A:1): the hero the attack damaged pays 1 resource from its pool, the hero the running effect holds as the other card, or the resource stays. Null for any other option.
 */
function breeBranchWords(choose: Extract<Instruction, { verb: "Choose" }>, optionId: string, game: ScenarioState, name: (id: string) => string): string | null {
  const answer = choose.options.find((option) => option.id === optionId);
  // The answer that pays nothing keeps the resource (the cycle's wording of an answer that does nothing).
  if (answer?.instructions.length === 0 && choose.options.some((option) => option.instructions[0]?.verb === "PickOther")) return "Keep the resource";
  const first = answer?.instructions[0];
  if (first?.verb !== "PickOther") return null;
  const data = topFrame(game)?.data;
  const hero = data?.kind === "effect" && data.other ? name(data.other) : "the damaged hero";
  return `Pay 1 resource from ${hero} to lower your threat by 3`;
}

type ChooseInstruction = Extract<Instruction, { verb: "Choose" }>;

// Osbera's choice of the side she enters play on (305145, alep.faq-305145): the options "front" and "back", each a FlipCard.
function isSideChoice(choose: ChooseInstruction): boolean {
  return choose.options.length === 2 && choose.options[0]?.id === "front" && choose.options[1]?.id === "back" && choose.options.every((option) => option.instructions[0]?.verb === "FlipCard");
}

/** The sentence over the choice of the side a double-sided hero enters play on, or null for any other Choose. */
export function sideChoiceNote(choose: ChooseInstruction, card: string | null): string | null {
  return isSideChoice(choose) ? `Choose the side ${card ?? "this card"} starts on.` : null;
}

/** The two options of the Vast Response (alep.vast, optional by rr.triggered-ability) and of a pile card, or null when the choice is not one of them. */
export function eorlBranchWords(choose: Extract<Instruction, { verb: "Choose" }>, optionId: string, game: ScenarioState, name: (id: string) => string, codeName: (code: string) => string): string | null {
  const loot = lootBranchWords(choose, optionId, game, name) ?? breeBranchWords(choose, optionId, game, name) ?? havensBranchWords(choose, optionId) ?? sideBranchWords(choose, optionId) ?? ponyBranchWords(choose, optionId);
  if (loot) return loot;
  // There and Back Again (301005:A:2): the copy comes from the hand or from the discard pile.
  const source = choose.options.find((option) => option.id === optionId)?.instructions[0];
  // Gilraen (306182:A:1): she loses Willpower, and up to some other heroes with a Trait gain some; the label names the cost and the gain, built from the record.
  const gives = choose.options.find((option) => option.id === optionId)?.instructions.find((instruction) => instruction.verb === "Each");
  if (optionId === "give" && source?.verb === "ModifyStat" && source.subtract === true && gives?.verb === "Each" && gives.upTo != null && gives.pick.trait != null && gives.instructions[0]?.verb === "ModifyStat") return `Lose ${source.amount} ${capital(source.stat)}; up to ${gives.upTo} other ${gives.pick.trait} heroes gain ${gives.instructions[0].amount}`;
  if ((optionId === "hand" || optionId === "discard") && source?.verb === "Pick" && source.pick.sameTitleAs === "subject") return `Put the copy from your ${optionId === "hand" ? "hand" : "discard pile"} into play`;
  // Guided by Fate (302051:A:2): where the set-aside card is shuffled in.
  if ((optionId === "top" || optionId === "deck") && source?.verb === "ShuffleSetAsideIntoEncounterDeck") {
    const seat = game.window?.kind === "choose" ? game.window.seat : 0;
    // The set-aside card is named: the player reads which card goes where.
    const card = codeName(source.code);
    return optionId === "top" ? `Shuffle ${card} into the top ${shufflesIntoTopFor(game, seat)} cards of the encounter deck (Guided by Fate)` : `Shuffle ${card} into the whole encounter deck`;
  }
  const place = choose.options.find((option) => option.id === "place")?.instructions[0];
  if (place?.verb !== "PlaceVastProgress") return null;
  if (optionId === "decline") return "Place no progress";
  return optionId === "place" ? `Place ${place.amount} progress token${place.amount === 1 ? "" : "s"} on a vast location` : null;
}

/**
 * The picks of the player cards of The Aldburg Plot whose generic sentence leaves out what the card says (Widfast's location, There and Back Again's copy, Fear! Fire! Foes!'s enemy, Lily Cotton's ally, Gavin's hero), or null for any other pick.
 * Each names its result: the card kind, the owner and what happens to it (docs/design-system-table.md, Choice tray).
 */
export function eorlPickSentence(pick: Extract<Instruction, { verb: "Pick" }>, next: Instruction | undefined, after: readonly Instruction[] = []): { verb: string; prompt: string } | null {
  if (next?.verb === "TravelAsSecond") return { verb: "Travel", prompt: "Choose a location in the staging area to travel to as a second active location." };
  if (pick.pick.sameTitleAs === "subject" && next?.verb === "PutIntoPlay") return { verb: "Put into play", prompt: "Choose a copy of the ally that left play to put into play." };
  if (pick.pick.type === "enemy" && pick.pick.nonUnique === true && next?.verb === "Choose") return { verb: "Reduce", prompt: "Choose a non-unique enemy to reduce one attribute of to 0 until the end of the phase." };
  if (pick.pick.type === "ally" && pick.pick.trait === "Hobbit" && pick.pick.other === true && next?.verb === "Ready") return { verb: "Ready", prompt: "Choose another Hobbit ally you control to ready." };
  if (pick.pick.type === "hero" && pick.pick.trait === "Scout" && next?.verb === "AddResources" && typeof next.amount === "number") return { verb: "Add", prompt: `Choose a Scout hero you control to add ${next.amount} resource${next.amount === 1 ? "" : "s"} to.` };
  // Fire on the Eastemnet (302038 to 302051).
  // The card given is the one the verb names: the source (no `card`, or "self") or the ally an earlier pick chose. Another card's records (Desperate Alliance gives the picked hero) keep the generic words.
  if (pick.pick.type === "player" && next?.verb === "ChangeControl" && (next.card === undefined || next.card === "self")) return { verb: "Give", prompt: "Choose another player to give control of this card to." };
  if (pick.pick.type === "player" && next?.verb === "ChangeControl" && next.card === "picked" && pick.pick.notControllerOfPicked === true) return { verb: "Give", prompt: "Choose a player other than its controller to give control of the ally to." };
  if (pick.pick.type === "ally" && pick.pick.owned === true && next?.verb === "Choose") return { verb: "Choose", prompt: "Choose an Eagle ally you own to discard, or to give to another player." };
  if (pick.pick.type === "ally" && pick.pick.owned === true && next?.verb === "ReturnToHand") return { verb: "Return", prompt: "Choose an Eagle ally you own to return to your hand, then put into play." };
  if (pick.pick.from === "deck" && pick.pick.trait === "Creature" && next?.verb === "MovePicked") return { verb: "Take", prompt: "Choose a Creature ally from your deck to add to your hand." };
  if (pick.pick.type === "hero" && pick.pick.controlledBy === "eventSeat" && next?.verb === "AddResources") return { verb: "Add", prompt: "Choose a hero of the player whose ally entered play to add 1 resource to." };
  // Box of Earth's location also gains a trait (302043:A:3).
  if (pick.pick.type === "location" && next?.verb === "PlaceProgressOn" && typeof next.amount === "number" && after[0]?.verb === "GrantTraitUntil" && after[0].until === "endOfRound") return { verb: "Place", prompt: `Choose a location to place ${next.amount} progress on and give it the ${after[0].trait} trait until the end of the round.` };
  if (pick.pick.type === "hero" && pick.pick.traits?.includes("Noble") === true && next?.verb === "ModifyStat") return { verb: "Boost", prompt: "Choose an Eagle or Noble hero you control to give 1 willpower until the end of the round." };
  // Wandering Spirit (304107:A:2): the Noldor ally right above or right below it in the discard pile.
  if (pick.pick.nextToSource === true && next != null) {
    const trait = pick.pick.trait == null ? "" : `${pick.pick.trait} `;
    const cost = pick.pick.maxCost == null ? "" : ` of cost ${pick.pick.maxCost} or less`;
    return { verb: "Put into play", prompt: `Choose the ${trait}${pick.pick.cardType ?? "card"}${cost} right above or below this card in your discard pile to put into play.` };
  }
  if (pick.pick.type === "character" && pick.pick.control === "you" && pick.pick.damaged === true && next?.verb === "Heal" && next.amount === 1) return { verb: "Heal", prompt: "Choose a character you control to heal 1 damage from." };
  // Mustering of the Rohirrim (305144 to 305154): the player Rowan hands the token to, the Beorning Osbera hurts, the Scout Lie of the Land tires, the places and cards the others choose.
  if (pick.pick.tokenTarget === true && next?.verb === "ModifyStat") return { verb: "Give", prompt: "Choose a player who is not the first player and was not chosen before to take control of the first player token." };
  if (pick.pick.type === "character" && pick.pick.trait === "Beorning" && pick.pick.control === "you" && next?.verb === "DamageCard" && typeof next.amount === "number") return { verb: "Assign", prompt: `Choose a Beorning character you control to take ${next.amount} damage.` };
  if (pick.pick.type === "character" && pick.pick.trait === "Scout" && pick.pick.state === "ready" && next?.verb === "Exhaust") return { verb: "Exhaust", prompt: "Choose a ready Scout character you control to exhaust." };
  if (pick.pick.type === "location" && pick.pick.notHost === true && next?.verb === "AttachSourceTo") return { verb: "Attach", prompt: "Choose a location other than the one this card is attached to, to attach this card to." };
  if (pick.pick.from === "discard" && pick.pick.looked === true && next?.verb === "MoveCard" && next.to === "hand") return { verb: "Add", prompt: "Choose a card discarded by this effect to add to your hand." };
  if (pick.pick.type === "card" && pick.pick.trait === "Beorning" && pick.pick.from === "discard" && next?.verb === "PutIntoPlay") return { verb: "Put into play", prompt: "Choose a Beorning ally in your discard pile to put into play." };
  if (pick.pick.type === "hero" && pick.pick.trait === "Beorning" && next?.verb === "AddResources" && typeof next.amount === "object") return { verb: "Add", prompt: "Choose a Beorning hero to gain 1 resource for each damage on the ally that left play, at most its hit points." };
  // Blood in the Isen (306182 to 306191): Gilraen's enemy with a facedown shadow card, and the ally that shares a Trait with the host in an attack, a quest or a defense.
  if (pick.pick.type === "enemy" && pick.pick.facedownShadow === true && next?.verb === "TurnShadowFaceup") return { verb: "Choose", prompt: "Choose an enemy with a facedown shadow card to turn that card faceup." };
  if (pick.pick.type === "location" && next?.verb === "LeaveGuard") return { verb: "Discard", prompt: "Choose the location that guards this card to discard it." };
  if (pick.pick.type === "ally" && pick.pick.sharesTrait === "host" && next?.verb === "Choose") {
    const role = pick.pick.defending === true ? "a defending" : pick.pick.attacking === true ? "an attacking" : pick.pick.committed === true ? "a questing" : "an";
    return { verb: "Choose", prompt: `Choose ${role} ally that shares a Trait with the hero this card is attached to.` };
  }
  return null;
}

// Wandering Spirit (304107:A:2) and Legacy of Gondolin (304110:A:3): how far the Spirit moves in the discard pile, whether it pays to put the ally beside it into play, and the draw row.
function sideBranchWords(choose: ChooseInstruction, optionId: string): string | null {
  if (!isSideChoice(choose)) return null;
  return optionId === "front" ? "Enter play on side A (Lore): lowers staging Threat" : "Enter play on side B (Tactics): no Restricted";
}

// Beorning Pony (305149:A:2): the row that pays a Tactics resource to add one of the discarded cards to the hand.
function ponyBranchWords(choose: ChooseInstruction, optionId: string): string | null {
  const instructions = choose.options.find((option) => option.id === optionId)?.instructions ?? [];
  const pays = instructions.find((instruction) => instruction.verb === "SpendResources");
  if (pays?.verb !== "SpendResources" || !instructions.some((instruction) => instruction.verb === "MoveCard" && instruction.to === "hand" && instruction.from?.includes("discard"))) return null;
  return `Spend ${pays.amount} ${pays.sphere ? `${pays.sphere[0]?.toUpperCase()}${pays.sphere.slice(1)} ` : ""}resource: add a discarded card to hand`;
}

/** The row of a branch of Wandering Spirit's two questions, or null when the choice is not one of them. */
export function havensBranchWords(choose: Extract<Instruction, { verb: "Choose" }>, optionId: string): string | null {
  const option = choose.options.find((entry) => entry.id === optionId);
  const first = option?.instructions[0];
  if (first?.verb === "ShiftInDiscard") return `Move it ${first.steps > 0 ? "up" : "down"} ${Math.abs(first.steps)} card${Math.abs(first.steps) === 1 ? "" : "s"} in your discard pile`;
  const pays = option?.instructions.find((instruction) => instruction.verb === "SpendResources");
  if (pays?.verb === "SpendResources" && option?.instructions.some((instruction) => instruction.verb === "MoveCard" && instruction.to === "removed")) return `Spend ${pays.amount} ${pays.sphere ? `${pays.sphere[0]?.toUpperCase()}${pays.sphere.slice(1)} ` : ""}resource and remove this card from the game to put the ally beside it into play`;
  if (option?.instructions.length === 0 && choose.options.some((entry) => entry.instructions.some((instruction) => instruction.verb === "MoveCard" && instruction.to === "removed"))) return "Keep it in your discard pile";
  // Legacy of Gondolin (304110:A:3): the card stays in play on the draw, so the row says only what it draws.
  if (first?.verb === "Draw" && option?.instructions.length === 1 && typeof first.amount === "number" && choose.options.some((entry) => entry.instructions.some((instruction) => instruction.verb === "Discard" && instruction.target.kind === "self"))) return `Draw ${first.amount} card${first.amount === 1 ? "" : "s"}`;
  return null;
}

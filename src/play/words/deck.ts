// The words of the deck family's verbs (src/catalog/families/deck.ts) inside a choice: what a branch of a Choose does ("Shuffle
// that player's discard pile into their deck"), and what a choosing
// verb asks for (a card to play from a discard pile, cards chosen up to a number).
import type { Instruction, InstructionOf } from "../../catalog/boundary.ts";

import type { PickWords } from "./choice.ts";
import { kindsOf } from "./list.ts";
import { filterArticle, filterNoun } from "./filter.ts";

type DeckVerb = InstructionOf<| "MoveCard"
      | "GivePicked"
      | "SwapPicked"
      | "ShuffleDiscardIntoDeck"
      | "ShuffleHandIntoDeck"
      | "ShuffleSetAsideIntoDeck"
      | "DiscardFromDeck"
      | "AddToX"
      | "ActAs"
      | "PlayFrom"
      | "ReduceNextDoomed"
      | "KeepOpeningHand"
      | "ReducePlayCost">;

function cardWords(card: string | undefined): string {
  switch (card) {
    case "self":
      return "this card";
    case "subject":
    case "other":
      return "that card";
    case "host":
      return "the attached card";
    default:
      return "it";
  }
}

function amountWords(amount: unknown): string {
  return typeof amount === "number" ? String(amount) : "X";
}

/** One of the deck family's instructions in words, or null when it is not one of them or adds nothing to decide on. */
export function deckWords(instruction: Instruction): string | null {
  const verb = instruction as DeckVerb;
  switch (verb.verb) {
    case "MoveCard": {
      const card = cardWords(verb.card);
      switch (verb.to) {
        case "hand":
          return `return ${card} to its owner's hand`;
        case "deckTop":
          return `put ${card} on top of its owner's deck`;
        case "deckBottom":
          return `put ${card} on the bottom of its owner's deck`;
        case "deckShuffle":
          return `shuffle ${card} into its owner's deck`;
        case "discard":
          return `discard ${card}`;
        case "removed":
          return `remove ${card} from the game`;
      }
      return null;
    }
    case "GivePicked":
      return "add it to that player's hand";
    case "SwapPicked":
      return "switch those two cards";
    case "ShuffleDiscardIntoDeck":
      return verb.who === "picked" ? "shuffle that player's discard pile into their deck" : "shuffle your discard pile into your deck";
    case "ShuffleSetAsideIntoDeck":
      return "shuffle a set-aside card into your deck";
    case "ShuffleHandIntoDeck":
      return verb.keepPicked ? "shuffle the rest of your hand into your deck" : "shuffle your hand into your deck";
    case "DiscardFromDeck": {
      const amount = amountWords(verb.amount);
      return `discard the top ${amount === "1" ? "card" : `${amount} cards`} of your deck`;
    }
    case "PlayFrom": {
      // Send for Help (Leadership, 11211:A:2) plays from the top cards of the player's own deck.
      // Need Brooks No Delay (300020:A:2) offers a non-unique card of cost 2 or less and a unique one of cost 3 or less: each branch says its own.
      if (verb.pick.from === "deck") return `play ${filterArticle(filterNoun(verb.pick, "card"))} from the top ${verb.pick.top ?? "few"} cards of your deck${verb.free ? " for no cost" : ""}`;
      return verb.free ? "play a card from a discard pile for no cost" : "play a card from your discard pile";
    }
    case "ReduceNextDoomed":
      return `reduce the Doomed value of the next Doomed event you play ${verb.until === "endOfPhase" ? "this phase" : "this round"} by ${verb.amount}`;
    case "KeepOpeningHand":
      return "keep your opening hand";
    case "ReducePlayCost":
      return `reduce its cost by ${verb.amount}`;
    case "AddToX":
    case "ActAs":
      return null;
    default:
      return null;
  }
}

// The cards an effect discarded, chosen one at a time (Lay of the Nauglamír, 304106:A:2): the kind, the traits and the cost the card names, or the shuffle back into the deck.
function lookedEachWords(asked: Extract<Instruction, { verb: "Each" }>): { verb: string; prompt: string } | null {
  if (asked.pick.looked !== true || asked.pick.from !== "discard") return null;
  const count = asked.upTo === "any" ? "any number" : `up to ${typeof asked.upTo === "number" ? asked.upTo : "X"}`;
  if (asked.instructions[0]?.verb === "PutOnDeck") return { verb: "Shuffle in", prompt: `Choose ${count}${asked.upTo === "any" ? " of" : ""} the cards discarded by this effect to shuffle back into your deck, one at a time. Done stops.` };
  const kind = asked.pick.cardType == null ? "cards" : kindsOf(asked.pick.cardType);
  const traits = (asked.pick.traits ?? []).join(" or ");
  const cost = asked.pick.maxCost == null ? "" : ` of cost ${asked.pick.maxCost} or less`;
  return { verb: "Put into play", prompt: `Choose ${count} ${traits === "" ? "" : `${traits} `}${kind}${cost} discarded by this effect to put into play, one at a time. Done stops.` };
}

/** What one of the family's choosing verbs asks for (the verb for the button and a prompt), or null when it is not one. */
export function deckPickWords(asked: Instruction, cardName?: (cardId: string) => string): { verb: string; prompt: string } | null {
  switch (asked.verb) {
    case "Each":
      if (asked.upTo == null) return null;
      const looked = lookedEachWords(asked);
      if (looked) return looked;
      // The kind it chooses ("Choose up to 2 allies", Narya 11015:A:3); an amount the engine reads is X.
      const most = typeof asked.upTo === "number" ? String(asked.upTo) : "X";
      return { verb: "Choose", prompt: asked.upTo === "any" ? `Choose any number of ${kindsOf(asked.pick.type)}, one at a time. Done stops.` : `Choose up to ${most} ${asked.upTo === 1 ? asked.pick.type : kindsOf(asked.pick.type)}, one at a time. Done stops.` };
    case "PlayFrom":
      if (asked.card) return { verb: "Attach", prompt: `Choose the card to attach ${cardName ? cardName(asked.card) : "it"} to.` };
      if (asked.pick.from === "deck") return { verb: "Play", prompt: `Choose a card from the top ${asked.pick.top ?? "few"} cards of your deck to play${asked.free ? " for no cost" : ""}.` };
      return { verb: "Play", prompt: "Choose a card to play from the discard pile." };
    default:
      return null;
  }
}

type PickInstruction = InstructionOf<"Pick">;

// A pick of the top cards of the picker's own deck (Send for Help (Leadership), 11211:A:2): its size, or null when the pick is not one.
const topOfDeck = (instruction: Instruction | undefined): number | null => (instruction?.verb === "Pick" && instruction.pick.from === "deck" && instruction.pick.top != null ? instruction.pick.top : null);

/** A Pick of the deck family whose use the instruction after it tells: the player who searches the top cards of their deck (a Choose after ActAs whose branches pick from the top N cards), and the card drawn from them
 * (a Pick of the top N cards, then MovePicked to the hand). `after` is what follows `next`. Null for any other Pick. */
export function deckPickThenWords(pick: PickInstruction, next: Instruction, after: readonly Instruction[] | undefined): PickWords | null {
  if (next.verb === "ActAs" && pick.pick.type === "player") {
    const choice = after?.[0];
    const top = choice?.verb === "Choose" ? choice.options.map((option) => (option.requires?.kind === "canPick" ? topOfDeck({ verb: "Pick", pick: option.requires.pick }) : null)).find((size) => size != null) : null;
    return top != null ? { verb: "Choose", prompt: `Choose the player who searches the top ${top} cards of their deck for a card.` } : null;
  }
  const top = topOfDeck(pick);
  if (next.verb === "MovePicked" && next.to === "hand" && top != null) return { verb: "Draw", prompt: `Choose a card from the top ${top} cards of your deck to draw.` };
  return null;
}

/** A whole branch of the deck family: drawing a card of the top N cards of your deck ("Draw a card from the top 10 cards of your deck"). Null for any other branch. */
export function deckBranchWords(instructions: readonly Instruction[]): string | null {
  const [pick, move, ...rest] = instructions;
  const top = topOfDeck(pick);
  if (top == null || pick?.verb !== "Pick" || move?.verb !== "MovePicked" || move.to !== "hand" || rest.length !== 0) return null;
  // Blue Staff's search (308007:A:2) offers a side quest or a Spell card: each branch names its card.
  const kind = pick.pick.cardType === "player-side-quest" ? "side quest" : (pick.pick.cardType ?? "card");
  return `Draw ${filterArticle(filterNoun(pick.pick, kind))} from the top ${top} cards of your deck`;
}

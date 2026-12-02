// Rules: hob.riddles, hob.riddles-steps-2-and-3 (data/rules/entries.json); ledger lines 131075:A:2, 131076:A:2, 131077:A:2, 131079:A:2, 131080:A:2, 131081:A:2, 131082:A:2, 131083:A:2, 131084:A:1. The words of a riddle: the branches of the choice a riddle card offers when it is revealed, and the waits of
// an answered riddle (the items the first player names, Bilbo's Magic Ring, the type Not Fair! Not Fair! asks), each saying its number, whose it is and the deck it is about (docs/design-system-table.md, Choice tray).
import type { Instruction } from "../../../../catalog/boundary.ts";

import type { ReduceContext } from "../../../../rules/interpret/interpret.ts";
import type { ScenarioState } from "../../../../rules/core/state.ts";
import { ringReady } from "../../../../rules/families/riddles/area.ts";
import { riddleResult } from "../../../../rules/families/riddles/answer.ts";
import { riddleOf } from "../../../../rules/families/riddles/conditions.ts";
import type { AskedWords } from "../../asks.ts";
import type { ChoiceNames } from "../../choice.ts";
import { seatSays } from "../../seat.ts";

/** One instruction of the riddles family in words, as a branch of a Choose says it, or null when it is not one of its verbs that a branch holds. */
export function riddlesWords(instruction: Instruction): string | null {
  switch (instruction.verb) {
    case "AnswerRiddle":
      return "answer the riddle on this card: name the items, then your deck is shuffled and its top cards are discarded";
    case "ResolveNormally":
      return "resolve this card as any other card";
    // Where Isss It? (905707:A:1): the card prints no "Do not deal a shadow card", so one is dealt; at stage 3 Gollum attacks from where he is engaged.
    case "GollumAttacksBilbo":
      return instruction.shadow === true ? "Gollum attacks Bilbo Baggins and is dealt a shadow card. Only Bilbo can defend" : "Gollum attacks Bilbo Baggins. No shadow card is dealt. Only Bilbo can defend";
    default:
      return null;
  }
}

const ITEM_WORDS = { type: "a card type", sphere: "a sphere", cost: "a cost from 0 to 6", title: "the title of one of your cards", trait: "a Trait of one of your cards" } as const;

/** The words of the wait of an answered riddle or of Not Fair! Not Fair! (the verbs RiddleStep and NameEncounterType), or null for any other instruction. `queue`: the instructions that follow the asked one. */
export function riddleAsk(instruction: Instruction, queue: readonly Instruction[], game: ScenarioState, ctx: ReduceContext, names: ChoiceNames): AskedWords | null {
  const says = seatSays(game);
  if (instruction.verb === "NameEncounterType") {
    const count = queue.find((item) => item.verb === "DiscardEncounterTop");
    const top = count?.verb === "DiscardEncounterTop" && typeof count.count === "number" ? count.count : 3;
    return { verb: "Name", ...says.owned, prompt: says.say(`name a card type. The top ${top} cards of the encounter deck are discarded. Stage 2 keeps its progress, since it cannot be removed except by answering riddles.`) };
  }
  if (instruction.verb !== "RiddleStep") return null;
  const card = game.cards[instruction.card];
  const riddle = card ? riddleOf(ctx, card.code) : undefined;
  const title = card ? names.card(card.id) : "The riddle";
  if (instruction.step === "name" && instruction.item) {
    const at = riddle ? riddle.names.indexOf(instruction.item) + 1 : 1;
    const of = riddle?.names.length ?? 1;
    const part = of > 1 ? ` (${at} of ${of})` : "";
    const discard = riddle?.discard ?? 1;
    const then = discard === 1 ? "its top card is discarded: if it matches every name, it puts 1 progress on stage 2." : `its top ${discard} cards are discarded: each one that matches every name puts 1 progress on stage 2.`;
    return { verb: "Name", ...says.owned, prompt: `${says.titled(title, `name ${ITEM_WORDS[instruction.item]} for its riddle${part}.`)} Then your deck is shuffled and ${then}` };
  }
  if (instruction.step === "ring") {
    const ready = ringReady(game, ctx);
    const held = ready?.bilbo.resources ?? 0;
    const spend = ready?.spend ?? 1;
    const more = ready?.discard ?? 1;
    // What the riddle found so far comes first: the player decides whether to pay on it.
    const { cards, hits } = riddleResult(game, ctx);
    const found = cards.length === 0 ? "" : `Discarded: ${cards.map((card) => `${names.card(card.id)} (${card.match ? "match" : "no match"})`).join(", ")}. ${hits} of ${cards.length} matched. `;
    const stop = hits === 0 ? "Stop: no match, Gollum attacks Bilbo" : `Stop: ${hits} progress on stage 2`;
    return {
      verb: "Choose",
      ...says.owned,
      title: "Bilbo's Magic Ring",
      prompt: says.titled("Bilbo's Magic Ring", `${found}Only the first player may use it. Spend ${spend} Baggins resource (Bilbo holds ${held}) to discard ${more} more ${more === 1 ? "card" : "cards"} from your deck? It is checked for a match like the others.`),
      labels: { ring: `Spend ${spend} Baggins resource: discard ${more} more ${more === 1 ? "card" : "cards"}`, stop },
    };
  }
  return null;
}

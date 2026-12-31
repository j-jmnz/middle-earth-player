// Rules: rr.step-2-2, rr.resource-match, mec109.the-fellowship-sphere, rr.unique-cards, rr.triggered-ability, rr.action-windows (data/rules/entries.json).
//
// Why a card in the hand does not glow, in one line for its preview: the engine's own refusal in the player's words, or that
// its heroes cannot pay for it yet. Read only when the player taps a card a moment does not ask about; nothing here decides
// what is legal (the reducer does).
import { playWindowReason } from "../../../rules/player/planning.ts";
import { fewestHeroesIn } from "../../../rules/player/cost-rules.ts";
import { playsOntoHost, printedOf } from "../../../rules/core/printed.ts";
import { reduce, type ReduceContext, type ScenarioState } from "../../../rules/engine/reduce.ts";

import { blankingSource } from "../../../rules/families/attachments/entering.ts";
import { valeRefusal } from "../../readouts/against-the-shadow/vale.ts";

import { eventWhy } from "./event-why.ts";
import { playRequest } from "../pay.ts";
import { playSlack, playStop } from "./play-stop.ts";
import type { Sheet } from "../sheet-types.ts";

const SPHERE_WORD: Readonly<Record<string, string>> = { leadership: "Leadership", tactics: "Tactics", spirit: "Spirit", lore: "Lore", fellowship: "Fellowship", baggins: "Baggins", neutral: "Neutral" };
// The plural a card type is named by in the planning-phase refusals.
const PLANNING_PLAYED: Readonly<Record<string, string>> = { ally: "Allies", attachment: "Attachments", treasure: "Treasures", "player-side-quest": "Side quests" };

// A Fellowship-sphere card is paid only by a Fellowship hero, and such a hero is used only in the saga scenarios
// (mec109.the-fellowship-sphere), where the first player always has one. With none at the table the card can never be paid
// for in this game, so the note says why instead of only that no hero matches (a saga deck dealt in another scenario).
const FELLOWSHIP_OUTSIDE_SAGA = "Only a Fellowship hero can pay for it, and those play only in the Lord of the Rings saga scenarios.";

function fellowshipHeroInPlay(game: ScenarioState, ctx: ReduceContext): boolean {
  return game.seats.some((seat) => seat.heroes.some((id) => {
    const hero = game.cards[id];
    return hero != null && printedOf(ctx.cards, hero.code).sphere === "fellowship";
  }));
}

/**
 * Why the hand card cannot be played now, or null when it can (or is not in the hand). A card of the discard pile has a reason only when its
 * text lets the seat play it from there now and its cost or its host stops it (Elven-light, 10145:A:1).
 */
export function whyNotPlayable(game: ScenarioState, ctx: ReduceContext, cardId: string, cardName: (id: string) => string, seatNames: readonly string[] = []): string | null {
  const card = game.cards[cardId];
  if (!card || (card.zone !== "hand" && card.zone !== "deck" && card.zone !== "discard")) return null;
  if (card.zone === "discard" && (card.controller !== game.activeSeat || playWindowReason(game, cardId, ctx) != null)) return null;
  const printed = printedOf(ctx.cards, card.code);
  const sphere = printed.sphere ? (SPHERE_WORD[printed.sphere] ?? printed.sphere) : "";
  if (game.lost || game.stageCleared) return null;
  // At an online table the other player's card says whose it is (the seats' names); in local play the line says whose turn it is.
  if (card.controller !== game.activeSeat && game.window != null) {
    const owner = card.controller == null ? undefined : seatNames[card.controller];
    return owner ? `${owner}'s card. Only ${owner} can play it.` : "It is another player's turn to act.";
  }
  const refused = playWindowReason(game, cardId, ctx);
  if (refused) {
    // "You must use resources from 3 different heroes' pools" (01036:A:1): the engine counts the pools that can pay.
    const fewest = fewestHeroesIn(refused);
    if (fewest != null) {
      const pools = playRequest(game, ctx, cardId)?.pools.filter((pool) => pool.max > 0).length ?? 0;
      return `It is paid from ${fewest} different heroes. ${pools} of yours can pay.`;
    }
    switch (refused) {
      case "That intent is not legal in this window":
        if (printed.type === "ally" || printed.type === "player-side-quest" || playsOntoHost(printed)) return `${PLANNING_PLAYED[printed.type] ?? "Cards"} are played in the planning phase.`;
        return game.window ? "Nothing can be played at this point." : "Nothing can be played right now.";
      case "Only the active player plays allies and attachments now":
        return `${PLANNING_PLAYED[printed.type] ?? "Allies and attachments"} are played in your own planning turn.`;
      case "A second copy of that unique card cannot enter play":
        return `${cardName(cardId)} is unique and a copy is already in play.`;
      case "No hero matches that card's sphere":
        return printed.sphere === "fellowship" && !fellowshipHeroInPlay(game, ctx) ? FELLOWSHIP_OUTSIDE_SAGA : `No ${sphere} hero is in play to pay for it.`;
      case "That card cannot be played":
        return printed.type === "event" ? "It's a Response. Play it when its moment comes." : "It can't be played.";
      case "That card is not in hand":
        return "It's not in your hand.";
      case "The top card of the deck was already played from this phase":
        return "You already played a card from the top of your deck this phase. You can play another next phase.";
      case "That card cannot be played now":
      case "That card's play restriction is not met":
        return eventWhy(game, ctx, cardId) ?? "Its condition isn't met right now.";
      case "That card has no legal target":
        return `It has no legal target now.${valeRefusal(game, ctx, cardId, printed.type === "attachment")}${blankRefusal(game, ctx, card.code)}`;
      default:
        // A family's own words may end their sentence already.
        return refused.endsWith(".") ? refused : `${refused}.`;
    }
  }
  const stop = playStop(game, ctx, cardId);
  if (stop == null) return null;
  return stop.kind === "host" ? `No card can take it now.${valeRefusal(game, ctx, cardId, true)}${blankRefusal(game, ctx, card.code)}` : costWords(stop.total, stop.have, printed.sphere);
}

// Why no card takes an attachment that would enter play blank: the location that blanks it (02084, 12103 and 907104 all say "While ~ is the active location").
function blankRefusal(game: ScenarioState, ctx: ReduceContext, code: string): string {
  const source = blankingSource(game, code, ctx);
  return source ? ` Attachments are blank while ${printedOf(ctx.cards, source.code).name} is active.` : "";
}

// "It costs 3. Your Spirit heroes have 1 resource."
function costWords(total: number, have: number, sphere: string | null | undefined): string {
  const whose = sphere === "neutral" || sphere == null ? "Your heroes have" : `Your ${SPHERE_WORD[sphere] ?? sphere} heroes have`;
  return `It costs ${total}. ${whose} ${have} ${have === 1 ? "resource" : "resources"}.`;
}

/**
 * Why a sheet the player is about to open asks for a payment the pools cannot make, or null. A payment sheet for playing a card or
 * using an Action or Response whose pools (with what lowers the cost as it is paid) hold less than its cost is refused, and so is
 * an attachment's host pick when no host can be paid for: the table plays the reject haptic and shows these words instead of
 * opening a sheet that cannot be met (rr.cost: a cost must be paid in full).
 */
export function cannotPay(game: ScenarioState, ctx: ReduceContext, sheet: Sheet): string | null {
  if (sheet.kind === "pick") {
    const nexts = sheet.options.flatMap((item) => ("next" in item && item.next ? [item.next] : []));
    if (nexts.length === 0 || nexts.length < sheet.options.length) return null;
    const reasons = nexts.map((next) => cannotPay(game, ctx, next));
    return reasons.every((reason) => reason != null) ? (reasons[0] ?? null) : null;
  }
  if (sheet.kind !== "distribute" || sheet.purpose.kind === "archery") return null;
  const cardId = sheet.purpose.cardId;
  const card = game.cards[cardId];
  if (!card) return null;
  const have = sheet.options.reduce((sum, item) => sum + (item.max ?? 0), 0);
  const slack = sheet.purpose.kind === "play" ? playSlack(game, ctx, cardId) : 0;
  return have + slack >= sheet.total ? null : costWords(sheet.total, have, printedOf(ctx.cards, card.code).sphere);
}

/**
 * Why a character the open pick veils cannot be chosen, in the engine's own refusal (dcce.ship-enemies, dcce.ship-objectives): only a ship defends against a ship-enemy's attack, a ship attacks
 * only a ship-enemy. Null when the card is one of the pick's options, is not a character of the acting seat, or the engine would take it, and in every game outside the sea family
 * (`sea` absent), where a veiled card says nothing. The table adds no words of its own.
 */
export function whyNotChosen(game: ScenarioState, ctx: ReduceContext, cardId: string, sheet: Sheet | null): string | null {
  const card = game.cards[cardId];
  if (!card || !sheet || game.sea == null || card.controller !== game.activeSeat || game.lost || game.stageCleared) return null;
  if (sheet.kind !== "pick" && sheet.kind !== "multi") return null;
  if (sheet.options.some((item) => item.id === cardId)) return null;
  const type = printedOf(ctx.cards, card.code).type;
  if (type !== "hero" && type !== "ally" && type !== "objective") return null;
  const attempt =
    sheet.kind === "multi" && sheet.build.kind === "attack"
      ? ({ type: "DeclareAttackers", enemyId: sheet.build.enemyId, attackerIds: [cardId] } as const)
      : sheet.kind === "pick" && game.window?.kind === "defense"
        ? ({ type: "DeclareDefender", defenderId: cardId } as const)
        : null;
  if (!attempt) return null;
  const refused = reduce(game, attempt, ctx);
  return refused.ok ? null : `${refused.reason}.`;
}

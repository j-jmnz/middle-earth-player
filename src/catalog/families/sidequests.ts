// The vocabulary player side quests, contracts, encounter-keyword player cards and the victory display adds to effect records: simple verbs, triggers and stat flags.
// effect-schema-verbs.ts, effect-schema.ts and effect-schema-stats.ts compose them.
import { z } from "zod";

import type { CatalogFamily } from "../family-manifest.ts";
import { verbFlags } from "../verb-flags.ts";
import { when } from "../effect-schema-conditions.ts";
import { pickSchema } from "../effect-schema-pick.ts";

// A deckbuilding rule a contract prints on its side A (src/catalog/deck-rules.ts reads them): `noCards`, "Your deck cannot include
// ally cards"; `copies`, no more than this many copies of a title; `heroes`, how many starting heroes (and, with `differentSpheres`,
// each of a different sphere); `size`, the deck holds at least `min` or exactly `exactly` cards; `perSphere`, exactly this many
// cards of each of the Leadership, Lore, Spirit and Tactics spheres; `contracts`, the deck may hold up to `max` different contracts ("you can choose 2
// additional contracts for this game", 503069:A:1; the rules of every contract in the deck apply, and rules that contrast refuse the deck).
export const deckRuleSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("noCards"), type: z.enum(["ally", "attachment"]) }),
  z.strictObject({ kind: z.literal("copies"), max: z.number().int().positive() }),
  z.strictObject({ kind: z.literal("heroes"), max: z.number().int().positive(), differentSpheres: z.boolean().optional() }),
  z.strictObject({ kind: z.literal("size"), min: z.number().int().positive().optional(), exactly: z.number().int().positive().optional() }),
  z.strictObject({ kind: z.literal("perSphere"), count: z.number().int().positive() }),
  z.strictObject({ kind: z.literal("contracts"), max: z.number().int().positive() }),
  // A player card that prints its own deckbuilding rule (Fangs in the Dark): `notInDeck`, "Cannot be included in a deck" (the Ring Walls); `traitCards`, the deck holds at least `min` other cards with the trait ("unless you also include at least 3 Oathbreaker cards",
  // 309049:A:1); `onePlayer`, no other player's deck holds a copy ("if another player has included this card in their deck", read where the seats' decks are known: campaign/briefing.ts).
  z.strictObject({ kind: z.literal("notInDeck") }),
  z.strictObject({ kind: z.literal("traitCards"), trait: z.string().min(1), min: z.number().int().positive() }),
  z.strictObject({ kind: z.literal("onePlayer") }),
  // `halves`: the deck cards (no hero, contract or player objective) are exactly half of the first type and half of the second ("Your deck must be exactly half allies and half attachments", 505062:A:1): no other card, and as many of one as of the other.
  // `twoTraits`: "Choose two traits, A and B. Each of your starting heroes and each ally in your deck must have either the printed A or B trait, but cannot have both. You must have at least 1 starting hero and 10 allies in your deck with each trait" (300085:A:1): the deck has a pair of traits that meets it (src/catalog/deck-rules.ts).
  z.strictObject({ kind: z.literal("twoTraits"), heroes: z.number().int().positive(), allies: z.number().int().positive() }),
  z.strictObject({ kind: z.literal("halves"), types: z.tuple([z.enum(["ally", "attachment", "event"]), z.enum(["ally", "attachment", "event"])]) }),
]);
export type DeckRule = z.infer<typeof deckRuleSchema>;

const VERBS = [
  // Constant on a card that goes to the victory display ("Limit 3 copies of ~ in the victory display"): the display holds at
  // most `copies` of its title. A copy that would be added beyond that goes to its owner's discard pile instead
  // (src/rules/families/sidequests/victory.ts).
  z.strictObject({ verb: z.literal("VictoryLimit"), copies: z.number().int().positive(), ...when }),
  // The actor is eliminated from the game by a card effect ("At the end of the round, you are eliminated from the game",
  // rr.player-elimination).
  z.strictObject({ verb: z.literal("EliminatePlayer"), ...when }),
  // Constant on a card in hand ("Limit 2 copies of ~ in play"): it cannot be played while this many copies of its title are in
  // play (src/rules/families/sidequests/play.ts).
  z.strictObject({ verb: z.literal("InPlayLimit"), copies: z.number().int().positive(), ...when }),
  // The source card is removed from the campaign pool ("add ~ to the victory display and remove it from the campaign pool"): the
  // campaign log drops it when the scenario is won.
  z.strictObject({ verb: z.literal("RemoveFromCampaignPool"), ...when }),
  // Constant on a player card ("Encounter."): the card is not part of its player's drawn deck. At the start of the game it is set
  // aside, still its owner's card; a player card effect shuffles it into the encounter deck, where it is revealed like an
  // encounter card (src/rules/families/sidequests/encounter.ts).
  z.strictObject({ verb: z.literal("EncounterKeyword"), ...when }),
  // Shuffles one set-aside copy of the card with this code into the encounter deck ("Shuffle 1 of your set aside Ranger of the
  // North allies into the encounter deck"): the actor's own copy with `own`, any player's otherwise. Nothing happens with none.
  // Run by a quest card's Setup inside its ForEachPlayer ("shuffle 1 'Sacked!' card per player back into the encounter deck", 02035:A:1). `all`: every set-aside copy goes ("Shuffle the encounter discard pile and each copy of Great Barrow into the encounter deck", 148003:A:1).
  verbFlags(z.strictObject({ verb: z.literal("ShuffleSetAsideIntoEncounterDeck"), code: z.string().min(1), own: z.boolean().optional(), all: z.literal(true).optional(), into: z.enum(["top", "deck"]).optional(), ...when }), { setupRuns: "inForEachPlayer" }),
  // The source card, an Encounter-keyword player card just revealed into the staging area, enters the play area of the player
  // `who` names (the last picked player, the actor or the first player): ready, or `committed` to the quest, still its owner's card.
  z.strictObject({ verb: z.literal("TakeRevealedCard"), who: z.enum(["picked", "actor", "firstPlayer"]), committed: z.boolean().optional(), ...when }),
  // The source card is flipped over: side A becomes side B and side B side A ("flip this card over"). `flipped` is announced about
  // it. A contract's records name their side in their line ids (`21074:B:1`) and carry a `faceUp` condition for it.
  z.strictObject({ verb: z.literal("FlipCard"), ...when }),
  // The actor's loot deck is built from the cards they chose at deckbuilding (StartSeat.loot), shuffled and set aside under the
  // contract (The Burglar's Turn, src/rules/families/sidequests/loot.ts). `size` different cards of `type` with one of `traits`
  // ("Choose 14 different Item or Artifact attachments"): the deck screens and the briefing take them from the deck's side deck
  // (src/catalog/loot.ts).
  z.strictObject({ verb: z.literal("BuildLootDeck"), size: z.number().int().positive(), type: z.string().min(1), traits: z.array(z.string().min(1)).min(1), ...when }),
  // The top card of the actor's loot deck is attached faceup to the location the answered event is about, as a guarded objective:
  // out of play under that location until it is explored.
  z.strictObject({ verb: z.literal("AttachLoot"), ...when }),
  // Constant on a card in play: its controller cannot play, or put into play, a card that matches `pick` ("You cannot play
  // non-unique allies or put non-unique allies into play"). A card in a hand, a deck or a discard pile is read from its owner's side.
  // `anyPlayer`: the card bars every player, whoever controls it ("players cannot play attachments or allies", 12092:B:1, 12093:B:1), from playing a matching card from their hand; a card
  // put into play is not played (rr.play-and-put-into-play), so it is left alone. Without it only the controller is barred, from playing and from putting into play.
  z.strictObject({ verb: z.literal("CannotPlay"), pick: pickSchema, anyPlayer: z.literal(true).optional(), ...when }),
  // Constant on a card in play: the first card that matches `pick` its controller plays on each of their heroes each round costs
  // `amount` less ("Reduce the cost of the first restricted attachment you play on each of your heroes each round by 1").
  z.strictObject({ verb: z.literal("ReduceFirstOnEachHero"), pick: pickSchema, amount: z.number().int().positive(), ...when }),
  // Constant on a contract: a deckbuilding rule of its side A (src/catalog/deck-rules.ts). It does nothing in a game.
  z.strictObject({ verb: z.literal("DeckRule"), rule: deckRuleSchema, ...when }),
] as const;

const TRIGGERS = [
  // About a side quest: its progress reached its quest points and it was defeated. A player side quest in the victory display or
  // its owner's discard pile hears it ("Response: When this stage is defeated, ...").
  "questDefeated",
  // About a side quest: it is being defeated and is still in play, so what it holds in force still holds ("When this quest is defeated", rr.when). The record's instructions run at once, before the card is added to the victory display (families/sidequests/defeating.ts).
  "questDefeating",
  // About a card: it was flipped over (the FlipCard verb); a contract hears "When this card is flipped to this side".
  "flipped",
] as const;

const FLAGS = [
  // On a seat: its threat cannot be reduced by player card effects (1), or by those of cards that are not contracts (2).
  "noThreatReduction",
  // Held by a seat until the end of the round: the option of Council of the Wise (22091:A:2) already taken this round.
  "councilThreat",
  "councilDraw",
  "councilResource",
] as const;

export const manifest = { name: "sidequests", verbs: VERBS, triggers: TRIGGERS, flags: FLAGS } as const satisfies CatalogFamily;

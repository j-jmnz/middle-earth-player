import type { Ask } from "../asks.ts";

// The choice words of The Nine are Abroad (alep-standalone-scenarios part 2), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-nine-are-abroad --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-nine-are-abroad` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {
  // 501040:forced:1, 501041:forced:1, 501042:forced:1 (the searched locations): the first player places the location on a region with the Trait that holds no copy of it.
  "501040:forced:1 @0 PlaceOnRegion": { note: "{card} enters play: choose a River region without a copy of it to place it on.", title: "Place {card} on a River region", verb: "Place" },
  "501041:forced:1 @0 PlaceOnRegion": { note: "{card} enters play: choose a Coastland region without a copy of it to place it on.", title: "Place {card} on a Coastland region", verb: "Place" },
  "501042:forced:1 @0 PlaceOnRegion": { note: "{card} enters play: choose a Road region without a copy of it to place it on.", title: "Place {card} on a Road region", verb: "Place" },
  // 501016:forced:1 (Nameless Fear): the first player chooses the hero that takes the 5 damage.
  "501016:forced:1 @1 Pick": { note: "{card}: the first player chooses a hero to take 5 damage.", verb: "Damage" },
  // 501039:forced:2, 501041:forced:2, 501042:forced:2 (explored locations): the first player resolves the effect, so the pick only names that player.
  "501039:forced:2 @1 Pick": { note: "{card} is explored: the first player resolves its effect.", verb: "Continue" },
  "501041:forced:2 @1 Pick": { note: "{card} is explored: the first player resolves its effect.", verb: "Continue" },
  "501042:forced:2 @1 Pick": { note: "{card} is explored: the first player resolves its effect.", verb: "Continue" },
  // 501040:forced:2 (The Anduin River): the first player shuffles up to 2 cards from their discard pile into their deck.
  "501040:forced:2 @1 Each": { note: "{card}: the first player chooses up to 2 cards in their discard pile to shuffle into their deck, one at a time. Done stops.", verb: "Shuffle in" },
  // 501042:forced:2 (Old North-South Road): the first player may add 1 of the 2 discarded cards to their hand.
  "501042:forced:2 @4 Each": { note: "{card}: the first player may add 1 of the 2 cards just discarded from their deck to their hand. Done stops.", verb: "Take" },
  // 501050:response:1 (Charter the Dream-chaser): after the move, a location on the new region takes 4 progress.
  "501050:response:1 @2 Pick": { note: "{card} is defeated: choose a location on your new region to place 4 progress on.", verb: "Place" },
  // 501025:shadow:1 (The Eighth Rider): the player discards 1 copy in play of the card just discarded from their deck.
  "501025:shadow:1 @1 DiscardCopiesOfDiscarded": { owned: true, note: "{card}: choose 1 copy in play of the card just discarded from your deck to discard.", verb: "Discard" },
  // 501026:shadow:1 (The Ninth Rider, shadow): Shadow: Discard the top card of the encounter deck. If it is a non-unique enemy, engage it.
  "501026:shadow:1 @1 Pick": { owned: true, note: "{card}: choose a non-unique enemy among the cards just discarded from the encounter deck. It is put into play engaged with you.", verb: "Engage" },
  // 501034:forced:1 (Anfalas Pillager, forced): Forced: After Anfalas Pillager attacks, move 1 resource from a hero you control to Anfalas Pillager.
  "501034:forced:1 @0 Pick": { owned: true, note: "{card}: choose a hero you control with resource tokens. 1 resource moves from that hero to {card}.", verb: "Move" },
  "501034:forced:1 @1 Pick": { owned: true, note: "{card} attacked: it takes the resource moved from your hero.", verb: "Move" },
  // 501045:shadow:1 (Ash Nazg Durbatulûk, shadow): Shadow: For each attachment you control, either exhaust it, discard it, or deal 1 damage to its attached character.
  "501045:shadow:1 @0.0 damage": { label: "Deal 1 damage to the character it is attached to" },
  // 501047:shadow:1 (Ash Nazg Thrakatulûk, shadow): Shadow: Either engage a non-unique enemy on a region other than your current region, or discard the top 3 cards of the encounter deck and engage the topmost non-unique enemy in the encounter discard pile.
  "501047:shadow:1 @0.engage.0 Pick": { owned: true, note: "{card}: choose a non-unique enemy in the staging area on a region other than your current region. It engages you.", verb: "Engage" },
  "501047:shadow:1 @0.discard.1 Pick": { owned: true, note: "{card}: choose the topmost non-unique enemy in the encounter discard pile. It is put into play engaged with you.", verb: "Engage" },
  // 501052:forced:1 (Rhûn, forced): Forced: At the end of the round, discard the top card of the encounter deck. If that card is a non-unique enemy, reveal it.
  "501052:forced:1 @1 Pick": { note: "{card}: choose a non-unique enemy among the cards just discarded from the encounter deck. It is revealed.", verb: "Reveal" },
};

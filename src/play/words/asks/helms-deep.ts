import type { Ask } from "../asks.ts";

// The choice words of Helm's Deep (the-two-towers part 2), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario helms-deep --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=helms-deep` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {
  // 143072:A:1: "the players must choose": the first player answers for the group. The first option is the one a player who wants Poisoned Counsels in their deck takes; the second bypasses stage 1B (its When Revealed never resolves).
  "143072:setup:1 @0 Choose": { note: "The King of the Golden Hall: {owner} chooses for all the players. Either each player shuffles 1 Poisoned Counsels into their deck, or advance to stage 2A (Assault on Helm's Deep), bypassing stage 1B." },
  "143072:setup:1 @0 counsels": { label: "Each player shuffles 1 Poisoned Counsels into their deck. Drawing it discards your hand; a copy still in your hand, deck or discard pile at the end is earned as a burden" },
  "143072:setup:1 @0 bypass": { label: "Advance to stage 2A, Assault on Helm's Deep, bypassing stage 1B. No player puts an ally into play from stage 1B" },
  // 143072:B:1: each player puts an ally from their hand into play whose sphere one of their heroes has; a neutral ally matches no sphere and a Fellowship hero has none.
  "143072:whenRevealed:1 @0.0 PutIntoPlayFromHand": { owned: true, note: "Stage 1B: put 1 ally from your hand into play that matches the sphere of 1 of your heroes. A neutral ally matches no sphere.", verb: "Put" },
  // 143034:A:2: the Shadow puts 1 progress on the active location (the only one), and the attacking enemy gets +1 Attack for each progress there.
  "143034:shadow:1 @0 Pick": { owned: true, note: "Wild Hillman's Shadow: place 1 progress on the active location. The attacking enemy gets +1 Attack for each progress there.", verb: "Place" },
  // 143044:A:2: the enemy in the staging area with the highest Attack attacks the revealing player (the pick offers only those that tie); no enemy there and Reckless Hate gains surge.
  "143044:whenRevealed:1 @0 Pick": { owned: true, note: "Reckless Hate: choose the enemy in the staging area with the highest Attack. It makes an immediate attack against you.", verb: "Attack" },
  // 143045:A:2 (the card is Peril, so the words speak to the one who reveals it): remove a token from The Defense of Helm's Deep (offered only while it holds one), or reveal 2 additional encounter cards.
  "143045:whenRevealed:1 @0 Choose": { note: "Night Without End: You either remove 1 resource token from The Defense of Helm's Deep, or reveal 2 additional encounter cards." },
  "143045:whenRevealed:1 @0 remove": { label: "Remove 1 resource token from The Defense of Helm's Deep" },
  "143045:whenRevealed:1 @0 reveal": { label: "Reveal 2 additional encounter cards" },
  // 143074:A:1: Helm's Gate is already in the staging area (the search found no other); the Pick makes it the active location.
  "143074:whenRevealed:1 @2 Pick": { note: "The Hosts of Isengard: choose the Helm's Gate in the staging area to make the active location, returning the previous one to the staging area.", verb: "Make active" },

  "143042:whenRevealed:1 @0 AttachToActiveLocation": { note: "{card}: choose the active location it attaches to. Each enemy gets +1 Threat.", verb: "Attach" },

  // Helm's Deep Nightmare (9068). 906805:A:3: the defending player chooses the attachment. 906808:A:2: each player exhausts a character, one ready character each.
  "906805:shadow:1 @0 Pick": { owned: true, note: "Hornburg Wall's Shadow: choose a non-objective attachment you control to discard.", verb: "Discard" },
  "906808:whenRevealed:1 @0.0 Pick": { owned: true, note: "Crippling Weariness: choose a ready character you control to exhaust. No player card effect readies a character this round.", verb: "Exhaust" },
  // 906803:A:1: the Forced effect resolves once for each shadow card dealt with no effect; each time the defending player chooses.
  "906803:forced:1 @0.0 Choose": { note: "Bloodied Berserker was dealt a shadow card with no effect. You either place 2 progress on the active location, or it makes an additional attack against you." },
  "906803:forced:1 @0.0 progress": { label: "Place 2 progress on the active location" },
  "906803:forced:1 @0.0 attack": { label: "Bloodied Berserker makes an additional attack against you, dealt a new shadow card" },
  // 906807:A:1: the second branch is a lasting effect: a location that enters the staging area later this round gets Archery 1 too.
  "906807:whenRevealed:1 @0 Choose": { note: "Rain of Arrows: Either remove 1 resource token from The Defense of Helm's Deep, or each staged location gets Archery 1 this round." },
  "906807:whenRevealed:1 @0 archery": { label: "Each location in the staging area, and each that enters it later this round, gains Archery 1 until the end of the round" },
};

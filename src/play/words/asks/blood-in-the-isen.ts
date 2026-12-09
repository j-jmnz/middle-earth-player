import type { Condition, PickSpec } from "../../../catalog/boundary.ts";
import { DESTROYED_BY } from "../asks-conditions.ts";
import type { Ask } from "../asks.ts";

// The choice words of Blood in the Isen (oaths-of-the-rohirrim part 9), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario blood-in-the-isen --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=blood-in-the-isen` prints each sentence.
// The questions no record holds (Grimrede's tax, Coordinated Assault's kinds, Heavy Losses' discards, the order of Forced effects under Chaos and Confusion) are worded in src/play/words/scenarios/blood-in-the-isen/choose.ts and words/forced-order.ts.
// Every either/or of an enemy's Forced effect is the engaged player's; Contested Battleground's is the first player's; a shadow's is the defending player's.
const OWN_HERO: PickSpec = { type: "hero", control: "you" };
// The picked hero is the player's last: its destruction eliminates the player (rr.player-elimination).
const LAST_HERO: Condition = { kind: "all", conditions: [{ kind: "matches", card: "picked", pick: OWN_HERO }, { kind: "count", pick: OWN_HERO, max: 1 }] };
const DAMAGE_CAUTION: NonNullable<Ask["caution"]> = { when: DESTROYED_BY(1), text: [{ when: LAST_HERO, text: "Tap again: {picked} is destroyed and you are eliminated" }, { text: "Tap again: {picked} is destroyed" }] };

// While Ealdwulf is in play every token removed from the Fords objective goes to him (306192:A:3).
const EALDWULF_IN_PLAY: Condition = { kind: "inPlay", code: "306192", is: true };
const REMOVE_ROW: Ask = { label: "Remove 1 token from the Fords", detail: [{ when: EALDWULF_IN_PLAY, text: "The token goes to Ealdwulf instead, and he gets 2 more hit points." }] };

// Heavy Losses (306204:A:1): the damage of a player who raised no threat, 1 on each of up to 3 different characters.
const HEAVY_DAMAGE: Ask = { owned: true, note: "Heavy Losses: you raised no threat. Choose a character you control to take 1 damage. Up to 3 different characters take 1.", verb: "Assign", caution: DAMAGE_CAUTION };

export const ASKS: Readonly<Record<string, Ask>> = {
  // 306197:forced:1 (Dunland Axe-hand, forced): Forced: After Dunland Axe-hand engages you, either remove 1 resource token from the Fords objective, or deal 2 damage among characters you control.
  "306197:forced:1 @0 Choose": { owned: true, note: "{card} engaged you. Choose: remove 1 resource token from the Fords objective, or deal 2 damage among characters you control." },
  "306197:forced:1 @0 remove": REMOVE_ROW,
  "306197:forced:1 @0 damage": { label: "Deal 2 damage among your characters", detail: "Put both on one character, or 1 on each of two. You choose them next." },
  "306197:forced:1 @0.damage.0 AssignDamage": { owned: true, note: "Dunland Axe-hand: assign {left} damage among characters you control, 1 at a time. Choose a character to take 1.", title: "{card}: assign {left}", verb: "Assign", caution: DAMAGE_CAUTION },
  // 306197:shadow:1 (Dunland Axe-hand, shadow): Shadow: Attacking enemy gets +3 Attack. You may discard X cards from your hand to reduce this amount by X.
  "306197:shadow:1 @1 Choose": { owned: true, note: "Shadow of Dunland Axe-hand: the attacking enemy gets +3 Attack. Discard 0 to 3 cards from your hand to reduce it by 1 for each." },
  "306197:shadow:1 @1 keep": { label: "Keep your hand: +3 Attack", detail: "The attacking enemy gets the full +3 Attack." },
  // The rows "discard 1" to "discard 3" and the cards they discard have a space in their id, which an entry's key cannot hold: src/play/words/scenarios/blood-in-the-isen/choose.ts words them.
  // 306198:forced:1 (Fleet-footed Dunlending, forced): Forced: After Fleet-footed Dunlending engages you, discard an attachment you control.
  "306198:forced:1 @0 Pick": { owned: true, note: "{card} engaged you. Choose an attachment you control, on any card, to discard.", verb: "Discard" },
  // 306198:shadow:1 (Fleet-footed Dunlending, shadow): Shadow: Discard the highest cost attachment attached to the defending character.
  "306198:shadow:1 @0 Pick": { owned: true, note: "Shadow of Fleet-footed Dunlending: the defending character loses its highest printed cost attachment. Choose among those tied.", verb: "Discard" },
  // 306200:forced:1 (Contested Battleground, forced): Forced: After Contested Battleground becomes the active location, either remove 1 resource token from the Fords objective, or the current quest gains battle.
  "306200:forced:1 @0 Choose": { owned: true, note: "{card} is the active location. Choose: remove 1 resource token from the Fords objective, or the current quest gains Battle." },
  "306200:forced:1 @0 remove": REMOVE_ROW,
  "306200:forced:1 @0 battle": { label: "The current quest gains Battle", detail: "While Contested Battleground is in play, committed characters add their Attack to the quest, not their Willpower." },
  // 306202:travel:1 (North-South Road, travel): Travel: Each player deals 1 damage to a character they control.
  "306202:travel:1 @0.0 Pick": { owned: true, note: "North-South Road: choose a character you control to take 1 damage.", verb: "Assign", caution: DAMAGE_CAUTION },
  // 306204:whenRevealed:1 (Heavy Losses, whenRevealed): When Revealed: Each player may discard any number of characters they control. Then, each player raises their threat by 1 for each damaged character they control. Each player that did not raise their threat this way must deal 1 damage to 3 different characters they control.
  "306204:whenRevealed:1 @1.1 Choose": { owned: true, note: "Heavy Losses: you raised no threat from damaged characters. You must deal 1 damage to each of up to 3 different characters you control." },
  "306204:whenRevealed:1 @1.1 damage": { label: "Deal 1 damage to up to 3 characters", detail: "You choose each character next. Each takes 1 damage, and each must be different." },
  "306204:whenRevealed:1 @1.1.damage.0 Pick": HEAVY_DAMAGE,
  "306204:whenRevealed:1 @1.1.damage.2 Pick": HEAVY_DAMAGE,
  "306204:whenRevealed:1 @1.1.damage.4 Pick": HEAVY_DAMAGE,
  // 306207:setup:1 (Crossing the Fords, setup): Setup: Set Ealdwulf aside, out of play. Add the Fords objective to the staging area, Narrow Crossing side faceup. The first player adds Grimrede and West Bank to the staging area. Each other player searches the encounter deck for a different enemy and adds it to the staging area. Shuffle the encounter deck.
  "306207:setup:1 @0.0 SearchMove": { owned: true, note: "Crossing the Fords: choose an enemy from the encounter deck that no other player chose. It is added to the staging area, then the deck is shuffled.", verb: "Add", bare: true },
  // 306209:whenRevealed:1 (The Flight of Ealdwulf, whenRevealed): When Revealed: End the current phase. The first player adds Ealdwulf to the staging area. Each other player searches the encounter deck and discard pile for a Rohan Renegade and engages it.
  "306209:whenRevealed:1 @2.0 SearchMove": { owned: true, note: "The Flight of Ealdwulf: choose a Rohan Renegade from the encounter deck or discard pile. It enters play engaged with you.", verb: "Engage", bare: true },
  // 306209:forced:1 (The Flight of Ealdwulf, forced): Forced: After a player reduces their threat by any amount, that player must distribute an equal amount of damage among characters they control.
  "306209:forced:1 @0 AssignDamage": { owned: true, note: "You reduced your threat: assign {left} damage among characters you control, 1 at a time. Choose a character to take 1.", title: "{card}: assign {left}", verb: "Assign", caution: DAMAGE_CAUTION },
};

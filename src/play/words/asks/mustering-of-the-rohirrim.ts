import type { Amount, Condition, PickSpec } from "../../../catalog/boundary.ts";
import { ELIMINATION_LEVEL } from "../../../rules/core/eliminate.ts";
import type { Ask } from "../asks.ts";
import { ELIMINATED, ELIMINATES_OWNER } from "../asks-conditions.ts";

// The choice words of Mustering of the Rohirrim (oaths-of-the-rohirrim part 8), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario mustering-of-the-rohirrim --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=mustering-of-the-rohirrim` prints each sentence.
// The damage tokens on Massing at the Isen: the 5th brings a Massing card (305168:A:2), and with the Massing deck empty it loses the game (the Massing cards are the five set aside; one leaves for each reveal).
const NAMED = "Massing at the Isen";
const LIMIT = 5;
const MASSING_CODES = ["305155", "305156", "305157", "305158", "305159"];
const tokensAfter: Amount = { stat: "damage", ofNamed: NAMED, plus: 1 };
const REACHES = { kind: "not", condition: { kind: "less", left: tokensAfter, right: LIMIT } } as unknown as Condition;
const DECK_EMPTY = { kind: "not", condition: { kind: "any", conditions: MASSING_CODES.map((code) => ({ kind: "setAsideHas", code })) } } as unknown as Condition;
const LOSES = { kind: "all", conditions: [REACHES, DECK_EMPTY] } as unknown as Condition;
// The branch "place 1 damage token on Massing at the Isen" of every either/or, with the count it reaches, the reveal the 5th token brings and, when no Massing card is left, the loss it brings.
const TOKEN: Ask = {
  bind: { after: tokensAfter },
  label: `Place 1 damage token on ${NAMED} ({after}/${LIMIT})`,
  detail: [
    { when: LOSES, text: `This is the ${LIMIT}th token and no Massing card is left to reveal: the players lose the game.` },
    { when: REACHES, text: `This is the ${LIMIT}th token: ${LIMIT} tokens come off and a Massing card is revealed.` },
    { text: `A Massing card is revealed when ${NAMED} holds ${LIMIT} tokens.` },
  ],
  caution: { when: LOSES, text: `Tap again: this is the ${LIMIT}th token, no Massing card is left and the players lose the game` },
};
const RAISE = (amount: number): Ask => ({ label: `Raise your threat by ${amount}`, caution: ELIMINATES_OWNER(ELIMINATED(amount, ELIMINATION_LEVEL)) });
const HERO: PickSpec = { type: "hero", control: "you" };
// The player's last hero: discarding it eliminates the player, and the game is lost with no player left.
const LAST_HERO = { when: { kind: "count", pick: HERO, max: 1 } as Condition, text: "Tap again: this is your last hero and you are eliminated. If you are the last player, the game is lost" };
const SEATS = { "seat:0": "Player 1", "seat:1": "Player 2", "seat:2": "Player 3", "seat:3": "Player 4" } as const;

export const ASKS: Readonly<Record<string, Ask>> = {
  // 300029:whenRevealed:1 (Tired and Hungry, dealt here as in Ambush at Erelas): the same entry.
  "300029:whenRevealed:1 @0 Pick": { note: "Tired and Hungry: the first player chooses a ready hero without a copy of it. Tired and Hungry attaches to that hero.", verb: "Attach" },
  // 305180:A:1 and B:2 (Seeking Support): the first player chooses the set-aside Mustering side quest to reveal.
  "305180:whenRevealed:1 @0 RevealMustering": { bare: true, note: "Seeking Support: the first player chooses a set-aside Mustering side quest to reveal. It stays in play until it is defeated.", verb: "Reveal" },
  "305180:forced:1 @1 RevealMustering": { bare: true, note: "Seeking Support: a Mustering side quest was defeated and flipped. The first player chooses the next set-aside Mustering side quest to reveal.", verb: "Reveal" },
  // 305161:A:1, 305162:A:1, 305163:A:1 (Curuwyn, Felberen, Smeohbrand): at the beginning of the encounter phase each engages the player with the most (or fewest) of a count; the first player breaks a tie.
  "305161:forced:1 @0 EngageSeatBy": { bare: true, title: "Tie: choose a player", note: "Curuwyn the Whisperer engages the player with the highest threat. Players are tied on threat: the first player chooses which of them it engages.", verb: "Engage", labels: SEATS },
  "305162:forced:1 @0 EngageSeatBy": { bare: true, title: "Tie: choose a player", note: "Felberen engages the player with the most cards in hand. Players are tied on cards in hand: the first player chooses which of them it engages.", verb: "Engage", labels: SEATS },
  "305163:forced:1 @0 EngageSeatBy": { bare: true, title: "Tie: choose a player", note: "Smeóhbrand engages the player with the fewest characters in play. Players are tied on characters in play: the first player chooses which of them it engages.", verb: "Engage", labels: SEATS },
  // 305179:setup:1 (Mustering of the Rohirrim, Setup): each player searches the encounter deck for a different Traitor enemy and adds it to the staging area.
  "305179:setup:1 @0.0 SearchMove": { owned: true, bare: true, note: "Setup: choose a Traitor enemy from the encounter deck to add to the staging area. Each player adds a different Traitor.", verb: "Add" },
  // 305179:B:1 (Massing at the Isen's quest, When Revealed): each player places a damage token on Massing at the Isen or reveals an encounter card.
  "305179:whenRevealed:1 @0.0 token": TOKEN,
  "305179:whenRevealed:1 @0.0 reveal": { label: "Reveal an encounter card" },
  // 305165:B:4 (Host of Rohan, Action): the players as a group spend 2 resources to ready it.
  "305165:action:1 @1 SpendResources": { owned: true, note: "Host of Rohan: choose a hero whose pool pays 1 of the 2 resources. The players pay 2 resources in all, from the pools of any of them, to ready Host of Rohan.", verb: "Pay" },
  // 305166:A:1, A:2 (Road to Ruin): damage to Orc-host Remnant.
  "305166:whenRevealed:1 @2 Pick": { note: "Road to Ruin: choose Orc-host Remnant to take 4 damage.", verb: "Damage" },
  "305166:forced:1 @0 Pick": { note: "Road to Ruin: choose Orc-host Remnant to take 1 damage at the end of the round.", verb: "Damage" },
  // 305166:B:1 (Folcwine, When Revealed): the first player chooses the player who takes control of it and attaches it to a hero.
  "305166:whenRevealed:2 @0 Pick": { note: "Folcwine: the first player chooses the player who takes control of it. That player attaches it to a hero they control.", verb: "Give", labels: SEATS },
  "305166:whenRevealed:2 @2 Pick": { owned: true, note: "Folcwine: choose a hero you control to carry it. You control Folcwine while it is attached.", verb: "Attach" },
  // 305166:B:2 (Folcwine, Action): exhaust it to ready the attached hero or give it +1 Willpower, +1 Attack and +1 Defense.
  "305166:action:1 @0 ready": { label: "Ready the attached hero" },
  "305166:action:1 @0 boost": { label: "Attached hero gets +1 Willpower, Attack and Defense this phase" },
  // 305161:B:2 (Curuwyn the Whisperer, Forced): the defending player places a token on Massing at the Isen or raises their threat by 4.
  "305161:forced:2 @0 token": TOKEN,
  "305161:forced:2 @0 threat": RAISE(4),
  // 305162:B:2 (Felberen, Forced): the defending player places a token or discards their hand.
  "305162:forced:2 @0 token": TOKEN,
  "305162:forced:2 @0 discard": { label: "Discard your whole hand" },
  // 305163:B:2 (Smeohbrand, Forced): the engaged player places a token or takes an additional attack.
  "305163:forced:2 @1 attack": { label: "Take an additional attack from Smeóhbrand" },
  "305163:forced:2 @1 token": TOKEN,
  // 305171:B:1 (Pernicious Plotter, Shadow): the defending player places a token or the attacker returns to the staging area after the attack.
  "305171:shadow:1 @0 token": TOKEN,
  "305171:shadow:1 @0 staging": { label: "Return the attacker to the staging area after the attack" },
  // 305172 (Sniveling Courtier): Forced, a token or threat 3; Refresh Action, the engaged player pays 2 resources to discard it.
  "305172:forced:1 @0 token": TOKEN,
  "305172:forced:1 @0 threat": RAISE(3),
  "305172:action:1 @0 SpendResources": { owned: true, note: "Sniveling Courtier: choose a hero whose pool pays 1 of the 2 resources. You pay 2 resources in all to discard it.", verb: "Pay" },
  // 305173:B:1 (Spiteful Hunter, Shadow): the defending player places a token or the attacker gets +3 Attack.
  "305173:shadow:1 @0 token": TOKEN,
  "305173:shadow:1 @0 attack": { label: "The attacking enemy gets +3 Attack" },
  // 305175:A:2 (Orator's Hall, Planning Action): any player exhausts a hero to place progress equal to its printed Willpower.
  "305175:action:1 @0 Pick": { owned: true, note: "Orator's Hall: choose a hero you control to exhaust. Orator's Hall gets progress equal to that hero's printed Willpower.", verb: "Exhaust" },
  // 305176:A:2 (Traitor's Redoubt, Travel): each player puts a Traitor from the encounter deck or discard pile into play engaged with them.
  "305176:travel:1 @0.0 SearchMove": { owned: true, note: "Traitor's Redoubt, Travel: choose a Traitor enemy from the encounter deck or discard pile. It is put into play engaged with you.", verb: "Engage" },
  // 305158:A:1 (Coup): each player raises their threat by 6 or discards a hero they control, then Coup is added to the victory display.
  "305158:whenRevealed:1 @0.0 threat": RAISE(6),
  "305158:whenRevealed:1 @0.0 discard": { label: "Discard a hero you control", caution: LAST_HERO },
  "305158:whenRevealed:1 @0.0.discard.0 Pick": { owned: true, note: "Coup: choose a hero you control to discard from play.", verb: "Discard", caution: LAST_HERO },
  // 305178:A:3 (Cutthroat's Strike, When Revealed): it attaches to the enemy with the lowest engagement cost that has no copy of it.
  "305178:whenRevealed:1 @0 Pick": { note: "Cutthroat's Strike: choose the enemy in play with the lowest engagement cost and no copy of it attached. The first player breaks a tie. Cutthroat's Strike attaches to it.", verb: "Attach" },
  // 305157:A:1 (Bitter Betrayal): the highest cost ally each player controls becomes an enemy and attacks its controller; the first player breaks a tie.
  "305157:whenRevealed:1 @0 AlliesAttackControllers": { bare: true, title: "Tied on cost: {card} turns an ally", note: "Bitter Betrayal: allies tie for the highest cost among those one player controls. The first player chooses which becomes an enemy, attacks its controller, then leaves the game.", verb: "Betray" },
  // 305159:A:1 (Scattered to the Winds): each player chooses half their allies, rounded up, to shuffle into their owners' decks.
  "305159:whenRevealed:1 @0.0 ShuffleHalfAllies": { owned: true, note: "Scattered to the Winds: choose an ally you control to shuffle into its owner's deck. You choose half of your allies in all, rounded up, one at a time.", verb: "Shuffle" },
};

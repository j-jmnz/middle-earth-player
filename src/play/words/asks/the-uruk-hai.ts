import type { Ask } from "../asks.ts";

// The choice words of The Uruk-hai (the-two-towers part 1), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-uruk-hai --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-uruk-hai` prints each sentence.
const PURSUIT_NOTE = "The pursuit value is {value}. At {pursuitLimit} at the end of the refresh phase, the players lose.";
const PURSUIT_BIND: Ask["bind"] = { value: { pursuit: true } };

export const ASKS: Readonly<Record<string, Ask>> = {
  // 143069:A:1: each player whose Campaign Log names no captive chooses one of their own heroes (the Fellowship's heroes are not offered). The Captive lies under To Isengard! and is rescued only by winning.
  "143069:setup:1 @1.0 Pick": { owned: true, note: "Choose 1 of your heroes, not a Fellowship hero, to be a Captive. You lose control of it, and its text is blank, until the players win.", verb: "Capture" },
  // 143024:A:1: the first player chooses which Captive under To Isengard! Grishnákh holds; it takes 1 damage each quest phase until he leaves play in any way, and then it lies under To Isengard! again.
  "143024:forced:1 @0 Pick": { owned: true, note: "Choose 1 Captive for Grishnákh to hold. It takes 1 damage each quest phase until he leaves play, and then lies under To Isengard! again.", verb: "Hold" },
  // 143025, 143029:A:2, 143030 and 143063: the choice says where the pursuit value stands, and the value at which the players lose, the one To Isengard!'s record gives the table (`pursuitLimit`, 143022:A:2).
  "143025:whenRevealed:1 @0 Choose": { note: PURSUIT_NOTE, bind: PURSUIT_BIND },
  "143029:shadow:1 @0 Choose": { note: PURSUIT_NOTE, bind: PURSUIT_BIND },
  "143030:whenRevealed:1 @0 Choose": { note: `${PURSUIT_NOTE} This effect cannot be canceled.`, bind: PURSUIT_BIND },
  "143063:whenRevealed:1 @0 Choose": { note: PURSUIT_NOTE, bind: PURSUIT_BIND },
  // 143030:A:1 and 143063:A:2: the branches name what they do to the table, with the number the card prints.
  "143030:whenRevealed:1 @0 damage": { label: "Deal 1 damage to each character committed to the quest" },
  "143063:whenRevealed:1 @0 damage": { label: "Assign 3 damage among the characters you control" },
  // The Uruk-hai Nightmare (9067). 906705:A:2: the defending player chooses the attachment (rr.effects).
  "906705:shadow:1 @0 Pick": { owned: true, note: "Wold of Rohan's Shadow: choose a non-objective attachment you control to discard.", verb: "Discard" },
  // 906706:A:2, 906708:A:2 and 906709:A:2: the choice says where the pursuit value stands and at what value the players lose; each branch says what it does to the table.
  "906706:shadow:1 @0 Choose": { note: `Enchanted Land's Shadow: ${PURSUIT_NOTE} You either raise it by 1, or the attacking enemy cannot take damage this round.`, bind: PURSUIT_BIND },
  "906706:shadow:1 @0 undamaged": { label: "The attacking enemy cannot take damage until the end of the round" },
  "906708:whenRevealed:1 @0 Choose": { note: `Uglúk's Command: ${PURSUIT_NOTE} You either raise it by 4, or Uglúk attacks you.`, bind: PURSUIT_BIND },
  "906708:whenRevealed:1 @0 attack": { label: "Uglúk makes an immediate attack against you from where he is, dealt a shadow card" },
  "906708:whenRevealed:1 @0.attack.0 Pick": { owned: true, note: "Uglúk's Command: choose Uglúk, in the staging area or engaged, to make an immediate attack against you from where he is.", verb: "Attack" },
  "906709:whenRevealed:1 @0 Choose": { note: `Orc-draught: ${PURSUIT_NOTE} You either discard an ally you control, or raise it by 1.`, bind: PURSUIT_BIND },
  "906709:whenRevealed:1 @0 discard": { label: "Discard 1 ally you control" },
  "906709:whenRevealed:1 @0.discard.0 Pick": { owned: true, note: "Orc-draught: choose an ally you control to discard.", verb: "Discard" },
  "906709:shadow:1 @0 Pick": { owned: true, note: "Orc-draught's Shadow: choose a ready character you control to exhaust.", verb: "Exhaust" },
  // 906707:A:2: the Travel search is the cost; the enemy found is added to the staging area, not revealed.
  "906707:travel:1 @0 SearchMove": { note: "The Uruk's Trail, Travel: choose a non-unique Uruk-hai enemy from the encounter deck or discard pile to add to the staging area. It is not revealed. The encounter deck is shuffled after.", verb: "Add" },
};

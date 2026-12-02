import type { Ask } from "../asks.ts";

// The choice words of The Antlered Crown (the-ring-maker part 9), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-antlered-crown --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-antlered-crown` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {
  // 08147:setup:1 (Battle for Dunland, setup): Setup: The first player takes control of Chief Turch. Set Raven Chief and Raven Chief's Camp aside, out of play. Reveal 1 copy of Dunland Battlefield and make it the active location. Reveal 1 copy of Raven War-camp and add it to the staging area. Create the Raven deck (see insert) and set it next to the quest deck. Each player chooses 1 different enemy from the Raven deck and adds it to the staging area. Shuffle the encounter deck and Raven deck.
  "08147:setup:1 @3.0 Pick": { owned: true, note: "Choose an enemy from the Raven deck with a different title from the others chosen. It joins the staging area.", verb: "Add" },
  // 08154:whenRevealed:1 (Raven Skirmisher, whenRevealed): When Revealed: Either remove 1 time counter from the active location, or reveal an additional encounter card.
  // The first player answers for the group (the reading of 08154:A:1): two-handed the sentence names him, as the choice of The Three Trials does.
  "08154:whenRevealed:1 @0 Choose": {
    note: [
      { when: { kind: "less", left: 1, right: { players: true } }, text: "{owner}, for the group: remove 1 time counter from the active location, or reveal an additional encounter card." },
      { text: "Raven Skirmisher: remove 1 time counter from the active location, or reveal an additional encounter card." },
    ],
  },
  "08154:whenRevealed:1 @0 time": { label: "Remove 1 time counter from the active location" },
  "08154:whenRevealed:1 @0 reveal": { label: "Reveal an additional encounter card" },
  // 08153:shadow:1 (Raven Warrior): the defender discards one of his own attachments.
  "08153:shadow:1 @0 Pick": { owned: true, note: "Raven Warrior's shadow: choose an attachment you control to discard.", verb: "Discard" },
  // 08157:forced:1 (Dunland Battlefield): each player assigns damage equal to the cards in his hand.
  "08157:forced:1 @0.0 AssignDamage": { owned: true, note: "Dunland Battlefield: assign damage among characters you control, one for each card in your hand ({left} left).", title: "{card}: assign {left}", verb: "Assign" },
  // 08158:shadow:1 (Raven Country): the defender assigns the printed Time X of the active location.
  "08158:shadow:1 @0 AssignDamage": { owned: true, note: "Raven Country's shadow: assign damage among characters you control, as many as the Time value of the active location ({left} left).", title: "{card}: assign {left}", verb: "Assign" },
  // 08153:forced:1 (Raven Warrior): the first player divides the counters among the locations, one at a time; it answers for the group, so the sentence is not owned. The rows say the counters left and, for a location on its last counter, what that counter starts (choice/crown-sheets.ts).
  "08153:forced:1 @0 RemoveTimeCounters": { note: "Raven Warrior engaged: choose a location in play to lose a time counter ({left} left to take off).", title: "{card}: remove {left}", verb: "Remove" },

  // 903603:A:1 (Raven Clan Elite): the first player chooses, for the group: a time counter off a location in play, or the Elite attacks him.
  "903603:whenRevealed:1 @0 Choose": {
    note: [
      { when: { kind: "less", left: 1, right: { players: true } }, text: "{owner}, for the group: remove 1 time counter from a location in play, or have Raven Clan Elite attack the first player." },
      { text: "Raven Clan Elite: remove 1 time counter from a location in play, or have Raven Clan Elite attack you." },
    ],
  },
  "903603:whenRevealed:1 @0 time": { label: "Remove 1 time counter from a location in play" },
  "903603:whenRevealed:1 @0 attack": { label: "Raven Clan Elite makes an immediate attack against the first player" },
  "903603:whenRevealed:1 @0.time.0 RemoveTimeCounters": { note: "Raven Clan Elite: choose a location in play to lose 1 time counter.", title: "{card}: remove {left}", verb: "Remove" },

  // 903604:A:1 (Raven Clan Druid): after the engaged player draws cards, the first player chooses the location that loses 1 time counter.
  "903604:forced:1 @0 RemoveTimeCounters": { note: "Raven Clan Druid: choose a location in play to lose 1 time counter.", title: "{card}: remove {left}", verb: "Remove" },

  // 903606:A:3 (Highlands of Dunland): the defending player chooses a time counter off a location in play, or the attacker goes back to the staging area after the attack; the return is offered only when the attacker is not in the staging area.
  "903606:shadow:1 @0 Choose": {
    owned: true,
    note: "Highlands of Dunland: remove 1 time counter from a location in play, or return the attacker to the staging area after the attack.",
  },
  "903606:shadow:1 @0 time": { label: "Remove 1 time counter from a location in play" },
  "903606:shadow:1 @0 return": { label: "Return the attacking enemy to the staging area after this attack" },
  "903606:shadow:1 @0.time.0 RemoveTimeCounters": { note: "Highlands of Dunland's shadow: choose a location in play to lose 1 time counter.", title: "{card}: remove {left}", verb: "Remove" },
};

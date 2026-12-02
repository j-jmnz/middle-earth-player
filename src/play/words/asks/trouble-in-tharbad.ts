import type { Ask } from "../asks.ts";

// The choice words of Trouble in Tharbad (the-ring-maker part 6), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario trouble-in-tharbad --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=trouble-in-tharbad` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {
  // 08067:forced:1 (Escape from Tharbad, forced): Forced: After the last time counter is removed from the quest, either raise each player's threat by 3 or Bellach makes an immediate attack against Nalir. Then, place 3 time counters on this stage.
  // The first player answers for the group (R1), as at The Three Trials' stage choice: solo no lead, two-handed "Player 1, for the group:". Not owned, so the sheet adds no second "Player N chooses.".
  "08067:forced:1 @0 Choose": {
    note: [
      { when: { kind: "otherPlayer" }, text: "{owner}, for the group: Escape from Tharbad, the last time counter is gone. Choose: each player raises their threat by 3, or Bellach attacks Nalir." },
      { text: "Escape from Tharbad: the last time counter is gone. Choose: each player raises their threat by 3, or Bellach attacks Nalir." },
    ],
  },
  "08067:forced:1 @0 threat": { label: "Each player raises their threat by 3" },
  "08067:forced:1 @0 attack": { label: "Bellach makes an immediate attack against Nalir: damage no defender takes goes to Nalir, and the players lose if he leaves play" },
  "08067:forced:1 @0.attack.0 Pick": { note: "Escape from Tharbad: Bellach makes an immediate attack against Nalir. Choose Bellach.", verb: "Attack" },
  // 08083:whenRevealed:1 (Get That Dwarf!, whenRevealed): When Revealed: The enemy in the staging area with the highest Attack engages the first player and makes an immediate attack against Nalir. If there are no enemies in the staging area, Get That Dwarf! gains surge.
  "08083:whenRevealed:1 @1 Pick": { note: "Get That Dwarf!: choose the enemy in the staging area with the highest Attack. It engages the first player and makes an immediate attack against Nalir.", verb: "Engage" },

  // 08083:A:2 (Shadow): if this attack is undefended, deal 2 damage to Nalir.
  "08083:shadow:1 @0 Pick": { note: "Get That Dwarf!'s shadow: this attack is undefended. Choose Nalir to take 2 damage.", verb: "Assign" },

  // 08077:A:1 (Travel): search the encounter deck and discard pile for a Spy enemy and add it to the staging area.
  "08077:travel:1 @0 SearchMove": { note: "{card}: search the encounter deck and discard pile for a Spy enemy. Add it to the staging area.", verb: "Add" },

  // 08080:A:1 and 08082:A:1 (When Revealed): the first player removes 1 time counter from the current quest, or the other branch.
  "08080:whenRevealed:1 @1 time": { label: "Remove 1 time counter from the current quest" },
  "08080:whenRevealed:1 @1 threat": { label: "Each Spy enemy in the staging area gets +2 Threat until the end of the phase" },
  "08082:whenRevealed:1 @0 time": { label: "Remove 1 time counter from the current quest" },
  "08082:whenRevealed:1 @0 enemies": { label: "Each enemy gets -20 engagement cost and +1 Attack until the end of the round" },

  // 903302:A:2 (Forced after it engages a player): that player removes all time counters from the current quest or deals 5 damage to a hero he controls.
  "903302:forced:1 @0 Choose": { owned: true, note: "Bellach's Hunter engaged you: remove all time counters from the current quest, or deal 5 damage to a hero you control." },
  "903302:forced:1 @0 time": { label: "Remove all time counters from the current quest" },
  "903302:forced:1 @0 damage": { label: "Deal 5 damage to a hero you control" },
  "903302:forced:1 @0.damage.0 Pick": { owned: true, note: "Bellach's Hunter: choose the hero you control that takes all 5 damage.", verb: "Assign" },

  // 903303:A:1 (When Revealed): the first player reduces each player's threat elimination level by 2 or has Orc Seeker engage him and make an immediate attack. The first player answers for the group.
  "903303:whenRevealed:1 @1 Choose": {
    note: [
      { when: { kind: "otherPlayer" }, text: "{owner}, for the group: Orc Seeker. Choose: every player's threat elimination level drops by 2, or Orc Seeker engages you and attacks at once." },
      { text: "Orc Seeker: every player's threat elimination level drops by 2, or Orc Seeker engages you and attacks at once." },
    ],
  },
  "903303:whenRevealed:1 @1 reduce": { label: "Reduce each player's threat elimination level by 2 for the rest of the game; a player at the new level is out" },
  "903303:whenRevealed:1 @1 attack": { label: "Orc Seeker engages you and makes an immediate attack against you" },

  // 903304:A:2 (Shadow): the defending player raises his threat by 10 or the attacking enemy makes an additional attack against him after this one.
  "903304:shadow:1 @0 Choose": { owned: true, note: "Blood Hound's shadow: raise your threat by 10, or the attacking enemy makes an additional attack against you after this one." },
  "903304:shadow:1 @0 raise": { label: "Raise your threat by 10" },
  "903304:shadow:1 @0 attack": { label: "The attacking enemy makes an additional attack against you after this one" },

  // 903306:A:2 (Shadow): the defending player removes 1 time counter from the current quest or treats the attack as undefended.
  "903306:shadow:1 @0 Choose": { owned: true, note: "Dark Pathway's shadow: remove 1 time counter from the current quest, or treat this attack as undefended." },
  "903306:shadow:1 @0 time": { label: "Remove 1 time counter from the current quest" },
  "903306:shadow:1 @0 undefended": { label: "Treat this attack as undefended: it deals its damage to a hero you control" },

  // 903307:A:1 (When Revealed): each player in turn removes 1 time counter from the current quest or discards an ally he controls; then, if any player's threat is 20 or less, each player raises his threat by 3 (Doomed 3).
  "903307:whenRevealed:1 @0.0 Choose": { owned: true, note: "Waylaid by Agents: remove 1 time counter from the current quest, or discard an ally you control. If every player chooses and any threat is 20 or less, each player raises threat by 3." },
  "903307:whenRevealed:1 @0.0 time": { label: "Remove 1 time counter from the current quest" },
  "903307:whenRevealed:1 @0.0 ally": { label: "Discard an ally you control" },
  "903307:whenRevealed:1 @0.0.ally.0 Pick": { owned: true, note: "Waylaid by Agents: choose the ally you control to discard.", verb: "Discard" },

  // 903308:A:2 (When Revealed): the first player attaches it to a non-unique location in the staging area that holds no copy of it.
  "903308:whenRevealed:1 @0 Pick": { note: "Tharbad Patrol: choose a non-unique location in the staging area to attach it to. After the players travel there, each player discards 2 encounter cards and engages each enemy.", verb: "Attach" },
};

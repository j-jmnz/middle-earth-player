import type { Amount, Condition } from "../../../catalog/boundary.ts";
import { DEFEND, RECLAIM, cancelNote } from "../../readouts/eorl/beacon-words.ts";
import type { Ask } from "../asks.ts";

// The choice words of The Battle for the Beacon (oaths-of-the-rohirrim part 2), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-battle-for-the-beacon --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-battle-for-the-beacon` prints each sentence.
// Every shadow either/or is the defending player's choice (the Beacon damage is the branch "beacon"); a When Revealed or Forced either/or is each player's own.
const NAMED = "Erelas Beacon";

// Every "Deal N damage to Erelas Beacon" branch says the damage the Beacon would stand at against its hit points, and the second tap names the loss when the damage reaches the last hit point (docs/design-system-table.md, Two taps): "unless Defend the Beacon cancels it" only while it shows with progress to remove.
const damageAfter = (plus: number): Amount => ({ stat: "damage", ofNamed: NAMED, plus });
const HIT_POINTS: Amount = { stat: "hitPoints", ofNamed: NAMED };
const reaches = (plus: number): Condition => ({ kind: "not", condition: { kind: "less", left: damageAfter(plus), right: HIT_POINTS } });
const CANCELLABLE: Condition = { kind: "all", conditions: [{ kind: "flag", stat: "playersControlBeacon", holder: "table" }, { kind: "less", left: 0, right: { stat: "progress", ofNamed: RECLAIM } }] };
const beaconBranch = (amount: number): Ask => ({
  bind: { after: damageAfter(amount), hp: HIT_POINTS },
  label: [
    { when: reaches(amount), text: `Deal ${amount} damage to Erelas Beacon ({hp} of {hp} damage)` },
    { text: `Deal ${amount} damage to Erelas Beacon ({after} of {hp} damage)` },
  ],
  caution: {
    when: reaches(amount),
    text: [
      { when: CANCELLABLE, text: `Tap again: the damage reaches the last hit point of Erelas Beacon and the players lose the game, unless ${DEFEND} cancels it` },
      { text: "Tap again: the damage reaches the last hit point of Erelas Beacon and the players lose the game" },
    ],
  },
});

export const ASKS: Readonly<Record<string, Ask>> = {
  // 300035:forced:1 (Dunlending Berserker, forced): Forced: After Dunlending Berserker engages you, deal 1 damage to a hero you control and 1 damage to a non-unique enemy engaged with you.
  "300035:forced:1 @0 Pick": {
    owned: true,
    note: "Dunlending Berserker engaged you. Choose a hero you control to take 1 damage.",
    verb: "Damage",
  },
  "300035:forced:1 @2 Pick": {
    owned: true,
    note: "Dunlending Berserker engaged you. Choose a non-unique enemy engaged with you to take 1 damage. Dunlending Berserker is a legal choice.",
    verb: "Damage",
  },
  // 300036:forced:1 (Hillman Scout, forced): Forced: After Hillman Scout engages you, exhaust the ready ally you control with the highest printed cost.
  "300036:forced:1 @0 Pick": {
    owned: true,
    note: "Hillman Scout engaged you. Your ready allies tie for the highest printed cost. Choose one to exhaust.",
    verb: "Exhaust",
  },
  // 300036:shadow:1 (Hillman Scout, shadow): Shadow: Exhaust a character you control with 3 or more Attack.
  "300036:shadow:1 @0 Pick": {
    owned: true,
    note: "Shadow of Hillman Scout: choose a character you control with 3 or more Attack to exhaust.",
    verb: "Exhaust",
  },
  // 300038:forced:1 (A History of Strife, forced): Each Dunland enemy gains: "Forced: After this enemy engages you, discard a resource from a hero you control."
  "300038:forced:1 @0 Pick": {
    owned: true,
    note: "A History of Strife: a Dunland enemy engaged you. Choose a hero you control to discard 1 resource from.",
    verb: "Discard",
  },
  // 300060:action:1 (Host of Rohan, action): Action: The players as a group may spend 2 resources to ready Host of Rohan. (Limit once per phase.)
  "300060:action:1 @0 SpendResources": {
    owned: true,
    note: "Host of Rohan: choose a hero whose pool pays. The players pay 2 resources in all, from the pools of any of them, to ready Host of Rohan.",
    verb: "Pay",
  },
  // 300061:shadow:1 (Enraged Dunlending, shadow): Shadow: Any damage dealt to the defending character by this attack is instead dealt to Erelas Beacon.
  "300061:shadow:1 @0 Pick": {
    owned: true,
    note: "Shadow of Enraged Dunlending: the damage of this attack goes to Erelas Beacon, not to the defending character. Choose Erelas Beacon.",
    verb: "Choose",
  },
  // 300063:shadow:1 (Wooden Barricade, shadow): Shadow: Either discard 2 attachments you control or deal 1 damage to Erelas Beacon.
  "300063:shadow:1 @0 discard": { label: "Discard 2 attachments you control" },
  "300063:shadow:1 @0 beacon": beaconBranch(1),
  "300063:shadow:1 @0.discard.0 Pick": {
    owned: true,
    note: "Shadow of Wooden Barricade: choose the first of 2 attachments you control to discard.",
    verb: "Discard",
  },
  "300063:shadow:1 @0.discard.2 Pick": {
    owned: true,
    note: "Shadow of Wooden Barricade: choose the second of 2 attachments you control to discard.",
    verb: "Discard",
  },
  // 300064:shadow:1 (Rocky Slope, shadow): Shadow: Either discard all resources from each hero you control or deal 1 damage to Erelas Beacon.
  "300064:shadow:1 @0 discard": {
    label: "Discard all resources from each hero you control",
  },
  "300064:shadow:1 @0 beacon": beaconBranch(1),
  // 300066:shadow:1 (Narrow Stair, shadow): Shadow: Either attacking enemy gets +3 Attack or deal 1 damage to Erelas Beacon.
  "300066:shadow:1 @0 beacon": beaconBranch(1),
  // 300067:whenRevealed:1 (From All Sides, whenRevealed): When Revealed: Each player must choose: either deal 1 damage to 4 different characters you control or deal 1 damage to Erelas Beacon.
  "300067:whenRevealed:1 @0.0 characters": {
    label: "Deal 1 damage to 4 different characters you control",
  },
  "300067:whenRevealed:1 @0.0 beacon": beaconBranch(1),
  "300067:whenRevealed:1 @0.0.characters.0 Pick": {
    owned: true,
    note: "From All Sides: choose the first of 4 different characters you control to take 1 damage.",
    verb: "Damage",
  },
  "300067:whenRevealed:1 @0.0.characters.2 Pick": {
    owned: true,
    note: "From All Sides: choose the second of 4 different characters you control to take 1 damage.",
    verb: "Damage",
  },
  "300067:whenRevealed:1 @0.0.characters.4 Pick": {
    owned: true,
    note: "From All Sides: choose the third of 4 different characters you control to take 1 damage.",
    verb: "Damage",
  },
  "300067:whenRevealed:1 @0.0.characters.6 Pick": {
    owned: true,
    note: "From All Sides: choose the fourth of 4 different characters you control to take 1 damage.",
    verb: "Damage",
  },
  // 300067:shadow:1 (From All Sides, shadow): Shadow: After this attack, either discard the defending character or deal 1 damage to Erelas Beacon.
  "300067:shadow:1 @0.0 discard": { label: "Discard the defending character" },
  "300067:shadow:1 @0.0 beacon": beaconBranch(1),
  // 300068:whenRevealed:1 (Another Wave, whenRevealed): When Revealed: If the players control the beacon, either deal 2 damage to Erelas Beacon or reveal an encounter card.
  "300068:whenRevealed:1 @0 beacon": beaconBranch(2),
  // 300068:shadow:1 (Another Wave, shadow): Shadow: Either the attacking enemy makes an additional attack or deal 1 damage to Erelas Beacon.
  "300068:shadow:1 @0 attack": {
    label: "The attacking enemy makes an additional attack",
  },
  "300068:shadow:1 @0 beacon": beaconBranch(1),
  // 300069:whenRevealed:1 (Assault Upon Erelas, whenRevealed): When Revealed: The first player chooses an enemy engaged with a player and returns it to the staging area. If no enemy was returned to the staging area this way, either deal 1 damage to Erelas Beacon or Assault Upon Erelas gains surge.
  "300069:whenRevealed:1 @0 return": {
    label: "Return an engaged enemy to the staging area",
  },
  "300069:whenRevealed:1 @0.return.0 Pick": {
    note: "Assault Upon Erelas: the first player chooses an enemy engaged with a player. It returns to the staging area.",
    verb: "Return",
  },
  "300069:whenRevealed:1 @0 beacon": beaconBranch(1),
  "300069:whenRevealed:1 @0 surge": {
    label: "Assault Upon Erelas gains surge",
  },
  // 300069:shadow:1 (Assault Upon Erelas, shadow): Shadow: Either raise your threat by 4 or deal 1 damage to Erelas Beacon.
  "300069:shadow:1 @0 beacon": beaconBranch(1),
  // 300070:response:1 (Reclaim the Beacon, response): Response: Remove any amount of progress from Defend the Beacon to cancel an equal amount of damage just dealt to Erelas Beacon. Then, if Defend the Beacon has 0 progress, flip it over.
  "300070:response:1 @0 ChooseAmount": {
    note: "Defend the Beacon: choose how much progress to remove from it, up to the damage just dealt to Erelas Beacon. That much damage comes off Erelas Beacon. " + cancelNote,
  },
  // 300088:forced:1 (Battle for the Hill, forced): Forced: After placing any amount of progress on this stage, each player must choose: either exhaust a character you control or deal 1 damage to Erelas Beacon.
  "300088:forced:1 @0.0 exhaust": { label: "Exhaust a character you control" },
  "300088:forced:1 @0.0 beacon": beaconBranch(1),
  "300088:forced:1 @0.0.exhaust.0 Pick": {
    owned: true,
    note: "Battle for the Hill: progress was placed on this stage. Choose a character you control to exhaust.",
    verb: "Exhaust",
  },
  // 300090:whenRevealed:1 (The Last Push, whenRevealed): When Revealed: ... Put Host of Rohan into play under the first player's control. ...
  "300090:whenRevealed:1 @1 PutSetAsideInPlay": {
    note: "The Last Push: Host of Rohan goes into play under the first player's control.",
    verb: "Give",
  },
};

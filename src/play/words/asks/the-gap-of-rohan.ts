import type { Ask } from "../asks.ts";
import type { When } from "../asks-conditions.ts";


// The choice words of The Gap of Rohan (oaths-of-the-rohirrim part 6), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-gap-of-rohan --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-gap-of-rohan` prints each sentence.
// Gálmód holds 1 time counter: the one picked leaves, and the last time counter lost loses the game (303084:A:2).
const LAST_COUNTER: When = { kind: "less", left: { stat: "resources", of: "picked" }, right: 2 };

export const ASKS: Readonly<Record<string, Ask>> = {
  // 300029:whenRevealed:1 (Tired and Hungry, dealt here as in Ambush at Erelas): the same entry. The Build task adds the entries of this scenario's own records; the Words task words them.
  // The Frostbite picks (ExhaustCharacters, 303097 to 303100:forced:1) and the Snowbank that takes progress (PlaceSnowbankProgress, 303088:A:1, 303085:A:2) are asked by the engine: their words are in src/play/words/eorl.ts (eorlPickWords).
  "300029:whenRevealed:1 @0 Pick": { note: "Tired and Hungry: the first player chooses a ready hero without a copy of it. Tired and Hungry attaches to that hero.", verb: "Attach" },
  // 303087:forced:1 (Dunlending Rearguard): at the end of the encounter phase, in the staging area, it takes 1 time counter off Gálmód.
  "303087:forced:1 @0 Pick": { owned: true, note: "Dunlending Rearguard, end of the encounter phase: 1 time counter comes off Gálmód. The last one lost loses the game.", verb: "Remove", caution: { when: LAST_COUNTER, text: "Tap again: this is the last time counter on Gálmód and the players lose the game" } },
  // 303088:action:1 (Snowbank): the Quest Action exhausts a ready hero; the progress is the hero's printed Attack.
  "303088:action:1 @0 Pick": { owned: true, note: "Snowbank, Quest Action: choose a ready hero you control to exhaust. Snowbank gets progress equal to that hero's printed Attack.", verb: "Exhaust" },
  // 303090:forced:1 (Frozen Lake): explored, it discards the top encounter card; a treachery makes each player discard an ally they control.
  "303090:forced:1 @1.0 Pick": { owned: true, note: "Frozen Lake was explored and the top encounter card is a treachery: choose an ally you control to discard.", verb: "Discard" },
  // 303092:whenRevealed:1 (Snow Squall): 2 copies of Snowbank from the encounter discard pile, one at a time; with fewer than 2 it gains surge. 303092:shadow:1: 1 copy.
  "303092:whenRevealed:1 @1 SearchMove": { owned: true, note: "Snow Squall: choose the first of 2 copies of Snowbank in the encounter discard pile to add to the staging area.", verb: "Add" },
  "303092:whenRevealed:1 @2 SearchMove": { owned: true, note: "Snow Squall: choose the second of 2 copies of Snowbank in the encounter discard pile to add to the staging area.", verb: "Add" },
  "303092:shadow:1 @0 SearchMove": { owned: true, note: "Snow Squall, shadow: choose a copy of Snowbank in the encounter discard pile to add to the staging area.", verb: "Add" },
  // 303094:whenRevealed:1 (Stumble in the Snow): each player exhausts a ready character they control (any character when none is ready) and deals it X damage, X the Frostbite value.
  "303094:whenRevealed:1 @0.0 Pick": { owned: true, note: "Stumble in the Snow: choose a ready character you control. It is exhausted and takes {damage} damage, the Frostbite value.", bind: { damage: { frostbite: true } }, verb: "Exhaust" },
  "303094:whenRevealed:1 @0.1 Pick": { owned: true, note: "Stumble in the Snow: you have no ready character. Choose a character you control. It is exhausted and takes {damage} damage, the Frostbite value.", bind: { damage: { frostbite: true } }, verb: "Exhaust" },
  // 303095:forced:1 (Unnatural Cold): after an ally enters play it takes 1 damage; its controller may exhaust it to cancel that damage.
  "303095:forced:1 @0 Choose": { owned: true, note: "Unnatural Cold: {subject} entered play. Exhaust it to cancel 1 damage to it, or let it take the damage." },
  "303095:forced:1 @0 exhaust": { label: "Exhaust {subject}, no damage", detail: "Exhaust {subject} to cancel the 1 damage Unnatural Cold deals to it" },
  "303095:forced:1 @0 damage": { label: "Deal 1 damage to {subject}", detail: "{subject} stays ready and takes 1 damage from Unnatural Cold" },
  // 303096:forced:1 (White Wall): at the beginning of the quest phase, in the staging area, a copy of Snowbank from the encounter discard pile joins it.
  "303096:forced:1 @0 SearchMove": { owned: true, note: "White Wall, beginning of the quest phase: choose a copy of Snowbank in the encounter discard pile to add to the staging area.", verb: "Add" },
  // 303100:whenRevealed:1 (Recapture the Traitor): the first player attaches Gálmód to the Escort as a guarded objective; each other player searches three places for a Snowbank.
  "303100:whenRevealed:1 @2 Pick": { owned: true, note: "Recapture the Traitor: choose Gálmód's Escort in the staging area. Gálmód is attached to it as a guarded objective.", verb: "Choose" },
  "303100:whenRevealed:1 @3 Pick": { owned: true, note: "Recapture the Traitor: choose Gálmód to attach to Gálmód's Escort as a guarded objective.", verb: "Guard" },
  "303100:whenRevealed:1 @5.0 SearchMove": { owned: true, note: "Recapture the Traitor: search the encounter deck, encounter discard pile and victory display for a copy of Snowbank. Choose the copy to add to the staging area.", verb: "Add" },
};

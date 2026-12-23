import type { Amount, PickSpec } from "../../../catalog/boundary.ts";
import { ELIMINATION_LEVEL } from "../../../rules/core/eliminate.ts";
import type { Ask } from "../asks.ts";
import { DESTROYED_BY, ELIMINATES_SEATS, type When } from "../asks-conditions.ts";

// The choice words of Strange News in Bree (fell-summer part 4), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario strange-news-in-bree --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=strange-news-in-bree` prints each sentence.
// What can lose the game says so on the row: Wolfsbane Jack destroyed or discarded (308020:B:3), and a threat raise that takes a player to the elimination level. A removal that takes the Bree side's last progress says that Control the
// Town flips (308023:A:2). A choice of one player's own is owned; the first player's choices for the group are not, except where the line names him and the sentence says "you".
const TOWN = "Control the Town";
const TOWN_PROGRESS: Amount = { stat: "progress", ofNamed: TOWN };
const BREE_SIDE: PickSpec = { type: "card", control: "any", names: [TOWN], side: "A" };
/** Removing `removed` progress takes the Bree side's last token. */
const FLIPS = (removed: number): When => ({ kind: "all", conditions: [{ kind: "count", pick: BREE_SIDE, min: 1 }, { kind: "less", left: TOWN_PROGRESS, right: removed + 1 }] }) as When;
const FLIPPED = "It takes the last progress: Control the Town flips to the Wolf-cult side.";

const JACK: When = { kind: "matches", card: "picked", pick: { type: "ally", control: "any", names: ["Wolfsbane Jack"] } };
const jackDies = (damage: number) => ({ when: { kind: "all", conditions: [JACK, DESTROYED_BY(damage)] } as When, text: "Tap again: the damage destroys Wolfsbane Jack, and the players lose the game" });
const JACK_SUBJECT: When = { kind: "matches", card: "subject", pick: { type: "ally", control: "any", names: ["Wolfsbane Jack"] } };

const ALONE: When = { kind: "not", condition: { kind: "otherPlayer" } };

/** A raise of `raise` for the player who chooses. */
const eliminates = (raise: number) => ({
  when: { kind: "raiseEliminates", raise } as When,
  text: [{ when: ALONE, text: `Tap again: your threat reaches ${ELIMINATION_LEVEL} and the game is lost` }, { text: `Tap again: your threat reaches ${ELIMINATION_LEVEL} and you are eliminated` }],
});

export const ASKS: Readonly<Record<string, Ask>> = {
  // 308012:A:1 (Web of Lies): the first player picks among one player's allies tied for the highest printed cost.
  "308012:whenRevealed:1 @1.0 BreeTurnCostliest": { note: "Web of Lies: choose which of {whose} highest printed cost allies gains turncoat. It becomes an enemy engaged with its controller.", verb: "Turn" },

  // 308013:A:1 (Control the Market): the player who played the card chooses.
  "308013:forced:1 @0 Choose": { owned: true, note: "Control the Market: you played {subject}. Raise your threat by 1, or spend 1 more resource that could pay it." },
  "308013:forced:1 @0 threat": { label: "Raise your threat by 1", caution: eliminates(1) },
  "308013:forced:1 @0 resource": { label: "Spend 1 more resource for {subject}" },
  "308013:forced:1 @0.resource.0 BreeMarketPay": { owned: true, note: "Control the Market: choose a hero you control to pay 1 more resource for {subject}.", verb: "Pay" },

  // 308014:A:2 (Isolated and Lost): the committed ally's controller chooses.
  "308014:forced:1 @0 Choose": { owned: true, note: "Isolated and Lost: you committed {subject} to the quest. Deal 1 damage to it, or it gets -1 Willpower until the phase ends." },
  "308014:forced:1 @0 damage": { label: "Deal 1 damage to {subject}", caution: { when: { kind: "all", conditions: [JACK_SUBJECT, DESTROYED_BY(1, "subject")] } as When, text: "Tap again: the damage destroys Wolfsbane Jack, and the players lose the game" } },
  "308014:forced:1 @0 willpower": { label: "Give {subject} -1 Willpower until the end of the phase" },

  // 308015:A:1 (Seditious Rumors): the card this player's discard put in the pile is the only one offered.
  "308015:forced:1 @0.1 Pick": { owned: true, note: "Seditious Rumors: choose the card just discarded from your deck. You raise your threat by its printed cost." },

  // 308017:A:2 (Thieves in the Night): each player in turn, up to 2 of their cards.
  "308017:forced:2 @0.0 Each": { owned: true, note: "Thieves in the Night: return up to 2 of your cards under it to your hand. The rest are discarded.", verb: "Return" },

  // 308020:A:2, 308032:A:1: the order of the Last Gasp effects.
  "308020:forced:1 @0 BreeLastGasps": { note: "Tribute to Gaur: choose the Wolf-cult enemy whose Last Gasp effect is triggered next.", verb: "Trigger" },
  "308032:whenRevealed:1 @0.0 BreeLastGasps": { owned: true, note: "Rumors of Gaur: choose the Wolf-cult enemy engaged with you whose Last Gasp effect you trigger next.", verb: "Trigger" },

  // 308021:A:2 (The Prancing Pony): each player in turn.
  "308021:forced:2 @1.0 SearchMove": { owned: true, note: "The Prancing Pony: add a Wolf-cult enemy from the encounter deck or discard pile to the staging area. Each player takes a different title.", verb: "Add" },

  // 308024:A:2 (Bree Vigilante).
  "308024:forced:1 @0.enemy.0 Pick": { owned: true, note: "Bree Vigilante: choose a Wolf-cult enemy engaged with you to take 2 damage.", verb: "Damage" },
  "308024:forced:1 @0.character.0 Pick": { owned: true, note: "Bree Vigilante: choose a character you control to take 2 damage.", verb: "Damage", caution: jackDies(2) },

  // 308025:A:1 (Shady Collector, Last Gasp).
  "308025:forced:1 @0 Pick": { owned: true, note: "Shady Collector: choose a hero you control to discard 1 resource. Then 2 progress is removed from Control the Town.", verb: "Discard" },

  // 308026:A:3, 308029:A:3 (the location shadows).
  "308026:shadow:1 @0 threat": { label: "Raise your threat by 3", caution: eliminates(3) },
  "308026:shadow:1 @0 town": { label: "Remove 1 progress from Control the Town", detail: [{ when: FLIPS(1), text: FLIPPED }] },
  "308029:shadow:1 @0 town": { label: "Remove 2 progress from Control the Town", detail: [{ when: FLIPS(2), text: FLIPPED }] },

  // 308029:A:2 (Town Square, Travel): the first player.
  "308029:travel:1 @0 Pick": {
    bind: { town: TOWN_PROGRESS },
    note: [
      { when: FLIPS(2), text: "Town Square: choose a side quest to remove 2 progress from. Control the Town holds {town}: removing them flips it." },
      { text: "Town Square: choose a side quest in play with at least 2 progress, and remove 2 from it. Control the Town holds {town}." },
    ],
    verb: "Remove",
  },

  // 308033:A:1 (All According to Plan): the first player.
  "308033:whenRevealed:1 @1 Choose": { owned: true, bind: { x: TOWN_PROGRESS }, note: "All According to Plan: remove {x} progress from Control the Town, or deal {x} damage among your characters." },
  "308033:whenRevealed:1 @1 town": { bind: { x: TOWN_PROGRESS }, label: "Remove all {x} progress from Control the Town", detail: [{ when: { kind: "count", pick: BREE_SIDE, min: 1 } as When, text: "With no progress left, Control the Town flips to the Wolf-cult side." }] },
  "308033:whenRevealed:1 @1 damage": { bind: { x: TOWN_PROGRESS }, label: "Deal {x} damage among characters you control" },
  "308033:whenRevealed:1 @1.damage.0 AssignDamage": { owned: true, note: "All According to Plan: assign {left} more damage, one at a time, to characters you control.", verb: "Assign", caution: jackDies(1) },

  // 308035:A:1 (Creeping Shadow): each player in turn.
  "308035:whenRevealed:1 @2.0 threat": { label: "Lower your threat by 3" },
  "308035:whenRevealed:1 @2.0 heal": { label: "Heal all damage from 1 character you control" },
  "308035:whenRevealed:1 @2.0.heal.0 Pick": { owned: true, note: "Creeping Shadow: choose a character you control and heal all damage from it.", verb: "Heal" },

  // 308035:B:1 (Creeping Shadow, each combat phase): the first player.
  "308035:forced:1 @0 Choose": { owned: true, note: "Creeping Shadow: Orc-eyes attacks you now, or each player raises their threat by 2." },
  "308035:forced:1 @0 attack": { label: "Orc-eyes makes an immediate attack against you" },
  "308035:forced:1 @0 threat": { label: "Each player raises their threat by 2", caution: ELIMINATES_SEATS((seat) => ({ kind: "raiseEliminates", seat, raise: 2 }) as When) },

  // The shared sets' choices that can reach Wolfsbane Jack: 307025 Get Off the Road! and 307042 Barrow-thief.
  "307025:whenRevealed:1 @0.0 AssignDamage": { owned: true, note: "Get Off the Road!: assign {left} more damage, one at a time, to characters you control.", verb: "Assign", caution: jackDies(1) },
  "307025:shadow:1 @0 AssignDamage": { owned: true, note: "Get Off the Road!: assign {left} more damage, one at a time, to characters you control.", verb: "Assign", caution: jackDies(1) },
  // The shadow's own Pick keeps the cycle's sentence: with no entry it would take the Last Gasp's.
  "307042:shadow:1 @0 Pick": { note: "Choose the attacking enemy. You discard a random card at the end of the combat phase if it is still in play." },
  "307042:forced:1 @1 Pick": { owned: true, note: "Barrow-thief: choose a card you control in play to discard. Its printed cost matches the card discarded from your deck.", verb: "Discard", caution: { when: JACK, text: "Tap again: Wolfsbane Jack leaves play, and the players lose the game" } },
};

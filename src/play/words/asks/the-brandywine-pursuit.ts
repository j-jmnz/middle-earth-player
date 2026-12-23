import type { Condition, PickSpec } from "../../../catalog/boundary.ts";
import { ELIMINATION_LEVEL } from "../../../rules/core/eliminate.ts";
import { ELIMINATED, type When } from "../asks-conditions.ts";
import type { Ask } from "../asks.ts";

// The choice words of The Brandywine Pursuit (fell-summer part 6), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-brandywine-pursuit --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-brandywine-pursuit` prints each sentence.
// Cautions name the loss: Drogo leaving play (310086:A:2), a player's last hero, and a Raft left with no tokens (310085:A:1). A player eliminated while they control Drogo loses the game.

const DROGO: PickSpec = { type: "card", control: "any", names: ["Drogo Baggins"] };
const MY_DROGO: PickSpec = { type: "card", control: "you", names: ["Drogo Baggins"] };
const MY_HERO: PickSpec = { type: "hero", control: "you" };
const PICKED_DROGO: Condition = { kind: "matches", card: "picked", pick: DROGO };
const ONE_HERO: Condition = { kind: "count", pick: MY_HERO, max: 1 };
const LAST_HERO: Condition = { kind: "all", conditions: [{ kind: "matches", card: "picked", pick: MY_HERO }, ONE_HERO] };
const HOLDS_DROGO: Condition = { kind: "canPick", pick: MY_DROGO };

/** A card of the pick that leaves play: Drogo, or the player's last hero. */
const LEAVES: NonNullable<Ask["caution"]> = {
  when: { kind: "matches", card: "picked", pick: { type: "card", control: "any", fell: "brandywineLeaves" } },
  text: [
    { when: PICKED_DROGO, text: "Tap again: Drogo Baggins leaves play and the game is lost" },
    { when: HOLDS_DROGO, text: "Tap again: your last hero leaves, so Drogo leaves too and the game is lost" },
    { text: "Tap again: your last hero leaves. You are eliminated" },
  ],
};

/** The picked character would be destroyed by `damage` more damage, and it is Drogo or the player's last hero, or any other character. */
const destroyedBy = (damage: When): NonNullable<Ask["caution"]> => ({
  when: damage,
  text: [
    { when: PICKED_DROGO, text: "Tap again: Drogo Baggins is destroyed and the game is lost" },
    { when: LAST_HERO, text: "Tap again: {picked} is your last hero. You are eliminated" },
    { text: "Tap again: {picked} is destroyed" },
  ],
});
const REMAINING = { stat: "hitPoints", of: "picked", remaining: true } as const;
const ONE_MORE: When = { kind: "less", left: REMAINING, right: 2 };
const X_MORE: When = { kind: "less", left: REMAINING, right: { x: true, plus: 1 } };

// The removal leaves the Raft at 0 tokens: the player then discards every card the Raft counts.
const ZERO_TEXT = "Tap again: your Raft drops to 0, so every character on it is discarded";
const RAFT_TO_ZERO = (amount: number): NonNullable<Ask["caution"]> => ({ when: { kind: "fell", is: "brandywineRaftEmpties", min: amount }, text: ZERO_TEXT });
const THREAT = { stat: "threat", of: "activeLocation" } as const;

const RAISE_5: NonNullable<Ask["caution"]> = {
  when: ELIMINATED(5, ELIMINATION_LEVEL),
  text: [{ when: HOLDS_DROGO, text: "Tap again: you are eliminated, so Drogo leaves and the game is lost" }, { text: "Tap again: your threat reaches 50 and you are eliminated" }],
};

const EXHAUST = (card: string): Ask => ({ owned: true, note: `${card}: choose a ready character you control to exhaust.`, verb: "Exhaust" });
const EXHAUST_ROW: Ask = { label: "Exhaust a ready character" };
const DISCARD_CHARACTER = (card: string): Ask => ({ owned: true, note: `${card}: choose a character you control to discard.`, verb: "Discard", caution: LEAVES });

// A commit that would destroy Drogo, asked of the whole questing party (310104:A:1).
const SWANS_DROWN: Condition = { kind: "all", conditions: [{ kind: "canPick", pick: { ...DROGO, committed: true } }, { kind: "less", left: { stat: "hitPoints", ofNamed: "Drogo Baggins", remaining: true }, right: 2 }] };

export const ASKS: Readonly<Record<string, Ask>> = {
  // 310085:A:1: the Raft's limit; the player over it discards.
  "310085:forced:1 @0 Pick": { owned: true, note: "Makeshift Raft holds {tokens} tokens: you carry more cards than that. Choose a character, Item or Mount to discard.", bind: { tokens: { stat: "resources", of: "self" } }, verb: "Discard", caution: LEAVES },
  // 310086:B:1: any player may take Drogo back.
  "310086:action:1 @0 Pick": { owned: true, note: "Drogo Baggins: choose a ready character to exhaust. He flips to Boating and joins you.", verb: "Exhaust" },
  // 310087:A:2: Sarn Ford turns a removal of tokens into damage on a hero.
  "310087:forced:1 @0 Pick": { owned: true, note: "Sarn Ford: Raft tokens cannot be removed. Choose a hero to take {amount} damage instead.", bind: { amount: { x: true } }, verb: "Damage", caution: destroyedBy(X_MORE) },
  // 310088:A:2.
  "310088:response:1 @0.0 Choose": { owned: true, note: "Girdley Island Shores: place 2 tokens on your Raft, or put an ally of cost 3 or lower into play from your hand." },
  "310088:response:1 @0.0 raft": { label: "Place 2 tokens on your Raft" },
  "310088:response:1 @0.0 ally": { label: "Put an ally into play from your hand", detail: "Cost 3 or lower. Your Raft must have room for it." },
  "310088:response:1 @0.0.raft.0 Pick": { owned: true, note: "{card}: choose your Raft. It gains 2 tokens.", verb: "Choose" },
  "310088:response:1 @0.0.ally.0 PutIntoPlayFromHand": { owned: true, note: "{card}: choose an ally of cost 3 or lower to put into play.", verb: "Play" },
  // 310090:A:2 and 310092:A:2: each player in turn.
  "310090:whenRevealed:1 @0.0 Choose": { owned: true, note: "Congested Detour: exhaust a ready character you control, or raise your threat by 5." },
  "310090:whenRevealed:1 @0.0 exhaust": EXHAUST_ROW,
  "310090:whenRevealed:1 @0.0 threat": { label: "Raise your threat by 5", caution: RAISE_5 },
  "310090:whenRevealed:1 @0.0.exhaust.0 Pick": EXHAUST("Congested Detour"),
  "310092:whenRevealed:1 @0.0 Choose": { owned: true, note: "Narrow Gorge: exhaust a ready character you control, or deal 3 damage among your characters." },
  "310092:whenRevealed:1 @0.0 exhaust": EXHAUST_ROW,
  "310092:whenRevealed:1 @0.0 damage": { label: "Deal 3 damage among your characters" },
  "310092:whenRevealed:1 @0.0.exhaust.0 Pick": EXHAUST("Narrow Gorge"),
  "310092:whenRevealed:1 @0.0.damage.0 AssignDamage": { owned: true, note: "Narrow Gorge: assign {left} damage among your characters, 1 at a time. Choose a character to take 1.", title: "{card}: assign {left}", verb: "Assign", caution: destroyedBy(ONE_MORE) },
  // 310091:A:2: the first player chooses.
  "310091:forced:1 @0 Choose": { note: "Dangerous Rapids: either it adds its Threat to the staging area this phase, or discard until a treachery and resolve its When Revealed." },
  "310091:forced:1 @0 threat": { label: [{ when: { kind: "sourceIn", zone: "staging" }, text: "Add no Threat: it is in staging" }, { text: "Add {rapids} Threat to the staging area" }], bind: { rapids: { stat: "threat", of: "self" } } },
  "310091:forced:1 @0 treachery": { label: "Discard until a treachery", detail: "Only its When Revealed resolves." },
  // 310094:A:2: the character's controller chooses at each commit.
  "310094:forced:1 @0 Choose": { owned: true, note: "Tumultuous Waters: {subject} committed. Deal it 1 damage, or it gets -1 Willpower until the end of the phase." },
  "310094:forced:1 @0 damage": {
    label: "Deal {subject} 1 damage",
    caution: {
      when: { kind: "less", left: { stat: "hitPoints", of: "subject", remaining: true }, right: 2 },
      text: [{ when: { kind: "matches", card: "subject", pick: DROGO }, text: "Tap again: Drogo Baggins is destroyed and the game is lost" }, { text: "Tap again: {subject} is destroyed" }],
    },
  },
  "310094:forced:1 @0 willpower": { label: "Give {subject} -1 Willpower" },
  // 310095:A:2.
  "310095:whenRevealed:1 @0.0 Pick": { owned: true, note: "Unmapped Falls: choose an ally, Item or Mount you control to discard.", verb: "Discard", caution: LEAVES },
  // 310097:A:2 (shadow).
  "310097:shadow:1 @0 Pick": { note: "Agile Assailant shadow: choose the attacking enemy. If it is in play at the end of the combat phase, you lose 1 Raft token.", verb: "Choose" },
  // 310099:A:2 (shadow): the defending player.
  "310099:shadow:1 @0 Choose": { owned: true, note: "Torch Wielder shadow: discard a character you control, or remove 1 token from your Raft." },
  "310099:shadow:1 @0 discard": { label: "Discard a character you control" },
  "310099:shadow:1 @0 raft": { label: "Remove 1 token from your Raft", caution: RAFT_TO_ZERO(1) },
  "310099:shadow:1 @0.discard.0 Pick": DISCARD_CHARACTER("Torch Wielder shadow"),
  // 310100:A:2: the defender has two or more Items.
  "310100:forced:1 @0 BrandywineAdderDiscard": { owned: true, note: "Overbourn Adder: choose an Item attachment of the defender to discard.", verb: "Discard" },
  // 310103:A:2: any player, in the quest phase.
  "310103:action:1 @0 Pick": { owned: true, note: "Sandbank: choose a ready character to exhaust. Its Attack goes on Sandbank as progress.", verb: "Exhaust", rowStats: ["attack"] },
  // 310104:A:1: the first player chooses.
  "310104:whenRevealed:1 @0 Choose": { note: "Enraged Swans: deal 1 damage to each questing character, or place no progress on locations until the round ends." },
  "310104:whenRevealed:1 @0 damage": { label: "Deal 1 damage to each questing character", caution: { when: SWANS_DROWN, text: "Tap again: Drogo Baggins is destroyed and the game is lost" } },
  "310104:whenRevealed:1 @0 progress": { label: "No progress on locations this round" },
  // 310105:A:2 (shadow): X is the active location's Threat.
  "310105:shadow:1 @0 Choose": { owned: true, note: "Strong Current shadow: remove {river} tokens from your Raft, or the attacker gets +{river} Attack.", bind: { river: THREAT } },
  "310105:shadow:1 @0 raft": { label: "Remove {river} tokens from your Raft", bind: { river: THREAT }, caution: { when: { kind: "fell", is: "brandywineRaftEmptiesActive" }, text: ZERO_TEXT } },
  "310105:shadow:1 @0 attack": { label: "The attacker gets +{river} Attack", bind: { river: THREAT } },
  // 310106:A:1.
  "310106:whenRevealed:1 @0.0 Choose": { owned: true, note: "Submerged Rocks: remove 2 tokens from your Raft, or discard a character you control." },
  "310106:whenRevealed:1 @0.0 raft": { label: "Remove 2 tokens from your Raft", caution: RAFT_TO_ZERO(2) },
  "310106:whenRevealed:1 @0.0 discard": { label: "Discard a character you control" },
  "310106:whenRevealed:1 @0.0.discard.0 Pick": DISCARD_CHARACTER("Submerged Rocks"),
  // 310107:A:3.
  "310107:response:1 @0.0 Pick": { owned: true, note: "{card}: choose your Raft. It gains 2 tokens.", verb: "Choose" },
  // 310109:A:1: the first player places 2 tokens, one at a time, on any Raft.
  "310109:whenRevealed:1 @0.0 Pick": { note: "{card}: choose a Raft. It gains 1 token.", verb: "Choose" },
};

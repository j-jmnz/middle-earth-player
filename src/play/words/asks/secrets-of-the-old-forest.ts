import type { Ask } from "../asks.ts";

// The choice words of Secrets of the Old Forest (fell-summer part 3), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario secrets-of-the-old-forest --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=secrets-of-the-old-forest` prints each sentence.
const NON_ACTIVE: Ask["rowStats"] = ["threat"];

export const ASKS: Readonly<Record<string, Ask>> = {
  // 307082:A:3 (Action): exhaust Farmer Maggot to heal 1 damage from a character you control.
  "307082:action:1 @0 Pick": { note: "{card}: choose a character you control to heal 1 damage from. A Creature also readies.", verb: "Heal" },

  // 307083:A:1 (Forced, after Old Man Willow enters play): each player gives an ally.
  "307083:forced:1 @0.0 Pick": { owned: true, why: "it entered play.", note: "Choose 1 ally you control. It leaves play and lies facedown under {card} until he is explored.", verb: "Choose" },
  // 307083:A:3 (Shadow): discard an ally you control.
  "307083:shadow:1 @0 Pick": { owned: true, note: "Choose 1 ally you control to discard.", verb: "Discard" },

  // 307085:A:1 (Forced, end of round in staging): each player spends 1 resource.
  "307085:forced:1 @0.0 Pick": { owned: true, why: "the round ends.", note: "Choose a hero you control to discard 1 resource from.", verb: "Discard" },

  // 307086:A:1 and A:3.
  "307086:forced:1 @0.0 Pick": { owned: true, why: "the round ends.", note: "Choose 1 character you control to exhaust.", verb: "Exhaust" },
  "307086:shadow:1 @0 again": { label: "The attacking enemy attacks you again after this attack" },

  // 307087:A:1 and A:2: X is the stage number.
  "307087:forced:1 @0 Pick": { owned: true, why: "the round ends.", note: "Choose an ally you control to take {n} damage.", verb: "Damage" },
  "307087:forced:2 @0 Pick": { owned: true, why: "it attacks.", note: "Choose an ally you control to take {n} damage.", verb: "Damage" },

  // 307088:A:1: 1 damage to a hero.
  "307088:forced:1 @0.0 Pick": { owned: true, why: "the round ends.", note: "Choose a hero you control to take 1 damage.", verb: "Damage" },

  // 307089:A:1 and A:2: discard an event from hand.
  "307089:forced:1 @0.0 Pick": { owned: true, why: "the round ends.", note: "Choose 1 event in your hand to discard.", verb: "Discard" },
  "307089:forced:2 @0 Pick": { owned: true, why: "it attacks.", note: "Choose 1 event in your hand to discard.", verb: "Discard" },

  // 307090:A:1 and A:2: Willow Scion discards an attachment.
  "307090:forced:1 @0 Pick": { owned: true, why: "the round ends.", note: "Choose 1 attachment you control to discard.", verb: "Discard" },
  "307090:forced:2 @0 Pick": { why: "a defender was declared.", note: "{card}: choose 1 player attachment on the defender to discard.", verb: "Discard" },

  // 307091:A:2 (When Revealed): the first player chooses one.
  "307091:whenRevealed:1 @0 heal": { label: "Heal 1 damage from each hero in play" },
  "307091:whenRevealed:1 @0 condition": { label: "Discard a Condition attachment from play" },
  "307091:whenRevealed:1 @0 location": { label: "Place 10 progress on a location" },
  "307091:whenRevealed:1 @0 sideQuest": { label: "Place 10 progress on a side quest" },
  "307091:whenRevealed:1 @0.condition.0 Pick": { note: "{card}: {owner} chooses 1 Condition attachment in play to discard.", verb: "Discard" },
  "307091:whenRevealed:1 @0.location.0 Pick": { note: "{card}: {owner} chooses a location for 10 progress. Extra progress is lost.", verb: "Place", rowStats: ["questPoints", "threat"] },
  "307091:whenRevealed:1 @0.sideQuest.0 Pick": { note: "{card}: {owner} chooses a side quest for 10 progress.", verb: "Place" },

  // 307092:A:3 and 307095:A:3 (When Revealed): the first player breaks a tie.
  "307092:whenRevealed:1 @0 Pick": { note: "{card}: {owner} chooses the non-active location with the lowest Threat that it attaches to (+2 Threat).", verb: "Attach", rowStats: NON_ACTIVE },
  "307095:whenRevealed:1 @0 Pick": { note: "{card}: {owner} chooses the non-active location with the highest Threat that it attaches to (+10 quest points).", verb: "Attach", rowStats: NON_ACTIVE },

  // 307094:A:2 and A:3: Song of Sleep.
  "307094:whenRevealed:1 @0 AttachSelf": { note: "{card}: {owner} chooses a hero they control to carry it. That hero cannot ready and is removed from the quest.", verb: "Attach" },
  "307094:shadow:1 @0 Pick": { owned: true, note: "Choose 1 hero you control to exhaust.", verb: "Exhaust" },

  // 307103:A:1 (Setup): each player adds a different non-unique location.
  "307103:setup:1 @0.0 SearchMove": { owned: true, note: "Choose a non-unique location from the encounter deck, with a title no other player chose, to add to the staging area.", verb: "Add", rowStats: ["threat", "questPoints"] },
};

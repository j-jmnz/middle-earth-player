import type { Ask } from "../asks.ts";

// The choice words of The Scouring of the Shire (alep-standalone-scenarios part 1), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-scouring-of-the-shire --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-scouring-of-the-shire` prints each sentence.
const ROUSED = (code: string): Ask => ({ owned: true, note: `Roused Hobbits (${code}, side B): choose a Shirriff enemy engaged with a player. Roused Hobbits attaches to it, and the player it is engaged with controls it as an ally.`, verb: "Attach" });
export const ASKS: Readonly<Record<string, Ask>> = {
  // 500017:action:1 (Awake! Fire, Foes! Awake!, action): Encounter Action: Engage a Ruffian enemy in the encounter discard pile. Any player may trigger this effect.
  "500017:action:1 @0 Pick": { owned: true, note: "{card}: choose a Ruffian enemy in the encounter discard pile to engage you. Any player may use this action.", verb: "Engage" },
  // 500030:forced:1 (Hobbiton Road, forced): Forced: After Hobbiton Road leaves play, put a Ruffian enemy in the discard pile into play engaged with a player.
  "500030:forced:1 @0 Pick": { note: "{card}: the first player chooses the player the Ruffian enemy from the encounter discard pile will be engaged with.", verb: "Choose" },
  "500030:forced:1 @2 Pick": { owned: true, note: "{card}: choose a Ruffian enemy in the encounter discard pile to put into play engaged with you.", verb: "Engage" },
  // 500035:whenRevealed:1 (Take Him, Lads!, whenRevealed): When Revealed: Raise each player's threat by 4. Then, each player discards an ally they control and reduces their threat by X, where X is the printed cost of their discarded ally.
  "500035:whenRevealed:1 @1.0 Pick": { owned: true, note: "Choose an ally you control to discard to {card}. Your threat then drops by its printed cost.", verb: "Discard" },
  // 500012:whenRevealed:1 (Feast and Frolic): the player with an attachment on a hero and no ally to discard picks, among the heroes tied for the most attachments, the one that loses them.
  "500012:whenRevealed:1 @0.0 DiscardMostAttachments": { owned: true, note: "{card} (500012): choose a hero you control that has the most attachments. All its attachments are discarded.", verb: "Discard" },
  // 500027:whenRevealed:1 (The Lockholes): the player chooses, among their allies tied for the highest printed cost, the one captured under it.
  "500027:whenRevealed:1 @0 ImprisonAlly": { owned: true, note: "{card} (500027): choose an ally you control with the highest printed cost. It is captured under {card} until {card} is explored.", verb: "Capture" },
  // 500016 to 500022 side B (Roused Hobbits): the first player chooses a Shirriff enemy engaged with a player; that player then controls it as an ally.
  "500016:whenRevealed:1 @0 AttachToEngagedEnemy": ROUSED("500016"),
  "500017:whenRevealed:1 @0 AttachToEngagedEnemy": ROUSED("500017"),
  "500018:whenRevealed:1 @0 AttachToEngagedEnemy": ROUSED("500018"),
  "500019:whenRevealed:1 @0 AttachToEngagedEnemy": ROUSED("500019"),
  "500020:whenRevealed:1 @0 AttachToEngagedEnemy": ROUSED("500020"),
  "500021:whenRevealed:1 @0 AttachToEngagedEnemy": ROUSED("500021"),
  "500022:whenRevealed:1 @0 AttachToEngagedEnemy": ROUSED("500022"),
};

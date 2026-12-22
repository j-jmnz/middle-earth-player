import type { Ask } from "../asks.ts";

// The choice words of Pies for the Party (fell-summer part 1), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario pies-for-the-party --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=pies-for-the-party` prints each sentence.
const FOOD: Ask["bind"] = { food: { fell: "piesFoodTokens" } };

export const ASKS: Readonly<Record<string, Ask>> = {
  "307052:forced:1 @1 Pick": { owned: true, bare: true, note: "Mince Pies lost 1 token ({food} left). Choose 1 ready character you control to exhaust.", verb: "Exhaust", bind: FOOD },
  "307054:forced:1 @1 AssignDamage": { owned: true, bare: true, note: "Pork Pies lost 1 token. Assign {left} damage among characters you control, 1 at a time. Choose a character to take 1.", title: "{card}: assign {left}", verb: "Assign" },
  "307058:shadow:1 @0.attachment.0 Pick": { owned: true, note: "{card}'s shadow: discard 1 attachment you control.", verb: "Discard", bare: true },
  "307061:whenRevealed:1 @0 attach": { label: "Attach to a hero with the most restricted attachments" },
  "307061:whenRevealed:1 @0.attach.0 Pick": { owned: true, bare: true, note: "Choose 1 hero with the most restricted attachments. Protector of the Pies attaches to that hero, who discards every restricted attachment.", verb: "Attach" },
  "307062:whenRevealed:1 @0.0 hero": { label: "Discard 1 resource from a hero" },
  "307062:whenRevealed:1 @0.0.hero.0 Pick": { owned: true, bare: true, note: "East Road Toll: choose 1 hero you control to discard 1 resource from.", verb: "Discard" },
  "307062:shadow:1 @0 exhaust": { label: "Exhaust 1 character you control" },
  "307062:shadow:1 @0.exhaust.0 Pick": { owned: true, bare: true, note: "{card}'s shadow: choose 1 ready character you control to exhaust.", verb: "Exhaust" },
  "307058:shadow:1 @0 attachment": { label: "Discard 1 attachment you control" },
  "307097:forced:2 @1 Pick": { owned: true, bare: true, note: "Questing failed. Choose 1 encounter card in the staging area to discard.", verb: "Discard", rowStats: ["threat"] },
};

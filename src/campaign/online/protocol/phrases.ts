// The fixed phrases a player says without typing (docs/architecture.md, Room server, Phrases; docs/online-chat-duties.md, Fixed phrases): a closed list of ids. The words of each id are the app's own (`src/play/words/online/signals.ts`
// and `src/screens/online/chat/words.ts`); the room holds ids only and never a word. A phrase is not text a player wrote, so it has no report, no rules sheet and no moderation.
import { z } from "zod";

/** The phrases a player says on a card of the table, as a live signal (`signals.ts`). The first two are offered on an enemy only; the app decides which card is an enemy, the room reads none. */
export const CARD_PHRASES = ["takeEnemy", "canDefend", "needHelp", "leaveIt"] as const;
export const CardPhraseSchema = z.enum(CARD_PHRASES);
export type CardPhrase = z.infer<typeof CardPhraseSchema>;
/** The phrases of an enemy only; the others stand on any card. */
export const ENEMY_PHRASES: readonly CardPhrase[] = ["takeEnemy", "canDefend"];

/** The phrases the chat panel offers above the field, in the order it shows them. A phrase is sent as its id and shows as a line in the chat. */
export const CHAT_PHRASES = ["goodPlan", "wait", "keepOneToDefend", "yourCall", "wellPlayed", "thanks"] as const;
export const ChatPhraseSchema = z.enum(CHAT_PHRASES);
export type ChatPhrase = z.infer<typeof ChatPhraseSchema>;

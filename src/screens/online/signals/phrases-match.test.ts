// The table's ids for the fixed phrases on a card (src/play/words/online/signals.ts) and the protocol's closed lists (`CARD_PHRASES`, `ENEMY_PHRASES`, `CHAT_PHRASES`) are one list each, and every id has words: a phrase the menu offers must pass the
// room's schema, and the schema names no phrase the app has no words for (docs/architecture.md, Room server, Phrases).
import { describe, expect, it } from "vitest";

import { CARD_PHRASES, CHAT_PHRASES, ENEMY_PHRASES, SignalDataSchema } from "../../../campaign/online/protocol";
import { CARD_PHRASE_IDS, CARD_PHRASE_WORDS, ENEMY_PHRASE_IDS } from "../../../play/words/online/signals";
import { CHAT_PHRASE_WORDS } from "../chat/words";

describe("the fixed phrases", () => {
  it("are the same ids on the table and in the protocol", () => {
    expect([...CARD_PHRASE_IDS]).toEqual([...CARD_PHRASES]);
    expect([...ENEMY_PHRASE_IDS]).toEqual([...ENEMY_PHRASES]);
  });

  it("have words for every id, and no id has words twice", () => {
    expect(Object.keys(CARD_PHRASE_WORDS).sort()).toEqual([...CARD_PHRASES].sort());
    expect(Object.keys(CHAT_PHRASE_WORDS).sort()).toEqual([...CHAT_PHRASES].sort());
    expect(new Set(Object.values(CARD_PHRASE_WORDS)).size).toBe(CARD_PHRASES.length);
    expect(new Set(Object.values(CHAT_PHRASE_WORDS)).size).toBe(CHAT_PHRASES.length);
  });

  it("say what the plan says", () => {
    expect(CARD_PHRASE_WORDS).toEqual({ takeEnemy: "I take this enemy", canDefend: "I can defend this", needHelp: "I need help here", leaveIt: "Leave this one" });
    expect(Object.values(CHAT_PHRASE_WORDS)).toEqual(["Good plan", "Wait", "I keep one to defend", "Your call", "Well played", "Thanks"]);
  });

  it("pass the room's schema as a signal on a card, and nothing else does", () => {
    for (const say of CARD_PHRASES) expect(SignalDataSchema.safeParse({ k: "t", at: "c:abc", say }).success).toBe(true);
    expect(SignalDataSchema.safeParse({ k: "t", at: "c:abc", say: "Hello there" }).success).toBe(false);
    expect(SignalDataSchema.safeParse({ k: "t", at: "c:abc", say: "wait" }).success).toBe(false);
    expect(SignalDataSchema.safeParse({ k: "t", at: "c:abc", say: "needHelp", text: "x" }).success).toBe(false);
  });
});

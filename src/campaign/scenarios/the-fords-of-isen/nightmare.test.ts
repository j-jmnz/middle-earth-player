// Rules: rr.forced, rr.drawing-cards, rr.constant-ability, rr.shadow-effects, rr.step-6-4-3, rr.effects, rr.first-player, rr.damage (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { announce, attack, cardSpecs, damageOn, defend, drew, flag, progressOn, resourcesOn, reveal, stat, window, zone, type Row } from "../../../../test/harness/card-spec.ts";
import type { Dealt } from "../../../../test/harness/layout.ts";
import { idOf, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";

// Card specs for The Fords of Isen Nightmare deck (9028): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards). `cardSpecs` runs each row again with the records of its
// line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). The draw triggers and the Time jump are in src/rules/families/ring-maker/voice-nightmare.test.ts and lines.test.ts.
// The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; dh1 and dh2 are the first seat's, dh3 the second's; `f0` has 1 Attack.
const NIGHTMARE = "902801";
const ASSASSIN = "902802";
const VENGEFUL = "902803";
const SAVAGE = "902804";
const WESTERN = "902805";
const EASTERN = "902806";
const ISEN_RIVER = "902807";
const ASSAULT = "902808";
const STAGE_1 = "07059";
const STAGE_2 = "07060";
// `n` cards of a seat's hand, and the decks the draws take from.
const hand = (n: number, seat: number): Dealt[] => Array.from({ length: n }, () => ({ code: "filler", seat }));
const DECKS: Dealt[] = Array.from({ length: 12 }, () => "filler");

const ROWS: readonly Row[] = [
  { line: "902802:A:2", name: "Forced: in the staging area, after the first player draws it makes an immediate attack against him", layout: { seats: 2, staging: [ASSASSIN], deckOf: DECKS }, act: announce("cardsDrawn", undefined, { seat: 0, amount: 2 }), expect: [window("defense"), zone(ASSASSIN, "staging")] },
  { line: "902803:A:1", name: "Forced: after it destroys a character 1 progress comes off the current quest for each card in the defending player's hand", layout: { stage: STAGE_1, progress: 6, engaged: [VENGEFUL], hand: hand(3, 0), play: [{ code: "ally", damage: 1 }] }, act: [attack(VENGEFUL), defend("ally")], expect: [zone("ally", "discard"), progressOn(STAGE_1, 3)] },
  { line: "902803:A:2", name: "Shadow: the attacking enemy gets +2 Attack", layout: {}, act: attack("f0", { shadow: VENGEFUL, undefended: true }), expect: damageOn("dh1", 3) },
  { line: "902804:A:2", name: "While the engaged player has 3 or more cards in hand it cannot take damage", layout: { engaged: [SAVAGE], hand: hand(3, 0) }, act: [], expect: flag(SAVAGE, "cannotTakeDamage") },
  { line: "902804:A:3", name: "While the engaged player has 5 or more cards in hand it gets +2 Attack", layout: { engaged: [SAVAGE], hand: hand(5, 0) }, act: [], expect: stat(SAVAGE, "attack", 4) },
  { line: "902805:A:1", name: "X is the cards in the first player's hand: with another player's hand fuller the enemies get -2 engagement cost", layout: { seats: 2, staging: [WESTERN, ASSASSIN], engaged: [{ code: VENGEFUL, seat: 1 }], hand: [...hand(2, 0), ...hand(4, 1)] }, act: [], expect: [stat(ASSASSIN, "engagementCost", 43), stat(VENGEFUL, "engagementCost", 25)] },
  { line: "902805:A:1", name: "X follows the first player token to the second seat", layout: { seats: 2, firstPlayer: 1, staging: [WESTERN, ASSASSIN], hand: [...hand(2, 0), ...hand(4, 1)] }, act: [], expect: stat(ASSASSIN, "engagementCost", 41) },
  { line: "902805:A:2", name: "Each enemy in play, staged or engaged, gets the penalty, and the cost stops at 0", layout: { staging: [WESTERN, SAVAGE], hand: hand(25, 0) }, act: [], expect: stat(SAVAGE, "engagementCost", 0) },
  { line: "902805:A:3", name: "Shadow: with 5 or more cards in the defending player's hand the attack is considered undefended", layout: { hand: hand(5, 0), engaged: ["f0"] }, act: attack("f0", { shadow: WESTERN }), expect: [damageOn("dh1", 1), window("defense", false)] },
  { line: "902806:A:2", name: "Shadow: the attacker gets +1 Attack and, when the attack destroys a character, 1 time counter comes off the current quest", layout: { stage: STAGE_2, timeCounters: 2, play: [{ code: "ally", damage: 1 }], engaged: ["f0"] }, act: [attack("f0", { shadow: EASTERN }), defend("ally")], expect: [zone("ally", "discard"), resourcesOn(STAGE_2, 1)] },
  { line: "902807:A:2", name: "Forced: after it becomes the active location each player draws 1 card", layout: { seats: 2, staging: [ISEN_RIVER], deckOf: DECKS }, act: announce("becameActive", ISEN_RIVER), expect: [drew(1, 0), drew(1, 1)] },
  { line: "902808:A:1", name: "When Revealed: each player counts his hand and assigns that much damage among his characters", layout: { seats: 2, hand: [...hand(2, 0), ...hand(3, 1)] }, act: reveal(ASSAULT), expect: [damageOn("dh1", 2), damageOn("dh3", 3)] },
  { line: "902808:A:2", name: "Shadow: the defending player assigns damage equal to the cards in his hand", layout: { hand: hand(3, 0), engaged: ["f0"] }, act: [attack("f0", { shadow: ASSAULT, undefended: true })], expect: damageOn("dh1", 4) },
];

// What a row cannot say: the Forced effect of the setup card heard through the engine's own announcement of a new stage.
describe("902801:A:2 after the players advance to a new quest stage", () => {
  const advance = (seats: 1 | 2, hands: readonly [number, number]) => {
    const t = tableFromLayout("the-fords-of-isen", { seats, stage: STAGE_2, nightmare: NIGHTMARE, deckOf: DECKS, hand: [...hand(hands[0], 0), ...hand(hands[1], 1)] });
    const done = settle(fireForced({ ...t.state, window: null }, { trigger: "afterStageRevealed", seat: null, subject: idOf(t.state, STAGE_2) }, t.ctx, []), t.ctx, []);
    return done.seats.map((seat) => seat.hand.length);
  };

  it("902801:A:2 each player with fewer than 3 cards draws exactly 3 (2 cards become 5), and a player with 3 or more draws none", () => {
    expect(advance(2, [2, 3])).toEqual([5, 3]);
    expect(advance(2, [0, 7])).toEqual([3, 7]);
  });

  it("902801:A:2 a solo player is the only one who draws", () => {
    expect(advance(1, [1, 0])[0]).toBe(4);
  });
});

describe("Dunland Assassin hears the first player only (902802:A:2)", () => {
  it("902802:A:2 a draw of another player than the first player makes the Assassin no attack", () => {
    const t = tableFromLayout("the-fords-of-isen", { seats: 2, staging: [ASSASSIN], deckOf: DECKS });
    const done = settle(fireForced({ ...t.state, window: null }, { trigger: "cardsDrawn", seat: 1, amount: 1 }, t.ctx, []), t.ctx, []);
    expect(done.window?.kind).not.toBe("defense");
  });
});

if (ROWS.length > 0) cardSpecs("the-fords-of-isen", ROWS);
else describe("the-fords-of-isen nightmare card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));

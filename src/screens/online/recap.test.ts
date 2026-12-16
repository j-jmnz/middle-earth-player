// The recap of an Online tables row (recap.ts): the facts written with a copy, how the column reads them back and the line the row shows.
import { describe, expect, it } from "vitest";

import type { Entry } from "../../campaign/online/protocol";
import type { Session } from "../../campaign/online";
import { parseRecap, recapJson, recapLine, recapOf, type RecapFacts } from "./recap";

// A table as far as the recap reads one: the round, the phase, the asked seat and its window, and whether the game has ended.
type Game = NonNullable<Session["confirmed"]>;
const base = { seatCount: 2, round: 0, phase: "Setup", lost: false, stageCleared: false, activeSeat: 0, window: null, seats: [{}, {}], cards: {} } as unknown as Game;
const asked = { ...base, round: 3, phase: "Combat", activeSeat: 1, window: { kind: "defense", enemyId: "e", seat: 1 } } as unknown as Game;
const session = (game: Game, seat: 0 | 1): Session => ({ confirmed: game, seat, config: { ctx: { cards: new Map() } } }) as unknown as Session;
const pass = (n: number, seat: 0 | 1, intent: unknown = { type: "Pass" }): Entry => ({ n, seat, id: `m${n}`, kind: "intent", intent: intent as never });

describe("recapOf", () => {
  it("says the other player's last move and what the table asks of the player, with the round and the phase", () => {
    expect(recapOf(session(asked, 1), [pass(1, 0, { type: "DeclineTravel" }), pass(2, 1)])).toEqual({ move: "Did not travel", ask: "Choose a defender", at: { round: 3, phase: "combat" } });
  });

  it("has no ask while the other player decides, and no move before the other player has made one", () => {
    expect(recapOf(session(asked, 0), [pass(1, 0)])).toEqual({ move: null, ask: null, at: { round: 3, phase: "combat" } });
    expect(recapOf(session(asked, 1), [pass(1, 1)])).toEqual({ move: null, ask: "Choose a defender", at: { round: 3, phase: "combat" } });
  });

  it("is null for a game that has ended, a spectator, a table not dealt, and a setup with nothing to say", () => {
    expect(recapOf(session({ ...asked, lost: true }, 1), [pass(1, 0)])).toBeNull();
    expect(recapOf({ ...session(asked, 1), seat: null } as Session, [pass(1, 0)])).toBeNull();
    expect(recapOf({ ...session(asked, 1), confirmed: null } as Session, [])).toBeNull();
    expect(recapOf(session({ ...base, window: null }, 1), [])).toBeNull();
  });
});

describe("the column", () => {
  const facts: RecapFacts = { move: "Passed", ask: "Choose a defender", at: { round: 2, phase: "quest" } };

  it("reads back what it wrote, and none as none", () => {
    expect(parseRecap(recapJson(facts))).toEqual(facts);
    expect(parseRecap(recapJson({ move: null, ask: null, at: null }))).toEqual({ move: null, ask: null, at: null });
    expect(recapJson(null)).toBeNull();
    expect(parseRecap(null)).toBeNull();
  });

  it("refuses text that is not the facts", () => {
    const bad = ["", "x", "[]", "null", "{}", '{"move":"a","ask":"b"}', '{"move":1,"ask":null,"at":null}', '{"move":"","ask":null,"at":null}', `{"move":"${"x".repeat(300)}","ask":null,"at":null}`, '{"move":null,"ask":null,"at":{"round":0,"phase":"quest"}}', '{"move":null,"ask":null,"at":{"round":2,"phase":"setup"}}', '{"move":null,"ask":null,"at":{"round":2,"phase":"quest","x":1}}', '{"move":null,"ask":null,"at":3}', '{"move":null,"ask":null,"at":null,"x":1}'];
    for (const text of bad) expect(parseRecap(text), text).toBeNull();
  });
});

describe("recapLine", () => {
  it("names the other player with their move and ends with what the table asks", () => {
    expect(recapLine("Sam", { move: "Passed", ask: "Choose a defender", at: null })).toBe("Sam: Passed. Choose a defender");
    expect(recapLine("Sam", { move: "Passed", ask: null, at: null })).toBe("Sam: Passed");
    expect(recapLine("Sam", { move: null, ask: "Choose a defender", at: null })).toBe("Choose a defender");
    expect(recapLine(null, { move: "Passed", ask: null, at: null })).toBe("Passed");
  });

  it("is null for no facts and for facts with neither", () => {
    expect(recapLine("Sam", null)).toBeNull();
    expect(recapLine("Sam", { move: null, ask: null, at: { round: 1, phase: "quest" } })).toBeNull();
  });
});

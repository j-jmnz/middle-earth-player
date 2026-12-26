import { describe, expect, it } from "vitest";

import type { EngineStep, PlayerIntent, ScenarioState } from "../../rules/engine/reduce.ts";

import type { LogNames } from "./log.ts";
import { entrySpeech, logSections, threatTrack } from "./log-entries.ts";
import { paidWords } from "./log-moves.ts";
import { roundFigures } from "./round-figures.ts";
import type { LogMove, Phase, Place } from "./round-notes.ts";
import type { RoundLog } from "./rounds.ts";

// The Log's entries (docs/design-system-table.md, Reading panels): what belongs together is one entry under its phase, and an entry still holds every line it stands for. The cards here
// are named by their ids, and each id says its type.
const names: LogNames = {
  card: (id) => id,
  code: (code) => code,
  effectCard: (effect) => effect.split(":")[0] ?? null,
  rule: (id) => id,
  line: (id) => (id === "Sniper:1" ? "Forced: deal 1 damage." : null),
  typeOf: (id) => (id.startsWith("Hero") ? "hero" : id.startsWith("Ally") ? "ally" : id.startsWith("Loc") ? "location" : id.startsWith("Item") ? "attachment" : "enemy"),
  effectLine: (effect) => (effect === "HeroB:action:1" ? "Action: draw a card." : null),
};

type Kept = [Phase, EngineStep, Partial<Place>?];
const seats = (threats: readonly number[]) => threats.map((threat) => ({ threat }));
const table = (threats: readonly number[], over: object = {}) => ({ seatCount: threats.length, seats: seats(threats), lost: false, stageCleared: false, ...over }) as unknown as ScenarioState;
const log = (kept: readonly Kept[], moves: readonly LogMove[] = [], round = 3, start = table([30, 32])): RoundLog => ({
  round,
  steps: kept.map(([, step]) => step),
  notes: { places: kept.map(([phase, , over]) => ({ phase, fight: false, ...over })), moves, start, end: null },
});
const move = (at: number, phase: Phase, intent: PlayerIntent, over: Partial<LogMove> = {}): LogMove => ({ at, seat: 0, together: true, inHand: false, intent, phase, fight: false, ...over });
const rule = (id: string) => ({ rule: id });
const gain = (heroId: string, seat = 0): Kept => ["Resource", { kind: "gainResource", seat, heroId, cause: rule("collect") }];
const draw = (seat: number): Kept => ["Resource", { kind: "draw", seat, cause: rule("draw") } as EngineStep];
const raise = (seat: number, amount: number, now: number, cause = "refresh"): Kept => ["Refresh", { kind: "threat", seat, amount, cause: rule(cause) }, { threat: now }];
const texts = (kept: RoundLog, filter?: Parameters<typeof logSections>[2]) => logSections(kept, names, filter).map(({ phase, entries }) => [phase, ...entries.map((entry) => entry.text)]);

describe("the entries of a round", () => {
  it("gathers the Resource phase, and names each hero in the details", () => {
    const sections = logSections(log([gain("HeroA"), gain("HeroB", 1), draw(1), draw(0)]), names);
    expect(sections).toHaveLength(1);
    expect(sections[0]?.entries).toMatchObject([
      { text: "2 heroes gain 1 resource", cause: "Rule: collect", details: [{ text: "HeroA, HeroB" }] },
      { text: "Each player draws a card", cause: "Rule: draw" },
    ]);
  });

  it("does not say each player where only one drew, or where one drew more", () => {
    expect(texts(log([draw(1)]))).toEqual([["Resource", "Player 2 draws a card"]]);
    expect(texts(log([draw(0), draw(0), draw(1)]))).toEqual([["Resource", "Player 1 draws 2 cards", "Player 2 draws a card"]]);
  });

  it("says the total a raise left, and one line for a raise of every player", () => {
    expect(texts(log([raise(1, 1, 45), raise(0, 1, 44), raise(1, 3, 48, "quest")]))).toEqual([["Refresh", "Each player's threat +1, now 44 and 45", "Player 2 threat +3, now 48"]]);
  });

  it("makes one entry of an attack, with the plays and the damage in it", () => {
    const strike: EngineStep = { kind: "strike", enemyId: "Troll", targetId: "HeroA", attack: 6, defense: 0, undefended: true } as unknown as EngineStep;
    const kept = log(
      [
        ["Combat", { kind: "attack", side: "enemy", enemyId: "Troll", seat: 1 } as unknown as EngineStep, { fight: true }],
        ["Combat", strike, { fight: true }],
        ["Combat", { kind: "damage", targetId: "HeroA", amount: 5, cause: rule("attack") } as EngineStep, { fight: true }],
        ["Combat", { kind: "destroy", targetId: "Item" } as EngineStep, { fight: true }],
        ["Combat", { kind: "destroy", targetId: "HeroA" } as EngineStep, { fight: true }],
        ["Combat", { kind: "damage", targetId: "HeroB", amount: 1, cause: { effect: "Sniper", line: "Sniper:1" } } as EngineStep],
      ],
      [move(1, "Combat", { type: "PlayCard", cardId: "Event", payments: [] }, { inHand: true, fight: true })],
    );
    const [combat] = logSections(kept, names);
    expect(combat?.entries).toHaveLength(2);
    expect(combat?.entries[0]).toMatchObject({ text: "Troll attacks HeroA", sub: "Player 1 plays Event. Attack 6, undefended: HeroA is destroyed", bad: true });
    // The attachment lost with its host is in the details, with every other line.
    expect(combat?.entries[0]?.details).toHaveLength(6);
    expect(combat?.entries[0]?.details.map((detail) => detail.text)).toContain("Item is destroyed");
    expect(combat?.entries[1]).toMatchObject({ text: "1 damage on HeroB", cause: "Sniper: Forced: deal 1 damage.", bad: false });
  });

  it("puts what an ability did with the move that used it, and nothing of another card", () => {
    const drew = (effect: string): Kept => ["Planning", { kind: "draw", seat: 0, cause: { effect, line: "x" } } as EngineStep];
    const kept = log([drew("HeroB:action:1"), drew("HeroA:action:1")], [move(0, "Planning", { type: "Trigger", cardId: "HeroB", effectId: "HeroB:action:1" } as PlayerIntent)]);
    expect(logSections(kept, names)[0]?.entries).toMatchObject([
      { text: "Player 1 uses HeroB", sub: "Player 1 draws a card", cause: "Action: draw a card." },
      { text: "Player 1 draws a card", cause: "HeroA" },
    ]);
  });

  it("lists a move that made no step, and one after the last step", () => {
    const kept = log([["Quest", { kind: "commit", cardId: "HeroA" }]], [move(1, "Travel", { type: "Travel", locationId: "Loc" })]);
    expect(texts(kept)).toEqual([["Quest", "HeroA commits to the quest"], ["Travel", "The players travel to Loc"]]);
    expect(texts(log([], [move(0, "Travel", { type: "DeclineTravel" }, { together: false, seat: 1 })]))).toEqual([["Travel", "Player 2 does not travel"]]);
  });

  it("marks a quest that failed, with the threat it raised", () => {
    const quest = { kind: "quest", willpower: 9, threat: 11, cause: rule("rr.step-3-4") } as unknown as EngineStep;
    const [section] = logSections(log([["Quest", quest], ["Quest", { kind: "threat", seat: 1, amount: 2, cause: rule("rr.step-3-4") }, { threat: 50 }]]), names);
    expect(section?.entries).toHaveLength(1);
    expect(section?.entries[0]).toMatchObject({ bad: true, sub: "Player 2 threat +2, now 50" });
  });

  it("reads a list kept with no notes as one section with no phase", () => {
    expect(logSections({ round: 1, steps: [{ kind: "commit", cardId: "HeroA" }] }, names)).toMatchObject([{ phase: null, entries: [{ text: "HeroA commits to the quest" }] }]);
  });
});

describe("the filters", () => {
  const kept = log([gain("HeroA"), ["Quest", { kind: "commit", cardId: "HeroA" }], ["Combat", { kind: "destroy", targetId: "AllyA" } as EngineStep], raise(0, 1, 31)], [move(2, "Travel", { type: "Travel", locationId: "Loc" })]);

  it("keep their phases, or the cards of every phase", () => {
    expect(texts(kept, "quest").map(([phase]) => phase)).toEqual(["Quest", "Travel"]);
    expect(texts(kept, "combat")).toEqual([["Combat", "AllyA is destroyed"]]);
    expect(texts(kept, "cards")).toEqual([["Resource", "HeroA gains 1 resource"]]);
  });

  it("list every raise of the game with the total it left", () => {
    expect(threatTrack([log([raise(0, 3, 33, "x")], [], 1), log([gain("HeroA")], [], 2), log([raise(0, 1, 34), raise(1, 1, 33)])], names)).toEqual([
      { round: 1, rows: [{ key: "1-0", text: "Player 1 +3", why: "x", now: "33" }] },
      { round: 3, rows: [{ key: "3-0", text: "Each player +1", why: "refresh", now: "34, 33" }] },
    ]);
  });
});

describe("the figures of a round", () => {
  const steps: Kept[] = [
    ["Quest", { kind: "quest", willpower: 14, threat: 5, cause: rule("rr.step-3-4") } as unknown as EngineStep],
    ["Quest", { kind: "progress", targetId: "Loc", amount: 9, cause: rule("rr.step-3-4") } as EngineStep],
    ["Combat", { kind: "progress", targetId: "Loc", amount: 2, cause: { effect: "Sniper", line: "x" } } as EngineStep],
    ["Combat", { kind: "destroy", targetId: "HeroA" } as EngineStep],
    ["Combat", { kind: "destroy", targetId: "AllyA" } as EngineStep],
  ];

  it("count the quest, each player's threat, the heroes lost and the score of the table it ended on", () => {
    const kept = log(steps);
    const ended = { ...kept, notes: { ...kept.notes!, end: table([33, 32]) } };
    const scored: ScenarioState[] = [];
    const figures = roundFigures(ended, table([40, 40]), names, { of: (state) => (scored.push(state), 101) });
    expect(figures).toEqual({ round: 3, quests: [{ willpower: 14, threat: 5 }], progress: 9, threats: [{ seat: 0, change: 3, now: 33 }, { seat: 1, change: 0, now: 32 }], lost: ["HeroA"], score: 101 });
    expect(scored).toEqual([ended.notes.end]);
  });

  it("read the round being played from the table now, and give no score of a game that is over", () => {
    expect(roundFigures(log(steps), table([40, 40]), names, { of: () => 7 })).toMatchObject({ threats: [{ now: 40 }, { now: 40 }], score: 7 });
    expect(roundFigures(log(steps), table([50, 40], { lost: true }), names, { of: () => 7 })?.score).toBeNull();
    expect(roundFigures(log(steps), table([40, 40]), names, null)?.score).toBeNull();
    expect(roundFigures(log(steps, [], 0), table([40, 40]), names, { of: () => 7 })).toBeNull();
  });
});

describe("the words of a move", () => {
  it("name what paid for a card", () => {
    expect(paidWords([{ heroId: "HeroA", amount: 2 }, { heroId: "HeroB", amount: 0 }, { heroId: "HeroB", amount: 1 }], (id) => id)).toBe("2 resources from HeroA, 1 from HeroB");
    expect(paidWords([], (id) => id)).toBeNull();
  });

  it("a screen reader hears an entry whole", () => {
    expect(entrySpeech({ text: "Troll attacks HeroA", sub: "Attack 6: 2 damage", cause: null })).toBe("Troll attacks HeroA. Attack 6: 2 damage");
  });
});

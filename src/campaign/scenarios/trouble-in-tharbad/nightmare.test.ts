// Rules: rm.threat-elimination-level, rm.time-x, rr.initial-threat-level, rr.threat-elimination-level, rr.cannot, rr.in-play-and-out-of-play, rr.effects, rr.then, rr.engaged, rr.surge, rr.doomed-x, rr.shadow-effects, rr.first-player, rr.travel, rr.attachment-cards, rm.does-not-stack (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { modifiedStat } from "../../../rules/core/keywords.ts";
import { announce, answer, attack, attachedTo, cardSpecs, count, damageOn, deckCount, defend, flag, lost, quest, reveal, resolve, resourcesOn, stat, threat, travel, window, zone, type Row } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { fightEnemy, idOf, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

// Card specs for The Trouble in Tharbad Nightmare deck (9033): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards). `cardSpecs` runs each row again with the
// records of its line removed and fails a row that still passes. What a row cannot say is a test below whose title starts with the line id: the cases where the card must do nothing (fewer than 5 allies, copies of City of Spies that do not stack, a
// treachery that prints surge), the Doomed 3 that waits for every choice (903307:A:1), the elimination of a second seat and the Attack of Waylaid by Agents. The stand-in heroes have 28 threat, 6 hit points and 2 Defense.
const SETUP = "903301";
const HUNTER = "903302";
const SEEKER = "903303";
const HOUND = "903304";
const CITY = "903305";
const PATHWAY = "903306";
const WAYLAID = "903307";
const PATROL = "903308";
const BELLACH = "08070";
const CROSSING = "08071";
const STAGE_1 = "08066";
const FIVE_ALLIES = ["ally", "ally", "ally", "ally", "ally"] as const;

const ROWS: readonly Row[] = [
  { line: "903301:A:2", name: "Setup: each player's starting threat is raised by 5", layout: { nightmare: SETUP }, act: resolve(SETUP, "setup"), expect: threat(33) },
  { line: "903301:A:3", name: "while Bellach is in play no progress can be placed on The Crossing at Tharbad", layout: { nightmare: SETUP, staging: [BELLACH, CROSSING] }, act: [], expect: flag(CROSSING, "noProgressPlaced") },
  { line: "903302:A:1", name: "while a player controls 5 or more allies Bellach's Hunter has 20 less engagement cost", layout: { staging: [HUNTER], play: FIVE_ALLIES }, act: [], expect: stat(HUNTER, "engagementCost", 30) },
  { line: "903302:A:2", name: "Forced: when it engages a player he removes all time counters from the current quest (the last one puts the 4 of stage 1B back)", layout: { stage: STAGE_1, timeCounters: 3, engaged: [HUNTER] }, act: [announce("engaged", HUNTER), answer("time")], expect: resourcesOn(STAGE_1, 4) },
  { line: "903302:A:2", name: "Forced: or he deals 5 damage to a hero he controls", layout: { stage: STAGE_1, timeCounters: 3, engaged: [HUNTER] }, act: [announce("engaged", HUNTER), answer("damage"), answer("dh2")], expect: [damageOn("dh2", 5), resourcesOn(STAGE_1, 3)] },
  { line: "903303:A:1", name: "When Revealed: the first player reduces each player's threat elimination level by 2: a player at 48 is out", layout: { threat: [48, 20], deck: ["f0"] }, act: [reveal(SEEKER), answer("reduce")], expect: lost },
  { line: "903303:A:1", name: "When Revealed: or Orc Seeker engages the first player and makes an immediate attack", layout: { deck: ["f0", "f0"] }, act: [reveal(SEEKER), answer("attack")], expect: [zone(SEEKER, "engaged"), window("defense")] },
  { line: "903303:A:2", name: "Shadow: the level of each player is reduced by 2: a player at 48 is out", layout: { threat: [48, 20] }, act: [attack("f3", { shadow: SEEKER }), defend("dh1")], expect: lost },
  { line: "903303:A:2", name: "Shadow: 5 instead of 2 when the attack is undefended: a player at 45 is out", layout: { threat: [45, 20] }, act: attack("f3", { shadow: SEEKER, undefended: true }), expect: lost },
  { line: "903304:A:1", name: "Forced: when Blood Hound engages a player he raises his threat by 5", layout: { engaged: [HOUND] }, act: announce("engaged", HOUND), expect: threat(33) },
  { line: "903304:A:2", name: "Shadow: the defending player raises his threat by 10", layout: {}, act: [attack("f3", { shadow: HOUND, undefended: true }), answer("raise")], expect: threat(38) },
  { line: "903304:A:2", name: "Shadow: or the attacking enemy makes an additional attack against him", layout: { deck: ["f0", "f0", "f0"] }, act: [attack("f3", { shadow: HOUND, undefended: true }), answer("attack")], expect: damageOn("dh1", 2) },
  { line: "903306:A:1", name: "while Dark Pathway is the active location the first treachery without surge revealed in the quest phase gains surge", layout: { phase: "Quest", active: PATHWAY, deck: ["treachery", "f0", "f0"] }, act: reveal("treachery"), expect: deckCount(2) },
  { line: "903306:A:2", name: "Shadow: the defending player removes 1 time counter from the current quest", layout: { stage: STAGE_1, timeCounters: 3 }, act: [attack("f3", { shadow: PATHWAY }), defend("dh1"), answer("time")], expect: resourcesOn(STAGE_1, 2) },
  { line: "903306:A:2", name: "Shadow: or treats the attack as undefended, so the whole Attack is dealt as damage instead of what the defender absorbs", layout: { stage: STAGE_1, timeCounters: 3 }, act: [attack("f3", { shadow: PATHWAY }), defend("dh1"), answer("undefended")], expect: [damageOn("dh1", 1), resourcesOn(STAGE_1, 3)] },
  { line: "903307:A:1", name: "When Revealed: a player removes 1 time counter, and with a threat of 20 or less Waylaid by Agents gains Doomed 3", layout: { stage: STAGE_1, timeCounters: 3, threat: [20, 20], deck: ["f0"] }, act: reveal(WAYLAID), expect: [resourcesOn(STAGE_1, 2), threat(23)] },
  { line: "903307:A:1", name: "When Revealed: or discards an ally he controls", layout: { stage: STAGE_1, timeCounters: 3, threat: [20, 20], play: ["ally"], deck: ["f0"] }, act: [reveal(WAYLAID), answer("ally")], expect: [zone("ally", "discard"), resourcesOn(STAGE_1, 3)] },
  { line: "903308:A:2", name: "When Revealed: the first player attaches it to a non-unique location in the staging area", layout: { staging: ["place"], deck: ["f0", "f0"] }, act: reveal(PATROL), expect: attachedTo(PATROL, "place") },
  { line: "903308:A:2", name: "Forced: after the players travel to the host each player discards the top 2 cards of the encounter deck and engages each enemy discarded", layout: { phase: "Travel", staging: ["place"], attached: [{ code: PATROL, to: "place", encounter: true }], deck: ["f0", "f0", "f3"] }, act: travel("place"), expect: count("f0", "engaged", 2) },
];

if (ROWS.length > 0) cardSpecs("trouble-in-tharbad", ROWS);
else describe("trouble-in-tharbad Nightmare card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));

const at = (layout: Layout, effects?: Parameters<typeof tableFromLayout>[2]) => tableFromLayout("trouble-in-tharbad", layout, effects);

describe("903301:A:3 Bellach in play", () => {
  lineSpec("903301:A:3", "progress is barred on The Crossing only while Bellach is in play", (effects) => {
    const barred = (staging: string[]) => {
      const t = at({ nightmare: SETUP, staging: [CROSSING, ...staging] }, { effects });
      return modifiedStat(t.state, t.state.cards[idOf(t.state, CROSSING)]!, "noProgressPlaced", t.cards) > 0;
    };
    expect(barred([BELLACH])).toBe(true);
    expect(barred([])).toBe(false);
  });
});

describe("903302:A:1 fewer than 5 allies", () => {
  lineSpec("903302:A:1", "4 allies leave the engagement cost at 50; 5 allies, all of one player, lower it to 30", (effects) => {
    const cost = (allies: number) => {
      const t = at({ staging: [HUNTER], play: Array.from({ length: allies }, () => "ally") }, { effects });
      return modifiedStat(t.state, t.state.cards[idOf(t.state, HUNTER)]!, "engagementCost", t.cards);
    };
    expect(cost(4)).toBe(50);
    expect(cost(5)).toBe(30);
  });
});

describe("903302:A:2 options that change nothing", () => {
  lineSpec("903302:A:2", "with no time counter on the current quest only the damage is offered, and it is not asked as a choice", (effects) => {
    const done = playedLayout("trouble-in-tharbad", { stage: STAGE_1, timeCounters: 0, engaged: [HUNTER] }, [announce("engaged", HUNTER), answer("dh2")], effects, !effects.some((effect) => effect.lines.includes("903302:A:2")));
    expect(done.run.state.cards[idOf(done.run.state, "dh2")]?.damage).toBe(5);
  });
});

describe("903303 elimination levels of each seat", () => {
  lineSpec("903303:A:2", "a defended attack lowers the level by 2 for every player: a player at 47 stays, a player at 48 is out; each seat is read", (effects) => {
    const outcome = (threats: [number, number]) => {
      const done = playedLayout("trouble-in-tharbad", { seats: 2, threat: threats }, [attack("f3", { shadow: SEEKER }), defend("dh1")], effects);
      return done.run.state.seats.map((seat) => seat.eliminated === true);
    };
    expect(outcome([47, 20])).toEqual([false, false]);
    expect(outcome([20, 48])).toEqual([false, true]);
  });

  lineSpec("903303:A:2", "an undefended attack lowers the level by 5, not by 2 and 5: a player at 44 stays", (effects) => {
    const done = playedLayout("trouble-in-tharbad", { threat: [44, 20] }, attack("f3", { shadow: SEEKER, undefended: true }), effects);
    expect(done.run.state.lost).not.toBe(true);
    const out = playedLayout("trouble-in-tharbad", { threat: [45, 20] }, attack("f3", { shadow: SEEKER, undefended: true }), effects);
    expect(out.run.state.lost).toBe(true);
  });
});

describe("903305:A:1 City of Spies", () => {
  // Each character committed to the quest raises its controller's threat by 1: the threat steps the Forced effect caused, counted (the stage's own threat change would hide them in the final threat).
  const raises = (layout: Layout, effects: Parameters<typeof playedLayout>[3]) =>
    playedLayout("trouble-in-tharbad", { phase: "Quest", ...layout }, quest("success"), effects).run.steps.filter((step) => step.kind === "threat" && step.cause != null && "effect" in step.cause && step.cause.effect === "903305:forced:1").length;

  lineSpec("903305:A:1", "while City of Spies is in the staging area each character a player commits raises his threat by 1", (effects) => {
    expect(raises({ staging: [CITY] }, effects)).toBe(2);
  });

  lineSpec("903305:A:1", "copies in the staging area do not stack: two copies still raise the threat by 1 for each character", (effects) => {
    expect(raises({ staging: [CITY, CITY] }, effects)).toBe(2);
  });

  lineSpec("903305:A:1", "a copy that is not in the staging area gives nothing", (effects) => {
    expect(raises({ active: CITY }, effects)).toBe(0);
    expect(raises({ staging: [CITY] }, effects)).toBe(2);
  });
});

describe("903306:A:1 the first treachery only", () => {
  lineSpec("903306:A:1", "only the first treachery of the quest phase gains surge; a treachery that prints surge does not use the first", (effects) => {
    const revealed = (cards: string[], phase: "Quest" | "Combat") => {
      const done = playedLayout("trouble-in-tharbad", { phase, active: PATHWAY, deck: ["f0", "f0", "f0", "f0"] }, cards.map((code) => reveal(code)), effects);
      return done.run.state.encounterDeck.length;
    };
    // The first treachery reveals the next card through its gained surge (3 left of 4); a second one gains none; a treachery that prints surge (Tharbad Patrol) does not use the "first": the one after it still gains surge.
    expect(revealed(["treachery"], "Quest")).toBe(3);
    expect(revealed(["treachery", "treachery"], "Quest")).toBe(3);
    expect(revealed([PATROL, "treachery"], "Quest")).toBe(2);
    expect(revealed(["treachery"], "Combat")).toBe(4);
  });
});

describe("903307:A:1 the Doomed 3 that waits for every choice", () => {
  lineSpec("903307:A:1", "when a player has neither option the Doomed 3 does not resolve: no player raises his threat", (effects) => {
    const done = playedLayout("trouble-in-tharbad", { stage: STAGE_1, timeCounters: 0, threat: [20, 20], deck: ["f0"] }, reveal(WAYLAID), effects);
    expect(done.run.state.seats[0]?.threat).toBe(20);
    const chosen = playedLayout("trouble-in-tharbad", { stage: STAGE_1, timeCounters: 2, threat: [20, 20], deck: ["f0"] }, reveal(WAYLAID), effects);
    expect(chosen.run.state.seats[0]?.threat).toBe(23);
  });

  lineSpec("903307:A:1", "with two players, one without an option stops the Doomed 3 for both", (effects) => {
    const threats = (allies: Layout["play"]) => playedLayout("trouble-in-tharbad", { seats: 2, stage: STAGE_1, timeCounters: 0, threat: [20, 20], play: allies, deck: ["f0"] }, reveal(WAYLAID), effects).run.state.seats.map((seat) => seat.threat);
    expect(threats([{ code: "ally", seat: 0 }])).toEqual([20, 20]);
    expect(threats([{ code: "ally", seat: 0 }, { code: "ally", seat: 1 }])).toEqual([23, 23]);
  });

  lineSpec("903307:A:1", "a threat above 20 for every player leaves the Doomed 3 unresolved even when everyone chose", (effects) => {
    const done = playedLayout("trouble-in-tharbad", { stage: STAGE_1, timeCounters: 3, threat: [30, 30], deck: ["f0"] }, reveal(WAYLAID), effects);
    expect(done.run.state.seats[0]?.threat).toBe(30);
    const low = playedLayout("trouble-in-tharbad", { stage: STAGE_1, timeCounters: 3, threat: [20, 20], deck: ["f0"] }, reveal(WAYLAID), effects);
    expect(low.run.state.seats[0]?.threat).toBe(23);
  });
});

describe("903307:A:2 the Attack of Waylaid by Agents", () => {
  lineSpec("903307:A:2", "+1 Attack, +3 instead when the defending player's threat is 20 or less", (effects) => {
    const attackOf = (threatOfSeat: number) => {
      const fought = fightEnemy((made: Layout) => at(made, { effects }), WAYLAID, "f3", { threat: [threatOfSeat, 20] }, { undefended: true });
      return modifiedStat(fought.during, fought.during.cards[idOf(fought.during, "f3")]!, "attack", fought.made.cards);
    };
    expect(attackOf(30)).toBe(2);
    expect(attackOf(20)).toBe(4);
  });
});

// Rules: rr.forced, rr.first-player, rr.then, rr.the-letter-x, rr.play-and-put-into-play, mec108.side-quests-in-play (data/rules/entries.json). One test a line of the Scheme quests' round-end effects and the quest cards that answer them.
import { describe, expect } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { codesIn, finish, idOf, opening, resolveRecords, run as step, send, zoneOf, type Run } from "../../../../test/harness/scene-kit.ts";
import { updateCard } from "../../../rules/core/state.ts";
import { announce, bree, card, has, threatOf, TOWN } from "./kit.ts";

const town = (progress = 8) => ({ code: TOWN, progress });
const progressOfTown = (state: Parameters<typeof card>[0]) => card(state, TOWN).progress;
const resources = (state: Parameters<typeof card>[0]) => card(state, "dh1").resources + card(state, "dh2").resources;

describe("308013 Control the Market", () => {
  const played = (effects: Parameters<typeof bree>[0], option: string) => {
    const made = bree(effects, { staging: ["308013", town()], hand: ["filler"], heroResources: 2 });
    let at: Run = { state: { ...made.state, ...opening("Planning") }, steps: [] };
    at = send(at, { type: "PlayCard", cardId: idOf(at.state, "filler"), payments: [] }, made.ctx);
    expect(at.state.window?.kind).toBe("choose");
    at = send(at, { type: "Choose", optionId: option }, made.ctx);
    return finish(at, made.ctx).state;
  };

  lineSpec("308013:A:1", "a card played from the hand raises threat by 1 or costs 1 more", (effects) => {
    const threat = played(effects, "threat");
    expect([threatOf(threat), resources(threat)]).toEqual([29, 4]);
    const paid = played(effects, "resource");
    expect([threatOf(paid), resources(paid)]).toEqual([28, 3]);
  });

  lineSpec("308013:A:2", "the Town loses the highest cost the first player controls", (effects) => {
    const made = bree(effects, { staging: ["308013", town()], play: ["01014", "01013"] }, ["01014", "01013"]);
    expect(progressOfTown(announce(made, made.state, "endOfRound").state)).toBe(4);
  });
});

describe("308014 Isolated and Lost", () => {
  lineSpec("308014:A:1", "characters lose ranged and sentinel", (effects) => {
    const made = bree(effects, { staging: ["308014"], play: ["01013"] }, ["01013"]);
    expect([has(made.state, "01013", "loseRanged"), has(made.state, "dh1", "loseSentinel")]).toEqual([true, true]);
  });

  lineSpec("308014:A:2", "an ally that commits takes 1 damage or -1 willpower", (effects) => {
    const made = bree(effects, { staging: ["308014"], play: ["01013"] }, ["01013"]);
    let at: Run = { state: { ...made.state, ...opening("Quest") }, steps: [] };
    at = send(at, { type: "Commit", cardIds: [idOf(at.state, "01013")] }, made.ctx);
    expect(at.state.window?.kind).toBe("choose");
    at = send(at, { type: "Choose", optionId: "damage" }, made.ctx);
    expect(card(at.state, "01013").damage).toBe(1);
  });

  lineSpec("308014:A:3", "1 progress goes for every 10 threat of the highest player", (effects) => {
    const made = bree(effects, { seats: 2, threat: [19, 31], staging: ["308014", town()] });
    expect(progressOfTown(announce(made, made.state, "endOfRound").state)).toBe(5);
  });
});

describe("308015 Seditious Rumors", () => {
  lineSpec("308015:A:1", "each player pays for their own discard: an empty deck stops neither the other", (effects) => {
    const empty = bree(effects, { seats: 2, staging: ["308015", town()], deckOf: [{ code: "01014", seat: 1 }] }, ["01014"]);
    const second = announce(empty, empty.state, "endOfRound").state;
    expect([threatOf(second, 0), threatOf(second, 1), progressOfTown(second)]).toEqual([28, 32, 8]);
    const first = bree(effects, { seats: 2, staging: ["308015", town()], deckOf: [{ code: "01014", seat: 0 }] }, ["01014"]);
    const after = announce(first, first.state, "endOfRound").state;
    expect([threatOf(after, 0), threatOf(after, 1), progressOfTown(after)]).toEqual([32, 28, 4]);
  });
});

describe("308016 They're Everywhere!", () => {
  lineSpec("308016:A:1", "1 progress for each Wolf-cult enemy, then 1 card a player and its Wolf-cult enemies arrive", (effects) => {
    const made = bree(effects, { seats: 2, staging: ["308016", "307041", town()], deck: ["307040", "308024"] });
    const after = announce(made, made.state, "endOfRound").state;
    expect(progressOfTown(after)).toBe(7);
    expect([zoneOf(after, "307040"), zoneOf(after, "308024")]).toEqual(["staging", "encounterDiscard"]);
  });
});

describe("308017 Thieves in the Night", () => {
  lineSpec("308017:A:1", "a random hand card goes under, and the Town loses its cost", (effects) => {
    const made = bree(effects, { staging: ["308017", town()], hand: ["01073"] }, ["01073"]);
    const after = announce(made, made.state, "endOfRound").state;
    expect([zoneOf(after, "01073"), progressOfTown(after)]).toEqual(["under", 3]);
  });

  lineSpec("308017:A:2", "each player takes back up to 2 of theirs when it is defeated, and the rest are discarded", (effects) => {
    const made = bree(effects, { staging: ["308017"], hand: ["01013", "01014", "01073"] }, ["01013", "01014", "01073"]);
    let state = made.state;
    for (const code of ["01013", "01014", "01073"]) {
      const host = idOf(state, "308017");
      state = updateCard(step(made, { ...state, seats: state.seats }, { verb: "BreeStashRandom" }, { sourceId: host }), idOf(state, code), {});
    }
    const under = codesIn(state, "under");
    expect(under).toEqual(["01013", "01014", "01073"]);
    const defeated = step(made, state, { verb: "PlaceProgressOnNamed", name: "Thieves in the Night", amount: 8 });
    const done = finish({ state: defeated, steps: [] }, made.ctx, (at) => (at.window?.kind === "choose" ? (at.window.options[0] ?? "") : "")).state;
    expect([zoneOf(done, "308017"), codesIn(done, "hand").length, codesIn(done, "discard").length]).toEqual(["victory", 2, 1]);
  });
});

describe("308021 The Prancing Pony", () => {
  lineSpec("308021:A:1", "2 progress leave the Town at the round's end", (effects) => {
    const made = bree(effects, { active: "308021", staging: [town()] });
    expect(progressOfTown(announce(made, made.state, "endOfRound").state)).toBe(6);
  });

  lineSpec("308021:A:2", "explored, it brings a Scheme quest and a different Wolf-cult enemy for each player", (effects) => {
    const made = bree(effects, { seats: 2, active: "308021", staging: [town()], setAside: ["308012", "308013", "308014", "308015", "308016", "308017"], deck: ["307040", "307040"], discard: ["307041"] });
    const set = resolveRecords(made.state, made.ctx, "308034", "setup", idOf(made.state, "308034")).state;
    expect([codesIn(set, "sideQuestDeck").length, progressOfTown(set)]).toEqual([6, 10]);
    const explored = finish({ state: step(made, set, { verb: "PlaceProgressOnNamed", name: "The Prancing Pony", amount: 3 }), steps: [] }, made.ctx).state;
    expect(zoneOf(explored, "308021")).toBe("victory");
    expect(codesIn(explored, "sideQuestDeck")).toHaveLength(5);
    expect(codesIn(explored, "staging").filter((code) => code.startsWith("3070")).sort()).toEqual(["307040", "307041"]);
  });
});

describe("308034 Something's Amiss", () => {
  lineSpec("308034:A:1", "Setup deals the six Scheme quests into their deck and puts 6 progress on the Town", (effects) => {
    const made = bree(effects, { staging: [TOWN], setAside: ["308012", "308013", "308014", "308015", "308016", "308017"] }, [], 0);
    const set = resolveRecords(made.state, made.ctx, "308034", "setup", idOf(made.state, "308034")).state;
    expect([codesIn(set, "sideQuestDeck").length, progressOfTown(set)]).toEqual([6, 6]);
  });

  lineSpec("308034:B:1", "a defeated Scheme quest moves the players to stage 2", (effects) => {
    const made = bree(effects, { staging: ["308017", town()] });
    const after = finish({ state: step(made, made.state, { verb: "PlaceProgressOnNamed", name: "Thieves in the Night", amount: 8 }), steps: [] }, made.ctx).state;
    expect(card(after, "308035").zone).toBe("questStage");
  });
});

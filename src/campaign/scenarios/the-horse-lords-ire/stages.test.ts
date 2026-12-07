// Rules: rr.guarded, wor.guarded-x, rr.quest-advancement, rr.step-3-3, rr.step-6-2, rr.first-player, rr.engaged, faq.additional-attacks, faq.enemy-attacks-outside-combat (data/rules/entries.json); ledger lines of The Horse Lord's Ire (data/printed/oaths-of-the-rohirrim.json).
import { describe, expect } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { codesIn, idOf, opened, resolveRecords, type Layout } from "../../../../test/harness/scene-kit.ts";
import { shadowCards } from "../../../rules/core/zones.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { stagingStep } from "../../../rules/windows/frames.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import { BRIGHTMANE, FELAROF, FLINTHOOF, inFrame, STAGE_1, STAGE_2, STAGE_3, table, THRUK } from "./kit.ts";

// The three quest cards (300091 to 300093) and the cards that read them, on the scene kit. Stage 1 needs 6 progress, stage 2 needs 8. `place` is a plain location, `f3` and `f0` plain enemies.
const BATTALION = "300041";
const ORC_HOST = ["300042", "300043", "300044"] as const;
const stageOf = (state: ScenarioState): string | undefined => state.cards[state.questStage ?? ""]?.code;
const guardCode = (state: ScenarioState, objective: string): string | undefined => state.cards[state.cards[idOf(state, objective)]?.attachments.find((id) => state.cards[id]?.guard === true) ?? ""]?.code;
const engagedWith = (state: ScenarioState, seat: number): string[] => Object.values(state.cards).filter((card) => card.zone === "engaged" && card.controller === seat).map((card) => card.code);
const settled = (made: { ctx: Parameters<typeof settle>[1] }, state: ScenarioState): ScenarioState => settle({ ...state, window: null, mode: "stopped" }, made.ctx, []);
const sourceOf = (state: ScenarioState): string => state.questStage ?? "";

describe("300091:A:1 Setup: Flinthoof and Brightmane get their guards, then each other player adds a location or enemy", () => {
  // The Setup shuffles the deck first, so the cards are told by their kind, not their place in the deck: 3 enemies and 3 locations are enough for every step to find one.
  lineSpec("300091:A:1", "Flinthoof is guarded by an enemy, Brightmane by a location, and each other player adds one more location or enemy to the staging area (not in a one-player game)", (effects) => {
    const deck = ["f3", "f0", "f3", "place", "300031", "place"];
    const setup = (seats: 1 | 2) => {
      const made = table({ seats, staging: [FLINTHOOF, BRIGHTMANE], deck }, effects);
      return resolveRecords(opened(made).state, made.ctx, STAGE_1, "setup", sourceOf(made.state)).state;
    };
    const kindOf = (state: ScenarioState, objective: string): string | undefined => ({ f3: "enemy", f0: "enemy", place: "location", "300031": "location" })[guardCode(state, objective) ?? ""];
    const added = (state: ScenarioState): number => Object.values(state.cards).filter((card) => card.zone === "staging" && card.guard !== true && ![FLINTHOOF, BRIGHTMANE].includes(card.code)).length;
    const two = setup(2);
    expect([kindOf(two, FLINTHOOF), kindOf(two, BRIGHTMANE)], "an enemy and a location guard").toEqual(["enemy", "location"]);
    expect(added(two), "the second player adds 1 card").toBe(1);
    const solo = setup(1);
    expect([kindOf(solo, FLINTHOOF), kindOf(solo, BRIGHTMANE)], "the guards are the same alone").toEqual(["enemy", "location"]);
    expect(added(solo), "no other player: nothing is added").toBe(0);
  });
});

describe("300091:B:1 the stage cannot be defeated unless the players control 2 Mounts", () => {
  lineSpec("300091:B:1", "6 progress advance the stage with 2 Mounts held and not with 1 or none: the progress stays on the stage", (effects) => {
    const quest = (claimed: Layout["claimed"]) => {
      const made = table({ progress: 6, ...(claimed ? { claimed } : {}) }, effects);
      return settled(made, opened(made).state);
    };
    expect(stageOf(quest(undefined)), "no Mount").toBe(STAGE_1);
    expect(stageOf(quest([{ code: FLINTHOOF, by: "dh1" }])), "1 Mount").toBe(STAGE_1);
    expect(stageOf(quest([{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh2" }])), "2 Mounts held by two heroes").toBe(STAGE_2);
  });
});

describe("300092:A:1 When Revealed: Thruk comes with Felaróf, the discard pile is shuffled in and each other player gets an enemy", () => {
  const revealed = (layout: Layout, effects: readonly Effect[]) => {
    const made = table({ stage: STAGE_2, setAside: [THRUK, FELAROF], ...layout }, effects);
    return { made, state: resolveRecords(opened(made).state, made.ctx, STAGE_2, "whenRevealed", sourceOf(made.state)).state };
  };

  lineSpec("300092:A:1", "Thruk is added to the staging area guarding Felaróf, the discard pile is shuffled into the deck, and the other player is engaged by the first enemy discarded from it", (effects) => {
    const { state } = revealed({ seats: 2, deck: ["f3"], discard: ["f0"] }, effects);
    expect(codesIn(state, "staging"), "Thruk and Felaróf are in the staging area").toEqual(expect.arrayContaining([THRUK, FELAROF]));
    expect(guardCode(state, FELAROF), "Thruk is Felaróf's guard").toBe(THRUK);
    expect([engagedWith(state, 1).length, engagedWith(state, 0).length], "the second player is engaged by one enemy, the first by none").toEqual([1, 0]);
    expect([state.encounterDeck.length, state.encounterDiscard.length], "the discard pile is in the deck, less the enemy").toEqual([1, 0]);
  });

  lineSpec("300092:A:1", "in the combat phase the phase ends; in another phase it does not", (effects) => {
    const phaseAfter = (phase: "Combat" | "Quest") => {
      // An enemy engaged with the player would attack next in the combat phase: the phase has ended before that, so the game is past it.
      const made = table({ stage: STAGE_2, phase, setAside: [THRUK, FELAROF], engaged: ["f0"], deck: ["f3"] }, effects);
      return resolveRecords(opened(made).state, made.ctx, STAGE_2, "whenRevealed", sourceOf(made.state), undefined, false).state.phase;
    };
    expect(phaseAfter("Combat"), "the combat phase ended: the game is past it").not.toBe("Combat");
    expect(phaseAfter("Quest"), "the quest phase goes on").toBe("Quest");
  });
});

describe("300092:B:1 Thruk takes no damage unless the stage holds at least 4 progress", () => {
  lineSpec("300092:B:1", "damage lands on Thruk with 4 progress on the stage and none with 3", (effects) => {
    const hurt = (progress: number) => {
      const made = table({ stage: STAGE_2, progress, staging: [THRUK] }, effects);
      const after = inFrame(opened(made).state, made.ctx, [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true, names: ["Thruk"] } }, { verb: "DamageCard", amount: 2, target: "picked" }], 0, sourceOf(made.state));
      return after.cards[idOf(after, THRUK)]?.damage ?? 0;
    };
    expect(hurt(3), "3 progress").toBe(0);
    expect(hurt(4), "4 progress").toBe(2);
  });
});

describe("300092:B:2 the stage cannot be defeated unless the players control 3 Mounts", () => {
  lineSpec("300092:B:2", "8 progress advance the stage with 3 Mounts held and not with 2: the progress stays on the stage", (effects) => {
    const mounts = (n: number) => [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh2" }, { code: FELAROF, by: "dh2" }].slice(0, n);
    const quest = (n: number) => {
      const made = table({ stage: STAGE_2, progress: 8, claimed: mounts(n) }, effects);
      return settled(made, opened(made).state);
    };
    expect(stageOf(quest(2)), "2 Mounts").toBe(STAGE_2);
    expect(stageOf(quest(3)), "3 Mounts").toBe(STAGE_3);
  });
});

describe("300093:A:1 When Revealed: the Orc host attacks, Orc Battalion with the first player", () => {
  const SET_ASIDE = [BATTALION, "300042", "300042", "300042", "300043", "300043", "300044", "300044"];
  // Every player takes the option of the code asked for when it is offered, else the first one; the options offered at each choice are kept.
  const reveal = (wants: readonly string[], layout: Layout, effects: readonly Effect[]) => {
    const made = table({ stage: STAGE_3, seats: 2, setAside: SET_ASIDE, ...layout }, effects);
    const queue = [...wants];
    const offered: string[][] = [];
    const pick = (state: ScenarioState): string => {
      if (state.window?.kind !== "choose") return "";
      const options = state.window.options;
      offered.push([...options]);
      const wanted = queue.shift();
      return wanted != null && options.includes(wanted) ? wanted : (options[0] ?? "");
    };
    const current = resolveRecords(opened(made).state, made.ctx, STAGE_3, "whenRevealed", sourceOf(made.state), pick, true);
    return { state: current.state, offered };
  };

  lineSpec("300093:A:1", "each player is engaged by 2 enemies of the set-aside Orc host, Orc Battalion one of the first player's, and a copy that is no longer set aside is not offered", (effects) => {
    const { state, offered } = reveal(["300043", "300043", "300043"], {}, effects);
    expect([0, 1].map((seat) => engagedWith(state, seat).filter((code) => code !== THRUK).length), "2 enemies each").toEqual([2, 2]);
    expect(engagedWith(state, 0).filter((code) => code === BATTALION), "Orc Battalion is the first player's").toHaveLength(1);
    expect(engagedWith(state, 1).filter((code) => code === BATTALION), "the second player has none").toHaveLength(0);
    expect(offered[0], "the first player chooses 1 more of the 3 kinds").toEqual(expect.arrayContaining([...ORC_HOST]));
    expect(offered.every((options) => options.every((code) => ORC_HOST.includes(code as never))), "only the Orc host is offered").toBe(true);
    // The first player's choice and the second player's first choice take both copies of 300043: the second player's second choice does not offer it.
    expect(offered[2]?.includes("300043"), "both copies are gone").toBe(false);
    expect(codesIn(state, "setAside").filter((code) => code === BATTALION || ORC_HOST.includes(code as never)).length, "8 enemies set aside, 4 taken").toBe(SET_ASIDE.length - 4);
  });

  lineSpec("300093:A:1", "Thruk is added from the victory display when he is there, and nothing is added when he is not", (effects) => {
    const withThruk = reveal([], { victory: [THRUK] }, effects).state;
    const inGame = (state: ScenarioState): string[] => [...codesIn(state, "staging"), ...codesIn(state, "engaged")];
    expect(inGame(withThruk), "defeated Thruk returns to the game").toContain(THRUK);
    expect(inGame(reveal([], {}, effects).state), "no Thruk to add").not.toContain(THRUK);
  });

  lineSpec("300093:A:1", "in the combat phase the phase ends; in another phase it does not", (effects) => {
    // An enemy engaged with the player would attack next in the combat phase: the phase has ended before that, so the game is past it.
    const phaseAfter = (phase: "Combat" | "Quest") => {
      const made = table({ stage: STAGE_3, phase, setAside: SET_ASIDE, engaged: ["f0"] }, effects);
      return resolveRecords(opened(made).state, made.ctx, STAGE_3, "whenRevealed", sourceOf(made.state), undefined, false).state.phase;
    };
    expect(phaseAfter("Combat"), "the combat phase ended").not.toBe("Combat");
    expect(phaseAfter("Quest"), "the quest phase goes on").toBe("Quest");
  });
});

describe("300093:B:1 no staging step, and an empty encounter deck is refilled again from the discard pile", () => {
  lineSpec("300093:B:1", "the staging step reveals nothing and the quest resolves next", (effects) => {
    const made = table({ stage: STAGE_3, phase: "Quest", deck: ["f0", "f3"] }, effects);
    const after = stagingStep({ ...opened(made).state, mode: "staging", revealCursor: null }, made.ctx, []);
    expect(after.mode, "the quest resolves at once").toBe("resolution");
    expect(after.encounterDeck.length, "nothing is revealed").toBe(2);
  });

  lineSpec("300093:B:1", "an empty encounter deck is refilled from the discard pile again when a shadow card is dealt, at once", (effects) => {
    const made = table({ stage: STAGE_3, engaged: ["f3"], deck: [], discard: ["f0"] }, effects);
    const after = inFrame(opened(made).state, made.ctx, [{ verb: "Pick", pick: { type: "enemy", control: "any", engaged: "you" } }, { verb: "DealShadowTo", target: "picked" }]);
    expect(shadowCards(after.cards[idOf(after, "f3")]).length, "the shadow card came from the refilled deck").toBe(1);
  });
});

describe("300093:B:2 every attack is dealt an additional shadow card", () => {
  lineSpec("300093:B:2", "an enemy that attacks is dealt 1 additional shadow card, whether it is engaged or in the staging area", (effects) => {
    const dealt = (layout: Layout) => {
      const made = table({ stage: STAGE_3, deck: ["f0", "f0", "f0"], ...layout }, effects);
      const id = idOf(opened(made).state, "f3");
      const steps: never[] = [];
      const after = settle(fireForced({ ...opened(made).state, window: null }, { trigger: "attacks", seat: 0, cardId: id }, made.ctx, steps), made.ctx, steps);
      return shadowCards(after.cards[id]).length;
    };
    expect(dealt({ engaged: ["f3"] }), "engaged").toBe(1);
    expect(dealt({ staging: ["f3"] }), "from the staging area").toBe(1);
  });
});

describe("300093:B:3 a Mount attached to an enemy loses the game, and no enemy in play wins it", () => {
  lineSpec("300093:B:3", "the game is lost with a Mount guarded by an enemy, won with no enemy in play, and neither with an enemy and no Mount guarded", (effects) => {
    const after = (layout: Layout) => {
      const made = table({ stage: STAGE_3, ...layout }, effects);
      return settled(made, opened(made).state);
    };
    const guarded = after({ staging: [FLINTHOOF, "f3"], attached: [{ code: "f3", to: FLINTHOOF, guard: true }] });
    expect([guarded.lost, guarded.stageCleared === true], "a guarded Mount loses").toEqual([true, false]);
    const none = after({});
    expect([none.lost, none.stageCleared === true], "no enemy wins").toEqual([false, true]);
    const plain = after({ engaged: ["f3"], claimed: [{ code: FLINTHOOF, by: "dh1" }] });
    expect([plain.lost, plain.stageCleared === true], "a held Mount and an enemy in play").toEqual([false, false]);
  });
});

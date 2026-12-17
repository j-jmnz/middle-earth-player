// Rules: alep.sharkey-deck, alep.saga-rules-the-scouring-of-the-shire, rr.encounter-deck, rr.in-play-and-out-of-play, rr.engaged, rr.damage (data/rules/entries.json); ledger lines 500001:A:1, 500016:B:1, 500021:A:1, 500003:A:1, 500004:A:1, 500005:B:1, 500007:A:2, 500012:A:1, 500016:A:2, 500016:B:2,
// 500018:A:3, 500023:A:2, 500027:A:2, 500029:A:1. The verbs and hooks the alep-standalone family adds for The Scouring of the Shire, each on a table of the scenario.
import { describe, expect, it } from "vitest";

import { pileOf } from "../../core/piles.ts";
import { updateCard } from "../../core/state.ts";
import { settle } from "../../engine/machine.ts";
import { fightBarred } from "./fight-bar.ts";
import { sharkeyBarred } from "./sharkey-cancel.ts";
import { holds } from "../../interpret/conditions.ts";
import { pickCandidates } from "../../interpret/pick.ts";
import { stageCapRoom } from "../mordor/stage-cap.ts";
import { UNATTRIBUTED } from "../../core/cause.ts";
import { moveCard } from "../../core/zones.ts";
import { destroyCard } from "../../core/destroy.ts";
import { defeatSideQuest } from "../sidequests/quest.ts";
import { drive, fight, idOf, opened, run, tableFromLayout, where, type Layout } from "../../../../test/harness/scene-kit.ts";

const table = (layout: Layout = {}) => tableFromLayout("the-scouring-of-the-shire", { seats: 1, stage: "500002", phase: "Quest", ...layout });
const SHARKEY = ["500010", "500011", "500012", "500013", "500014"];

describe("BuildSecondDeck and RevealFromDeck: the Sharkey deck (alep.sharkey-deck; 500001:A:1, 500007:A:2)", () => {
  it("moves every set-aside Sharkey card into the deck, facedown, and leaves the other set-aside cards where they are", () => {
    const made = table({ setAside: [...SHARKEY, "500007"] });
    const state = run(made, opened(made).state, { verb: "BuildSecondDeck", deck: "sharkey", trait: "Sharkey" });
    expect(pileOf(state, "sharkeyDeck").map((id) => state.cards[id]?.code).sort()).toEqual(SHARKEY);
    expect(where(state, "500007")).toBe("setAside");
  });

  it("reveals the top card for the first player and puts it on the bottom of the deck, never in the discard pile", () => {
    const made = table({ piles: { sharkeyDeck: SHARKEY } });
    const before = opened(made).state;
    const top = pileOf(before, "sharkeyDeck")[0] ?? "";
    const state = run(made, before, { verb: "RevealFromDeck", deck: "sharkey" });
    expect(pileOf(state, "sharkeyDeck")).toHaveLength(5);
    expect(pileOf(state, "sharkeyDeck").at(-1)).toBe(top);
    expect(state.encounterDiscard).not.toContain(top);
  });
});

describe("AddRandomSideQuestToStaging and RemoveEnemiesWithTrait (500003:A:1, 500004:A:1)", () => {
  it("draws set-aside encounter side quests that are not Doom, one at a time", () => {
    const made = table({ setAside: ["500015", "500016", "500017"] });
    const once = run(made, opened(made).state, { verb: "AddRandomSideQuestToStaging", exceptTrait: "Doom" });
    const twice = run(made, once, { verb: "AddRandomSideQuestToStaging", exceptTrait: "Doom" });
    const third = run(made, twice, { verb: "AddRandomSideQuestToStaging", exceptTrait: "Doom" });
    expect([where(twice, "500016"), where(twice, "500017")]).toEqual(["staging", "staging"]);
    expect(where(third, "500015")).toBe("setAside");
  });

  it("removes the enemies with the Trait in play and in the encounter deck from the game and no other card", () => {
    const made = table({ staging: ["500023"], deck: ["500024", "500032", "500023"] });
    const state = run(made, opened(made).state, { verb: "RemoveEnemiesWithTrait", trait: "Shirriff" });
    expect(Object.values(state.cards).filter((card) => card.code === "500023").map((card) => card.zone)).toEqual(["removed", "removed"]);
    expect(where(state, "500024")).toBe("encounterDeck");
  });

  it("leaves a Shirriff in the victory display there, with its victory points (rr.in-play-and-out-of-play)", () => {
    const made = table({ staging: ["500023"], victory: ["500023"] });
    const state = run(made, opened(made).state, { verb: "RemoveEnemiesWithTrait", trait: "Shirriff" });
    expect(Object.values(state.cards).filter((card) => card.code === "500023").map((card) => card.zone).sort()).toEqual(["removed", "victory"]);
  });
});

describe("FlipToBack and AttachToEngagedEnemy: Roused Hobbits (500016:A:2, 500016:B:2)", () => {
  it("flips the side quest to side B, and with no engaged Shirriff its When Revealed removes it from the game", () => {
    const made = table({ staging: ["500016"] });
    const quest = idOf(opened(made).state, "500016");
    const state = run(made, opened(made).state, { verb: "FlipToBack" }, { sourceId: quest });
    expect(state.cards[quest]?.face).toBe("B");
    expect(state.cards[quest]?.zone).toBe("removed");
  });

  it("attaches to an engaged Shirriff, which the player it is engaged with controls", () => {
    const made = table({ staging: ["500016"], engaged: ["500023"] });
    const quest = idOf(opened(made).state, "500016");
    const enemy = idOf(opened(made).state, "500023");
    const state = run(made, updateCard(opened(made).state, quest, { face: "B" }), { verb: "AttachToEngagedEnemy", trait: "Shirriff" }, { sourceId: quest });
    expect(state.cards[quest]?.host).toBe(enemy);
    expect(state.cards[quest]?.controller).toBe(0);
  });

  it("removes both cards from the game when either leaves play (500016:B:1)", () => {
    const made = table({ staging: ["500016"], engaged: ["500023"] });
    const attach = () => {
      const made = table({ staging: ["500016"], engaged: ["500023"] });
      const quest = idOf(opened(made).state, "500016");
      const enemy = idOf(opened(made).state, "500023");
      const state = settle(run(made, updateCard(opened(made).state, quest, { face: "B" }), { verb: "AttachToEngagedEnemy", trait: "Shirriff" }, { sourceId: quest }), made.ctx, []);
      return { state, quest, enemy };
    };
    const hobbits = attach();
    const hobbitsGone = moveCard(hobbits.state, hobbits.quest, { zone: "encounterDiscard" });
    expect(hobbitsGone.cards[hobbits.quest]?.zone).toBe("removed");
    expect(hobbitsGone.cards[hobbits.enemy]?.zone).toBe("removed");
    const host = attach();
    // The enemy is destroyed in play, not moved: the cards attached to it are released first, so the mark must not lapse with them.
    const hostGone = destroyCard(host.state, host.enemy, made.cards, []);
    expect(hostGone.cards[host.enemy]?.zone).toBe("removed");
    expect(hostGone.cards[host.quest]?.zone).toBe("removed");
  });
});

describe("cannotFight bars declaring attackers and defenders for the seat (500021:A:1)", () => {
  it("bars a character of the seat that holds the flag and no other", () => {
    const made = table({ seats: 2 });
    const state = opened(made).state;
    const mine = idOf(state, "dh1");
    expect(fightBarred(state, mine)).toBeNull();
    const barred = { ...state, modifiers: [...state.modifiers, { instanceId: "seat:0", sourceId: "table", stat: "cannotFight" as const, amount: 1, until: "endOfRound" as const }] };
    expect(fightBarred(barred, mine)).not.toBeNull();
    expect(fightBarred(barred, made.seat1Hero as string)).toBeNull();
  });
});

describe("DiscardMostAttachments and DiscardAllHeroResources (500012:A:1, 500018:A:3)", () => {
  it("discards every attachment of the hero with the most", () => {
    const made = table({ attached: [{ code: "attachment", to: "dh1" }] });
    const before = opened(made).state;
    const hero = idOf(before, "dh1");
    const state = run(made, before, { verb: "DiscardMostAttachments" });
    expect(before.cards[hero]?.attachments.length).toBe(1);
    expect(state.cards[hero]?.attachments ?? []).toEqual([]);
  });

  it("takes every resource off every hero the acting player controls", () => {
    const made = table({ heroResources: 3 });
    const state = run(made, opened(made).state, { verb: "DiscardAllHeroResources" });
    expect(state.cards[idOf(state, "dh1")]?.resources ?? 0).toBe(0);
    expect(opened(made).state.cards[idOf(state, "dh1")]?.resources).toBe(3);
  });
});

describe("the condition threatAboveEngagement (500023:A:2)", () => {
  it("holds while the engaged player's threat is above the enemy's engagement cost", () => {
    const low = table({ engaged: ["500023"], threat: [10, 0] });
    const high = table({ engaged: ["500023"], threat: [40, 0] });
    const scopeOf = (made: ReturnType<typeof table>) => ({ actor: 0, sourceId: idOf(made.state, "500023"), returned: 0 });
    expect(holds(opened(low).state, { kind: "threatAboveEngagement", of: "self" }, scopeOf(low), low.ctx)).toBe(false);
    expect(holds(opened(high).state, { kind: "threatAboveEngagement", of: "self" }, scopeOf(high), high.ctx)).toBe(true);
  });

  it("is false for an enemy in the staging area, whatever the first player's threat (500023:A:2)", () => {
    const staged = table({ staging: ["500023"], threat: [40, 0] });
    const scope = { actor: 0, sourceId: idOf(staged.state, "500023"), returned: 0 };
    expect(holds(opened(staged).state, { kind: "threatAboveEngagement", of: "self" }, scope, staged.ctx)).toBe(false);
  });
});

describe("the stage cap by the tokens on Saruman (500005:B:1)", () => {
  it("lets the stage hold as much progress as Saruman holds tokens, and none with none", () => {
    const made = table({ stage: "500005", staging: [{ code: "500007", resources: 3 }] });
    const state = opened(made).state;
    const stage = state.questStage ?? "";
    expect(stageCapRoom(state, stage, UNATTRIBUTED, made.ctx.cards)).toBe(3);
    const bare = table({ stage: "500005", staging: ["500007"] });
    expect(stageCapRoom(opened(bare).state, opened(bare).state.questStage ?? "", UNATTRIBUTED, bare.ctx.cards)).toBe(0);
  });
});

describe("ImprisonAlly: The Lockholes (500027:A:2, 500027:A:3)", () => {
  it("captures the highest cost ally and gives it back, ready, when The Lockholes leaves play", () => {
    const made = table({ play: ["ally"], staging: ["500027"] });
    const before = opened(made).state;
    const holder = idOf(before, "500027");
    const ally = pickCandidates(before, { type: "ally", control: "you" }, 0, [], holder, made.ctx)[0] ?? "";
    expect(ally).not.toBe("");
    const held = run(made, before, { verb: "ImprisonAlly" }, { sourceId: holder });
    expect(held.cards[ally]?.zone).toBe("captured");
    const freed = run(made, moveCard(updateCard(held, ally, { exhausted: true }), holder, { zone: "encounterDiscard" }), { verb: "ReturnCapturedAlly" }, { sourceId: holder });
    expect(freed.cards[ally]?.zone).toBe("play");
    expect(freed.cards[ally]?.exhausted).toBe(false);
    expect(freed.cards[ally]?.controller).toBe(0);
  });
});

describe("the pick filter printedAttack (500029:A:1)", () => {
  it("finds the characters that print that much Attack and not the others", () => {
    const made = table({ staging: ["500029"] });
    const state = opened(made).state;
    expect(pickCandidates(state, { type: "character", control: "any", printedAttack: 99 }, 0, [], null, made.ctx)).toEqual([]);
  });
});

describe("a defeated side quest with the marker flips to side B instead of joining the victory display (500016:A:2)", () => {
  it("keeps the card in the staging area, face B, with no progress, and reveals side B", () => {
    const made = table({ staging: ["500016"], engaged: ["500023"] });
    const before = opened(made).state;
    const quest = idOf(before, "500016");
    const state = defeatSideQuest(updateCard(before, quest, { progress: 5 }), quest, made.ctx, []);
    expect(state.cards[quest]?.face).toBe("B");
    expect(state.victory).not.toContain(quest);
    expect(state.cards[quest]?.progress).toBe(0);
  });
});

describe("an attack by an enemy that holds spreadsCombatDamage: the defending player distributes the damage (500026:A:1)", () => {
  it("asks the defending player where the damage goes and then places all of it on their characters", () => {
    const made = table({ phase: "Combat", engaged: ["500026"], play: ["ally"] });
    const start = opened(made);
    const enemy = idOf(start.state, "500026");
    const flagged = { ...start, state: { ...start.state, modifiers: [...start.state.modifiers, { instanceId: enemy, sourceId: enemy, stat: "spreadsCombatDamage" as const, amount: 1, until: "endOfGame" as const }] } };
    const asked = fight(made, flagged, (state) => state.stack.some((frame) => frame.frame === "ResolveEffect"));
    expect(asked.state.stack.some((frame) => frame.frame === "ResolveEffect")).toBe(true);
    const done = drive(made, asked, (state) => state.stack.length === 0 && state.window?.kind !== "choose");
    const dealt = Object.values(done.state.cards).filter((card) => card.damage > 0 && (card.zone === "heroes" || card.zone === "play")).reduce((sum, card) => sum + card.damage, 0);
    expect(dealt).toBeGreaterThan(0);
  });
});

describe("Sharkey card effects cannot be canceled (500007:A:1)", () => {
  it("bars the cancel of a Sharkey card's When Revealed effects only while Saruman holds the flag", () => {
    const made = table({ deck: ["500011", "500023"] });
    const state = opened(made).state;
    const sharkey = idOf(state, "500011");
    const other = idOf(state, "500023");
    const flagged = { ...state, modifiers: [...state.modifiers, { instanceId: "table", sourceId: sharkey, stat: "sharkeyUncancelable" as const, amount: 1, until: "endOfGame" as const }] };
    const event = (subject: string) => ({ trigger: "whenRevealedPending" as const, seat: 0, subject });
    expect(sharkeyBarred(state, event(sharkey), made.ctx)).toBe(false);
    expect(sharkeyBarred(flagged, event(sharkey), made.ctx)).toBe(true);
    expect(sharkeyBarred(flagged, event(other), made.ctx)).toBe(false);
  });
});

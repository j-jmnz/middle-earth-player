// Rules: rm.hinder, rr.forced, rr.constant-ability, rr.shadow-effects, rr.the-word-choose, rr.effects, rr.attachment-cards, rr.doomed-x, rr.surge, rm.immune-to-player-card-effects, mec108.side-quests-in-play, rr.first-player (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { announce, answer, attack, cardSpecs, damageOn, defend, flag, progressOn, reveal, stagingThreat, threat, window, zone, type Row } from "../../../../test/harness/card-spec.ts";
import { engagedCodes, fight, fightEnemy, finish, idOf, run, opened, resolveRecords, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { addModifier } from "../../../rules/core/modified-stat.ts";
import { flagged, type ScenarioState } from "../../../rules/core/state.ts";

// Card specs for the Into Fangorn Nightmare deck (9030): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards). `cardSpecs` runs each row again with the records of its
// line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). What a row cannot say is a test below whose title starts with the line id; Hinder and the resource-phase Forced effects are as in lines.test.ts.
const ID = "into-fangorn";
const HUORN = "903002";
const BLOCKING = "903003";
const WICKED = "903004";
const ENTWOOD = "903006";
const DARK_CORNER = "903007";
const WOODS = "903008";
const ANGER = "903009";
const MUGASH = "07031";
const STAGE_1 = "07065";
const ON_DH1 = { code: MUGASH, to: "dh1" } as const;

const ROWS: readonly Row[] = [
  { line: "903002:A:3", name: "Shadow: 1 damage to the defending character", layout: { engaged: ["f0"] }, act: [attack("f0", { shadow: HUORN }), defend("dh1")], expect: damageOn("dh1", 1) },
  { line: "903003:A:2", name: "While it is engaged it adds its Threat to the staging area", layout: { engaged: [BLOCKING] }, act: [], expect: stagingThreat(2) },
  { line: "903003:A:3", name: "Shadow: it is put into play engaged with the defending player", layout: { engaged: ["f0"] }, act: attack("f0", { shadow: BLOCKING, undefended: true }), expect: zone(BLOCKING, "engaged") },
  { line: "903004:A:3", name: "Shadow: the attacking enemy cannot take damage until the end of the round", layout: { engaged: ["f3"] }, act: attack("f3", { shadow: WICKED, undefended: true }), expect: flag("f3", "cannotTakeDamage") },
  { line: "903006:A:1", name: "In the staging area each Huorn enemy there is immune to player card effects", layout: { staging: [ENTWOOD, HUORN] }, act: [], expect: flag(HUORN, "immuneToPlayerCards") },
  { line: "903007:A:2", name: "Forced: after it becomes the active location each engaged Huorn makes an immediate attack against its player", layout: { staging: [DARK_CORNER], engaged: [HUORN], deck: ["f0", "f0"] }, act: announce("becameActive", DARK_CORNER), expect: window("defense") },
  { line: "903008:A:1", name: "When Revealed: the first option removes 6 progress from the current quest", layout: { stage: STAGE_1, progress: 8, timeCounters: 2, deck: ["f0"] }, act: [reveal(WOODS), answer("progress")], expect: progressOn(STAGE_1, 2) },
  { line: "903008:A:2", name: "Shadow: when the attack destroys a character all progress comes off the current quest", layout: { stage: STAGE_1, progress: 5, engaged: ["f0"], play: [{ code: "ally", damage: 1 }] }, act: [attack("f0", { shadow: WOODS }), defend("ally")], expect: [zone("ally", "discard"), progressOn(STAGE_1, 0)] },
  { line: "903009:A:1", name: "When Revealed: with Mugash attached to a hero that hero takes 2 damage", layout: { attached: [ON_DH1], deck: ["f0"] }, act: reveal(ANGER), expect: [damageOn("dh1", 2), zone("f0", "encounterDeck")] },
  { line: "903009:A:1", name: "When Revealed: with Mugash elsewhere the card gains surge and Doomed 2", layout: { staging: [MUGASH], deck: ["f0", "f3"], threat: [30, 30] }, act: reveal(ANGER), expect: [zone("f0", "staging"), threat(32), damageOn("dh1", 0)] },
];

cardSpecs(ID, ROWS);

const table = (layout: Layout) => tableFromLayout(ID, layout);
const inCombat = (state: ScenarioState) => state.phase === "Combat" && state.mode === "playerAttacks";
const damageOf = (state: ScenarioState, seat = 0) => state.seats[seat]?.heroes.reduce((sum, id) => sum + (state.cards[id]?.damage ?? 0), 0) ?? 0;
const inResourcePhase = (t: ReturnType<typeof table>): ScenarioState => ({ ...t.state, phase: "Resource" });

describe("Hinder and Cannot have attachments of the Nightmare Huorns (903002:A:1, 903003:A:1, 903004:A:1)", () => {
  const hinders = (code: string) => {
    const t = table({ stage: STAGE_1, phase: "Encounter", deck: ["f0", "f0"], engaged: [code], progress: 3 });
    const done = fight(t, opened(t), inCombat);
    expect(damageOf(done.state)).toBe(0);
    expect(done.state.encounterDeck).toEqual(t.state.encounterDeck);
    expect(done.state.cards[t.state.questStage ?? ""]?.progress).toBe(2);
    expect(flagged(done.state, idOf(done.state, code), "cannotAttack")).toBe(true);
    expect(flagged(done.state, idOf(done.state, code), "cannotHaveAttachments")).toBe(true);
  };

  it("903002:A:1 Huorn of Fangorn makes no attack, is dealt no shadow card, takes 1 progress off the quest and takes no attachment", () => hinders(HUORN));
  it("903003:A:1 Blocking Huorn makes no attack, is dealt no shadow card, takes 1 progress off the quest and takes no attachment", () => hinders(BLOCKING));
  it("903004:A:1 Wicked Huorn makes no attack, is dealt no shadow card, takes 1 progress off the quest and takes no attachment", () => hinders(WICKED));
});

describe("The Forced effects of the resource phase (903002:A:2, 903004:A:2)", () => {
  it("903002:A:2 the engaged player discards exactly 1 of the attachments he controls", () => {
    const t = table({ stage: STAGE_1, engaged: [HUORN], attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }] });
    const done = resolveRecords(inResourcePhase(t), t.ctx, HUORN, "forced", idOf(t.state, HUORN)).state;
    const attachments = Object.values(done.cards).filter((card) => card.code === "attachment");
    expect(attachments.filter((card) => card.zone === "discard")).toHaveLength(1);
    expect(attachments.filter((card) => card.zone === "play")).toHaveLength(1);
  });

  it("903002:A:2 a Huorn in the staging area discards nothing", () => {
    const t = table({ stage: STAGE_1, staging: [HUORN], attached: [{ code: "attachment", to: "dh1" }] });
    const done = resolveRecords(inResourcePhase(t), t.ctx, HUORN, "forced", idOf(t.state, HUORN)).state;
    expect(Object.values(done.cards).filter((card) => card.code === "attachment" && card.zone === "discard")).toHaveLength(0);
  });

  it("903004:A:2 the engaged player exhausts a hero he controls", () => {
    const t = table({ stage: STAGE_1, engaged: [WICKED] });
    const done = resolveRecords(inResourcePhase(t), t.ctx, WICKED, "forced", idOf(t.state, WICKED), (state) => (state.window?.kind === "choose" ? (state.window.options[0] ?? "") : "")).state;
    expect(["dh1", "dh2"].filter((code) => done.cards[idOf(done, code)]?.exhausted)).toHaveLength(1);
  });
});

describe("Stifling Woods reads the current quest (903008:A:1, 903008:A:2)", () => {
  // A player side quest in the staging area that was chosen as the current quest of the quest phase (mec108.side-quests-in-play).
  const withSideQuest = (sideProgress: number) => {
    const t = tableFromLayout(ID, { stage: STAGE_1, progress: 8, phase: "Quest", staging: [{ code: "10058", progress: sideProgress }] }, { extra: ["10058"] });
    const side = idOf(t.state, "10058");
    return { t, side, state: addModifier({ ...t.state, sideQuests: true }, side, side, "currentQuest", 1, "endOfPhase") };
  };

  it("903008:A:1 with a side quest current the progress option removes the progress from that quest and leaves the main quest card alone", () => {
    const { t, side, state } = withSideQuest(2);
    const done = resolveRecords(state, t.ctx, WOODS, "whenRevealed").state;
    expect(done.cards[side]?.progress).toBe(0);
    expect(done.cards[idOf(done, STAGE_1)]?.progress).toBe(8);
  });

  it("903008:A:1 with a side quest current that holds no progress the progress option is not offered, though the main quest card holds some", () => {
    const { t, state } = withSideQuest(0);
    const done = resolveRecords(state, t.ctx, WOODS, "whenRevealed").state;
    expect(done.cards[idOf(done, STAGE_1)]?.progress).toBe(8);
  });
});

describe("Tangled Forest hears the quest only (903005:A:1)", () => {
  it("903005:A:1 progress removed from the active location is not heard: no character takes damage", () => {
    const t = table({ staging: ["903005"], progress: 0, active: { code: "place", progress: 3 } });
    const done = finish({ state: run(t, t.state, { verb: "RemoveProgressEach", amount: 3, pick: { type: "location", control: "any" } }), steps: [] }, t.ctx).state;
    expect(done.cards[idOf(done, "place")]?.progress).toBe(0);
    expect(Object.values(done.cards).every((card) => card.damage === 0)).toBe(true);
  });
});

describe("Fangorn's Anger reads Mugash once (903009:A:1, 903009:A:2)", () => {
  it("903009:A:1 with Mugash on a hero that dies of the 2 damage the card gains neither surge nor Doomed", () => {
    const t = table({ attached: [ON_DH1], threat: [30, 30], deck: ["f0"] });
    const hero = idOf(t.state, "dh1");
    const hurt = { ...t.state, cards: { ...t.state.cards, [hero]: { ...t.state.cards[hero]!, damage: 5 } } };
    const done = resolveRecords(hurt, t.ctx, ANGER, "whenRevealed").state;
    expect(done.seats[0]?.threat).toBe(30);
    expect(done.cards[idOf(done, "f0")]?.zone).toBe("encounterDeck");
  });

  it("903009:A:2 the attacker engages the player who controls the hero Mugash is attached to (the attack's own player does not keep it)", () => {
    const fought = fightEnemy(table, ANGER, "f0", { seats: 2, attached: [{ code: MUGASH, to: "dh3" }], engaged: ["f0"] } as Layout, { undefended: true });
    expect(engagedCodes(fought.run.state, 1)).toContain("f0");
  });

  it("903009:A:2 with Mugash on a hero of the attacked player the attacker stays with that player", () => {
    const fought = fightEnemy(table, ANGER, "f0", { seats: 2, attached: [ON_DH1], engaged: ["f0"] } as Layout, { undefended: true });
    expect(engagedCodes(fought.run.state, 0)).toContain("f0");
  });
});

describe("Wicked Huorn's shadow lasts until the end of the round (903004:A:3)", () => {
  it("903004:A:3 the attacker cannot take damage until the end of the round: one modifier that lasts to the end of the round", () => {
    const fought = fightEnemy(table, WICKED, "f3", { engaged: ["f3"] } as Layout, { undefended: true });
    expect(fought.run.state.modifiers.filter((modifier) => modifier.stat === "cannotTakeDamage").map((modifier) => modifier.until)).toEqual(["endOfRound"]);
  });
});

// Rules: mec108.time-x, mec108.side-quests-in-play, rr.forced, rr.defending-player, rr.then, rr.cannot, rr.attachment-cards, rr.shadow-effects, rr.in-play-and-out-of-play, rr.removed-from-game, rr.setup (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { settle } from "../../../rules/engine/machine.ts";
import { capMainOnly, questRoom, sideQuestRoom } from "../../../rules/families/caves/progress.ts";
import { shadowCards } from "../../../rules/core/zones.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import { first, idOf, resolveRecords, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

// The lines of the Treachery of Rhudaur Nightmare deck that a card-spec row cannot show (nightmare.test.ts holds the rest): a side quest defeated or not, a choice that changes the attack in progress, an event the record must not hear and a cap
// that leaves a side quest alone. Each test title starts with the line id it covers.
const ID = "the-treachery-of-rhudaur";
const SETUP = "904301";
const STAGE1 = "10094";
const STAGE2 = "10095";
const QUIET = "10109";
const SIFT = "10111";
const BRAND = "10110";
const APOSTATE = "904307";
const ANTECHAMBER = "904308";
const DRAIN = "904309";
const HUNTER = "904302";
const COURTYARD = "904304";
const CELLAR = "904305";
const THAURDIR = "10098";
// The cards of the three sets the Setup sets aside (the scenario's `encounterDeck2` pile): Apostate of Angmar (Quiet the Spirits), Secret Antechamber (Sift through the Debris) and Life Drain (Decipher Ancient Texts).
const SETS = [APOSTATE, ANTECHAMBER, DRAIN];
const WIGHT = "10100";
const at = (layout: Layout = {}) => tableFromLayout(ID, layout);
const zoneOf = (state: ScenarioState, code: string) => state.cards[first(state, code)]?.zone;
const answer = (id: string) => (state: ScenarioState) => (state.window?.kind === "choose" ? (state.window.options.find((option) => option === id) ?? state.window.options[0] ?? "") : "");
const attacked = (state: ScenarioState, enemy: string, undefended = false): ScenarioState => ({ ...state, pendingAttack: { enemyId: idOf(state, enemy), seat: 0, ...(undefended ? { undefended: true } : { defenderId: idOf(state, "dh1") }) } });
const stage2Revealed = (made: ReturnType<typeof at>): ScenarioState => settle(fireForced({ ...made.state, window: null }, { trigger: "afterStageRevealed", seat: null, subject: idOf(made.state, STAGE2) }, made.ctx, []), made.ctx, []);

describe("904301 The Treachery of Rhudaur Nightmare", () => {
  it("904301:A:3 shuffles the sets of the three side quests that were not defeated into the encounter deck, with the discard pile", () => {
    const made = at({ nightmare: SETUP, stage: STAGE2, setAside: SETS, discard: ["f3"], deck: ["f0"] });
    const state = stage2Revealed(made);
    for (const code of SETS) expect(zoneOf(state, code), code).toBe("encounterDeck");
    expect(zoneOf(state, "f3")).toBe("encounterDeck");
    expect(state.encounterDiscard).toHaveLength(0);
  });

  it("904301:A:3 leaves the set of a side quest that was defeated set aside, its Clue in play (a Clue is the side quest flipped over)", () => {
    const made = at({ nightmare: SETUP, stage: STAGE2, setAside: SETS, staging: [BRAND] });
    const clue = idOf(made.state, BRAND);
    const flipped = { ...made, state: updateCard(made.state, clue, { other: QUIET }) };
    const state = stage2Revealed(flipped);
    expect(zoneOf(state, APOSTATE)).toBe("setAside");
    expect(zoneOf(state, ANTECHAMBER)).toBe("encounterDeck");
    expect(zoneOf(state, DRAIN)).toBe("encounterDeck");
  });

  it("904301:A:3 reads the side quest, not its Clue: a defeated side quest whose Clue left play (discarded or claimed and gone) keeps its set aside too", () => {
    const made = at({ nightmare: SETUP, stage: STAGE2, setAside: SETS, staging: [BRAND] });
    const clue = idOf(made.state, BRAND);
    const gone = updateCard({ ...made.state, staging: made.state.staging.filter((id) => id !== clue), encounterDiscard: [...made.state.encounterDiscard, clue] }, clue, { other: SIFT, zone: "encounterDiscard" });
    const state = stage2Revealed({ ...made, state: gone });
    expect(zoneOf(state, ANTECHAMBER)).toBe("setAside");
    expect(zoneOf(state, APOSTATE)).toBe("encounterDeck");
    expect(zoneOf(state, DRAIN)).toBe("encounterDeck");
  });

  it("904301:A:3 is not heard for another stage", () => {
    const made = at({ nightmare: SETUP, stage: STAGE1, setAside: SETS });
    const state = settle(fireForced({ ...made.state, window: null }, { trigger: "afterStageRevealed", seat: null, subject: idOf(made.state, STAGE1) }, made.ctx, []), made.ctx, []);
    for (const code of SETS) expect(zoneOf(state, code), code).toBe("setAside");
  });
});

describe("904302 Thaurdir's Hunter", () => {
  it("904302:A:1 offers the undefended option and, chosen, makes the attack in progress undefended without taking a time counter", () => {
    const made = at({ stage: STAGE1, timeCounters: 3, engaged: [HUNTER] });
    const offered: string[] = [];
    const run = resolveRecords(attacked(made.state, HUNTER), made.ctx, HUNTER, "forced", idOf(made.state, HUNTER), (state) => {
      if (state.window?.kind === "choose") offered.push(...state.window.options);
      return "undefended";
    });
    expect(offered.sort()).toEqual(["time", "undefended"]);
    expect(run.state.pendingAttack?.undefended).toBe(true);
    expect(run.state.cards[idOf(run.state, STAGE1)]?.resources).toBe(3);
  });

  it("904302:A:1 offers no time counter to remove when the main quest holds none: the attack is undefended", () => {
    const made = at({ stage: STAGE1, engaged: [HUNTER] });
    const run = resolveRecords(attacked(made.state, HUNTER), made.ctx, HUNTER, "forced", idOf(made.state, HUNTER), answer("time"));
    expect(run.state.pendingAttack?.undefended).toBe(true);
  });

  it("904302:A:1 offers no time counter to remove from a quest stage that has no Time keyword", () => {
    const made = at({ stage: STAGE2, timeCounters: 3, engaged: [HUNTER] });
    const run = resolveRecords(attacked(made.state, HUNTER), made.ctx, HUNTER, "forced", idOf(made.state, HUNTER), answer("time"));
    expect(run.state.pendingAttack?.undefended).toBe(true);
    expect(run.state.cards[idOf(run.state, STAGE2)]?.resources).toBe(3);
  });

  it("904302:A:2 does nothing for a defended attack: no time counter and no progress comes off", () => {
    const made = at({ stage: STAGE1, timeCounters: 3, progress: 8, engaged: [HUNTER] });
    const run = resolveRecords(attacked(made.state, HUNTER), made.ctx, HUNTER, "shadow", idOf(made.state, HUNTER), answer("progress"));
    expect(run.state.cards[idOf(run.state, STAGE1)]).toMatchObject({ resources: 3, progress: 8 });
  });

  it("904302:A:2 takes the one option left without asking when no quest holds progress: a time counter comes off", () => {
    const made = at({ stage: STAGE1, timeCounters: 3, engaged: [HUNTER] });
    const run = resolveRecords(attacked(made.state, HUNTER, true), made.ctx, HUNTER, "shadow", idOf(made.state, HUNTER));
    expect(run.state.cards[idOf(run.state, STAGE1)]?.resources).toBe(2);
  });
});

describe("904304 Forgotten Courtyard", () => {
  it("904304:A:2 hears no enemy that is not Undead", () => {
    const made = at({ staging: [COURTYARD, "f3"] });
    const state = settle(fireForced({ ...made.state, window: null }, { trigger: "encounterEnteredPlay", seat: 0, subject: idOf(made.state, "f3") }, made.ctx, []), made.ctx, []);
    expect(state.cards[idOf(state, COURTYARD)]?.resources).toBe(0);
  });

  it("904304:A:2 hears each Undead enemy that enters play, however it came in: revealed, added by a search, put into play from a shadow card (nightmare.test.ts holds the three rows)", () => {
    const made = at({ staging: [COURTYARD, WIGHT] });
    const undead = idOf(made.state, WIGHT);
    let state = made.state;
    for (const trigger of ["encounterEnteredPlay", "searchedIntoPlay", "encounterEnteredPlay"] as const) state = settle(fireForced({ ...state, window: null }, { trigger, seat: 0, subject: undead }, made.ctx, []), made.ctx, []);
    expect(state.cards[idOf(state, COURTYARD)]?.resources).toBe(3);
  });
});

describe("904305 Charred Cellar", () => {
  it("904305:A:1 gives no damage while it is only in the staging area", () => {
    const made = at({ staging: [CELLAR] });
    const state = settle(fireForced({ ...made.state, window: null }, { trigger: "encounterThreatRaised", seat: 0 }, made.ctx, []), made.ctx, []);
    expect(state.cards[idOf(state, "dh1")]?.damage).toBe(0);
  });
});

describe("904306 Malevolent Forces", () => {
  it("904306:A:1 changes nothing when no character is committed to the quest", () => {
    const made = at({ phase: "Quest", stage: STAGE2 });
    const run = resolveRecords(made.state, made.ctx, "904306", "whenRevealed");
    expect(run.state.seats[0]?.threat).toBe(made.state.seats[0]?.threat);
  });
});

describe("904308 Secret Antechamber", () => {
  it("904308:A:2 caps only the main quest card: a current side quest takes its progress free of the cap", () => {
    const made = at({ stage: STAGE2, staging: [ANTECHAMBER] });
    const state = syncConstants(made.state, made.ctx);
    expect(capMainOnly(state)).toBe(true);
    expect(questRoom(state)).toBe(5);
    expect(sideQuestRoom(state)).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("904308:A:2 holds no cap while it is not in the staging area (the active location)", () => {
    const made = at({ stage: STAGE2, active: ANTECHAMBER });
    const state = syncConstants(made.state, made.ctx);
    expect(questRoom(state)).toBe(Number.MAX_SAFE_INTEGER);
  });
});

describe("904309 Life Drain", () => {
  it("904309:A:1 is dealt to Thaurdir as his shadow card", () => {
    const made = at({ staging: [THAURDIR] });
    const run = resolveRecords(made.state, made.ctx, DRAIN, "whenRevealed");
    expect(shadowCards(run.state.cards[idOf(run.state, THAURDIR)])).toContain(idOf(run.state, DRAIN));
  });

  it("904309:A:1 is discarded when Thaurdir is not in play", () => {
    const made = at({});
    const run = resolveRecords(made.state, made.ctx, DRAIN, "whenRevealed");
    expect(zoneOf(run.state, DRAIN)).not.toBe("shadow");
  });
});

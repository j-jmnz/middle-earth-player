// Rules: emce.achievement-list, emce.achievements-campaign-only, dcce.achievement-list, dcce.achievements-campaign-only (data/rules/entries.json). The printed achievements: the entries the build cuts from
// the booklets, one reading for each, and each automatic reading on the runs and saves a game would have written (a test never plays a game: .claude/rules/code-standards.md, Test cost).
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ROOT } from "../../../scripts/data/paths.ts";
import { hero, known, quietPlay, runOf, save as saveOf } from "../../../test/harness/feats/runs.ts";
import { ACHIEVEMENTS, ACHIEVEMENT_BY_ID, PRINTED_LISTS, achievementsOf } from "./catalogue.ts";
import { judgePrinted, printedIdOf, printedKey, type PrintedEarned } from "./judge.ts";
import { isShown, LATE_SCENARIO } from "./late.ts";
import { NAMES, READINGS, TREASURE_CODES } from "./readings.ts";
import { FEATS } from "../feats/catalogue.ts";
import { SET_GROUPS } from "../feats/set.ts";
import type { CampaignSave } from "../feats/judge.ts";
import type { RunRecord } from "../runs.ts";

// The lines the app cannot decide, as of the build of the lists. A line leaves this list when it gets a reading and never joins it.
const BY_HAND_BASELINE = new Set(
  Object.entries(READINGS)
    .filter(([, reading]) => reading.kind === "hand")
    .map(([id]) => id),
);
const BASELINE_COUNT = 21;

const earned = (runs: readonly RunRecord[], saves: readonly CampaignSave[] = []): PrintedEarned[] => judgePrinted({ runs, saves, hero });
const idsOf = (list: readonly PrintedEarned[]): string[] => list.map((one) => one.id);

describe("the printed achievements the build cuts", () => {
  it("holds the two booklets' lists in the printed order, each with a Campaign-only part", () => {
    expect(PRINTED_LISTS.map((list) => [list.id, achievementsOf(list.id).length])).toEqual([["emce", 30], ["dcce", 30]]);
    expect(achievementsOf("emce").map((one) => one.part).join()).toBe([...Array(14).fill("list"), ...Array(16).fill("campaign")].join());
    expect(ACHIEVEMENTS.slice(0, 3).map((one) => one.name)).toEqual(["See No Evil", "Back To The Beginning", "Slain By Greed"]);
    expect(ACHIEVEMENT_BY_ID.get("ered-mithrin.slain-by-greed")?.text).toBe("In The King’s Quest, attach a unique Weapon to the Dragon Hoard, then defeat the Firedrake with an attack from a hero with that Weapon attached.");
    expect(ACHIEVEMENT_BY_ID.get("dream-chaser.seek-and-destroy-2-electric-boogaloo")?.name).toBe("Seek and Destroy 2: Electric Boogaloo");
    expect(ACHIEVEMENT_BY_ID.get("dream-chaser.boat-trader")?.text).toContain("ship-objective");
  });

  it("quotes each line of the booklet's text", () => {
    for (const list of PRINTED_LISTS) {
      const booklet = readFileSync(path.join(ROOT, "data/rules", `${list.id}.md`), "utf8").replace(/[-\s]+/g, "");
      for (const one of achievementsOf(list.id)) expect(booklet, one.id).toContain(`${one.name}:${one.text}`.replace(/[-\s]+/g, ""));
    }
  });

  it("gives no feat the id prefix of a printed row", () => {
    expect(FEATS.filter((feat) => feat.id.startsWith("printed:"))).toEqual([]);
    expect(printedIdOf(printedKey("ered-mithrin.three-armies", "save-1"))).toBe("ered-mithrin.three-armies");
    expect(printedIdOf("a-light-in-dark-places")).toBeNull();
  });
});

describe("the lines that name a late card", () => {
  it("name an achievement and a scenario of its campaign", () => {
    const scenarios = new Set(SET_GROUPS.flatMap((group) => group.scenarios));
    for (const [id, scenario] of Object.entries(LATE_SCENARIO)) {
      expect(ACHIEVEMENT_BY_ID.has(id), id).toBe(true);
      expect(scenarios.has(scenario), scenario).toBe(true);
    }
  });

  it("show once the scenario is reached, or when the player holds the line", () => {
    expect(isShown("ered-mithrin.mini-boss", new Set(), false)).toBe(false);
    expect(isShown("ered-mithrin.mini-boss", new Set(["the-kings-quest"]), false)).toBe(true);
    expect(isShown("ered-mithrin.mini-boss", new Set(), true)).toBe(true);
    expect(isShown("ered-mithrin.see-no-evil", new Set(), false)).toBe(true);
  });
});

describe("the readings", () => {
  it("name every achievement once and no other", () => {
    expect(Object.keys(READINGS).sort()).toEqual(ACHIEVEMENTS.map((one) => one.id).sort());
  });

  it("keep the by-hand list from growing, and give each line its reason", () => {
    expect(BY_HAND_BASELINE.size).toBeLessThanOrEqual(BASELINE_COUNT);
    // A line is by hand only when it needs a card or a mode the app lacks, or a judgement no state holds.
    for (const [id, reading] of Object.entries(READINGS)) if (reading.kind === "hand") expect(reading.reason, id).toMatch(/^(A card or mode the app lacks|A card the app lacks|A judgement no state holds)/);
  });

  it("name cards and treasures the card data holds", () => {
    const cards = readdirSync(path.join(ROOT, "data/cards")).flatMap((file) => JSON.parse(readFileSync(path.join(ROOT, "data/cards", file), "utf8")) as { code: string; name: string; type: string; campaignKind: string | null }[]);
    for (const name of Object.values(NAMES)) expect(cards.some((card) => card.name === name && (card.type === "enemy" || card.type === "ship-enemy")), name).toBe(true);
    expect(cards.filter((card) => card.campaignKind === "treasure").map((card) => card.code).sort()).toEqual([...TREASURE_CODES].sort());
  });
});

const GHOST = "the-ghost-of-framsburg";
const winOf = (scenarioId: string, over: Partial<RunRecord> = {}): RunRecord => known({ scenarioId, ...over });

describe("a line read from one run", () => {
  it("Back To The Beginning: Lost in Mirkwood won with every card from the Core Set", () => {
    const core = (packs: string[][]) => winOf("lost-in-mirkwood", { setup: { difficulty: "Normal", modeCard: null, seats: [{ deckId: "d", prebuilt: false, packs }] } });
    expect(idsOf(earned([core([["Core"], ["Core", "RevCore"], ["RevCore"]])]))).toContain("ered-mithrin.back-to-the-beginning");
    expect(idsOf(earned([core([["Core"], ["HoN"]])]))).not.toContain("ered-mithrin.back-to-the-beginning");
    expect(idsOf(earned([winOf("journey-up-the-anduin", { setup: { difficulty: "Normal", modeCard: null, seats: [{ deckId: "d", prebuilt: false, packs: [["Core"]] }] } })]))).not.toContain("ered-mithrin.back-to-the-beginning");
    expect(idsOf(earned([runOf({ scenarioId: "lost-in-mirkwood" })]))).not.toContain("ered-mithrin.back-to-the-beginning");
  });

  it("I Ain't Afraid of No Ghost: The Ghost of Framsburg won after Fram's Shade fell three times", () => {
    const facts = (rounds: number[]) => winOf(GHOST, { play: quietPlay({ destroyedAt: { [NAMES.framsShade]: rounds } }) });
    expect(idsOf(earned([facts([2, 4, 5])]))).toContain("ered-mithrin.i-aint-afraid-of-no-ghost");
    expect(idsOf(earned([facts([2, 4])]))).not.toContain("ered-mithrin.i-aint-afraid-of-no-ghost");
    expect(idsOf(earned([{ ...facts([1, 2, 3]), result: "lost", lossCause: "Threat reached 50" }]))).not.toContain("ered-mithrin.i-aint-afraid-of-no-ghost");
    // Facts of version 1 have no counter: the line cannot be shown by such a run.
    expect(idsOf(earned([winOf(GHOST, { play: quietPlay({ version: 1 }) })]))).not.toContain("ered-mithrin.i-aint-afraid-of-no-ghost");
  });

  it("Three Armies: The Fate of Wilderland won with no two heroes of a player sharing a trait", () => {
    const heroes = (seats: string[][]) => winOf("the-fate-of-wilderland", { heroes: seats, seatCount: seats.length === 2 ? 2 : 1 });
    expect(idsOf(earned([heroes([["h-lead-1", "h-tact-1", "h-lore-1"]])]))).toContain("ered-mithrin.three-armies");
    expect(idsOf(earned([heroes([["h-lead-1", "h-lead-2", "h-lore-1"]])]))).not.toContain("ered-mithrin.three-armies");
    // Two players: the heroes of one player are the ones compared.
    expect(idsOf(earned([heroes([["h-lead-1", "h-tact-1"], ["h-lead-2", "h-lore-1"]])]))).toContain("ered-mithrin.three-armies");
    expect(idsOf(earned([heroes([["h-lead-1", "h-tact-1"], ["h-spirit-1", "h-spirit-2"]])]))).not.toContain("ered-mithrin.three-armies");
    expect(idsOf(earned([heroes([["h-lead-1", "unknown-code"]])]))).not.toContain("ered-mithrin.three-armies");
  });

  it("Seek and Destroy: the Stormcaller destroyed by the fourth round of Flight of the Stormcaller", () => {
    const at = (round: number, scenario = "flight-of-the-stormcaller") => winOf(scenario, { play: quietPlay({ destroyedAt: { [NAMES.stormcaller]: [round] } }) });
    expect(idsOf(earned([at(4)]))).toContain("dream-chaser.seek-and-destroy");
    expect(idsOf(earned([at(5)]))).not.toContain("dream-chaser.seek-and-destroy");
    expect(idsOf(earned([at(2, "the-city-of-corsairs")]))).not.toContain("dream-chaser.seek-and-destroy");
  });

  it("It's Sabotage: The City of Corsairs won after the Stormcaller was destroyed in the second round", () => {
    const at = (round: number, over: Partial<RunRecord> = {}) => winOf("the-city-of-corsairs", { play: quietPlay({ destroyedAt: { [NAMES.stormcaller]: [round] } }), ...over });
    expect(idsOf(earned([at(2)]))).toContain("dream-chaser.its-sabotage");
    expect(idsOf(earned([at(3)]))).not.toContain("dream-chaser.its-sabotage");
    expect(idsOf(earned([at(1, { result: "lost", lossCause: "Threat reached 50" })]))).not.toContain("dream-chaser.its-sabotage");
  });

  it("is earned by the first run that passes, which Undo of that run takes back", () => {
    const first = winOf(GHOST, { id: "first", play: quietPlay({ destroyedAt: { [NAMES.framsShade]: [1, 2, 3] } }) });
    const second = winOf(GHOST, { id: "second", play: quietPlay({ destroyedAt: { [NAMES.framsShade]: [1, 2, 3] } }) });
    expect(earned([first, second]).filter((one) => one.id === "ered-mithrin.i-aint-afraid-of-no-ghost")).toEqual([{ id: "ered-mithrin.i-aint-afraid-of-no-ghost", key: "printed:ered-mithrin.i-aint-afraid-of-no-ghost", runId: "first", saveId: null }]);
  });
});

// A game's facts with the marks of the fold (run-facts/marks.ts), as a game would have written them.
const marked = (scenarioId: string, marks: NonNullable<RunRecord["play"]>["marks"], over: Partial<RunRecord> = {}, play: Partial<NonNullable<RunRecord["play"]>> = {}): RunRecord => winOf(scenarioId, { play: quietPlay({ marks, ...play }), ...over });
const lostOf = (run: RunRecord): RunRecord => ({ ...run, result: "lost", lossCause: "Threat reached 50" });
const has = (runs: readonly RunRecord[], id: string): boolean => idsOf(earned(runs)).includes(id);

describe("a line read from the marks of a game", () => {
  it("See No Evil: Journey Up the Anduin won after exactly one Evil Creatures enemy was defeated", () => {
    const one = (n: number) => marked("journey-up-the-anduin", { evilCreaturesDestroyed: n });
    expect(has([one(1)], "ered-mithrin.see-no-evil")).toBe(true);
    expect(has([one(2)], "ered-mithrin.see-no-evil")).toBe(false);
    expect(has([one(0)], "ered-mithrin.see-no-evil")).toBe(false);
    expect(has([lostOf(one(1))], "ered-mithrin.see-no-evil")).toBe(false);
    expect(has([marked("lost-in-mirkwood", { evilCreaturesDestroyed: 1 })], "ered-mithrin.see-no-evil")).toBe(false);
    // A game with no marks (an older set of facts) cannot show it.
    expect(has([winOf("journey-up-the-anduin", { play: quietPlay({ version: 2 }) })], "ered-mithrin.see-no-evil")).toBe(false);
  });

  it("There Is No Escape: The Withered Heath won with the Cold-drake healing nothing from stage 3", () => {
    expect(has([marked("the-withered-heath", { cavesMost: 8 })], "ered-mithrin.there-is-no-escape")).toBe(true);
    expect(has([marked("the-withered-heath", { coldDrakeHealed: 2 })], "ered-mithrin.there-is-no-escape")).toBe(false);
    expect(has([winOf("the-withered-heath", { play: quietPlay({ version: 2 }) })], "ered-mithrin.there-is-no-escape")).toBe(false);
    expect(has([marked("roam-across-rhovanion", {})], "ered-mithrin.there-is-no-escape")).toBe(false);
  });

  it("Bad Bodyguard: Roam Across Rhovanion won with Tiny and Urdug defeated in the same phase", () => {
    const killed = (tiny: string[], urdug: string[]) => marked("roam-across-rhovanion", {}, {}, { destroyedIn: { Tiny: tiny, Urdug: urdug } });
    expect(has([killed(["5:Combat"], ["5:Combat"])], "ered-mithrin.bad-bodyguard")).toBe(true);
    expect(has([killed(["5:Combat"], ["6:Combat"])], "ered-mithrin.bad-bodyguard")).toBe(false);
    expect(has([killed(["5:Combat"], ["5:Encounter"])], "ered-mithrin.bad-bodyguard")).toBe(false);
    expect(has([lostOf(killed(["5:Combat"], ["5:Combat"]))], "ered-mithrin.bad-bodyguard")).toBe(false);
  });

  it("We Didn't Start the Fire: Fire in the Night won with 10 or fewer damage on Hrogar's Hill", () => {
    const hill = (damage: number | undefined) => marked("fire-in-the-night", damage == null ? {} : { hillDamageEnd: damage });
    expect(has([hill(10)], "ered-mithrin.we-didnt-start-the-fire")).toBe(true);
    expect(has([hill(11)], "ered-mithrin.we-didnt-start-the-fire")).toBe(false);
    expect(has([hill(undefined)], "ered-mithrin.we-didnt-start-the-fire")).toBe(false);
    expect(has([lostOf(hill(3))], "ered-mithrin.we-didnt-start-the-fire")).toBe(false);
  });

  it("This One's for Lake-town: Mount Gundabad won when one ranged character's attack dealt the last damage to Dagnir", () => {
    expect(has([marked("mount-gundabad", { dagnirByRanged: 1 })], "ered-mithrin.this-ones-for-lake-town")).toBe(true);
    expect(has([marked("mount-gundabad", {})], "ered-mithrin.this-ones-for-lake-town")).toBe(false);
    expect(has([marked("fire-in-the-night", { dagnirByRanged: 1 })], "ered-mithrin.this-ones-for-lake-town")).toBe(false);
  });

  it("Check Every Corner: scenario 3, 4 or 8 won with no cards left in a Caves deck that was there", () => {
    const caves = (scenario: string, most: number, end: number) => marked(scenario, { cavesMost: most, cavesEnd: end });
    for (const scenario of ["the-kings-quest", "the-withered-heath", "mount-gundabad"]) expect(has([caves(scenario, 7, 0)], "ered-mithrin.check-every-corner"), scenario).toBe(true);
    expect(has([caves("the-kings-quest", 7, 1)], "ered-mithrin.check-every-corner")).toBe(false);
    expect(has([caves("the-kings-quest", 0, 0)], "ered-mithrin.check-every-corner")).toBe(false);
    expect(has([caves("lost-in-mirkwood", 7, 0)], "ered-mithrin.check-every-corner")).toBe(false);
    expect(has([lostOf(caves("the-kings-quest", 7, 0))], "ered-mithrin.check-every-corner")).toBe(false);
  });

  it("Caught a Stray: three Stray Goblins engaged in one phase", () => {
    expect(has([marked("fire-in-the-night", { strayEngagedMost: 3 })], "ered-mithrin.caught-a-stray")).toBe(true);
    expect(has([marked("fire-in-the-night", { strayEngagedMost: 2 })], "ered-mithrin.caught-a-stray")).toBe(false);
    expect(has([lostOf(marked("fire-in-the-night", { strayEngagedMost: 3 }))], "ered-mithrin.caught-a-stray")).toBe(true);
  });

  it("Why'd It Have to Be Bats?: a player's threat raised by 10 or more by Swarm of Bats", () => {
    expect(has([marked("fire-in-the-night", { batsThreat: 10 })], "ered-mithrin.whyd-it-have-to-be-bats")).toBe(true);
    expect(has([marked("fire-in-the-night", { batsThreat: 9 })], "ered-mithrin.whyd-it-have-to-be-bats")).toBe(false);
  });

  it("The Gang's All Here: a scenario won with all four boon allies in play", () => {
    expect(has([marked("the-ghost-of-framsburg", { allBoonAllies: 1 })], "ered-mithrin.the-gangs-all-here")).toBe(true);
    expect(has([marked("the-ghost-of-framsburg", {})], "ered-mithrin.the-gangs-all-here")).toBe(false);
    expect(has([lostOf(marked("the-ghost-of-framsburg", { allBoonAllies: 1 }))], "ered-mithrin.the-gangs-all-here")).toBe(false);
  });

  it("Off the Map: five locations of different encounter sets in play at once", () => {
    expect(has([marked("lost-in-mirkwood", { locationSetsMost: 5 })], "ered-mithrin.off-the-map")).toBe(true);
    expect(has([marked("lost-in-mirkwood", { locationSetsMost: 4 })], "ered-mithrin.off-the-map")).toBe(false);
  });

  it("Death of the Author: Melanwar destroyed by an attack from Dagnir", () => {
    expect(has([marked("fire-in-the-night", { melanwarByDagnir: 1 })], "ered-mithrin.death-of-the-author")).toBe(true);
    expect(has([marked("fire-in-the-night", {})], "ered-mithrin.death-of-the-author")).toBe(false);
  });

  it("Wannabe Hero: three treasures on Isolde", () => {
    expect(has([marked("the-kings-quest", { isoldeTreasuresMost: 3 })], "ered-mithrin.wannabe-hero")).toBe(true);
    expect(has([marked("the-kings-quest", { isoldeTreasuresMost: 2 })], "ered-mithrin.wannabe-hero")).toBe(false);
  });

  it("Job Security: the same character healed three times with Beldis in one scenario", () => {
    expect(has([marked("the-kings-quest", { beldisHealsMost: 3 })], "ered-mithrin.job-security")).toBe(true);
    expect(has([marked("the-kings-quest", { beldisHealsMost: 2 })], "ered-mithrin.job-security")).toBe(false);
  });

  it("Double Dare: The Fate of Númenor won with 7 or more double-sided locations in the victory display", () => {
    expect(has([marked("the-fate-of-numenor", { doubleSidedEnd: 7 })], "dream-chaser.double-dare")).toBe(true);
    expect(has([marked("the-fate-of-numenor", { doubleSidedEnd: 6 })], "dream-chaser.double-dare")).toBe(false);
    expect(has([lostOf(marked("the-fate-of-numenor", { doubleSidedEnd: 9 }))], "dream-chaser.double-dare")).toBe(false);
  });

  it("Only You Can Prevent Ship Fires: Raid on the Grey Havens won with no cards under The Havens Burn", () => {
    expect(has([marked("raid-on-the-grey-havens", { havensSeen: 1, havensUnderEnd: 0 })], "dream-chaser.only-you-can-prevent-ship-fires")).toBe(true);
    expect(has([marked("raid-on-the-grey-havens", { havensSeen: 1, havensUnderEnd: 1 })], "dream-chaser.only-you-can-prevent-ship-fires")).toBe(false);
    expect(has([marked("raid-on-the-grey-havens", {})], "dream-chaser.only-you-can-prevent-ship-fires")).toBe(false);
  });

  it("Pop a Wheelie: The Thing in the Depths won after traveling to Helm of the Stormcaller in the first round", () => {
    expect(has([marked("the-thing-in-the-depths", { helmInRoundOne: 1 })], "dream-chaser.pop-a-wheelie")).toBe(true);
    expect(has([marked("the-thing-in-the-depths", {})], "dream-chaser.pop-a-wheelie")).toBe(false);
  });

  it("Under the Boardwalk: six Corsairs boarding one player in one round", () => {
    expect(has([marked("a-storm-on-cobas-haven", { boardedMost: 6 })], "dream-chaser.under-the-boardwalk")).toBe(true);
    expect(has([marked("a-storm-on-cobas-haven", { boardedMost: 5 })], "dream-chaser.under-the-boardwalk")).toBe(false);
  });

  it("Pirates: a scenario won after the whole Corsair deck lay in play at once", () => {
    expect(has([marked("voyage-across-belegaer", { corsairDeckAllInPlay: 1 })], "dream-chaser.pirates")).toBe(true);
    expect(has([marked("voyage-across-belegaer", {})], "dream-chaser.pirates")).toBe(false);
    expect(has([lostOf(marked("voyage-across-belegaer", { corsairDeckAllInPlay: 1 }))], "dream-chaser.pirates")).toBe(false);
  });

  it("Boaty McBoatface: scenario 1, 4 or 8 won with no damage on any ship-objective at the end", () => {
    const ships = (scenario: string, damage: number | undefined) => marked(scenario, damage == null ? { shipsSeen: 1 } : { shipsSeen: 1, shipDamageEnd: damage });
    for (const scenario of ["voyage-across-belegaer", "flight-of-the-stormcaller", "a-storm-on-cobas-haven"]) expect(has([ships(scenario, 0)], "dream-chaser.boaty-mcboatface"), scenario).toBe(true);
    expect(has([ships("voyage-across-belegaer", 1)], "dream-chaser.boaty-mcboatface")).toBe(false);
    expect(has([ships("voyage-across-belegaer", undefined)], "dream-chaser.boaty-mcboatface")).toBe(false);
    expect(has([ships("the-city-of-corsairs", 0)], "dream-chaser.boaty-mcboatface")).toBe(false);
  });

  it("Bless Me: Cirdan's Blessing played on Círdan", () => {
    expect(has([marked("voyage-across-belegaer", { cirdanBlessed: 1 })], "dream-chaser.bless-me")).toBe(true);
    expect(has([marked("voyage-across-belegaer", {})], "dream-chaser.bless-me")).toBe(false);
  });

  it("Nightmare on Temple Street: Recurring Nightmare destroyed four times in one game", () => {
    const nights = (n: number) => marked("temple-of-the-deceived", {}, {}, { destroyedAt: { [NAMES.recurringNightmare]: Array.from({ length: n }, () => 2) } });
    expect(has([nights(4)], "dream-chaser.nightmare-on-temple-street")).toBe(true);
    expect(has([nights(3)], "dream-chaser.nightmare-on-temple-street")).toBe(false);
    expect(has([lostOf(nights(4))], "dream-chaser.nightmare-on-temple-street")).toBe(true);
  });

  it("Zombie Hunter: a scenario won after 4 resources lay on a campaign card", () => {
    expect(has([marked("temple-of-the-deceived", { campaignCardMost: 4 })], "dream-chaser.zombie-hunter")).toBe(true);
    expect(has([marked("temple-of-the-deceived", { campaignCardMost: 3 })], "dream-chaser.zombie-hunter")).toBe(false);
    expect(has([lostOf(marked("temple-of-the-deceived", { campaignCardMost: 4 }))], "dream-chaser.zombie-hunter")).toBe(false);
    // The campaign card of the other booklet's scenarios is not Dream-chaser's.
    expect(has([marked("journey-up-the-anduin", { campaignCardMost: 7 })], "dream-chaser.zombie-hunter")).toBe(false);
  });

  it("Message in a Bottle: all four Send for Help boons resolved in one game", () => {
    expect(has([marked("the-drowned-ruins", { sendForHelpRevealed: 4 })], "dream-chaser.message-in-a-bottle")).toBe(true);
    expect(has([marked("the-drowned-ruins", { sendForHelpRevealed: 3 })], "dream-chaser.message-in-a-bottle")).toBe(false);
  });

  it("Unleash the Kraken: Sea Serpent in the victory display", () => {
    expect(has([marked("the-thing-in-the-depths", { seaSerpentVictoryEnd: 1 })], "dream-chaser.unleash-the-kraken")).toBe(true);
    expect(has([marked("the-thing-in-the-depths", { seaSerpentVictoryEnd: 0 })], "dream-chaser.unleash-the-kraken")).toBe(false);
  });

  it("Booty-licious: 12 resources on Captain Sahír the ally in one game", () => {
    expect(has([marked("the-thing-in-the-depths", { sahirMost: 12 })], "dream-chaser.booty-licious")).toBe(true);
    expect(has([marked("the-thing-in-the-depths", { sahirMost: 11 })], "dream-chaser.booty-licious")).toBe(false);
  });
});

const EMCE = SET_GROUPS.find((group) => group.id === "ered-mithrin")?.scenarios ?? [];
const DCCE = SET_GROUPS.find((group) => group.id === "dream-chaser")?.scenarios ?? [];
const campaignRuns = (saveId: string, campaignId: string, scenarios: readonly string[], over: (scenario: string, at: number) => Partial<RunRecord> = () => ({})): RunRecord[] =>
  scenarios.map((scenario, at) => runOf({ id: `${saveId}-${scenario}`, kind: "campaign", refId: saveId, campaignId, scenarioId: scenario, ...over(scenario, at) }));
const log = (over: Partial<CampaignSave["log"]> = {}): CampaignSave["log"] => ({ completed: [], fallenHeroesBySeat: [[]], ...over });
const emceSave = (id: string, over: Partial<CampaignSave["log"]> = {}): CampaignSave => ({ ...saveOf(id, "ered-mithrin", []), log: log(over) });
const dcceSave = (id: string, over: Partial<CampaignSave["log"]> = {}): CampaignSave => ({ ...saveOf(id, "dream-chaser", []), log: log(over) });

describe("a line read from a campaign save", () => {
  it("Loyal to the End and Same Old Song and Dance: every scenario played with the heroes the campaign began with", () => {
    const same = campaignRuns("a", "ered-mithrin", EMCE);
    expect(idsOf(earned(same, [emceSave("a")]))).toContain("ered-mithrin.loyal-to-the-end");
    // A lost try of a scenario with the same heroes is played too.
    expect(idsOf(earned([...same, ...campaignRuns("a", "ered-mithrin", ["mount-gundabad"], () => ({ id: "retry", result: "lost" }))], [emceSave("a")]))).toContain("ered-mithrin.loyal-to-the-end");
    const swapped = campaignRuns("a", "ered-mithrin", EMCE, (_, at) => (at === 4 ? { heroes: [["h-tact-1", "h-lore-1", "h-spirit-1"]] } : {}));
    expect(idsOf(earned(swapped, [emceSave("a")]))).not.toContain("ered-mithrin.loyal-to-the-end");
    expect(idsOf(earned(same.slice(1), [emceSave("a")]))).not.toContain("ered-mithrin.loyal-to-the-end");
    expect(idsOf(earned(campaignRuns("a", "ered-mithrin", EMCE, (_, at) => (at === 0 ? { backfilled: true } : {})), [emceSave("a")]))).not.toContain("ered-mithrin.loyal-to-the-end");
    expect(idsOf(earned(campaignRuns("d", "dream-chaser", DCCE), [dcceSave("d")]))).toContain("dream-chaser.same-old-song-and-dance");
    // A save of the other campaign does not earn the booklet's line.
    expect(idsOf(earned(campaignRuns("d", "dream-chaser", DCCE), [dcceSave("d")]))).not.toContain("ered-mithrin.loyal-to-the-end");
  });

  it("is earned in the save that passes it, so a second campaign earns what the first did not", () => {
    const first = campaignRuns("a", "ered-mithrin", EMCE, (_, at) => (at === 4 ? { heroes: [["h-tact-1"]] } : {}));
    const second = campaignRuns("b", "ered-mithrin", EMCE);
    const result = earned([...first, ...second], [emceSave("a"), emceSave("b")]).filter((one) => one.id === "ered-mithrin.loyal-to-the-end");
    expect(result).toEqual([{ id: "ered-mithrin.loyal-to-the-end", key: "printed:ered-mithrin.loyal-to-the-end@b", runId: `b-${EMCE.at(-1)}`, saveId: "b" }]);
  });

  it("There And Back Again: every scenario played with Bilbo Baggins as a hero", () => {
    const withBilbo = (code: string) => campaignRuns("a", "ered-mithrin", EMCE, () => ({ heroes: [[code, "h-lore-1"]] }));
    // `h-aragorn` is named Aragorn in the test table: a hero named Bilbo Baggins stands for the card.
    expect(idsOf(earned(withBilbo("h-aragorn"), [emceSave("a")]))).not.toContain("ered-mithrin.there-and-back-again");
    const bilbo = (code: string) => (code === "h-bilbo" ? { name: "Bilbo Baggins", sphere: "lore", traits: ["Hobbit"] } : hero(code));
    expect(judgePrinted({ runs: withBilbo("h-bilbo"), saves: [emceSave("a")], hero: bilbo }).map((one) => one.id)).toContain("ered-mithrin.there-and-back-again");
  });

  it("Memory Hoarder: fifteen copies of encounter cards in the pool", () => {
    expect(idsOf(earned([], [emceSave("a", { encounterPool: { "1": 10, "2": 5 } })]))).toContain("ered-mithrin.memory-hoarder");
    expect(idsOf(earned([], [emceSave("a", { encounterPool: { "1": 10, "2": 4 } })]))).not.toContain("ered-mithrin.memory-hoarder");
    expect(idsOf(earned([], [emceSave("a")]))).not.toContain("ered-mithrin.memory-hoarder");
  });

  it("Mini-Boss: Dagnir's Spawn defeated five times across the campaign's games", () => {
    const some = (n: number, id: string) => runOf({ id, kind: "campaign", refId: "a", campaignId: "ered-mithrin", play: quietPlay({ destroyedAt: { [NAMES.dagnirsSpawn]: Array.from({ length: n }, () => 1) } }) });
    expect(idsOf(earned([some(2, "x"), some(3, "y")], [emceSave("a")]))).toContain("ered-mithrin.mini-boss");
    expect(idsOf(earned([some(2, "x"), some(2, "y")], [emceSave("a")]))).not.toContain("ered-mithrin.mini-boss");
    // Another save's games do not add.
    expect(idsOf(earned([some(2, "x"), { ...some(3, "y"), refId: "b" }], [emceSave("a"), emceSave("b")]))).not.toContain("ered-mithrin.mini-boss");
  });

  it("Expert Treasure-Hunter: all nine treasures in the log", () => {
    expect(idsOf(earned([], [emceSave("a", { treasures: [...TREASURE_CODES] })]))).toContain("ered-mithrin.expert-treasure-hunter");
    expect(idsOf(earned([], [emceSave("a", { treasures: TREASURE_CODES.slice(1) })]))).not.toContain("ered-mithrin.expert-treasure-hunter");
  });

  it("Are You Experienced?: 50 XP for one player and 65 for two", () => {
    const xp = (total: number, seats: number) => dcceSave("d", { xpGained: { "voyage-across-belegaer": total }, heroesBySeat: Array.from({ length: seats }, () => []) });
    expect(idsOf(earned([], [xp(50, 1)]))).toContain("dream-chaser.are-you-experienced");
    expect(idsOf(earned([], [xp(49, 1)]))).not.toContain("dream-chaser.are-you-experienced");
    expect(idsOf(earned([], [xp(64, 2)]))).not.toContain("dream-chaser.are-you-experienced");
    expect(idsOf(earned([], [xp(65, 2)]))).toContain("dream-chaser.are-you-experienced");
  });

  it("Seek and Destroy 2: Corsair Warship destroyed six times across the campaign", () => {
    const ships = (n: number, id: string) => runOf({ id, kind: "campaign", refId: "d", campaignId: "dream-chaser", play: quietPlay({ destroyedAt: { [NAMES.corsairWarship]: Array.from({ length: n }, () => 3) } }) });
    expect(idsOf(earned([ships(3, "x"), ships(3, "y")], [dcceSave("d")]))).toContain("dream-chaser.seek-and-destroy-2-electric-boogaloo");
    expect(idsOf(earned([ships(3, "x"), ships(2, "y")], [dcceSave("d")]))).not.toContain("dream-chaser.seek-and-destroy-2-electric-boogaloo");
  });

  it("Sweet Dreams: every scenario of Dream-chaser won with the Expert Mode card", () => {
    const modes = (over: Record<string, "hard" | "expert"> = {}) => Object.fromEntries(DCCE.map((id) => [id, "expert" as const])) as Record<string, "hard" | "expert"> & typeof over;
    expect(idsOf(earned([], [dcceSave("d", { completed: DCCE, modes: modes() })]))).toContain("dream-chaser.sweet-dreams-are-made-of-this");
    expect(idsOf(earned([], [dcceSave("d", { completed: DCCE, modes: { ...modes(), "the-drowned-ruins": "hard" } })]))).not.toContain("dream-chaser.sweet-dreams-are-made-of-this");
    expect(idsOf(earned([], [dcceSave("d", { completed: DCCE.slice(1), modes: modes() })]))).not.toContain("dream-chaser.sweet-dreams-are-made-of-this");
  });
});

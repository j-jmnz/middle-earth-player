// Rules: emce.achievement-list, emce.achievements-campaign-only, dcce.achievement-list, dcce.achievements-campaign-only, rr.campaign-log (data/rules/entries.json). How the app reads each
// printed achievement (docs/brief.md, Feats; the readings of each line are in docs/scenarios/ered-mithrin.md and docs/scenarios/dream-chaser.md, Printed achievements). A line is one of three kinds:
// - `run`: a test of one finished game (its scenario, result, heroes, deck packs, play facts). The first run that passes earns it.
// - `campaign`: a test of one campaign save, its log and the runs written for it, so a second campaign earns what the first did not. The save's last run earns it.
// - `hand`: a line the app cannot decide: it needs a card or a mode the app does not have, or a judgement no state holds. The player ticks it, as on paper; `reason` says why, and
//   `achievements.test.ts` pins this list so it only shrinks. A counter a line needs is added to the facts' fold (run-facts/marks.ts), never to the engine.
// Each reading names its scenario by id, the printed name of the card it reads by the name the card data has, and the player counts the app has (one or two decks: a line with a number for each count of
// players uses the first two). Pure.
import type { CampaignSave } from "../feats/judge.ts";
import { heroesOf, isWin, sameSeats, type HeroReader } from "../feats/run-checks.ts";
import type { MarkKey } from "../run-facts/marks.ts";
import { SET_GROUPS } from "../feats/set.ts";
import type { RunRecord } from "../runs.ts";

/** What a campaign test reads: the save, its runs of the campaign (oldest first) and the hero reader. */
export type CampaignInput = { save: CampaignSave; runs: readonly RunRecord[]; hero: HeroReader };

export type PrintedReading =
  | { kind: "run"; test: (run: RunRecord, hero: HeroReader) => boolean }
  | { kind: "campaign"; test: (input: CampaignInput) => boolean }
  | { kind: "hand"; reason: string };

const run = (test: (run: RunRecord, hero: HeroReader) => boolean): PrintedReading => ({ kind: "run", test });
const campaign = (test: (input: CampaignInput) => boolean): PrintedReading => ({ kind: "campaign", test });
const hand = (reason: string): PrintedReading => ({ kind: "hand", reason });

// The printed names the card data has (the apostrophe is the straight one).
export const NAMES = { framsShade: "Fram's Shade", dagnirsSpawn: "Dagnir's Spawn", stormcaller: "Stormcaller", corsairWarship: "Corsair Warship", recurringNightmare: "Recurring Nightmare" } as const;

// Both named enemies were destroyed in one phase of one round (the facts keep `<round>:<phase>` for each destruction).
const sharesAPhase = (one: RunRecord, first: string, second: string): boolean => {
  const phases = new Set(one.play?.destroyedIn?.[first] ?? []);
  return (one.play?.destroyedIn?.[second] ?? []).some((phase) => phases.has(phase));
};

/** The nine treasures of the Ered Mithrin Campaign Expansion (card codes 12196 to 12204). */
export const TREASURE_CODES: readonly string[] = ["12196", "12197", "12198", "12199", "12200", "12201", "12202", "12203", "12204"];

/** The XP the campaign must gain for one and for two players; the app deals one or two decks. */
export const XP_NEEDED: readonly [number, number] = [50, 65];

const xpGained = (save: CampaignSave): number => Object.values(save.log.xpGained ?? {}).reduce((sum, xp) => sum + xp, 0);
const xpNeeded = (save: CampaignSave): number => ((save.log.heroesBySeat?.length ?? 1) >= 2 ? XP_NEEDED[1] : XP_NEEDED[0]);

const timesDestroyed = (runs: readonly RunRecord[], name: string): number => runs.reduce((sum, one) => sum + (one.play?.destroyedAt?.[name]?.length ?? 0), 0);
const destroyedBy = (one: RunRecord, name: string, round: number): boolean => (one.play?.destroyedAt?.[name] ?? []).some((at) => at <= round);

// The scenarios of the save's campaign.
const scenariosOf = (campaignId: string): readonly string[] => SET_GROUPS.find((group) => group.id === campaignId && group.kind === "campaign")?.scenarios ?? [];

// Every scenario of the campaign was played (won or lost) and every run of the save passes `each`; a back-filled run has no heroes of its own, so it passes nothing.
function playedAll({ save, runs }: CampaignInput, each: (one: RunRecord) => boolean): boolean {
  const played = new Set(runs.map((one) => one.scenarioId));
  return scenariosOf(save.campaignId).every((id) => played.has(id)) && runs.every((one) => !one.backfilled && each(one));
}

function sameHeroesThroughout(input: CampaignInput): boolean {
  const first = input.runs[0];
  return first != null && playedAll(input, (one) => sameSeats(one, first));
}

/** Whether no two heroes of one player share a printed trait, for every player; false when a hero's card is unknown. */
function noSharedTraitEach(one: RunRecord, hero: HeroReader): boolean {
  return one.heroes.every((seat) => {
    const heroes = heroesOf({ ...one, heroes: [seat] }, hero);
    if (heroes == null) return false;
    const seen = new Set<string>();
    for (const info of heroes) {
      for (const trait of new Set(info.traits)) {
        if (seen.has(trait)) return false;
        seen.add(trait);
      }
    }
    return true;
  });
}

// The sets of packs of a run's deck cards all include one of these (the Core Set and its Revised Core printing hold the same cards).
const CORE_PACKS: readonly string[] = ["Core", "RevCore"];
const onlyCore = (one: RunRecord): boolean => one.setup != null && one.setup.seats.length > 0 && one.setup.seats.every((seat) => seat.packs != null && seat.packs.every((set) => set.some((pack) => CORE_PACKS.includes(pack))));

// A mark of the run's play facts (run-facts/marks.ts); missing on a run with no facts or facts of an older version, so a line that reads one is not met by such a run.
const mark = (one: RunRecord, key: MarkKey): number | undefined => one.play?.marks?.[key];

// A scenario of the campaign, told by its place in the campaign's order (the booklet's "scenario 3, 4, or 8").
const scenarioAt = (campaignId: string, places: readonly number[]): ReadonlySet<string> => new Set(places.flatMap((place) => scenariosOf(campaignId)[place - 1] ?? []));
const inCampaign = (campaignId: string, one: RunRecord): boolean => scenariosOf(campaignId).includes(one.scenarioId);

const EM_THREE_FOUR_EIGHT = scenarioAt("ered-mithrin", [3, 4, 8]);
const DC_ONE_FOUR_EIGHT = scenarioAt("dream-chaser", [1, 4, 8]);

const NEEDS_DECK = "A judgement no state holds: the run keeps the packs of a deck, not the cards it holds";

/** The reading of every printed achievement, by id. */
export const READINGS: Readonly<Record<string, PrintedReading>> = {
  "ered-mithrin.see-no-evil": run((one) => one.scenarioId === "journey-up-the-anduin" && isWin(one) && mark(one, "evilCreaturesDestroyed") === 1),
  "ered-mithrin.back-to-the-beginning": run((one) => one.scenarioId === "lost-in-mirkwood" && isWin(one) && onlyCore(one)),
  "ered-mithrin.slain-by-greed": hand("A judgement no state holds: which unique Weapon lay on the Dragon Hoard and then on the hero whose attack destroyed the Firedrake is a history of one card across moves, which no state or fact keeps"),
  "ered-mithrin.there-is-no-escape": run((one) => one.scenarioId === "the-withered-heath" && isWin(one) && mark(one, "coldDrakeHealed") === undefined && one.play?.marks != null),
  "ered-mithrin.bad-bodyguard": run((one) => one.scenarioId === "roam-across-rhovanion" && isWin(one) && sharesAPhase(one, "Tiny", "Urdug")),
  "ered-mithrin.we-didnt-start-the-fire": run((one) => one.scenarioId === "fire-in-the-night" && isWin(one) && (mark(one, "hillDamageEnd") ?? Number.POSITIVE_INFINITY) <= 10),
  "ered-mithrin.i-aint-afraid-of-no-ghost": run((one) => one.scenarioId === "the-ghost-of-framsburg" && isWin(one) && timesDestroyed([one], NAMES.framsShade) >= 3),
  "ered-mithrin.this-ones-for-lake-town": run((one) => one.scenarioId === "mount-gundabad" && isWin(one) && mark(one, "dagnirByRanged") === 1),
  "ered-mithrin.three-armies": run((one, hero) => one.scenarioId === "the-fate-of-wilderland" && isWin(one) && noSharedTraitEach(one, hero)),
  "ered-mithrin.check-every-corner": run((one) => EM_THREE_FOUR_EIGHT.has(one.scenarioId) && isWin(one) && (mark(one, "cavesMost") ?? 0) > 0 && mark(one, "cavesEnd") === 0),
  "ered-mithrin.caught-a-stray": run((one) => inCampaign("ered-mithrin", one) && (mark(one, "strayEngagedMost") ?? 0) >= 3),
  "ered-mithrin.the-biggest-loser": hand("A judgement no state holds: no step or fact says which effect discarded an attachment, nor the resources it was worth"),
  "ered-mithrin.are-we-blind": hand("A card the app lacks: the card data holds no card named Lost in the Wilderness among the Ered Mithrin cards, so no count of the cards it takes can be told"),
  "ered-mithrin.whyd-it-have-to-be-bats": run((one) => inCampaign("ered-mithrin", one) && (mark(one, "batsThreat") ?? 0) >= 10),
  "ered-mithrin.loyal-to-the-end": campaign(sameHeroesThroughout),
  "ered-mithrin.the-gangs-all-here": run((one) => inCampaign("ered-mithrin", one) && isWin(one) && mark(one, "allBoonAllies") === 1),
  "ered-mithrin.there-and-back-again": campaign((input) => playedAll(input, (one) => heroesOf(one, input.hero)?.some((info) => info.name === "Bilbo Baggins") ?? false)),
  "ered-mithrin.memory-hoarder": campaign(({ save }) => Object.values(save.log.encounterPool ?? {}).reduce((sum, copies) => sum + copies, 0) >= 15),
  "ered-mithrin.off-the-map": run((one) => inCampaign("ered-mithrin", one) && (mark(one, "locationSetsMost") ?? 0) >= 5),
  "ered-mithrin.not-so-hot-after-all": hand("A judgement no state holds: the card data marks an Accolade by its text, with no trait or field, so no state says which attachment of a fallen hero is one"),
  "ered-mithrin.wrong-song": hand("A judgement no state holds: no step records that an event card was played, nor the Accolades of the heroes in play at that moment"),
  "ered-mithrin.originalist": hand("A judgement no state holds: whether an encounter deck holds exactly the cards of standard setup is a comparison with the scenario's own checklist, which no fact keeps"),
  "ered-mithrin.not-a-threat": hand("A judgement no state holds: no step says that a threat raise was made to the effect of The Threat to Wilderland"),
  "ered-mithrin.mini-boss": campaign(({ runs }) => timesDestroyed(runs, NAMES.dagnirsSpawn) >= 5),
  "ered-mithrin.expert-treasure-hunter": campaign(({ save }) => TREASURE_CODES.every((code) => save.log.treasures?.includes(code))),
  "ered-mithrin.from-another-cycle": hand("A card the app lacks: the card data does not tie a boon to the campaign it belongs to"),
  "ered-mithrin.death-of-the-author": run((one) => inCampaign("ered-mithrin", one) && mark(one, "melanwarByDagnir") === 1),
  "ered-mithrin.wannabe-hero": run((one) => inCampaign("ered-mithrin", one) && (mark(one, "isoldeTreasuresMost") ?? 0) >= 3),
  "ered-mithrin.job-security": run((one) => inCampaign("ered-mithrin", one) && (mark(one, "beldisHealsMost") ?? 0) >= 3),
  "ered-mithrin.protectors-of-wilderland": hand("A card the app lacks: the Ered Mithrin Hero Expansion is not a pack the card data names"),
  "dream-chaser.seasick": hand("A judgement no state holds: no step or fact says which characters were committed to a Sailing test"),
  "dream-chaser.double-dare": run((one) => one.scenarioId === "the-fate-of-numenor" && isWin(one) && (mark(one, "doubleSidedEnd") ?? 0) >= 7),
  "dream-chaser.only-you-can-prevent-ship-fires": run((one) => one.scenarioId === "raid-on-the-grey-havens" && isWin(one) && mark(one, "havensSeen") === 1 && mark(one, "havensUnderEnd") === 0),
  "dream-chaser.seek-and-destroy": run((one) => one.scenarioId === "flight-of-the-stormcaller" && destroyedBy(one, NAMES.stormcaller, 4)),
  "dream-chaser.pop-a-wheelie": run((one) => one.scenarioId === "the-thing-in-the-depths" && isWin(one) && mark(one, "helmInRoundOne") === 1),
  "dream-chaser.dori-the-explorer": hand("A judgement no state holds: \"flip them all over\" counts every location of the scenario, which the facts do not keep, against the ones explored"),
  "dream-chaser.nightswimming": hand("A judgement no state holds: no step or fact says which side a location showed in each round"),
  "dream-chaser.im-on-a-boat-or-five": hand("A judgement no state holds: no fact says which player controlled the two Dol Amroth Warships and the two Corsair Skirmishers at one moment"),
  "dream-chaser.its-sabotage": run((one) => one.scenarioId === "the-city-of-corsairs" && isWin(one) && destroyedBy(one, NAMES.stormcaller, 2)),
  "dream-chaser.come-sail-away": hand("A judgement no state holds: no step or fact says the successes found in a Sailing test"),
  "dream-chaser.under-the-boardwalk": run((one) => inCampaign("dream-chaser", one) && (mark(one, "boardedMost") ?? 0) >= 6),
  "dream-chaser.stay-the-course": hand("A card or mode the app lacks: the heading icon the line names has no value in the card data, and no fact keeps the heading across three games"),
  "dream-chaser.pirates": run((one) => inCampaign("dream-chaser", one) && isWin(one) && mark(one, "corsairDeckAllInPlay") === 1),
  "dream-chaser.boaty-mcboatface": run((one) => DC_ONE_FOUR_EIGHT.has(one.scenarioId) && isWin(one) && mark(one, "shipsSeen") === 1 && mark(one, "shipDamageEnd") === 0),
  "dream-chaser.are-you-experienced": campaign(({ save }) => xpGained(save) >= xpNeeded(save)),
  "dream-chaser.movin-on-up": hand("A judgement no state holds: the log keeps the upgraded cards by level, not a count of upgrades for each copy a player holds"),
  "dream-chaser.bless-me": run((one) => inCampaign("dream-chaser", one) && mark(one, "cirdanBlessed") === 1),
  "dream-chaser.boat-trader": hand("A judgement no state holds: each player's ship-objective choice at every \"prepare their fleet\" is not kept across the games of a campaign"),
  "dream-chaser.same-old-song-and-dance": campaign(sameHeroesThroughout),
  "dream-chaser.nightmare-on-temple-street": run((one) => (one.play?.destroyedAt?.[NAMES.recurringNightmare]?.length ?? 0) >= 4),
  "dream-chaser.one-deck-to-rule-them-all": hand(NEEDS_DECK),
  "dream-chaser.seek-and-destroy-2-electric-boogaloo": campaign(({ runs }) => timesDestroyed(runs, NAMES.corsairWarship) >= 6),
  "dream-chaser.zombie-hunter": run((one) => inCampaign("dream-chaser", one) && isWin(one) && (mark(one, "campaignCardMost") ?? 0) >= 4),
  "dream-chaser.message-in-a-bottle": run((one) => inCampaign("dream-chaser", one) && mark(one, "sendForHelpRevealed") === 4),
  "dream-chaser.unleash-the-kraken": run((one) => (mark(one, "seaSerpentVictoryEnd") ?? 0) >= 1),
  "dream-chaser.dream-on": hand("A judgement no state holds: no fact keeps the uses of one ship within a round, across a Sailing test, a quest, a defence and an attack"),
  "dream-chaser.death-and-axes": hand("A judgement no state holds: no step names the card whose action destroyed an enemy"),
  "dream-chaser.booty-licious": run((one) => inCampaign("dream-chaser", one) && (mark(one, "sahirMost") ?? 0) >= 12),
  "dream-chaser.take-it-to-the-limit": hand("A card the app lacks: the Dream-chaser Hero Expansion is not a pack the card data names"),
  "dream-chaser.sweet-dreams-are-made-of-this": campaign(({ save }) => {
    const scenarios = scenariosOf(save.campaignId);
    return scenarios.length > 0 && scenarios.every((id) => save.log.completed.includes(id) && save.log.modes?.[id] === "expert");
  }),
};

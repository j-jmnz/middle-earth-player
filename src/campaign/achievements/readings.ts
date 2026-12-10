// Rules: emce.achievement-list, emce.achievements-campaign-only, dcce.achievement-list, dcce.achievements-campaign-only, rr.campaign-log (data/rules/entries.json). How the app reads each
// printed achievement (docs/plans/achievements-and-feats.md, The printed achievement lists). A line is one of three kinds:
// - `run`: a test of one finished game (its scenario, result, heroes, deck packs, play facts). The first run that passes earns it.
// - `campaign`: a test of one campaign save, its log and the runs written for it, so a second campaign earns what the first did not. The save's last run earns it.
// - `hand`: a line the app cannot decide, because no state or fact holds what it asks (a card in a zone at a moment, a count of one card's effect, a deck's cards). The player ticks it, as on paper;
//   `reason` says why, and `reading.test.ts` pins this list so it only shrinks.
// Each reading names its scenario by id, the printed name of the card it reads by the name the card data has, and the player counts the app has (one or two decks: a line with a number for each count of
// players uses the first two). Pure.
import type { CampaignSave } from "../feats/judge.ts";
import { heroesOf, isWin, type HeroReader } from "../feats/run-checks.ts";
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
export const NAMES = { framsShade: "Fram's Shade", dagnirsSpawn: "Dagnir's Spawn", stormcaller: "Stormcaller", corsairWarship: "Corsair Warship" } as const;

/** The nine treasures of the Ered Mithrin Campaign Expansion (card codes 12196 to 12204). */
export const TREASURE_CODES: readonly string[] = ["12196", "12197", "12198", "12199", "12200", "12201", "12202", "12203", "12204"];

/** The XP the campaign must gain for one and for two players; the app deals one or two decks. */
export const XP_NEEDED: readonly [number, number] = [50, 65];

const xpGained = (save: CampaignSave): number => Object.values(save.log.xpGained ?? {}).reduce((sum, xp) => sum + xp, 0);
const xpNeeded = (save: CampaignSave): number => ((save.log.heroesBySeat?.length ?? 1) >= 2 ? XP_NEEDED[1] : XP_NEEDED[0]);

const timesDestroyed = (runs: readonly RunRecord[], name: string): number => runs.reduce((sum, one) => sum + (one.play?.destroyedAt?.[name]?.length ?? 0), 0);
const destroyedBy = (one: RunRecord, name: string, round: number): boolean => (one.play?.destroyedAt?.[name] ?? []).some((at) => at <= round);

const sameSeats = (a: RunRecord, b: RunRecord): boolean => a.heroes.length === b.heroes.length && a.heroes.every((seat, index) => [...seat].sort().join(",") === [...(b.heroes[index] ?? [])].sort().join(","));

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

const NEEDS_CARD_ZONE = "Needs the cards in a zone at a moment of play, which the app's facts do not keep";
const NEEDS_EFFECT_COUNT = "Needs a count of one card's own effect, which the app's facts do not keep";
const NEEDS_DECK = "Needs the cards a deck holds beyond its packs, which the run does not keep";

/** The reading of every printed achievement, by id. */
export const READINGS: Readonly<Record<string, PrintedReading>> = {
  "ered-mithrin.see-no-evil": hand("Needs the Evil Creatures set, which the card data does not name as an encounter set"),
  "ered-mithrin.back-to-the-beginning": run((one) => one.scenarioId === "lost-in-mirkwood" && isWin(one) && onlyCore(one)),
  "ered-mithrin.slain-by-greed": hand("Needs a weapon attached to a card and the hero whose attack destroys the Firedrake, in order"),
  "ered-mithrin.there-is-no-escape": hand("Needs the damage the Cold-drake heals from stage 3 on"),
  "ered-mithrin.bad-bodyguard": hand("Needs the phase each of two named enemies was destroyed in, which the facts keep only by round"),
  "ered-mithrin.we-didnt-start-the-fire": hand("Needs the damage on one location at the end of the game"),
  "ered-mithrin.i-aint-afraid-of-no-ghost": run((one) => one.scenarioId === "the-ghost-of-framsburg" && isWin(one) && timesDestroyed([one], NAMES.framsShade) >= 3),
  "ered-mithrin.this-ones-for-lake-town": hand("Needs the attacker of the last damage to Dagnir and whether it is ranged"),
  "ered-mithrin.three-armies": run((one, hero) => one.scenarioId === "the-fate-of-wilderland" && isWin(one) && noSharedTraitEach(one, hero)),
  "ered-mithrin.check-every-corner": hand("Needs the size of the Caves deck at the end of the game"),
  "ered-mithrin.caught-a-stray": hand("Needs the enemies engaged in one phase, which the facts do not keep"),
  "ered-mithrin.the-biggest-loser": hand(NEEDS_EFFECT_COUNT),
  "ered-mithrin.are-we-blind": hand(NEEDS_EFFECT_COUNT),
  "ered-mithrin.whyd-it-have-to-be-bats": hand(NEEDS_EFFECT_COUNT),
  "ered-mithrin.loyal-to-the-end": campaign(sameHeroesThroughout),
  "ered-mithrin.the-gangs-all-here": hand(NEEDS_CARD_ZONE),
  "ered-mithrin.there-and-back-again": campaign((input) => playedAll(input, (one) => heroesOf(one, input.hero)?.some((info) => info.name === "Bilbo Baggins") ?? false)),
  "ered-mithrin.memory-hoarder": campaign(({ save }) => Object.values(save.log.encounterPool ?? {}).reduce((sum, copies) => sum + copies, 0) >= 15),
  "ered-mithrin.off-the-map": hand(NEEDS_CARD_ZONE),
  "ered-mithrin.not-so-hot-after-all": hand("Needs the cards attached to a hero when the hero fell, which the log does not keep"),
  "ered-mithrin.wrong-song": hand(NEEDS_CARD_ZONE),
  "ered-mithrin.originalist": hand("Needs the encounter sets the deck was built from"),
  "ered-mithrin.not-a-threat": hand("Needs the resources on one card and the moments the threat was raised to its effect"),
  "ered-mithrin.mini-boss": campaign(({ runs }) => timesDestroyed(runs, NAMES.dagnirsSpawn) >= 5),
  "ered-mithrin.expert-treasure-hunter": campaign(({ save }) => TREASURE_CODES.every((code) => save.log.treasures?.includes(code))),
  "ered-mithrin.from-another-cycle": hand(NEEDS_CARD_ZONE),
  "ered-mithrin.death-of-the-author": hand("Needs the attacker that destroyed a named ally"),
  "ered-mithrin.wannabe-hero": hand("Needs the treasures attached to one ally in play"),
  "ered-mithrin.job-security": hand(NEEDS_EFFECT_COUNT),
  "ered-mithrin.protectors-of-wilderland": hand("Needs the Ered Mithrin Hero Expansion, which is not a pack the card data names"),
  "dream-chaser.seasick": hand("Needs the characters committed to each Sailing test, which the facts do not keep"),
  "dream-chaser.double-dare": hand(NEEDS_CARD_ZONE),
  "dream-chaser.only-you-can-prevent-ship-fires": hand(NEEDS_CARD_ZONE),
  "dream-chaser.seek-and-destroy": run((one) => one.scenarioId === "flight-of-the-stormcaller" && destroyedBy(one, NAMES.stormcaller, 4)),
  "dream-chaser.pop-a-wheelie": hand("Needs the round a location became the active location"),
  "dream-chaser.dori-the-explorer": hand("Needs the count of every location of the scenario, and which of them were explored"),
  "dream-chaser.nightswimming": hand("Needs the side each location showed in each round"),
  "dream-chaser.im-on-a-boat-or-five": hand(NEEDS_CARD_ZONE),
  "dream-chaser.its-sabotage": run((one) => one.scenarioId === "the-city-of-corsairs" && isWin(one) && destroyedBy(one, NAMES.stormcaller, 2)),
  "dream-chaser.come-sail-away": hand("Needs the successes found in one Sailing test, which the facts do not keep"),
  "dream-chaser.under-the-boardwalk": hand("Needs the enemies that boarded each player in a round"),
  "dream-chaser.stay-the-course": hand("Needs the heading at every moment of three games"),
  "dream-chaser.pirates": hand(NEEDS_CARD_ZONE),
  "dream-chaser.boaty-mcboatface": hand(NEEDS_CARD_ZONE),
  "dream-chaser.are-you-experienced": campaign(({ save }) => xpGained(save) >= xpNeeded(save)),
  "dream-chaser.movin-on-up": hand("Needs a count of upgraded cards for every copy a player holds, which the log does not keep"),
  "dream-chaser.bless-me": hand(NEEDS_EFFECT_COUNT),
  "dream-chaser.boat-trader": hand("Needs each player's ship-objective choice in every game of the campaign"),
  "dream-chaser.same-old-song-and-dance": campaign(sameHeroesThroughout),
  "dream-chaser.nightmare-on-temple-street": hand(NEEDS_EFFECT_COUNT),
  "dream-chaser.one-deck-to-rule-them-all": hand(NEEDS_DECK),
  "dream-chaser.seek-and-destroy-2-electric-boogaloo": campaign(({ runs }) => timesDestroyed(runs, NAMES.corsairWarship) >= 6),
  "dream-chaser.zombie-hunter": hand(NEEDS_CARD_ZONE),
  "dream-chaser.message-in-a-bottle": hand(NEEDS_EFFECT_COUNT),
  "dream-chaser.unleash-the-kraken": hand(NEEDS_CARD_ZONE),
  "dream-chaser.dream-on": hand("Needs each use of one ship in a round, which the facts do not keep"),
  "dream-chaser.death-and-axes": hand(NEEDS_EFFECT_COUNT),
  "dream-chaser.booty-licious": hand(NEEDS_CARD_ZONE),
  "dream-chaser.take-it-to-the-limit": hand("Needs the Dream-chaser Hero Expansion, which is not a pack the card data names"),
  "dream-chaser.sweet-dreams-are-made-of-this": campaign(({ save }) => {
    const scenarios = scenariosOf(save.campaignId);
    return scenarios.length > 0 && scenarios.every((id) => save.log.completed.includes(id) && save.log.modes?.[id] === "expert");
  }),
};

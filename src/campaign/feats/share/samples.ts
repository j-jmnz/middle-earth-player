// Sample fields for the folder's tests and for a drawer's checks (leaf of src/campaign/feats/share).
import type { FamilyFeat, FamilyFields, GameFields, ShareCard } from "./card-fields.ts";
import type { ShareDay, ShareFields, ShareGame } from "./fields.ts";

/** 10 December 2026. */
export const EARNED_ON: ShareDay = { year: 2026, month: 12, day: 10 };

const hero = (name: string, fanMade = false) => ({ name, fanMade });

export const GAME: ShareGame = {
  scenario: { name: "Passage Through Mirkwood", fanMade: false },
  seats: [{ heroes: [hero("Aragorn"), hero("Legolas"), hero("Gimli")] }],
  mode: "True solo",
  difficulty: "Normal",
  rounds: 9,
};

/** The Three Hunters, Silver; `FEAT_NO_GAME` is Spider Slayer with no game. */
export const FEAT: ShareFields = {
  kind: "feat",
  label: "Silver",
  campaign: null,
  badge: "the-three-hunters",
  name: "The Three Hunters",
  condition: "Win with Aragorn, Legolas and Gimli among your heroes.",
  earnedOn: EARNED_ON,
  game: GAME,
};

export const FEAT_NO_GAME: ShareFields = { ...FEAT, label: "Slayer", badge: "spider-slayer", name: "Spider Slayer", condition: "Destroy 50 Spider enemies.", game: null };

export const PRINTED: ShareFields = {
  kind: "printed",
  label: "Hero achievements",
  campaign: "The Hobbit",
  badge: "seal-hobbit",
  name: "Dragon's Bane",
  condition: "Defeat Smaug with no hero destroyed.",
  earnedOn: EARNED_ON,
  game: null,
};

export const LONG_NAME: ShareFields = {
  ...FEAT,
  name: "The Unbroken Fellowship Who Walked Beneath the Mountain and Returned Unharmed to the Shire",
};

export const LONG_CONDITION: ShareFields = {
  ...FEAT,
  condition:
    "Win a scenario with a fellowship of heroes that includes Aragorn, Legolas and Gimli, never lose a hero, keep your threat below thirty at the end of every round, and explore every location in the staging area before the final quest stage begins.",
};

/** Two seats of three heroes with long names, a fan-made hero and a fan-made scenario. */
export const TWO_SEATS: ShareFields = {
  ...FEAT,
  game: {
    scenario: { name: "The Long Dark Road Through the Mountains of Shadow and Beyond", fanMade: true },
    seats: [
      { heroes: [hero("Beregond of the Citadel Guard"), hero("Glorfindel of Rivendell"), hero("Elfhelm of Rohan", true)] },
      { heroes: [hero("Dúnhere of the Westfold Marches"), hero("Théodred son of Théoden"), hero("Prince Imrahil of Dol Amroth")] },
    ],
    mode: "Two-handed",
    difficulty: "Nightmare",
    rounds: 12,
  },
};

export const ALL_SAMPLES: Record<string, ShareFields> = {
  feat: FEAT,
  featNoGame: FEAT_NO_GAME,
  printed: PRINTED,
  longName: LONG_NAME,
  longCondition: LONG_CONDITION,
  twoSeats: TWO_SEATS,
};

// Real feats with their own pictures (assets/images/feats), so a drawn sample shows what a card shows.
const SAMPLE_FEATS = [
  { badge: "the-road-goes-ever-on", name: "The Road Goes Ever On" },
  { badge: "a-light-in-dark-places", name: "A Light in Dark Places" },
  { badge: "gathering-of-the-company", name: "Gathering of the Company" },
  { badge: "lone-wanderer", name: "Lone Wanderer" },
  { badge: "onward", name: "Onward" },
  { badge: "stand-together", name: "Stand Together" },
  { badge: "swift-arrows", name: "Swift Arrows" },
  { badge: "shield-wall", name: "Shield-wall" },
  { badge: "not-all-who-wander", name: "Not All Who Wander" },
  { badge: "the-blade-reforged", name: "The Blade Reforged" },
  { badge: "the-free-peoples", name: "The Unbroken Fellowship Who Walked Beneath the Mountain" },
  { badge: "a-victory-in-every-land", name: "A Victory in Every Land" },
  { badge: "spider-slayer", name: "Bane of the Spiders" },
  { badge: "stout-hearts", name: "Stout Hearts" },
  { badge: "none-shall-fall", name: "None Shall Fall" },
  { badge: "many-paths", name: "Many Paths" },
  { badge: "not-one-lost", name: "Not One Lost" },
  { badge: "back-again", name: "Back Again" },
];

const feats = (count: number) => SAMPLE_FEATS.slice(0, count);

/** A win with three feats earned. */
export const GAME_WON: GameFields = { kind: "game", outcome: "won", game: GAME, score: 164, feats: feats(3), endedOn: EARNED_ON };

/** A loss: no score and no feats. */
export const GAME_LOST: GameFields = { kind: "game", outcome: "lost", game: { ...GAME, rounds: 6 }, score: null, feats: [], endedOn: EARNED_ON };

/** Two seats of three heroes, a fan-made scenario and hero, and twelve feats, some with long names. */
export const GAME_MANY: GameFields = { kind: "game", outcome: "won", game: TWO_SEATS.game as ShareGame, score: 98, feats: feats(12), endedOn: EARNED_ON };

/** A long scenario name and a scenario that ends when its last player falls. */
export const GAME_ENDED: GameFields = {
  ...GAME_WON,
  outcome: "ended",
  game: { ...GAME, scenario: { name: "The Long Dark Road Through the Mountains of Shadow and Beyond", fanMade: true }, mode: "Two-handed", seats: [{ heroes: [hero("Aragorn")] }, { heroes: [hero("Legolas")] }] },
  feats: feats(5),
};

const family = (count: number, earned: number[], label = "Silver", subtitle = "Many paths"): FamilyFields => ({
  kind: "family",
  label,
  subtitle,
  feats: feats(count).map((f, i): FamilyFeat => ({ ...f, earned: earned.includes(i) })),
  madeOn: EARNED_ON,
});

/** The largest family (18 feats, 7 earned), a family of 11 with none earned, one of 1 earned, and one with every feat earned. */
export const FAMILY_LARGE: FamilyFields = family(18, [0, 1, 4, 6, 9, 12, 17]);
export const FAMILY_EMPTY: FamilyFields = family(11, [], "Stone", "The road begins");
export const FAMILY_ONE: FamilyFields = family(1, [0], "Mithril", "Beyond all price");
export const FAMILY_FULL: FamilyFields = family(9, [0, 1, 2, 3, 4, 5, 6, 7, 8], "Gold", "Songs of renown");

export const CARD_SAMPLES: Record<string, ShareCard> = {
  ...ALL_SAMPLES,
  gameWon: GAME_WON,
  gameLost: GAME_LOST,
  gameMany: GAME_MANY,
  gameEnded: GAME_ENDED,
  familyLarge: FAMILY_LARGE,
  familyEmpty: FAMILY_EMPTY,
  familyOne: FAMILY_ONE,
  familyFull: FAMILY_FULL,
};

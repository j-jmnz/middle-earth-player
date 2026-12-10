// Sample fields for the folder's tests and for a drawer's checks (leaf of src/campaign/feats/share).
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

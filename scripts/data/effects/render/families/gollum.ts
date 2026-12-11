// The gollum family's pieces (src/catalog/families/gollum.ts): templates for the verbs of the one Gollum / Sméagol card of The Passage of the Marshes and the hero / enemy card Sméagol / Gollum of
// A Shadow in the East, and the samples read-fields.test.ts checks them with.
import { str, type Obj } from "../kit.ts";

type Made = { text: string; read: readonly string[] };

const FLIP_GOLLUM = {
  smeagol: "flip Gollum to Sméagol: discard his damage; he enters play exhausted, controlled by the first player (not the discard pile or the victory display)",
  gollum: "flip Sméagol to Gollum: discard his damage; he enters play ready, engaged with the first player (nothing if Sméagol is not in play)",
} as const;

export const GOLLUM_TEMPLATES: Readonly<Record<string, (i: Obj) => Made>> = {
  FlipGollum: (i) => ({ text: i.to === "smeagol" ? FLIP_GOLLUM.smeagol : FLIP_GOLLUM.gollum, read: ["to"] }),
  FollowFirstPlayer: () => ({ text: "this enemy moves to the first player's play area and engages them (nothing if it is not engaged, or already engaged with them)", read: [] }),
  GollumAttacks: () => ({ text: "Gollum, if he is in play, makes an immediate attack against the player he is engaged with", read: [] }),
  FlipHeroToEnemy: (i) => ({ text: `the hero in play with code ${str(i.hero)} flips to its enemy side, code ${str(i.code)}: its tokens are discarded, it leaves its owner's heroes and enters play ready, engaged with its owner; while it is in play its owner is not eliminated for want of heroes, and an undefended attack on an owner with no hero deals no damage (nothing if that hero is not in play)`, read: ["hero", "code"] }),
  FlipEnemyToHero: (i) => ({ text: `this enemy flips back to its hero side, code ${str(i.code)}: it returns to its owner's heroes, at its old place, exhausted and with no tokens`, read: ["code"] }),
};

export const GOLLUM_SAMPLES: Readonly<Record<string, readonly Obj[]>> = {
  FlipGollum: [{ verb: "FlipGollum", to: "smeagol" }, { verb: "FlipGollum", to: "gollum" }],
  FollowFirstPlayer: [{ verb: "FollowFirstPlayer" }],
  GollumAttacks: [{ verb: "GollumAttacks" }],
  FlipHeroToEnemy: [{ verb: "FlipHeroToEnemy", hero: "21072", code: "21073" }],
  FlipEnemyToHero: [{ verb: "FlipEnemyToHero", code: "21072" }],
};

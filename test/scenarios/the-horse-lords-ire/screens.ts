import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment the-horse-lords-ire --landscape`; test/harness/screens.ts): one for each new widget of The Horse Lord's Ire's table, a layout (the same JSON `pnpm game scene` takes) and a note that says
// which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds.
const STEEDS = "300071";
const FLINTHOOF = "300072";
const BRIGHTMANE = "300073";
const FELAROF = "300074";
const POMMEL = "300079";
const STAGE_1 = "300091";
const STAGE_2 = "300092";
const STAGE_3 = "300093";

export const screens: ScreenMoment[] = [
  {
    name: "mounts-one-of-two",
    layout: { stage: STAGE_1, phase: "Quest", staging: [STEEDS, BRIGHTMANE], claimed: [{ code: FLINTHOOF, by: "dh1" }] },
    note: '300071:A:1, 300091:B:1: stage 1B with Flinthoof held by a hero and Brightmane unclaimed in the staging area. The "Mounts" dial reads "1/2" (the Mounts the players control against the 2 the stage needs) and its goal ring fills; its panel lists who holds each Mount, the one that waits to be claimed and what Stolen Steeds does at the end of the round.',
  },
  {
    name: "mounts-uncontrolled-warning",
    layout: {
      stage: STAGE_2,
      phase: "Encounter",
      staging: [STEEDS, FELAROF, BRIGHTMANE],
      claimed: [{ code: FLINTHOOF, by: "dh1" }],
      attached: [{ code: POMMEL, to: BRIGHTMANE, encounter: true, guard: true }],
    },
    note: '300071:A:2, 300079:A:1, 300092:B:2: stage 2B with Brightmane guarded by Pommel-pouncer and Felaróf unclaimed. The "Mounts" dial reads "1/3" and warms to near; its panel opens on the warning (2 Mounts no player controls: each player\'s threat rises by 2 at the end of the round) and lists each Mount.',
  },
  {
    name: "mounts-two-handed",
    layout: {
      seats: 2,
      stage: STAGE_2,
      phase: "Quest",
      staging: [STEEDS, "300080"],
      claimed: [
        { code: FLINTHOOF, by: "dh1" },
        { code: BRIGHTMANE, by: "dh3" },
        { code: FELAROF, by: "dh1" },
      ],
    },
    note: '300071:A:1, 300080:A:1, 300092:B:2: two-handed with 3 Mounts held, 2 by Player 1 and 1 by Player 2. The "Mounts" dial reads "3/3"; the panel names the hero and the player of each Mount. Spoiled Pasture in the staging area shows its current Threat, 2 plus 2 for each Mount the players control (8).',
  },
  {
    name: "mounts-on-enemy-stage-3",
    layout: { stage: STAGE_3, phase: "Encounter", staging: [STEEDS, FELAROF, "300041"], attached: [{ code: "300041", to: FELAROF, encounter: true, guard: true }] },
    note: "300093:B:3: stage 3B with an enemy guarding Felaróf: the Mounts dial is critical, a Mount held by an enemy loses the game (the engine ends it at once; the moment shows the dial just before).",
  },
  {
    name: "orc-battalion-attackers",
    layout: { stage: STAGE_2, phase: "Combat", staging: [STEEDS], engaged: ["300041"] },
    note: '300041:A:1: Orc Battalion engaged with the first player wears the pill "Atk 0/3": it takes no combat damage while fewer than 3 characters attack it. Its preview says an attack by fewer deals it no damage.',
  },
  {
    name: "travel-forced-non-vast",
    layout: { stage: STAGE_2, phase: "Travel", staging: [STEEDS, "300081", "300022", "300023"] },
    note: "300081:A:1: the Travel choice with Horse Thieves' Hovel in play offers only the non-vast location. Its note says a vast location cannot be chosen, the vast locations are listed as unavailable with that reason, and the warning says no vast active location at the end of the travel phase takes the Forced effects of Endless Grasslands and Windworn Villages.",
  },
  {
    name: "travel-no-vast-warning",
    layout: { stage: STAGE_1, phase: "Travel", staging: [STEEDS, "300021", "300022"] },
    note: "300021:A:2, 300022:A:2: the Travel choice with Wild Country and Endless Grasslands in play: travelling to either vast location is free of the warning; Do not travel leaves no vast active location at the end of the travel phase, and the button carries the warning and a second tap.",
  },
  {
    name: "travel-four-rohan-locations",
    layout: { stage: STAGE_1, phase: "Travel", staging: [STEEDS, "300021", "300022", "300023", "300024"] },
    note: '300021:A:2 to 300024:A:2: all four Rohan locations in the staging area. The readout says "If no vast location is active" with nothing picked while Do not travel is offered; the second tap of Do not travel names each card and what it does to each player, and it fits the dock.',
  },
];

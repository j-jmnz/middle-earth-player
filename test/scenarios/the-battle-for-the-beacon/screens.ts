import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment the-battle-for-the-beacon --landscape`; test/harness/screens.ts): one for each new widget of The Battle for the Beacon's table, a layout (the same JSON `pnpm game scene` takes) and a note that says
// which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds.
const BEACON = "300059";
const QUEST = "300070";
const STAGE_1 = "300088";
const STAGE_2 = "300089";
const STAGE_3 = "300090";

export const screens: ScreenMoment[] = [
  {
    name: "beacon-reclaim",
    layout: { stage: STAGE_1, phase: "Quest", staging: [{ code: BEACON, damage: 2 }, { code: QUEST, progress: 2 }, "300034"] },
    note: '300059:A:2, 300070:A:1, 300070:A:2: stage 1B with Reclaim the Beacon showing. The "Beacon" dial reads "2/5" (damage of hit points: 2 and 3 for each player) and warms; the "Control" dial says "Foes" (the Dunlendings control the beacon) with "2/3" progress against X (2 and 1 for each player) as a goal that fills. A tap on either opens its panel: damage, hit points left, damage due this round and what the control means.',
  },
  {
    name: "beacon-defend-two-handed",
    layout: {
      seats: 2,
      stage: STAGE_1,
      phase: "Quest",
      staging: [
        { code: BEACON, damage: 3 },
        { code: QUEST, progress: 3, upgraded: true },
      ],
    },
    note: '300070:B:1, 300070:B:2: two-handed with Defend the Beacon showing. The Beacon reads 3 of 8, the "Control" dial says "Ours" with "3/4" progress against X and no goal ring. Its panel says the players control the beacon.',
  },
  { name: "beacon-lost-next", layout: { stage: STAGE_1, phase: "Combat", staging: [{ code: BEACON, damage: 3 }, { code: QUEST }, "300034", "300036"] }, note: "300059:A:1: two enemies in the staging area will deal 2 damage at the end of the combat phase, which reaches the Beacon's last 2 hit points: the Beacon dial is critical and names the damage due." },
  {
    name: "beacon-time-2b",
    layout: {
      stage: STAGE_2,
      phase: "Encounter",
      timeCounters: 2,
      staging: [
        { code: BEACON, damage: 1 },
        { code: QUEST, progress: 3, upgraded: true },
      ],
    },
    note: '300089:B:1, 300089:B:2: stage 2B with 2 of its Time 3 counters left. The "Time" dial counts them and its panel says the Beacon takes 1 damage at the end of each round and the players advance with none left.',
  },
  { name: "beacon-lose-control-2b", layout: { stage: STAGE_2, phase: "Encounter", timeCounters: 3, staging: [{ code: BEACON }, { code: QUEST, progress: 1 }] }, note: '300089:B:4: stage 2B with Reclaim the Beacon showing: the "Control" dial is critical, the players lose at once.' },
  { name: "beacon-last-push", layout: { stage: STAGE_3, phase: "Combat", staging: [{ code: BEACON, damage: 2 }, { code: QUEST }], engaged: ["300034"] }, note: '300090:B:1, 300090:B:4: stage 3B with the Dunlendings in control: the "Control" dial warns the players lose at the end of the round.' },
  {
    name: "surprise-attack-marked",
    layout: {
      stage: STAGE_1,
      phase: "Combat",
      staging: [{ code: BEACON }, { code: QUEST }],
      engaged: ["300034"],
      modified: [
        {
          code: "300034",
          from: "300034",
          stats: [
            ["returnsAfterAttack", 1],
            ["cannotTakeDamage", 1],
          ],
        },
      ],
    },
    note: '300037:A:2: the enemy Surprise Attack marked wears the pill "No dmg": it takes no damage this round and its preview says it returns to the staging area after its attack. (The mark "Next" sits on the first player\'s seat dial, with its note, until the next enemy is engaged.)',
  },
];

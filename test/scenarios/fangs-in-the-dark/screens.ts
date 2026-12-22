import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment fangs-in-the-dark --landscape`; test/harness/screens.ts): one for each new widget of Fangs in the Dark's table, a layout (the same JSON `pnpm game scene` takes) and a note that says
// which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds. Stalking Wolf is 309062.
const SOLO = { play: ["309053", "309056"] };
const ITEMS = [{ code: "309057", to: "309052" }, { code: "309058", to: "309052" }];

export const screens: ScreenMoment[] = [
  {
    name: "bree-solo",
    layout: { stage: "309071", bree: SOLO, attached: ITEMS, staging: [{ code: "309059", resources: 3 }, "309062"], engaged: [{ code: "309062", seat: 1 }], phase: "Planning" },
    note: "309051:A:1, 309052:A:3, 309059:A:1: solo, the Bree-landers are a second seat: its dial reads Bree with the first player's threat, its note says losing Wolfsbane Jack loses the game, the Trail dial counts the time counters and the Bree-landers deck stands as a pile with its count.",
  },
  {
    name: "bree-two-handed",
    layout: { stage: "309071", seats: 2, bree: SOLO, attached: ITEMS, staging: [{ code: "309059", resources: 2 }], engaged: [{ code: "309062", seat: 2 }], phase: "Planning" },
    note: "309051:A:1: two-handed, the dials read P1, P2 and Bree; a tap on Bree shows Jack, the allies, the attached Items, its engaged enemy and its deck.",
  },
  {
    name: "bree-decides",
    layout: { stage: "309071", bree: { ...SOLO, asked: true, resources: 3 }, attached: ITEMS, staging: [{ code: "309059", resources: 3 }], phase: "Planning" },
    note: "309051:A:1: the first player decides for the Bree-landers: the dock's title says for whom, and the table draws their area.",
  },
  {
    name: "trail-last-counter",
    layout: { stage: "309073", bree: { play: ["309053"] }, staging: [{ code: "309059", resources: 1 }, "309061"], active: "309060", phase: "Quest" },
    note: "309059:A:2: the Trail dial warns at the last time counter, the one whose removal loses the game.",
  },
  {
    name: "orc-eyes",
    layout: { stage: "309072", bree: SOLO, staging: [{ code: "309059", resources: 2 }, { code: "309060", upgraded: true }], phase: "Planning" },
    note: "309060:A:2: Girdley Island turned over stands in the staging area as Orc-eyes, with the back's name, stats and picture.",
  },
];

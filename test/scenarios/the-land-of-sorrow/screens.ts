import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment the-land-of-sorrow --landscape`; test/harness/screens.ts): one for each new widget of The Land of Sorrow's table (docs/scenarios/vengeance-of-mordor/the-land-of-sorrow.md, Table), a layout
// (the same JSON `pnpm game scene` takes) and a note that says which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds. The dials and the Camp pill are src/play/readouts/mordor/sorrow.ts and camp.ts.
// A Camp as the Setup leaves it (the kit lays the guard in the staging area): attached to its Captive as the guard, with its Warden faceup under it.
const CAMP = (camp: string, captive: string, warden: string) => ({ staging: [captive], attached: [{ code: camp, to: captive, guard: true as const }], under: [{ code: warden, to: camp, up: true as const }], modified: [{ code: captive, from: camp, stats: [["campCaptive", 1]] as const }] });

export const screens: ScreenMoment[] = [
  {
    name: "camps-and-captives",
    note: "22135:B:2, 22135:B:3, 22121:A:1: two-handed on stage 1B with the three Camps staged, each with its Captive attached and its Warden faceup under it. The \"Captives\" dial counts 0 of 3 (a goal dial) and its note says which Camp guards whom; the \"Raise\" dial says 3 (1 for each Camp); each Camp wears the pill \"Warden: ... / Guards: ...\".",
    layout: { stage: "22135", side: "B", phase: "Quest", seats: 2, threat: [30, 30], staging: ["22124", "22125", "22126"], attached: [{ code: "22121", to: "22124", guard: true }, { code: "22122", to: "22125", guard: true }, { code: "22123", to: "22126", guard: true }], under: [{ code: "22118", to: "22121", up: true }, { code: "22119", to: "22122", up: true }, { code: "22120", to: "22123", up: true }], modified: [{ code: "22124", from: "22121", stats: [["campCaptive", 1]] }, { code: "22125", from: "22122", stats: [["campCaptive", 1]] }, { code: "22126", from: "22123", stats: [["campCaptive", 1]] }] },
  },
  {
    name: "captives-freed",
    note: "22135:B:3: solo on stage 1B, Edrahil and Arador are freed (controlled by you) and The Storehouse still guards Farin. The \"Captives\" dial counts 2 of 3; the \"Raise\" dial says 1 and warns critical: Your threat is 49, so the end of the round takes it to 50 and eliminates you.",
    layout: { stage: "22135", side: "B", phase: "Quest", seats: 1, threat: [49, 30], play: ["22124", "22125"], ...CAMP("22123", "22126", "22120") },
  },
  {
    name: "wardens-in-play",
    note: "22136:B:1, 22136:B:3: two-handed on stage 2B, Ulwarth is engaged with Player 1 and Lorgan is in the staging area. The \"Wardens\" dial counts 2 and warns near (the stage cannot be defeated); its note gives the quest points (+10 for each player).",
    layout: { stage: "22136", side: "B", phase: "Quest", seats: 2, staging: ["22119"], engaged: ["22118"] },
  },
];

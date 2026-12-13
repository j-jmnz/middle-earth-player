import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment the-nine-are-abroad --landscape`; test/harness/screens.ts): one for each new widget of The Nine are Abroad's table, a layout (the same JSON `pnpm game scene` takes) and a note that says
// which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds. The Map dial's panel is opened with `--tap nine-map`.
const ERIADOR = "501005";
const MIRKWOOD = "501006";

export const screens: ScreenMoment[] = [
  { name: "map-dial", layout: { stage: "501011", regions: { current: ERIADOR, tokens: { [MIRKWOOD]: 2 }, at: { "501027": MIRKWOOD } }, staging: ["501027"] }, note: "501011:A:1, 501011:B:1: the top bar's \"Map\" dial counts the most tokens on a region (2 on Mirkwood) against the 3 that bring a Nazgûl and warns near. A tap opens the Middle-earth Map: ten regions in 3 columns by 4 rows, the group's mark on Eriador, the tokens and the card on Mirkwood." },
  { name: "map-travel", layout: { stage: "501011", phase: "Travel", regions: { current: ERIADOR, tokens: { [ERIADOR]: 1 }, between: { "501016": [ERIADOR, MIRKWOOD] } }, staging: ["501016"] }, note: "501011:A:1: in the Travel phase the regions the group may move to (north, east, south, west of Eriador) wear the dashed \"Move\" mark; Nameless Fear is listed between Eriador and Mirkwood." },
  { name: "witch-king-found", layout: { stage: "501012", phase: "Combat", regions: { current: ERIADOR, at: { "501018": ERIADOR }, nazgul: ["501018"] }, staging: ["501018"], attached: [{ code: "501013", to: "501018", encounter: true }, { code: "501014", to: "dh1", encounter: true, side: "B" }] }, note: "501012:A:1, 501013:A:1, 501014:B:1: stage 2, the Found side of Shadows of Terror on a hero and Chief of the Nine on The First Rider (the Witch-king, 15 hit points, +5 Threat, +2 Attack) on the group's region, Eriador; the Map dial stays (it reads 0 and shows no limit now that the tokens are removed) and the map panel lists the card on Eriador; the Nazgûl is shown as engaged with the player." },
];

// Rules: rr.forced, rr.response, rr.explored, rr.reveal, rr.travel, alep.middle-earth-map, alep.exploring-middle-earth, alep.faq-the-nine-are-abroad-revealing (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-nine-are-abroad.md (Readings).
import { expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { announce, answer, cancel, reveal, resolve } from "../../../../test/harness/card-spec.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, type Layout } from "../../../../test/harness/scene-kit.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { flagged } from "../../../rules/core/state.ts";

// The lines of The Nine are Abroad that the card-spec rows (spec.test.ts) cannot show: where a card lies on the map, the moves of the group, and the lines whose records change nothing with one group. Each test runs on every
// record and again without the records of its line (lineSpec); the engine checks of the family (who acts, which player an effect names) are in engine.test.ts.
const ARNOR = "501002";
const RHOVANION = "501003";
const HARLINDON = "501004";
const ERIADOR = "501005";
const MIRKWOOD = "501006";
const ENEDWAITH = "501007";
const ROHAN = "501008";
const OUTLANDS = "501009";
const GONDOR = "501010";
const DECK = ["f0", "f0", "f0", "f0"];
const layoutOf = (more: Layout, regions: NonNullable<Layout["regions"]> = { current: ERIADOR }): Layout => ({ stage: "501011", regions, ...more });
type Done = ReturnType<typeof playedLayout>;
const played = (effects: readonly Effect[], layout: Layout, regions: NonNullable<Layout["regions"]> | undefined, ...acts: Parameters<typeof playedLayout>[2][]): Done => playedLayout("the-nine-are-abroad", layoutOf(layout, regions), acts.flat() as never, effects, true);
const regionOf = (state: ScenarioState, code: string): string | undefined => state.regions?.at[idOf(state, code)];
const onRegion = (state: ScenarioState, code: string, region: string): void => expect(regionOf(state, code)).toBe(idOf(state, region));

// "While not engaged, place this card on X": the enemy lies on its region as its reveal starts (alep.faq-the-nine-are-abroad-revealing).
const placedBody = (code: string, region: string) => (effects: readonly Effect[]): void => {
  const current = code === "501028" ? MIRKWOOD : ERIADOR;
  onRegion(played(effects, { deck: DECK }, { current }, reveal(code)).run.state, code, region);
};
lineSpec("501027:A:1", "While not engaged it is placed on its region as it is revealed", placedBody("501027", ERIADOR));
lineSpec("501028:A:1", "While not engaged it is placed on its region as it is revealed", placedBody("501028", MIRKWOOD));
lineSpec("501029:A:1", "While not engaged it is placed on its region as it is revealed", placedBody("501029", RHOVANION));
lineSpec("501030:A:1", "While not engaged it is placed on its region as it is revealed", placedBody("501030", ERIADOR));
lineSpec("501031:A:1", "While not engaged it is placed on its region as it is revealed", placedBody("501031", ARNOR));
lineSpec("501032:A:1", "While not engaged it is placed on its region as it is revealed", placedBody("501032", ENEDWAITH));
lineSpec("501033:A:1", "While not engaged it is placed on its region as it is revealed", placedBody("501033", GONDOR));
lineSpec("501034:A:1", "While not engaged it is placed on its region as it is revealed", placedBody("501034", OUTLANDS));

// "Forced: After this card enters play, place it on X" of the five unique locations: it lies on its region when it joins the staging area.
const enteredBody = (code: string, region: string) => (effects: readonly Effect[]): void => {
  onRegion(played(effects, { staging: [code], heroResources: 1 }, undefined, announce("addedToStaging", code), answer("exhaust"), answer("exhaust")).run.state, code, region);
};
lineSpec("501035:A:1", "Forced: after it enters play it is placed on its region", enteredBody("501035", MIRKWOOD));
lineSpec("501036:A:1", "Forced: after it enters play it is placed on its region", enteredBody("501036", "501001"));
lineSpec("501037:A:1", "Forced: after it enters play it is placed on its region", enteredBody("501037", RHOVANION));
lineSpec("501038:A:1", "Forced: after it enters play it is placed on its region", enteredBody("501038", OUTLANDS));
lineSpec("501039:A:1", "Forced: after it enters play it is placed on its region", enteredBody("501039", ROHAN));

// "Place it on a River, Coastland or Road region without a copy of it": the first player chooses among the regions that qualify; a region with a copy of it is not offered.
const kindBody = (code: string, regions: readonly string[]) => (effects: readonly Effect[]): void => {
  const chosen = played(effects, { staging: [code] }, undefined, announce("addedToStaging", code), answer(regions[1]!)).run.state;
  onRegion(chosen, code, regions[1]!);
};
lineSpec("501040:A:1", "Forced: after it enters play it is placed on a region of its kind, the first player choosing", kindBody("501040", [RHOVANION, MIRKWOOD, ROHAN]));
lineSpec("501041:A:1", "Forced: after it enters play it is placed on a region of its kind, the first player choosing", kindBody("501041", ["501001", HARLINDON, OUTLANDS, GONDOR]));
lineSpec("501042:A:1", "Forced: after it enters play it is placed on a region of its kind, the first player choosing", kindBody("501042", [ARNOR, ERIADOR, ENEDWAITH]));

// The cards that lie off the grid or on a border.
const betweenBody = (code: string, between: readonly string[]) => (effects: readonly Effect[]): void => {
  const state = played(effects, { deck: DECK }, undefined, reveal(code)).run.state;
  expect(state.regions?.between[idOf(state, code)]).toEqual(between.map((region) => idOf(state, region)));
  expect(state.cards[idOf(state, code)]?.zone).toBe("staging");
};
lineSpec("501016:A:2", "When Revealed: it is placed between the two regions and stays in the staging area", betweenBody("501016", [ERIADOR, MIRKWOOD]));
lineSpec("501017:A:2", "When Revealed: it is placed between the two regions and stays in the staging area", betweenBody("501017", [ENEDWAITH, ROHAN]));
const besideBody = (code: string, side: string, region: string) => (effects: readonly Effect[]): void => {
  const state = played(effects, { deck: DECK }, undefined, reveal(code)).run.state;
  expect(state.regions?.beside[idOf(state, code)]).toEqual({ region: idOf(state, region), side });
};
lineSpec("501050:A:3", "When Revealed: it is placed beside its region, off the map", besideBody("501050", "west", HARLINDON));
lineSpec("501051:A:4", "When Revealed: it is placed beside its region, off the map", besideBody("501051", "east", GONDOR));
lineSpec("501052:A:3", "When Revealed: it is placed beside its region, off the map", besideBody("501052", "east", ROHAN));

lineSpec("501037:A:2", "Forced: after it is explored the group moves to the region it chooses", (effects) => {
  const state = played(effects, { staging: ["501037"], deck: DECK }, undefined, announce("leftPlay", "501037", { explored: true }), answer(HARLINDON)).run.state;
  expect(state.regions?.current).toBe(idOf(state, HARLINDON));
});

lineSpec("501011:B:1", "Forced: the third token on a region goes with the other two, and the Nazgûl enemy found in the deck is placed there without its When Revealed effect", (effects) => {
  // The Ninth Rider's Rumor places the third token (its shadow effect discards the top card first).
  const state = played(effects, { deck: ["f0", "501027", "501018"] }, { current: ERIADOR, tokens: { [ERIADOR]: 2 } }, resolve("501026", "triggered")).run.state;
  expect(state.cards[idOf(state, ERIADOR)]?.resources).toBe(0);
  expect(state.cards[idOf(state, "501018")]?.zone).toBe("staging");
  onRegion(state, "501018", ERIADOR);
  // The Rider whose Rumor ran lies in the staging area in this layout, so it is noted too: the placed one entered play last.
  expect(state.regions?.nazgul.at(-1)).toBe(idOf(state, "501018"));
});

it("501012:B:1 with one group the damage on a Nazgûl enemy is its own, so its remaining hit points need no sum over other groups", () => {
  const effects = EFFECTS;
  const state = played(effects, { stage: "501012", staging: [{ code: "501018", damage: 3 }] }, undefined).run.state;
  expect(state.cards[idOf(state, "501018")]?.damage).toBe(3);
});

// A Rider whose When Revealed is canceled (a cancel of an immune card's ability is legal, rr.immune, faq.cancel-encounter-effect) stays in the staging area: it lies on the current region (`recommended`), counts as the Nazgûl enemy that entered play last, and the group can attack it once stage 2A makes it the Witch-king.
lineSpec("501018:A:1", "a canceled When Revealed leaves the Rider on the current region: stage 2A attaches Chief of the Nine to it and the group can attack it", (effects) => {
  const canceler: Effect = { id: "attachment:response:1", cardCode: "attachment", lines: ["attachment:A:1"], timing: "response", trigger: "encounterRevealed", instructions: [{ verb: "CancelEffect" }] };
  const layout = { play: ["501014", "attachment"], setAside: ["501013"], deck: ["f0", "f0", "f0"] };
  const state = played([...effects, canceler], layout, undefined, reveal("501018"), cancel, announce("endOfPhase", undefined, { seat: null, phase: "Quest" })).run.state;
  const rider = idOf(state, "501018");
  // The same Rider revealed with no cancel gains surge and is discarded.
  const plain = played(effects, layout, undefined, reveal("501018")).run.state;
  expect(plain.cards[idOf(plain, "501018")]?.zone).toBe("encounterDiscard");
  expect(state.cards[rider]?.zone).toBe("staging");
  onRegion(state, "501018", ERIADOR);
  expect(state.regions?.nazgul.at(-1)).toBe(rider);
  expect(state.cards[idOf(state, "501012")]?.zone).toBe("questStage");
  expect(state.cards[idOf(state, "501013")]?.host).toBe(rider);
  expect(flagged(state, rider, "engagedWithAll")).toBe(true);
  expect(flagged(state, rider, "attackableByAny")).toBe(true);
});

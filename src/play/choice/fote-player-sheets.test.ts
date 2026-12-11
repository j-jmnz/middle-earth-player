// Rules: rr.the-word-choose, rr.then, rr.play-and-put-into-play (data/rules/entries.json). What the tray says when a player card of Fire on the Eastemnet (302038 to 302051; fan-made) asks: each sentence names what the printed line names
// (the Eagle ally Faunith plays, the staging area, the ally exhausted, the location's Forest trait, the ally Breath of Arda puts into play). The sheets are the ones the table draws, read from the player-card table kit.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { legalIntents } from "../../rules/engine/reduce.ts";
import { updateCard, type ScenarioState } from "../../rules/core/state.ts";
import { begin, idsOf, type Run } from "../../../test/harness/scene.ts";
import { play, sendUnledgered } from "../../../test/harness/player-table.ts";
import { BIGEAGLE, BOX, BREATH, CHIEFTAIN, EAGLE, EAGLEHERO, FAUNITH, LURKER, NOBLE, PAL, PLACE, ROAD, SAGE, table, used } from "../../../test/player-cards/fote-kit.ts";

import { sheetFor } from "./sheets.ts";

type Tab = ReturnType<typeof table>;
const sheetOf = (run: Run, tab: Tab) => {
  const names = { card: (id: string) => tab.ctx.cards.get(run.state.cards[id]?.code ?? "")?.name ?? id, line: () => null };
  return sheetFor(run.state, tab.ctx, legalIntents(run.state, tab.ctx), names as never);
};
const answered = (run: Run, tab: Tab, optionId: string): Run => sendUnledgered(run, { type: "Choose", optionId }, tab.ctx);

describe("Faunith (302039:A:2)", () => {
  const quest = () => {
    const tab = table(EFFECTS, { start: "quest", heroes: [{ code: FAUNITH, seat: 0 }, { code: PAL, seat: 0 }], hand: [{ code: EAGLE, seat: 0 }, { code: BIGEAGLE, seat: 0 }], staging: [LURKER, LURKER] });
    return { tab, run: begin(tab.state), faunith: idsOf(tab, FAUNITH) };
  };

  it("asks for an Eagle ally to play, names the ally it exhausts, and the staging area for the damage", () => {
    const { tab, run, faunith } = quest();
    let asked = used(run, tab, faunith, "302039:action:1");
    expect(sheetOf(asked, tab)).toMatchObject({ kind: "pick", note: expect.stringContaining("Choose an Eagle ally to play from your hand.") });
    asked = answered(asked, tab, idsOf(tab, EAGLE));
    const choose = sheetOf(asked, tab);
    expect(choose?.kind === "pick" ? choose.options.map((option) => option.label) : []).toContain("Exhaust Eagle Ally, then commit it to the quest");
    // The answer that does nothing says what stays.
    expect(choose?.kind === "pick" ? choose.options.map((option) => option.label) : []).toContain("Keep Eagle Ally ready");
    const damage = sheetOf(answered(asked, tab, "damage"), tab);
    expect(damage).toMatchObject({ kind: "pick", note: expect.stringContaining("Choose an enemy in the staging area to take 1 damage.") });
  });
});

describe("Chieftain of the Skies (302042:A:3)", () => {
  it("asks for an ally you control to ready", () => {
    const tab = table(EFFECTS, { heroes: [{ code: PAL, seat: 0 }], allies: [{ code: EAGLE, seat: 0 }, { code: BIGEAGLE, seat: 0 }], hand: [{ code: CHIEFTAIN, seat: 0 }] });
    const tired = { ...tab, state: [idsOf(tab, EAGLE), idsOf(tab, BIGEAGLE)].reduce((state, id) => updateCard(state, id, { exhausted: true }), tab.state) };
    const played = play(begin(tired.state), tired, idsOf(tab, CHIEFTAIN));
    const trigger = legalIntents(played.state, tab.ctx).find((intent) => intent.type === "Trigger" && intent.effectId === "302042:response:1");
    expect(trigger).toBeDefined();
    const asked = used(played, tab, idsOf(tab, CHIEFTAIN), "302042:response:1");
    expect(sheetOf(asked, tab)).toMatchObject({ kind: "pick", note: expect.stringContaining("Choose an ally you control to ready.") });
  });
});

describe("Box of Earth (302043:A:3)", () => {
  it("says the Forest trait the location gains", () => {
    const tab = table(EFFECTS, { heroes: [{ code: SAGE, seat: 0 }], hand: [{ code: BOX, seat: 0 }], staging: [PLACE, ROAD] });
    const sage = idsOf(tab, SAGE);
    const run = play(begin(tab.state), tab, idsOf(tab, BOX), sage);
    const asked = used(run, tab, idsOf(tab, BOX), "302043:action:1");
    expect(sheetOf(asked, tab)).toMatchObject({ kind: "pick", note: expect.stringContaining("Choose a location to place 1 progress on and give it the Forest trait until the end of the round.") });
  });
});

describe("Breath of Arda (302049:A:1)", () => {
  it("names the ally it puts into play when it asks who controls it", () => {
    const made = table(EFFECTS, { seats: 2, start: "encounter", heroes: [{ code: EAGLEHERO, seat: 0 }, { code: NOBLE, seat: 1 }], allies: [{ code: EAGLE, seat: 0 }, { code: BIGEAGLE, seat: 1 }], hand: [{ code: BREATH, seat: 0 }] });
    const tab = { ...made, state: { ...updateCard(made.state, idsOf(made, BIGEAGLE), { owner: 0 }), window: { kind: "pass" as const } } as ScenarioState };
    let run = sendUnledgered(begin(tab.state), { type: "PlayCard", cardId: idsOf(tab, BREATH), payments: [{ heroId: idsOf(tab, EAGLEHERO), amount: 2 }] }, tab.ctx);
    run = answered(run, tab, idsOf(tab, EAGLE));
    expect(sheetOf(run, tab)).toMatchObject({ kind: "pick", note: expect.stringContaining("Choose the player who controls Eagle Ally.") });
  });
});

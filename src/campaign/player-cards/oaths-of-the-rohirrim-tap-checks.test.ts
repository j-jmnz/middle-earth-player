// Rules: rr.cancel, rr.response, rr.action, rr.limits, rr.immune, rr.victory, rr.surge, rr.triggered-ability (data/rules/entries.json).
// The checks that the judge and the author named for the player cards of The Aldburg Plot (301001 to 301011) and the main test file does not hold: an immune location, the group limit across two seats, what a canceled
// enemy does not do, what counts as an enemy in the victory display, the next card only, and the values fixed when an ability resolves. The table kit is test/scenarios/the-aldburg-plot/player-kit.ts.
import { beforeAll, describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { EFFECTS } from "../../effects/index.ts";
import { definePrinted } from "../../rules/core/printed.ts";
import { updateCard } from "../../rules/core/state.ts";
import { reduce } from "../../rules/engine/reduce.ts";
import { moveCard } from "../../rules/core/zones.ts";
import type { EngineStep } from "../../rules/core/intents.ts";
import { type Run, type Table, begin, idsOf, send } from "../../../test/harness/scene.ts";
import { revealFromTop } from "../../../test/harness/scene-kit.ts";
import { enter, passAll, sendUnledgered, stat, triggers } from "../../../test/harness/player-table.ts";
import { FATTY, GAVIN, GOBLIN, HOBBIT, HORN, LILY, LURKER, ORC, PAL, PLACE, ROAD, SAGE, SCOUT, SHIRRIFF, UNIQUE, WIDFAST, base, revealed, table, trigger } from "../../../test/scenarios/the-aldburg-plot/player-kit.ts";

const BASTION = "bastion";
const SURGER = "surger";
const ORC_TREACHERY = "orc-treachery";

// A location that is immune to player card effects, an enemy with surge and a When Revealed effect, and a treachery of the Orc Trait.
const sting: Effect = { id: "surger:whenRevealed:1", cardCode: SURGER, lines: ["fixture:A:2"], timing: "whenRevealed", instructions: [{ verb: "RaiseThreat", amount: 3 }] };
const unique: Effect = { id: "unique:whenRevealed:1", cardCode: UNIQUE, lines: ["fixture:A:3"], timing: "whenRevealed", instructions: [{ verb: "RaiseThreat", amount: 3 }] };

beforeAll(() => {
  base.cards.set(BASTION, definePrinted({ code: BASTION, name: "Bastion", type: "location", threat: 1, questPoints: 2, keywords: { immuneToPlayerCardEffects: true } }));
  base.cards.set(SURGER, definePrinted({ code: SURGER, name: "Surger", type: "enemy", threat: 1, engagementCost: 50, attack: 1, defense: 1, health: 3, keywords: { surge: true } }));
  base.cards.set(ORC_TREACHERY, definePrinted({ code: ORC_TREACHERY, name: "Orc Treachery", type: "treachery", traits: ["Orc"] }));
});

describe("Widfast (301002:A:2): a location immune to player card effects is not a choice", () => {
  const travelling = (staging: readonly string[]) => {
    const tab = table(EFFECTS, { start: "travel", heroes: [{ code: WIDFAST, seat: 0 }], active: PLACE, staging });
    const funded = { ...tab, state: updateCard(tab.state, idsOf(tab, WIDFAST), { resources: 2 }) };
    return { tab: funded, run: sendUnledgered(begin(funded.state), { type: "DeclineTravel" }, funded.ctx) };
  };

  it("301002:A:2 Widfast: offered for no location when the only one is immune, and the immune one is passed over for another", () => {
    expect(triggers(travelling([BASTION]).run.state, travelling([BASTION]).tab)).not.toContain("301002:action:1");
    const { tab, run } = travelling([BASTION, ROAD]);
    const widfast = idsOf(tab, WIDFAST);
    expect(triggers(run.state, tab)).toContain("301002:action:1");
    const done = trigger(run, tab, widfast, "301002:action:1", [{ heroId: widfast, amount: 1 }]);
    expect(done.state.cards[idsOf(tab, ROAD)]?.zone).toBe("secondActiveLocation");
    expect(done.state.cards[idsOf(tab, BASTION)]?.zone).toBe("staging");
  });
});

// With two seats the quest phase reveals once both have passed the commit step.
const revealedBoth = (tab: Table, state = tab.state): Run => send(revealed(tab, state), { type: "Pass" }, tab.ctx);

describe("Fatty Bolger (301001:A:2): the group limit and what the canceled enemy does not do", () => {
  // "(Limit once per game for the group.)": two seats each control a copy; the first use by one seat leaves neither copy offered for the next enemy.
  it("301001:A:2 Fatty Bolger: once per game for the group, with a copy in each of two seats", () => {
    const tab = table(EFFECTS, { seats: 2, start: "quest", heroes: [{ code: PAL, seat: 0 }, { code: FATTY, seat: 0 }, { code: SAGE, seat: 1 }, { code: FATTY, seat: 1 }], deck: [LURKER, LURKER, LURKER] });
    const [first, second] = tab.ids[FATTY] ?? [];
    const run = revealedBoth(tab);
    expect(triggers(run.state, tab)).toContain("301001:response:1");
    const used = trigger(run, tab, first ?? "", "301001:response:1");
    const ready = updateCard(updateCard(used.state, first ?? "", { exhausted: false }), second ?? "", { exhausted: false });
    expect(triggers(revealedBoth(tab, ready).state, tab), "no copy is offered again").not.toContain("301001:response:1");
  });

  // "cancel its effects and place it in the victory display": the enemy has surge and a When Revealed effect; neither resolves, no card replaces it, and the enemy is in the victory display.
  it("301001:A:2 Fatty Bolger: the canceled enemy reaches the victory display with no Surge and no When Revealed", () => {
    const tab = table([...EFFECTS, sting], { start: "quest", heroes: [{ code: PAL, seat: 0 }, { code: FATTY, seat: 0 }], deck: [SURGER, LURKER, LURKER] });
    const done = trigger(revealed(tab), tab, idsOf(tab, FATTY), "301001:response:1");
    const [surger, lurker] = [idsOf(tab, SURGER), idsOf(tab, LURKER)];
    expect(done.state.cards[surger]?.zone).toBe("victory");
    expect(done.state.seats[0]?.threat, "only the 4 of the cost: the When Revealed raise did not resolve").toBe((tab.state.seats[0]?.threat ?? 0) + 4);
    expect(done.state.cards[lurker]?.zone, "the Surge revealed no further card").toBe("encounterDeck");
  });
});

describe("Only an enemy in the victory display counts (301006:A:2, 301009:A:2)", () => {
  it("301006:A:2 Buckland Shirriff: a treachery of the same Trait in the victory display does not offer the Response, an enemy does", () => {
    const withDisplay = (victory: readonly string[]) => {
      const tab = table(EFFECTS, { start: "quest", heroes: [{ code: SAGE, seat: 0 }], hand: [{ code: SHIRRIFF, seat: 0 }], victory, deck: [ORC, ORC] });
      return triggers(revealed(tab).state, tab);
    };
    expect(withDisplay([ORC_TREACHERY])).not.toContain("301006:response:1");
    expect(withDisplay([GOBLIN])).toContain("301006:response:1");
  });

  it("301009:A:2 Horn-call of Buckland: a treachery of the same Trait in the victory display does not offer the Response, an enemy does", () => {
    const withDisplay = (victory: readonly string[]) => {
      const tab = table(EFFECTS, { start: "encounter", heroes: [{ code: PAL, seat: 0 }], attached: [{ code: HORN, host: PAL }], staging: [ORC], victory }, 60);
      const exhausted = { ...tab, state: updateCard(tab.state, idsOf(tab, PAL), { exhausted: true }) };
      const run = sendUnledgered(begin(exhausted.state), { type: "Engage", enemyId: idsOf(exhausted, ORC) }, exhausted.ctx);
      return triggers(run.state, exhausted);
    };
    expect(withDisplay([ORC_TREACHERY])).not.toContain("301009:response:1");
    expect(withDisplay([GOBLIN])).toContain("301009:response:1");
  });
});

describe("Gavin (301011:A:2): the next revealed card only", () => {
  const gavin = (effects: readonly Effect[], deck: readonly string[]) => {
    const tab = table(effects, { start: "quest", heroes: [{ code: SCOUT, seat: 0 }, { code: PAL, seat: 0 }], allies: [{ code: GAVIN, seat: 0 }], deck });
    const done = passAll(trigger(revealed(tab), tab, idsOf(tab, GAVIN), "301011:response:1"), tab.ctx, { responses: true });
    return { tab, done };
  };

  // The Surge Gavin gives reveals the next card, which is discarded with its When Revealed effect unresolved; a card revealed after it in the same phase is revealed as usual.
  it("301011:A:2 Gavin: the next card is discarded before its effects resolve and a second reveal in the phase is not", () => {
    const { tab, done } = gavin([...EFFECTS, unique], [LURKER, UNIQUE, ORC]);
    expect(done.state.cards[idsOf(tab, UNIQUE)]?.zone).toBe("encounterDiscard");
    expect(JSON.stringify(done.steps), "its When Revealed effect did not resolve").not.toContain("unique:whenRevealed:1");
    // Control: the same card revealed on its own resolves the effect (the check above reads the right step).
    const control = table([...EFFECTS, unique], { start: "quest", heroes: [{ code: SCOUT, seat: 0 }], deck: [UNIQUE, UNIQUE] });
    const open = { ...control.state, phase: "Quest" as const, boundaryPhase: "Quest" as const, mode: "questCommit" as const, window: { kind: "pass" as const }, activeSeat: 0 };
    const passed = reduce(open, { type: "Pass" }, control.ctx);
    expect(passed.ok ? JSON.stringify(passed.steps) : "").toContain("unique:whenRevealed:1");
    const steps: EngineStep[] = [];
    const later = revealFromTop(done.state, tab.ctx, "f3", steps);
    expect(later.state.cards[later.id]?.zone, "the second card revealed stays in the staging area").toBe("staging");
  });
});

describe("Lily Cotton (301003:A:1): the added values are fixed when the ability resolves", () => {
  it("301003:A:1 Lily Cotton: a later change to her values, or her leaving play, leaves the ally's values as they were", () => {
    const tab = table(EFFECTS, { heroes: [{ code: PAL, seat: 0 }], allies: [{ code: LILY, seat: 0 }, { code: HOBBIT, seat: 0 }] });
    const [lily, hobbit] = [idsOf(tab, LILY), idsOf(tab, HOBBIT)];
    const run = trigger(begin(updateCard(tab.state, hobbit, { exhausted: true })), tab, lily, "301003:action:1");
    const fixed = stat(run.state, tab, hobbit, "willpower");
    const raised = { ...run.state, modifiers: [...run.state.modifiers, { instanceId: lily, sourceId: lily, stat: "willpower" as const, amount: 2, until: "endOfRound" as const }] };
    expect(stat(raised, tab, lily, "willpower")).toBe(stat(run.state, tab, lily, "willpower") + 2);
    expect(stat(raised, tab, hobbit, "willpower"), "her later bonus is not added").toBe(fixed);
    expect(stat(moveCard(run.state, lily, { zone: "discard", seat: 0 }), tab, hobbit, "willpower"), "her leaving play does not take the values back").toBe(fixed);
    expect(enter(run.state, tab, "questCommit").state.cards[hobbit]?.zone).toBe("hand");
  });
});


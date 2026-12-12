// Rules: ltp.campaign-pool, ltp.campaign-setup-checklist, rr.campaign-pool, mec109.setup (data/rules/entries.json). The boons of the Campaign Pool
// a player decides on at the checklist, in Mirkwood Paths parts 4 and 5: a boon with a player card back "may be added to a player's deck", so
// each player may leave theirs out (Mendor's Support with no Mendor in The Oath, 01131:B:2 "may include"); and an Adaptation of The Oath
// ("Setup. Attach to a hero.", 41044:A:1) goes on the hero its player chooses in The Caves of Nibin-Dûm, not on the first hero of the seat.
import { beforeAll, describe, expect, it } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import type { PrintedCard } from "../../../rules/core/printed.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { loadPrinted } from "../../../../test/harness/catalog.ts";
import { dolGuldurWorld } from "../../../../test/scenarios/escape-from-dol-guldur/game.ts";
import { loadScenario } from "../../../../scripts/data/load-scenarios.ts";
import { oathLoadout, oathWorld } from "../../../../test/scenarios/the-oath/game.ts";

import { checklist } from "../../checklist.ts";
import { optionalBoons } from "../../pool-cards/boon-choices.ts";
import { poolChoicesOf } from "../../session.ts";
import { emptyLog, poolCard, type CampaignLog } from "../../log.ts";

const oath = loadScenario("the-oath");
const caves = loadScenario("the-caves-of-nibin-dum");
const EARLIER = ["passage-through-mirkwood", "journey-along-the-anduin", "escape-from-dol-guldur"];
let cards: Map<string, PrintedCard>;
// Mirkwood Paths after Escape from Dol Guldur: a Mendor's Support for each player (01129:B:1) and the Lingering Venom burden in the pool, and
// Mendor with a Mendor's Support for each player kept for the next campaign (01131:B:2).
let afterCore: CampaignLog;
// Mirkwood Paths after The Oath: seat 1's The Secret of Leadership and seat 2's The Power of Spirit, the Adaptations the report names.
let afterOath: CampaignLog;

beforeAll(async () => {
  const dol = await dolGuldurWorld("strong");
  const world = await oathWorld("strong");
  cards = new Map([...dol.cards, ...world.cards, ...(await loadPrinted(["01132", "01135", "01137", "41042", "41048", "41049"]))]);
  const pooled = (code: string, seat: number | null, perPlayer = false) => poolCard(printedOf(cards, code), code, null, seat, perPlayer);
  afterCore = { ...emptyLog(2), completed: EARLIER, campaignPool: [pooled("01132", 0, true), pooled("01132", 1, true), pooled("01137", null)], carryOver: [pooled("01135", null), pooled("01132", null, true)] };
  afterOath = { ...afterCore, completed: [...EARLIER, "the-oath"], campaignPool: [...afterCore.campaignPool, pooled("41047", 0), pooled("41046", 1), pooled("41041", null)] };
}, 120_000);

describe("a boon each player may leave out of their deck (ltp.campaign-pool)", () => {
  it("lists each seat's boons with a player card back, and no burden", () => {
    expect(optionalBoons(afterCore.campaignPool, 2, cards)).toEqual([
      { seat: 0, code: "01132", key: "0:01132" },
      { seat: 1, code: "01132", key: "1:01132" },
    ]);
  });

  it("leaves Mendor's Support out of the deck of the player who chose so in The Oath, and keeps it in the Campaign Pool", () => {
    const run = (leftOut: readonly string[]) => checklist({ log: afterCore, scenario: oath, seats: oathLoadout(2), effects: EFFECTS, cards, choices: ["41047>q2", "41046>q5"], leftOut });
    const both = run([]);
    if (!both.ok) throw new Error(both.errors.join("; "));
    expect(both.seats.map((seat) => seat.deck.filter((code) => code === "01132").length)).toEqual([1, 1]);
    const one = run(["1:01132"]);
    if (!one.ok) throw new Error(one.errors.join("; "));
    expect(one.seats.map((seat) => seat.deck.filter((code) => code === "01132").length)).toEqual([1, 0]);
    expect(one.steps.find((step) => step.n === 7)?.did).toContain("Seat 2 leaves Mendor's Support out of their deck.");
    expect(one.log.campaignPool.filter((card) => card.code === "01132")).toHaveLength(2);
    // A burden is not optional: Lingering Venom joins the encounter deck whatever the players leave out.
    expect(run(["0:01132", "1:01132", "0:01137"])).toMatchObject({ ok: true, poolEncounterCards: expect.arrayContaining(["01137"]) });
  });

  it("shows no switch for a boon the campaign card's Setup removes from the pool", () => {
    expect(optionalBoons(afterCore.campaignPool, 2, cards, new Set(["01132"]))).toEqual([]);
  });

  it("reads a stored loadout with no pool as one dealt before the choice, and a new deal's choices as stored", () => {
    expect(poolChoicesOf({})).toEqual({ leftOut: [], legacyPool: true });
    expect(poolChoicesOf({ pool: { leftOut: ["1:01132"] } })).toEqual({ leftOut: ["1:01132"], legacyPool: false });
    expect(poolChoicesOf({ pool: { leftOut: [] } })).toEqual({ leftOut: [], legacyPool: false });
  });

  it("deals every boon into its deck for a loadout stored before the choice, as that game was dealt", () => {
    const legacy = checklist({ log: afterCore, scenario: oath, seats: oathLoadout(2), effects: EFFECTS, cards, choices: ["41047>q2", "41046>q5"], leftOut: ["1:01132"], legacyPool: true });
    if (!legacy.ok) throw new Error(legacy.errors.join("; "));
    expect(legacy.seats.map((seat) => seat.deck.filter((code) => code === "01132").length)).toEqual([1, 1]);
  });
});

describe("an Adaptation goes on the hero its player chooses in a later scenario (41044:A:1 to 41047:A:1, mec109.setup)", () => {
  const run = (choices: readonly string[], more: { leftOut?: readonly string[]; legacyPool?: boolean } = {}) => checklist({ log: afterOath, scenario: caves, seats: oathLoadout(2), effects: EFFECTS, cards, choices, ...more });

  it("asks each seat, in seat order, which of its heroes carries its Adaptation", () => {
    expect(run([])).toMatchObject({ ok: false, needs: { seat: 0, options: ["41047>q1", "41047>q2", "41047>q3"] } });
    expect(run(["41047>q2"])).toMatchObject({ ok: false, needs: { seat: 1, options: ["41046>q4", "41046>q5", "41046>q6"] } });
    const plan = run(["41047>q2", "41046>q6"]);
    if (!plan.ok) throw new Error(plan.errors.join("; "));
    expect(plan.seats.map((seat) => seat.attachments)).toEqual([[{ host: "q2", code: "41047" }], [{ host: "q6", code: "41046" }]]);
    // Attached at the start, so no deck holds it for the Setup search to put on another hero.
    expect(plan.seats.flatMap((seat) => seat.deck).filter((code) => code === "41047" || code === "41046")).toEqual([]);
    expect(plan.steps.find((step) => step.n === 6)?.did).toEqual(expect.arrayContaining(["Seat 1 attaches The Secret of Leadership to q2.", "Seat 2 attaches The Power of Spirit to q6."]));
    // The Adaptations stay in the pool, not recorded on a hero: they are not Permanent.
    expect(plan.log.campaignPool.filter((card) => card.code === "41047" || card.code === "41046").map((card) => card.attachedTo)).toEqual([null, null]);
  });

  it("refuses a hero of the other seat, and asks nothing for an Adaptation its player leaves out", () => {
    expect(run(["41047>q4"]).ok).toBe(false);
    const plan = run(["41046>q4"], { leftOut: ["0:41047"] });
    if (!plan.ok) throw new Error(plan.errors.join("; "));
    expect(plan.seats.map((seat) => seat.attachments)).toEqual([[], [{ host: "q4", code: "41046" }]]);
    expect(plan.seats[0]?.deck).not.toContain("41047");
  });

  it("shuffles the Adaptation into its deck for a loadout stored before the choice, as that game was dealt", () => {
    const legacy = run([], { legacyPool: true });
    if (!legacy.ok) throw new Error(legacy.errors.join("; "));
    expect(legacy.seats[0]?.deck).toContain("41047");
    expect(legacy.seats[1]?.deck).toContain("41046");
  });
});

describe("Mendor starts in play in The Oath and The Caves of Nibin-Dûm in Mirkwood Paths (ALeP ruling 3.372)", () => {
  it("puts Mendor, kept by Escape from Dol Guldur's Resolution, into play in parts 4 and 5, once, and adds no Mendor's Support to the decks", () => {
    const oathPlan = checklist({ log: afterCore, scenario: oath, seats: oathLoadout(2), effects: EFFECTS, cards, choices: ["41047>q2", "41046>q5"] });
    if (!oathPlan.ok) throw new Error(oathPlan.errors.join("; "));
    expect(oathPlan.poolIntoPlay).toEqual(["01135"]);
    expect(oathPlan.seats.map((seat) => seat.deck.filter((code) => code === "01132").length)).toEqual([1, 1]);
    expect(oathPlan.steps.find((step) => step.n === 8)?.did).toContain("Mendor is put into play: the last campaign card's Resolution kept him for the scenarios after it.");
    const cavesPlan = checklist({ log: afterOath, scenario: caves, seats: oathLoadout(2), effects: EFFECTS, cards, choices: ["41047>q2", "41046>q6"] });
    if (!cavesPlan.ok) throw new Error(cavesPlan.errors.join("; "));
    expect(cavesPlan.poolIntoPlay).toEqual(["01135"]);
  });

  it("does not put him into play on a log with nothing kept, nor on a loadout stored before the ruling was applied", () => {
    const blank = checklist({ log: emptyLog(2), scenario: oath, seats: oathLoadout(2), effects: EFFECTS, cards, choices: ["41047>q2", "41046>q5"] });
    expect(blank).toMatchObject({ ok: true, poolIntoPlay: [] });
    const legacy = checklist({ log: afterCore, scenario: oath, seats: oathLoadout(2), effects: EFFECTS, cards, choices: ["41047>q2", "41046>q5"], legacyPool: true });
    expect(legacy).toMatchObject({ ok: true, poolIntoPlay: [] });
  });
});

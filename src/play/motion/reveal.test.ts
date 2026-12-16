// A revealed card's turn (docs/design-system-table.md, Motion, Reveal): which cards an intent revealed and what each touched,
// when each large copy starts and where it goes, what waits for it, and the copy's pose over its turn. The pure half only.
import { describe, expect, it } from "vitest";

import type { EngineStep } from "../../rules/core/intents.ts";
import type { ScenarioState, ZoneName } from "../../rules/core/state.ts";

import type { CardSlot, Rect, SlotZone, TableLayout } from "../layout/layout.ts";
import { MOTION, SHAPE } from "../../ui/motion-tokens.ts";
import { motionsBetween, still } from "./motion.ts";
import { ghostEnd, ghostPoseAt, motionEnd, motionSpan, poseAt } from "./pose.ts";
import { arriveAt, AUTO_PACE, clockScale, holdStops, jumpLeg, legOf, nextLeg, onRevealed, REVEAL_TURN, revealPace, revealPlan, revealsOf, showPlace, startRun, veilAt, visitPoseAt, visitsEnd, visitStops } from "./reveal.ts";

const CARD = { w: 50, h: 70 };
const piles = {
  deck: { x: 10, y: 200, w: 50, h: 70 },
  discard: { x: 70, y: 200, w: 50, h: 70 },
  encounterDeck: { x: 400, y: 10, w: 50, h: 70 },
  encounterDiscard: { x: 460, y: 10, w: 50, h: 70 },
};
const zones = { questStage: piles.deck, staging: piles.deck, activeLocation: piles.deck, secondActiveLocation: piles.deck, engaged: piles.deck, play: piles.deck, hand: piles.deck };

function slot(id: string, zone: SlotZone, rect: Rect, over: Partial<CardSlot> = {}): CardSlot {
  return { ...rect, id, code: id, zone, kind: "card", exhausted: false, faceDown: false, landscape: false, resources: 0, damage: 0, progress: 0, tilt: 0, count: 0, committed: false, ...over };
}

function layout(slots: readonly CardSlot[]): TableLayout {
  return { width: 600, height: 300, card: CARD, zones, piles, slots, marks: [], attacker: null };
}

const at = (x: number, y: number): Rect => ({ x, y, ...CARD });

// A state that holds only where each card is: all the reveals read of it.
function stateOf(where: Record<string, ZoneName>): ScenarioState {
  return { cards: Object.fromEntries(Object.entries(where).map(([id, zone]) => [id, { id, code: id, zone }])) } as unknown as ScenarioState;
}

const rule = { rule: "mec109.saga-staging-rules" };
const effect = { effect: "reach:whenRevealed:1", line: "reach:A:1" };

// The staging step of a two-handed game: a treachery that damages two heroes and is discarded, then an enemy that joins the staging area;
// after them the quest places progress on the stage.
const before = stateOf({ reach: "encounterDeck", spider: "encounterDeck", aragorn: "heroes", eowyn: "heroes", road: "staging", stage: "questDeck" as ZoneName });
const after = stateOf({ reach: "encounterDiscard", spider: "staging", aragorn: "heroes", eowyn: "heroes", road: "staging", stage: "questDeck" as ZoneName });
const steps: EngineStep[] = [
  { kind: "push", frame: "reveal", cardId: "reach", peril: false },
  { kind: "reveal", seat: 0, cardId: "reach", cause: rule },
  { kind: "push", frame: "whenRevealed", cardId: "reach", peril: false },
  { kind: "damage", targetId: "aragorn", amount: 1, cause: effect },
  { kind: "damage", targetId: "eowyn", amount: 1, cause: effect },
  { kind: "pop", frame: "whenRevealed", cardId: "reach", peril: false },
  { kind: "pop", frame: "reveal", cardId: "reach", peril: false },
  { kind: "push", frame: "reveal", cardId: "spider", peril: false },
  { kind: "reveal", seat: 1, cardId: "spider", cause: rule },
  { kind: "pop", frame: "reveal", cardId: "spider", peril: false },
  { kind: "progress", targetId: "stage", amount: 3, cause: { rule: "rr.step-3-4" } },
];

const HOLD_END = MOTION.revealShow.ms + MOTION.revealHold.ms;
const PLACE_END = HOLD_END + MOTION.revealPlace.ms;

describe("revealsOf", () => {
  const reveals = revealsOf(before, after, steps);

  it("names the cards an intent revealed, in order, with the zone each came from", () => {
    expect(reveals.map((reveal) => [reveal.cardId, reveal.from])).toEqual([["reach", "encounterDeck"], ["spider", "encounterDeck"]]);
  });

  it("gives each card the steps of its own reveal and the cards they name, and nothing that came after its frame ended", () => {
    expect([...(reveals[0]?.touched ?? [])].sort()).toEqual(["aragorn", "eowyn"]);
    expect(reveals[0]?.steps.map((step) => step.kind)).toEqual(["push", "damage", "damage", "pop"]);
    expect(reveals[1]?.touched.size).toBe(0);
    expect(reveals[1]?.steps).toEqual([]);
  });

  it("ends a card's steps at the next reveal when its frame is still open (a card revealed inside another's effect)", () => {
    const nested: EngineStep[] = [
      { kind: "reveal", seat: 0, cardId: "reach", cause: rule },
      { kind: "damage", targetId: "aragorn", amount: 1, cause: effect },
      { kind: "reveal", seat: 0, cardId: "spider", cause: effect },
      { kind: "damage", targetId: "eowyn", amount: 1, cause: effect },
    ];
    const [first, second] = revealsOf(before, after, nested);
    expect([...(first?.touched ?? [])]).toEqual(["aragorn"]);
    expect([...(second?.touched ?? [])]).toEqual(["eowyn"]);
  });

  it("names apart the cards the intent's steps named before its first reveal: they wait for no card", () => {
    const answered: EngineStep[] = [{ kind: "damage", targetId: "aragorn", amount: 2, cause: effect }, ...steps.slice(7)];
    const plan = revealPlan({ motions: new Map(), ghosts: [] }, layout([]), layout([slot("spider", "staging", at(130, 10))]), revealsOf(before, after, answered));
    expect(plan.waitOf("aragorn")).toBe(0);
    expect(plan.waitOf("stage")).toBe(PLACE_END);
  });

  it("has none for an intent that revealed nothing", () => {
    expect(revealsOf(before, after, [{ kind: "damage", targetId: "aragorn", amount: 1, cause: effect }])).toEqual([]);
  });
});

describe("revealPlan", () => {
  // The road shifts along the staging row to make room, the spider is new in the row, a location that the quest explored leaves.
  const prev = layout([slot("road", "staging", at(100, 10)), slot("gate", "activeLocation", at(10, 100)), slot("aragorn", "play", at(100, 200)), slot("eowyn", "play", at(160, 200), { exhausted: true })]);
  const next = layout([slot("road", "staging", at(70, 10)), slot("spider", "staging", at(130, 10)), slot("aragorn", "play", at(100, 200)), slot("eowyn", "play", at(160, 200))]);
  const zoneNow = (cardId: string): ZoneName | null => (cardId === "gate" ? "encounterDiscard" : null);
  const between = motionsBetween(prev, next, zoneNow);
  const plan = revealPlan(between, prev, next, revealsOf(before, after, steps));

  it("shows each revealed card in turn, the treachery too, one turn apart", () => {
    expect(plan.visits.map((visit) => [visit.slot.id, visit.start, visit.end, visit.index, visit.count])).toEqual([
      ["reach", 0, "pile", 0, 2],
      ["spider", REVEAL_TURN, "place", 1, 2],
    ]);
    expect(REVEAL_TURN).toBe(2100);
    expect(visitsEnd(plan.visits)).toBe(REVEAL_TURN + PLACE_END);
  });

  it("draws a card that left the table from a card at its pile, and one that stays from its slot", () => {
    const [reach, spider] = plan.visits;
    // The treachery ends on the encounter discard pile; its copy starts at the encounter deck, 60 pt to the left.
    expect(reach?.slot.x).toBe(460);
    expect(reach?.from).toEqual({ dx: -60, dy: 0, scale: 1 });
    expect(spider?.slot.x).toBe(130);
    expect(spider?.from.dx).toBe(425 - 155);
  });

  it("shows the card at the centre of the table, as tall as the shape says", () => {
    const place = showPlace(next);
    expect(place).toEqual({ x: 300, y: 300 * SHAPE.revealCentre, h: 300 * SHAPE.revealHeight });
    const spider = plan.visits[1];
    expect(spider?.show.scale).toBeCloseTo(place.h / 70);
    expect(spider?.show.dx).toBe(300 - 155);
  });

  it("keeps the revealed card's slot out of sight until its copy arrives, then stands it there", () => {
    const motion = plan.motions.get("spider");
    expect(motion?.land).toBe("appear");
    expect(motion?.delay).toBe(REVEAL_TURN + PLACE_END);
    if (!motion) return;
    expect(poseAt(motion, REVEAL_TURN + PLACE_END - 1, 1).opacity).toBe(0);
    expect(poseAt(motion, REVEAL_TURN + PLACE_END, 1)).toEqual({ dx: 0, dy: 0, scale: 1, rot: 0, opacity: 1, flipX: 1, back: false });
    expect(motionEnd(motion)).toBe(REVEAL_TURN + PLACE_END);
  });

  it("moves a card that only shifts along its row at once, so the row has made room", () => {
    expect(plan.motions.get("road")?.delay).toBe(0);
  });

  it("makes what a card's effect touched wait for the end of that card's hold, and the rest for the last card", () => {
    expect(plan.waitOf("aragorn")).toBe(HOLD_END);
    expect(plan.waitOf("eowyn")).toBe(HOLD_END);
    expect(plan.waitOf("stage")).toBe(REVEAL_TURN + PLACE_END);
    // Éowyn readies in the same state: the turn waits, and she lies as she was until then.
    const readied = plan.motions.get("eowyn");
    expect(readied?.delay).toBe(HOLD_END);
    if (readied) expect(poseAt(readied, 100, 1)).toMatchObject({ opacity: 1, rot: Math.PI / 2 });
  });

  it("holds a card that leaves where it stood until the last revealed card is in its place", () => {
    const ghost = plan.ghosts.find((candidate) => candidate.slot.id === "gate");
    expect(ghost?.delay).toBe(REVEAL_TURN + PLACE_END);
    if (!ghost) return;
    expect(ghostPoseAt(ghost, 1000, 1)).toEqual({ dx: 0, dy: 0, scale: 1, opacity: 1 });
    expect(ghostEnd(ghost)).toBeGreaterThan(REVEAL_TURN + PLACE_END);
    expect(motionSpan(plan)).toBe(ghostEnd(ghost));
  });

  it("changes nothing when no card was revealed", () => {
    const plain = revealPlan(between, prev, next, []);
    expect(plain.visits).toEqual([]);
    expect(plain.motions).toBe(between.motions);
    expect(plain.waitOf("aragorn")).toBe(0);
  });

  it("does not show a card that was on the table already, lies face down, or is a shadow card", () => {
    const reveals = revealsOf(before, after, steps);
    const onTable = layout([...prev.slots, slot("spider", "staging", at(300, 10), { faceDown: true })]);
    expect(revealPlan(between, onTable, next, reveals).visits.map((visit) => visit.slot.id)).toEqual(["reach"]);
    const faceDown = layout(next.slots.map((candidate) => (candidate.id === "spider" ? { ...candidate, faceDown: true } : candidate)));
    expect(revealPlan(motionsBetween(prev, faceDown, zoneNow), prev, faceDown, reveals).visits.map((visit) => visit.slot.id)).toEqual(["reach"]);
  });

  it("shows the reveals over a table drawn at rest (a seat handoff), where nothing else moves", () => {
    const rest = motionsBetween(null, next, zoneNow);
    const handoff = revealPlan(rest, prev, next, revealsOf(before, after, steps));
    expect(handoff.visits).toHaveLength(2);
    expect([...handoff.motions].filter(([, motion]) => !still(motion)).map(([id]) => id)).toEqual(["spider"]);
  });

  it("fades a card whose place is not on this table (the other player's engagement area) where it is shown", () => {
    const away = stateOf({ ...Object.fromEntries(Object.keys(before.cards).map((id) => [id, "heroes" as ZoneName])), spider: "engaged" });
    const gone = layout(next.slots.filter((candidate) => candidate.id !== "spider"));
    const plan = revealPlan(motionsBetween(prev, gone, zoneNow), prev, gone, revealsOf(before, away, steps.slice(7, 10)));
    expect(plan.visits.map((visit) => visit.end)).toEqual(["fade"]);
    const visit = plan.visits[0];
    if (!visit) return;
    const late = visitPoseAt(visit, HOLD_END + MOTION.revealPlace.ms * 0.9, 1);
    expect(late.dx).toBeCloseTo(visit.show.dx);
    expect(late.opacity).toBeLessThan(0.2);
  });
});

describe("visitPoseAt", () => {
  const prev = layout([]);
  const next = layout([slot("spider", "staging", at(130, 10))]);
  const plan = revealPlan(motionsBetween(prev, next, () => null), prev, next, revealsOf(before, after, steps));
  const [reach, spider] = plan.visits;
  if (!reach || !spider) throw new Error("two visits");

  it("is not drawn before its turn or after it", () => {
    expect(visitPoseAt(spider, REVEAL_TURN - 1, 1).opacity).toBe(0);
    expect(visitPoseAt(spider, REVEAL_TURN + PLACE_END, 1).opacity).toBe(0);
    expect(visitPoseAt(reach, PLACE_END, 1).opacity).toBe(0);
  });

  it("leaves its deck showing its back and turns over on the way to the centre", () => {
    const start = visitPoseAt(reach, 0, 1);
    expect(start).toMatchObject({ dx: reach.from.dx, dy: reach.from.dy, scale: 1, back: true, veil: 0 });
    expect(visitPoseAt(reach, MOTION.revealShow.ms / 2, 1).flipX).toBeCloseTo(0);
    expect(visitPoseAt(reach, MOTION.revealShow.ms, 1).back).toBe(false);
  });

  it("holds at the centre, large, face up, under the full veil, for the hold", () => {
    for (const t of [MOTION.revealShow.ms, MOTION.revealShow.ms + 600, HOLD_END]) {
      const pose = visitPoseAt(spider, REVEAL_TURN + t, 1);
      expect(pose.dx).toBeCloseTo(spider.show.dx);
      expect(pose.dy).toBeCloseTo(spider.show.dy);
      expect(pose.scale).toBeCloseTo(spider.show.scale);
      expect(pose).toMatchObject({ opacity: 1, flipX: 1, back: false, veil: 1 });
    }
    expect(MOTION.revealHold.ms).toBe(1200);
  });

  it("goes on to its slot at full strength, and fades into a pile", () => {
    const nearly = REVEAL_TURN + PLACE_END - 1;
    const placed = visitPoseAt(spider, nearly, 1);
    expect(placed.dx).toBeCloseTo(0, 0);
    expect(placed.scale).toBeCloseTo(1, 1);
    expect(placed.opacity).toBe(1);
    expect(visitPoseAt(reach, PLACE_END - 1, 1).opacity).toBeLessThan(0.05);
  });

  it("runs every beat at the motion scale: 1.26 s a card at Quick, 3.15 s at Slow", () => {
    expect(REVEAL_TURN * 0.6).toBe(1260);
    expect(REVEAL_TURN * 1.5).toBe(3150);
    // At Quick the hold ends at 0.6 of its time: the card is on its way just after.
    expect(visitPoseAt(reach, HOLD_END * 0.6 + 60, 0.6).veil).toBeLessThan(1);
    expect(visitPoseAt(reach, HOLD_END * 0.6 - 1, 0.6).veil).toBe(1);
  });
});

describe("a reveal's own pace", () => {
  const prev = layout([]);
  const next = layout([slot("spider", "staging", at(130, 10))]);
  const reveals = revealsOf(before, after, steps);
  const between = motionsBetween(prev, next, () => null);

  it("runs at the Encounter reveal speed on a clock that runs at the Animation speed", () => {
    // Quick table motion, Slow reveals: each turn is 2.5 times as long on the clock, so 3.15 s once the clock's 0.6 scales it.
    const pace = revealPace(0.6, 1.5, false);
    expect(pace).toEqual({ stretch: 2.5, tap: false, still: false });
    const plan = revealPlan(between, prev, next, reveals, pace);
    const [reach, spider] = plan.visits;
    if (!reach || !spider) throw new Error("two visits");
    expect(spider.start * 0.6).toBeCloseTo(3150);
    expect(visitsEnd(plan.visits) * 0.6).toBeCloseTo(3150 + PLACE_END * 1.5);
    // The hold ends where it would at Slow on its own.
    expect(visitPoseAt(reach, HOLD_END * 1.5 - 1, 0.6).veil).toBe(1);
    expect(visitPoseAt(reach, HOLD_END * 1.5 + 60, 0.6).veil).toBeLessThan(1);
    expect(plan.waitOf("stage")).toBeCloseTo((REVEAL_TURN + PLACE_END) * 2.5);
  });

  it("is the Animation speed's when the two are the same, and still under reduced motion", () => {
    expect(revealPace(1.5, 1.5, false)).toEqual(AUTO_PACE);
    expect(revealPace(0, 0, true)).toEqual({ stretch: 1, tap: true, still: true });
  });

  it("has no timed hold when each card waits for a tap, and stops as each card stands at full size", () => {
    const plan = revealPlan(between, prev, next, reveals, revealPace(1, 1, true));
    const [reach, spider] = plan.visits;
    if (!reach || !spider) throw new Error("two visits");
    const turn = REVEAL_TURN - MOTION.revealHold.ms;
    expect(spider.start).toBe(turn);
    expect(visitStops(plan.visits)).toEqual([MOTION.revealShow.ms, turn + MOTION.revealShow.ms]);
    // At its stop the card is large and face up under the full veil; just after, it is on its way.
    expect(visitPoseAt(spider, turn + MOTION.revealShow.ms, 1)).toMatchObject({ opacity: 1, flipX: 1, back: false, veil: 1 });
    expect(visitPoseAt(spider, turn + MOTION.revealShow.ms + 60, 1).veil).toBeLessThan(1);
    // What the first card's effect moved starts as the clock leaves its stop.
    expect(plan.waitOf("aragorn")).toBe(MOTION.revealShow.ms);
    expect(visitStops(revealPlan(between, prev, next, reveals).visits)).toEqual([]);
  });
});

describe("a still reveal (reduced motion)", () => {
  const prev = layout([]);
  const next = layout([slot("spider", "staging", at(130, 10))]);
  const reveals = revealsOf(before, after, steps);
  const between = motionsBetween(null, next, () => null);
  const still = revealPlan(between, prev, next, reveals, revealPace(0, 0, false));

  it("shows each card in its turn, at the place it is shown, face up, and fades it in and out there", () => {
    const [reach, spider] = still.visits;
    if (!reach || !spider) throw new Error("two visits");
    expect(spider.start).toBe(REVEAL_TURN);
    const shown = { dx: reach.show.dx, dy: reach.show.dy, scale: reach.show.scale, flipX: 1, back: false };
    // Fading in: already at the show place and size, never at its deck.
    expect(visitPoseAt(reach, MOTION.revealShow.ms / 2, 1)).toMatchObject({ ...shown, opacity: 0.5, veil: 0.5 });
    expect(visitPoseAt(reach, HOLD_END - 1, 1)).toMatchObject({ ...shown, opacity: 1, veil: 1 });
    // Fading out where it stands: no glide to its slot.
    expect(visitPoseAt(reach, HOLD_END + MOTION.revealPlace.ms / 2, 1)).toMatchObject({ ...shown, opacity: 0.5 });
    expect(visitPoseAt(reach, PLACE_END, 1).opacity).toBe(0);
  });

  it("moves no other card, and plays its run on the clock at the reveal speed with motion on", () => {
    for (const [id, motion] of still.motions) if (id !== "spider") expect(motion.dx === 0 && motion.dy === 0 && motion.flip === false).toBe(true);
    expect(clockScale(0, 1.5, still.visits)).toBe(1.5);
    expect(clockScale(0, 1.5, [])).toBe(0);
    expect(clockScale(0.6, 1.5, still.visits)).toBe(0.6);
  });

  it("waits for a tap at full opacity when each card waits", () => {
    const waiting = revealPlan(between, prev, next, reveals, revealPace(0, 0, true)).visits;
    const [reach] = waiting;
    if (!reach) throw new Error("a visit");
    expect(visitStops(waiting)[0]).toBe(MOTION.revealShow.ms);
    expect(visitPoseAt(reach, MOTION.revealShow.ms, 1)).toMatchObject({ opacity: 1, flipX: 1, back: false });
  });
});

describe("veilAt", () => {
  const prev = layout([]);
  const next = layout([slot("spider", "staging", at(130, 10))]);
  const reveals = revealsOf(before, after, steps);
  const between = motionsBetween(prev, next, () => null);

  it("carries each card's veil, at the darkness its pace asks, and none between the turns or with no reveal", () => {
    const moving = revealPlan(between, prev, next, reveals).visits;
    expect(veilAt(moving, MOTION.revealShow.ms + 10, 1)).toBeCloseTo(SHAPE.revealVeil);
    expect(veilAt(moving, 0, 1)).toBe(0);
    expect(veilAt(moving, REVEAL_TURN - MOTION.revealGap.ms / 2, 1)).toBe(0);
    expect(veilAt([], 500, 1)).toBe(0);
    const waiting = revealPlan(between, prev, next, reveals, revealPace(1, 1, true)).visits;
    expect(veilAt(waiting, MOTION.revealShow.ms, 1)).toBeCloseTo(SHAPE.revealWaitVeil);
  });
});

describe("onRevealed", () => {
  it("finds a point on the card that waits, edges included, and nothing when no card waits", () => {
    const hit = { cardId: "spider", x: 100, y: 50, w: 80, h: 112 };
    expect(onRevealed(hit, 140, 100)).toBe(true);
    expect(onRevealed(hit, 100, 162)).toBe(true);
    expect(onRevealed(hit, 99, 100)).toBe(false);
    expect(onRevealed(hit, 140, 163)).toBe(false);
    expect(onRevealed(null, 140, 100)).toBe(false);
  });
});

describe("legOf", () => {
  it("runs the card clock and the token clock in step to a stop", () => {
    // A 4000 ms card clock and a 5000 ms token clock, from the start to a stop at 380 ms.
    expect(legOf(0, 380, 4000, 5000)).toEqual({ card: 380 / 4000, cardMs: 380, fx: 380 / 5000, fxMs: 380 });
    // From that stop to the next, at 1280 ms: 900 ms on both.
    expect(legOf(380, 1280, 4000, 5000)).toEqual({ card: 1280 / 4000, cardMs: 900, fx: 1280 / 5000, fxMs: 900 });
  });

  it("runs each clock to its own end after the last stop", () => {
    expect(legOf(1280, null, 4000, 5000)).toEqual({ card: 1, cardMs: 2720, fx: 1, fxMs: 3720 });
    // A token clock shorter than the stop is already at its end, and one of length 0 has none to run.
    expect(legOf(0, 380, 4000, 200)).toEqual({ card: 380 / 4000, cardMs: 380, fx: 1, fxMs: 200 });
    expect(legOf(380, 1280, 4000, 200)).toMatchObject({ fx: 1, fxMs: 0 });
    expect(legOf(0, null, 4000, 0)).toMatchObject({ fx: 1, fxMs: 0 });
  });
});

describe("a run that waits for taps", () => {
  // Two cards: full size at 380 and 1280 ms on a 2000 ms card clock and a 2400 ms token clock.
  const begun = startRun(7, [380, 1280], 2000, 2400);

  it("waits at each stop, then runs both clocks to their ends and ends once", () => {
    const first = nextLeg(begun);
    expect(first.leg).toEqual(legOf(0, 380, 2000, 2400));
    const one = arriveAt(first.run, first.run.leg);
    expect(one.wait).toEqual({ at: 7, index: 0, count: 2 });
    if (!one.run) throw new Error("waits");
    const second = nextLeg(one.run);
    expect(second.leg).toEqual(legOf(380, 1280, 2000, 2400));
    const two = arriveAt(second.run, second.run.leg);
    expect(two.wait).toEqual({ at: 7, index: 1, count: 2 });
    if (!two.run) throw new Error("waits");
    const last = nextLeg(two.run);
    expect(last.leg).toEqual(legOf(1280, null, 2000, 2400));
    expect(arriveAt(last.run, last.run.leg)).toEqual({ run: null, wait: null, stale: false });
  });

  it("takes no end of a leg twice: a touch that brought the card to its stop leaves the leg's own end stale", () => {
    const moving = nextLeg(begun).run;
    const touched = jumpLeg(moving);
    expect(touched.leg).toEqual(legOf(0, 380, 2000, 2400));
    expect(touched.wait).toEqual({ at: 7, index: 0, count: 2 });
    if (!touched.run) throw new Error("waits");
    // The animation's end, queued before the touch, comes after it.
    expect(arriveAt(touched.run, moving.leg)).toMatchObject({ stale: true, wait: null });
    expect(arriveAt(touched.run, moving.leg).run).toBe(touched.run);
  });

  it("ends the run when a touch comes after the last stop", () => {
    const one = arriveAt(nextLeg(begun).run, 1).run;
    const two = one && arriveAt(nextLeg(one).run, 2).run;
    if (!two) throw new Error("waits");
    expect(jumpLeg(nextLeg(two).run)).toMatchObject({ run: null, wait: null, leg: legOf(1280, null, 2000, 2400) });
  });
});

describe("holding a run that moves on by itself (Hold each card)", () => {
  const prev = layout([]);
  const next = layout([slot("spider", "staging", at(130, 10))]);
  const plan = revealPlan(motionsBetween(prev, next, () => null), prev, next, revealsOf(before, after, steps));

  it("stops each card at the end of its hold", () => {
    expect(holdStops(plan.visits)).toEqual([HOLD_END, REVEAL_TURN + HOLD_END]);
  });

  it("starts from where the clocks are, at the card shown now or, once it is on its way, at the next one", () => {
    const stops = holdStops(plan.visits);
    const held = nextLeg(startRun(3, stops, 5000, 5000, 900));
    expect(held.leg).toEqual(legOf(900, HOLD_END, 5000, 5000));
    expect(arriveAt(held.run, held.run.leg).wait).toEqual({ at: 3, index: 0, count: 2 });
    const later = nextLeg(startRun(3, stops, 5000, 5000, HOLD_END + 50));
    expect(arriveAt(later.run, later.run.leg).wait).toEqual({ at: 3, index: 1, count: 2 });
    // Past the last stop the run only runs on to its end.
    expect(arriveAt(nextLeg(startRun(3, stops, 5000, 5000, 4900)).run, 1)).toEqual({ run: null, wait: null, stale: false });
  });
});

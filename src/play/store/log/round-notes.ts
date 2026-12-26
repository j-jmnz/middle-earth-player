// What the Log needs beside a round's steps, kept with them as each move is folded in (rounds.ts): the phase and the attack each step belongs to, the threat it left, the player's own moves,
// which no engine step tells (a card played, the travel), and the tables the round started and ended on, for its summary. Pure.
import type { EngineStep, PlayerIntent, ReduceContext, ScenarioState } from "../../../rules/engine/reduce.ts";
import { phaseAt, placesOf, threatSetsOf, type ThreatSet } from "../../../rules/engine/step-notes.ts";

export type Phase = ScenarioState["phase"];

/** Where a step stands: its phase, whether it belongs to the attack before it, and the seat's threat after a threat step. */
export type Place = { phase: Phase; fight: boolean; threat?: number };

/** A move of a player the Log lists before the steps it made. `at`: the index of its first step in the round. `inHand`: the card it used was in the hand. */
export type LogMove = { at: number; seat: number; together: boolean; inHand: boolean; intent: PlayerIntent } & Pick<Place, "phase" | "fight">;

/** A threat dial a card set to a number, which no step tells. `at`: the index of the step after it in the round. */
export type DialSet = ThreatSet & Pick<Place, "phase" | "fight">;

/** `places` runs beside the round's steps. `start` and `end` are the tables of the round, `end` null while it is played. */
export type RoundNotes = { places: readonly Place[]; moves: readonly LogMove[]; sets: readonly DialSet[]; start: ScenarioState | null; end: ScenarioState | null };

export const NO_NOTES: RoundNotes = { places: [], moves: [], sets: [], start: null, end: null };

// The moves with a line of their own. The others show in the steps they make (a commitment, an engagement, an attack) or change nothing (a pass, a hand kept, no travel).
const LISTED: ReadonlySet<PlayerIntent["type"]> = new Set(["Mulligan", "PlayCard", "Trigger", "Travel"]);

const phaseOn = (state: ScenarioState, ctx?: ReduceContext): Phase => (ctx ? phaseAt(state, ctx) : state.phase);

/** The places of the steps `from` up to `to` of the list a reduce returned, read from `before`, the table those steps started on, and the dials set among them, for a round that holds `held` steps already. */
export function placed(steps: readonly EngineStep[], from: number, to: number, before: ScenarioState, held: number, ctx?: ReduceContext): Pick<RoundNotes, "places" | "sets"> {
  // A dial set as the round rose is the finished round's.
  const dials = threatSetsOf(steps).filter((dial) => (from === 0 || dial.at > from) && dial.at <= to);
  const noted = placesOf(steps);
  const threats = new Map(before.seats.map((seat, at) => [at, seat.threat]));
  let phase = phaseOn(before, ctx);
  let fight = before.pendingAttack != null;
  let next = noted.findIndex((place) => place.at >= from);
  let turned = 0;
  const places = steps.slice(from, to).map((step, offset): Place => {
    for (; turned < dials.length && (dials[turned]?.at ?? 0) <= from + offset; turned += 1) threats.set(dials[turned]!.seat, dials[turned]!.now);
    for (; next >= 0 && next < noted.length && (noted[next]?.at ?? 0) <= from + offset; next += 1) {
      phase = noted[next]?.phase ?? phase;
      fight = noted[next]?.fighting ?? fight;
    }
    if (step.kind === "attack") fight = true;
    if (step.kind !== "threat") return { phase, fight };
    const threat = Math.max(0, (threats.get(step.seat) ?? 0) + step.amount);
    threats.set(step.seat, threat);
    return { phase, fight, threat };
  });
  // A dial stands where the step after it does, or the last one.
  const at = (dial: ThreatSet): Place => places[dial.at - from] ?? places.at(-1) ?? { phase, fight };
  return { places, sets: dials.map((dial) => ({ ...dial, at: held + dial.at - from, phase: at(dial).phase, fight: at(dial).fight })) };
}

/** The move's own line, or null for one the steps tell. `at`: the steps of the round before it. */
export function listedMove(intent: PlayerIntent | null, before: ScenarioState, at: number, ctx?: ReduceContext): LogMove | null {
  if (!intent || !LISTED.has(intent.type)) return null;
  const inHand = "cardId" in intent && before.cards[intent.cardId]?.zone === "hand";
  return { at, seat: before.activeSeat, together: before.seatCount > 1 && !before.separate, inHand, intent, phase: phaseOn(before, ctx), fight: before.pendingAttack != null };
}

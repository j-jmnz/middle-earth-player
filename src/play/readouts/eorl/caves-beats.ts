// Rules: alep.caves-movement, alep.search-this-cave, alep.caves-map-setup, rr.step-3-4 (data/rules/entries.json); ledger lines 304138:A:2, 304142:B:1, 304143:A:1, 304112:A:2, 304111:A:2, 304129:A:2. The banner groups one intent tells of The Glittering Caves' map that no
// other line of the last move tells (the progress a stage put on a cave is the engine's `progress` step): a token's move (the engine's `caveMove` step), a cave searched (its clue is revealed and the cave its corner names takes a damage token) or damaged by a clue the encounter deck revealed, Helm's token moving, Helm flipping, the Horn found and revealed and two caves swapping places.
// Read from the two states of the intent. Empty in any other scenario. Pure.
import type { EngineStep } from "../../../rules/core/intents.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { cluesOn } from "../../../rules/families/eorl/caves/condition.ts";

const HELM = "304112";
const HORN = "304111";

type Beat = { rank: number; title: string; tone: "good" | "bad" | "plain"; lines: readonly string[] };

const plural = (count: number, one: string, many = `${one}s`): string => `${count} ${count === 1 ? one : many}`;
const who = (game: ScenarioState, seat: number): string => (game.seatCount > 1 ? `Player ${seat + 1}` : "The player");
const helmOf = (game: ScenarioState) => Object.values(game.cards).find((card) => card.code === HELM && card.zone === "staging");

/** The groups the intent's two states and steps tell of the Caves Map, in the order a player reads them. */
export function cavesBeats(before: ScenarioState, after: ScenarioState, nameOf: (cardId: string) => string, steps: readonly EngineStep[]): readonly Beat[] {
  const was = before.caves;
  const now = after.caves;
  if (!was || !now || after.scenarioId !== "the-glittering-caves") return [];
  const beats: Beat[] = [];
  const moves = steps.flatMap((step) => (step.kind === "caveMove" ? [step] : []));
  if (moves.length > 0) beats.push({ rank: 7, title: "Token moved", tone: "plain", lines: moves.map((step) => `${who(after, step.seat)} moves from ${nameOf(step.from)} to ${nameOf(step.to)}`) });
  // A cave takes its damage token from a search or from a clue the encounter deck revealed, so the word is "damaged". A search names the cave that lost its clue, the clue and the cave the clue's corner names.
  const damaged = now.cells.filter((id) => (before.cards[id]?.damage ?? 0) === 0 && (after.cards[id]?.damage ?? 0) > 0);
  const lost = now.cells.filter((id) => cluesOn(before, id).length > cluesOn(after, id).length);
  const left = now.cells.filter((id) => (after.cards[id]?.damage ?? 0) === 0).length;
  const searched = lost.length === 1 ? lost[0] : undefined;
  const clue = searched ? cluesOn(before, searched)[0] : undefined;
  if (searched && clue) {
    const corner = damaged.map((id) => `Its corner names ${nameOf(id)}, which takes a damage token`);
    beats.push({ rank: 7, title: "Cave searched", tone: "good", lines: [`${nameOf(searched)} is searched: its clue, ${nameOf(clue)}, is revealed`, ...corner, plural(left, "undamaged cave") + " left"] });
  } else if (damaged.length > 0) {
    beats.push({ rank: 7, title: "Cave damaged", tone: "good", lines: damaged.map((id) => `${nameOf(id)} takes a damage token. ${plural(left, "undamaged cave")} left`) });
  }
  if (was.helm != null && now.helm != null && was.helm !== now.helm) beats.push({ rank: 7, title: "Helm moves", tone: "bad", lines: [`Helm Hammerhand moves from ${nameOf(was.helm)} to ${nameOf(now.helm)}`] });
  const flipped = helmOf(before) && helmOf(after) && helmOf(before)?.face !== helmOf(after)?.face ? helmOf(after) : undefined;
  if (flipped) beats.push({ rank: 7, title: "Helm flips", tone: "bad", lines: [`Helm Hammerhand flips to his ${flipped.face === "B" ? "Engaged" : "Stalking"} side`] });
  if (was.horn == null && now.horn != null) beats.push({ rank: 7, title: "Helm's Horn", tone: "good", lines: [`Helm's Horn is attached facedown to ${nameOf(now.horn)}. All players must be there before it is searched`] });
  const horn = Object.values(after.cards).find((card) => card.code === HORN && card.zone === "staging" && before.cards[card.id]?.zone !== "staging");
  if (horn) beats.push({ rank: 7, title: "Helm's Horn", tone: "bad", lines: ["Helm's Horn is revealed. Player tokens cannot move"] });
  const moved = now.cells.flatMap((id, at) => (was.cells[at] !== id ? [id] : []));
  if (moved.length === 2 && now.cells.length === was.cells.length && moved.every((id) => was.cells.includes(id))) beats.push({ rank: 7, title: "Caves swap", tone: "plain", lines: [`${nameOf(moved[0] ?? "")} and ${nameOf(moved[1] ?? "")} swap places`] });
  return beats;
}

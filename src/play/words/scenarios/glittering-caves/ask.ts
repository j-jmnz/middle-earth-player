// Rules: alep.caves-map-setup, alep.caves-movement, alep.caves-adjacent-connected, alep.search-this-cave, rr.first-player, rr.cost (data/rules/entries.json); ledger lines 304142:A:1, 304142:B:1, 304143:B:1, 304115:A:1, 304116:A:2, 304127:A:1, 304129:A:2, 304137:A:2, 304138:A:1 and the Forced and Travel lines of the twelve caves.
// The questions The Glittering Caves' engine asks itself, worded from the table: the swap or pass of the Setup, the cave a token moves to, the cave Wonders of Aglarond or the stage puts progress on, the cards a cave's cost takes and the player Helm attacks. A row names a cave by its
// name and its place in the grid ("row 2, column 3"), since the caves are dealt at random. Pure: it reads the game and never changes it. The record's own Picks and Chooses are worded in src/play/words/asks/the-glittering-caves.ts.
import type { Instruction } from "../../../../catalog/boundary.ts";
import { characters } from "../../../../rules/combat/combat.ts";
import { livingSeats, type ScenarioState } from "../../../../rules/core/state.ts";
import { MAX_SWAPS } from "../../../../rules/families/eorl/caves/setup.ts";
import { caveOfSeat, cellOf, distance } from "../../../../rules/families/eorl/caves/map.ts";
import type { ReduceContext } from "../../../../rules/interpret/interpret.ts";
import type { AskedWords } from "../../asks.ts";
import type { ChoiceNames } from "../../choice.ts";
import { plural } from "../../list.ts";
import { seatSays } from "../../seat.ts";
import { arrivalLine, arrivalThreat, eliminationCaution, stepsFrom } from "./arrival.ts";

/** Where a cave lies in the grid of 4 columns and 3 rows: "row 2, column 3". */
export function placeOf(game: ScenarioState, id: string): string {
  const cell = game.caves ? cellOf(game.caves, id) : null;
  return cell ? `row ${cell.row + 1}, column ${cell.col + 1}` : "off the map";
}

/** The tokens on a cave: "Player 1's token and Helm". Empty when none stands there. */
export function tokensOn(game: ScenarioState, id: string): string {
  const caves = game.caves;
  if (!caves) return "";
  const names = livingSeats(game).filter((seat) => caves.at[seat] === id).map((seat) => `Player ${seat + 1}'s token`);
  return [...names, ...(caves.helm === id ? ["Helm"] : [])].join(" and ");
}

const capital = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
type Row = { label: string; detail: string | null; confirm?: string };
const rowOf = (label: string, detail: string | null, confirm?: string): Row => ({ label, detail, ...(confirm ? { confirm } : {}) });

// What a cave holds, as a row's second line: the tokens on it and its progress, then "Damaged." for a cave with a damage token (the one word the map, the legend and the banner use).
function holds(game: ScenarioState, id: string): string {
  const card = game.cards[id];
  const parts = [tokensOn(game, id), (card?.progress ?? 0) > 0 ? `${card?.progress} progress` : ""].filter((part) => part !== "");
  return [parts.length > 0 ? `Holds ${parts.join(", ")}.` : "", (card?.damage ?? 0) > 0 ? "Damaged." : ""].filter((part) => part !== "").join(" ");
}

function caveRows(game: ScenarioState, options: readonly string[], names: ChoiceNames, more: (id: string) => string): Record<string, Row> {
  return Object.fromEntries(options.map((id) => [id, rowOf(`${names.card(id)}, ${placeOf(game, id)}`, [more(id), holds(game, id)].filter((part) => part !== "").join(" ") || null)]));
}

// The Setup's swap turn: a row for each adjacent pair and one to pass.
function swapAsk(game: ScenarioState, options: readonly string[], names: ChoiceNames): AskedWords {
  const says = seatSays(game);
  const made = game.caves?.setup?.swaps ?? 0;
  const rows: Record<string, Row> = {};
  for (const id of options) {
    const [kind, first = "", second = ""] = id.split(":");
    // The pair is told in grid order, left to right and top to bottom.
    const [a, b] = (game.caves?.cells.indexOf(first) ?? 0) <= (game.caves?.cells.indexOf(second) ?? 0) ? [first, second] : [second, first];
    rows[id] = kind === "swap" ? rowOf(`Swap ${names.card(a)} and ${names.card(b)}`, `${names.card(a)} (${placeOf(game, a)}) and ${names.card(b)} (${placeOf(game, b)}) trade places.`) : rowOf("Pass: keep the caves as they are", "The swaps stop when every player passes in a row.", "Pass");
  }
  const left = MAX_SWAPS - made;
  // The why: every cave must join the top left cave by paths, or the Setup raises each player's threat and deals again (alep.caves-map-setup). Pass is the first row, and its button says Pass.
  const prompt = `choose two caves next to each other to swap, or pass. Every cave must join the top left cave by paths, or each player raises their threat by 1 and the caves are dealt again. ${plural(left, "swap")} left.`;
  return { verb: "Swap", prompt: says.say(prompt), ...says.owned, bare: true, first: "pass", rows };
}

// The cave a token moves to: how far it may go, what a move there brings and what each cave holds. A move that raises the threat to the elimination level arms the confirm.
function moveAsk(game: ScenarioState, options: readonly string[], names: ChoiceNames, to: string): AskedWords {
  const says = seatSays(game);
  const here = caveOfSeat(game, says.seat);
  const from = here ? names.card(here) : "your cave";
  const reach = to === "connected" ? `a cave connected to ${from}` : to === "adjacent" ? `a cave next to ${from}` : `a cave up to 2 caves away from ${from}`;
  const detail = (id: string): string => {
    const steps = game.caves && here ? distance(game.caves, here, id) : null;
    return [to === "connected" || steps == null ? "" : stepsFrom(steps, from), arrivalLine(game, id)].filter((part) => part !== "").join(" ");
  };
  const cautions = Object.fromEntries(options.flatMap((id) => {
    const caution = eliminationCaution(game, says.seat, arrivalThreat(game, id));
    return caution ? [[id, caution]] : [];
  }));
  return { verb: "Move", title: "Move your token", prompt: says.say(`choose ${reach} to move your token to.`), ...says.owned, ...(Object.keys(cautions).length > 0 ? { cautions } : {}), rows: caveRows(game, options, names, detail) };
}

// How far a cave is from the nearest living player's token, in steps; null with no token on the map.
function awayFromPlayers(game: ScenarioState, id: string): { steps: number; seat: number } | null {
  const caves = game.caves;
  const found = livingSeats(game).flatMap((seat) => {
    const at = caves?.at[seat];
    const steps = caves && at ? distance(caves, id, at) : null;
    return steps == null ? [] : [{ steps, seat }];
  });
  return found.sort((a, b) => a.steps - b.steps)[0] ?? null;
}

// A cave that takes progress: Wonders of Aglarond's 4, or the stage's split, one point at a time.
function progressAsk(game: ScenarioState, options: readonly string[], names: ChoiceNames, instruction: Extract<Instruction, { verb: "PlaceProgressOnCave" | "DistributeCaveProgress" }>): AskedWords {
  const stage = game.questStage ? names.card(game.questStage) : "The stage";
  const text =
    instruction.verb === "PlaceProgressOnCave"
      ? `Choose a cave that holds no player token to place ${plural(instruction.amount, "progress token")} on. Helm's token does not count.`
      : `${stage} places no progress on itself: ${plural(instruction.amount, "progress token")} ${instruction.amount === 1 ? "is" : "are"} left to place on ${instruction.any === true ? "any cave" : "a cave that holds a player token"}, one at a time. Choose the cave that takes 1.`;
  return { verb: "Place", prompt: text, rows: caveRows(game, options, names, () => "") };
}

const TYPES: Readonly<Record<string, string>> = { ally: "Ally", attachment: "Attachment", event: "Event" };

/** The words of a question the Glittering Caves' engine asks, or null when the instruction is not one of its verbs. */
export function cavesAsk(instruction: Instruction, options: readonly string[], game: ScenarioState, ctx: ReduceContext, names: ChoiceNames, source: string | null): AskedWords | null {
  const says = seatSays(game);
  const card = source ? names.card(source) : "This cave";
  switch (instruction.verb) {
    case "SetUpCavesMap":
      return swapAsk(game, options, names);
    case "MovePlayerToken":
      return moveAsk(game, options, names, instruction.to);
    case "PlaceProgressOnCave":
    case "DistributeCaveProgress":
      return progressAsk(game, options, names, instruction);
    case "NameAndDiscardMatch": {
      const naming = instruction.type == null;
      const labels = Object.fromEntries(options.map((id) => [id, TYPES[id] ?? capital(id)]));
      const text = naming
        ? `${card}: name a card type. A card is then discarded at random from your hand: if it has the type and the sphere you name, this cave is searched.`
        : `${card}: you named ${instruction.type}. Name a sphere. A card is then discarded at random from your hand: if it is ${instruction.type === "event" ? "an" : "a"} ${instruction.type} of that sphere, this cave is searched.`;
      return { verb: "Name", prompt: says.say(text), ...says.owned, labels };
    }
    case "RevealChosenTreachery":
      return { verb: "Reveal", prompt: says.say(`${card}: choose a treachery card in the encounter discard pile to reveal, as if it came from the encounter deck.`), ...says.owned };
    case "DiscardCostly":
      return {
        verb: "Discard",
        prompt: says.say(instruction.which === "highest" ? `${card}: choose the ally or attachment you control to discard, among those with the highest printed cost. A search of this cave follows.` : `${card}: choose an ally or attachment you control with a printed cost of 2 or more to discard.`),
        ...says.owned,
      };
    case "DiscardCharactersUntil": {
      const over = Math.max(1, characters(game, says.seat, ctx.cards).length - instruction.max);
      return { verb: "Discard", prompt: says.say(`${card}: choose a character you control to discard. ${plural(over, "more character")} must go before you control ${instruction.max} or fewer.`), ...says.owned };
    }
    case "DiscardAttachmentsUntil":
      return { verb: "Discard", prompt: says.say(`${card}: choose an attachment you control to discard. No character you control may keep more than ${instruction.max} attachments.`), ...says.owned };
    case "DiscardOneAttachmentEach": {
      const host = options[0] ? game.cards[options[0]]?.host : null;
      return { verb: "Discard", prompt: says.say(`${card}: choose 1 attachment on ${host ? names.card(host) : "a character you control"} to discard. Each character you control with an attachment loses 1.`), ...says.owned };
    }
    case "AttachToCave":
      return { verb: "Attach", prompt: `${card}: choose a cave to attach it to, faceup. A player at that cave may discard it to swap the cave with a cave next to it.`, rows: caveRows(game, options, names, () => "") };
    case "SwapCaves": {
      const host = source ? game.cards[source]?.host : null;
      return { verb: "Swap", prompt: says.say(`${card}: choose a cave next to ${host ? names.card(host) : "the attached cave"} to swap places with it. Tokens, progress, damage and attachments go with their caves.`), ...says.owned, rows: caveRows(game, options, names, () => "") };
    }
    case "HelmAttacks": {
      const top = Math.max(0, ...options.map((id) => game.seats[Number(id.slice(5))]?.threat ?? 0));
      const labels = Object.fromEntries(options.map((id) => [id, `Player ${Number(id.slice(5)) + 1}, threat ${game.seats[Number(id.slice(5))]?.threat ?? 0}`]));
      return { verb: "Attack", prompt: `Helm Hammerhand attacks the player at his cave with the highest threat. Players there are tied at ${top}: choose which one he attacks.`, labels };
    }
    case "MoveHelm": {
      if (options.every((id) => id.startsWith("seat:"))) {
        const labels = Object.fromEntries(options.map((id) => [id, `Player ${Number(id.slice(5)) + 1}`]));
        return { verb: "Choose", prompt: "Several players are at Helm Hammerhand's cave. Choose the one that counts: Helm moves to the cave of the next player after that player.", labels };
      }
      // Helm's move is the engine's, not the player's: the title and the button say so, and each row says how far its cave is from the nearest player.
      const rows = Object.fromEntries(
        options.map((id) => {
          const near = awayFromPlayers(game, id);
          const far = near ? `${capital(plural(near.steps, "step"))} from ${game.seatCount > 1 ? `Player ${near.seat + 1}` : "the player"}.` : "";
          return [id, rowOf(`Helm to ${names.card(id)}, ${placeOf(game, id)}`, [far, holds(game, id)].filter((part) => part !== "").join(" ") || null)];
        }),
      );
      return { verb: "Move Helm", title: "Move Helm", prompt: "Helm Hammerhand moves 1 cave toward the nearest player. Caves tie: choose his cave.", rows };
    }
    default:
      return null;
  }
}

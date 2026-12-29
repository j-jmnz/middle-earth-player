// Rules: rr.initiating-abilities-playing-cards, rr.triggered-ability (data/rules/entries.json).
//
// Which part of an event's own condition does not hold now, in the player's words: the phase it is played in, or the characters it
// needs. The condition is the effect record's; one with no short sentence gives null, and why.ts keeps its general words.
import type { Condition } from "../../../catalog/boundary.ts";
import type { ReduceContext, ScenarioState } from "../../../rules/engine/reduce.ts";
import { holds, type Scope } from "../../../rules/interpret/conditions.ts";
import { effectsOf } from "../../../rules/windows/listen.ts";
import { article } from "../../words/list.ts";

const CHARACTERS: Readonly<Record<string, readonly [one: string, many: string]>> = { hero: ["hero", "heroes"], ally: ["ally", "allies"], character: ["character", "characters"] };
// A pick with another key (an engaged enemy, a title, a stat) asks for more than the sentence would say.
const SAID_KEYS: ReadonlySet<string> = new Set(["type", "control", "state", "trait"]);

// The parts of a condition that must all hold.
function parts(condition: Condition): readonly Condition[] {
  return condition.kind === "all" ? condition.conditions.flatMap(parts) : [condition];
}

// "You need 2 ready allies.", "You need a Silvan ally." for a count of the player's own characters, else null.
function needWords(part: Condition): string | null {
  if (part.kind !== "canPick" && part.kind !== "count") return null;
  const pick: Readonly<Record<string, unknown>> = part.pick;
  const words = CHARACTERS[String(pick.type)];
  if (!words || pick.control !== "you" || Object.keys(pick).some((key) => !SAID_KEYS.has(key))) return null;
  if (pick.state != null && pick.state !== "ready") return null;
  const min = part.kind === "canPick" ? 1 : part.min;
  if (min == null || min < 1 || (part.kind === "count" && part.max != null)) return null;
  const kind = [pick.state === "ready" ? "ready" : null, typeof pick.trait === "string" ? pick.trait : null, min === 1 ? words[0] : words[1]].filter((word) => word != null).join(" ");
  return `You need ${min === 1 ? article(kind) : `${min} ${kind}`}.`;
}

/** Why the event's own condition refuses it now, or null when no short sentence says it. */
export function eventWhy(game: ScenarioState, ctx: ReduceContext, cardId: string): string | null {
  const effects = effectsOf(ctx, game.cards[cardId]?.code ?? "");
  const scope: Scope = { actor: game.activeSeat, sourceId: cardId, returned: 0 };
  const failing = (condition: Condition): readonly Condition[] => parts(condition).filter((part) => !holds(game, part, scope, ctx));
  const actions = effects.filter((effect) => effect.timing === "action" && effect.fromDiscard !== true);
  const unmet = actions.map((effect) => (effect.condition ? failing(effect.condition) : []));
  // The phase first: until it comes nothing else about the card matters. Two Actions of different phases have no one phase to name.
  const phases = new Set(unmet.map((list) => list.flatMap((part) => (part.kind === "phase" ? [part.is] : []))[0] ?? null));
  const [phase] = phases;
  if (phases.size === 1 && phase != null) return `It's played in the ${phase.toLowerCase()} phase.`;
  const restrictions = effects.flatMap((effect) => (effect.timing === "constant" ? effect.instructions : [])).flatMap((instruction) => (instruction.verb === "PlayOnlyIf" ? failing(instruction.condition) : []));
  const [first] = [...restrictions, ...(unmet.length === 1 ? (unmet[0] ?? []) : [])];
  return first ? needWords(first) : null;
}

// Rules: alep.the-mirror-of-galadriel-deserter, alep.turncoat, alep.faq-the-mirror-of-galadriel-the-one-ring (data/rules/entries.json); ledger lines 505057:A:1, 505058:A:2, 505044:A:2 (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, Table).
// The pills of The Mirror of Galadriel on a card: "Ring-lord" on the hero The One Ring bears, "Deserter" on a character whose Traits Sauron's text blanks (0 or 1 printed Willpower) and "Turncoat" on a character that fights for the Enemy (an enemy engaged with its former controller).
// The engine keeps each as a flag or a derived code; nothing here changes one. Ring-lord and Deserter are the Mirror's alone; Turncoat marks a turned character in any game (Fell Summer turns allies too). Pure.
import type { UnderMark } from "../card-effects.ts";
import { isTurnedCode } from "../../../rules/core/printed.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { flagged } from "../../../rules/core/state.ts";

const SPEECH: Readonly<Record<string, string>> = { "Ring-lord": "Ring-lord: bears The One Ring", Deserter: "Deserter: its Traits are blank", Turncoat: "Turncoat: fights for the Enemy" };

/** The pill of a card the Mirror marks, or null for any other card. */
export function mirrorMark(game: ScenarioState, cardId: string): UnderMark | null {
  const card = game.cards[cardId];
  if (!card) return null;
  const mirrored = game.mirror != null;
  const parts = [...(mirrored && flagged(game, cardId, "ringLord") ? ["Ring-lord"] : []), ...(mirrored && flagged(game, cardId, "blanksTraits") ? ["Deserter"] : []), ...(isTurnedCode(card.code) ? ["Turncoat"] : [])];
  if (parts.length === 0) return null;
  return { text: parts.join(" · "), loses: false, speech: parts.map((part) => SPEECH[part] ?? part).join(", "), short: parts.map((part) => part.slice(0, 1)).join(" "), clearName: true, startAt: true, ...(parts.join() === "Turncoat" ? { snug: true as const } : {}) };
}

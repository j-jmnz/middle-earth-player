// Rules: alep.faq-the-mirror-of-galadriel-decks, alep.the-mirror-of-galadriel-mirror-log, alep.faq-the-mirror-of-galadriel-the-one-ring (data/rules/entries.json); ledger lines 505019:A:2, 505005:B:1, 505044:A:2 (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, Table).
//
// The pieces The Mirror of Galadriel's records create, as top-bar dials in this order: the One Ring with its Ring-lord and the Villain (first: it holds the loss, and a short bar scrolls the last dial out of view), the wave decks (the one Siege of Middle-earth reveals from, with the Villain deck beside it) and the Mirror log against B (each player's own count). The decks lie out of play
// and have no place on the table, as The Hobbit's stage piles; the logs are saved data the cards read. The engine decided every number; nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { flagged, inPlay, type ScenarioState } from "../../../rules/core/state.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { MIRROR_SCENARIO, WAVE_ZONES, type WaveName } from "../../../rules/families/alep-standalone/mirror/types.ts";

import { boonsWords, DECK_NAMES, deckLine, logLine, ringWords, wavesWords } from "./mirror-words.ts";
import type { TableDial } from "../dials.ts";

const RING = "505044";
const DECKS = ["wave1", "wave2", "villain"] as const satisfies readonly WaveName[];

const who = (game: ScenarioState, seat: number): string | null => (game.seatCount > 1 ? `Player ${seat + 1}` : null);

/** The dials The Mirror of Galadriel's records hold now: none in any other scenario. */
export function mirrorDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  if (game.scenarioId !== MIRROR_SCENARIO || game.mirror == null) return [];
  const dials: TableDial[] = [];
  const ring = Object.values(game.cards).find((card) => card.code === RING && inPlay(card.zone));
  if (ring) {
    const bearer = ring.host ? game.cards[ring.host] : undefined;
    const lord = Object.values(game.cards).find((card) => card.controller != null && inPlay(card.zone) && flagged(game, card.id, "ringLord"));
    const tempting = ring.face !== "B";
    const name = bearer ? nameOf(bearer.code) : "no card";
    const note = ringWords(name, tempting);
    const lines = [`Bearer: ${name}`, ...(lord?.controller != null ? [`Ring-lord player: ${who(game, lord.controller) ?? "you"}`] : []), `The One Ring: ${ring.exhausted ? "exhausted" : "ready"}, ${tempting ? "Tempting" : "Claimed"} side`];
    const villains = Object.values(game.cards).filter((card) => inPlay(card.zone) && printedOf(ctx.cards, card.code).traits.includes("Villain"));
    const commanders = Object.values(game.cards).filter((card) => inPlay(card.zone) && printedOf(ctx.cards, card.code).traits.includes("Commander")).map((card) => nameOf(card.code));
    for (const villain of villains) lines.push(`Villain: ${nameOf(villain.code)}, ${villain.damage} damage${commanders.length > 0 ? `. Commanders in play: ${commanders.join(", ")}` : ""}`);
    dials.push({ id: "mirror-ring", testID: "mirror-ring", label: "Ring", name: "The One Ring and the Ring-lord", value: 1, word: tempting ? "Free" : "Held", note, foot: note, lists: [{ heading: "The One Ring", lines }] });
  }
  const held = DECKS.filter((deck) => game.piles?.[WAVE_ZONES[deck]] !== undefined);
  if (held.length > 0) {
    const sizeOf = (deck: WaveName): number => game.piles?.[WAVE_ZONES[deck]]?.length ?? 0;
    const current = game.mirror.current;
    const left = current ? sizeOf(current) : 0;
    const note = wavesWords(current, left);
    dials.push({ id: "mirror-waves", testID: "mirror-waves", label: "Waves", name: "Cards in the current wave deck", value: left, note, foot: note, lists: [{ heading: "Decks", lines: held.map((deck) => deckLine(DECK_NAMES[deck], sizeOf(deck), deck === current)) }], ...(current != null && left === 0 ? { warn: { level: "near" as const, words: "The wave deck is empty." } } : {}) });
  }
  const logs = game.mirror.log ?? [];
  if (logs.some((log) => log.length > 0)) {
    const seats = Array.from({ length: game.seatCount }, (_, seat) => logs[seat] ?? []);
    const counts = seats.map((log) => log.length);
    const note = boonsWords(counts);
    dials.push({ id: "mirror-boons", testID: "mirror-boons", label: "Boons", name: "Boons in the Mirror log (B)", value: counts.reduce((sum, count) => sum + count, 0), ...(counts.length > 1 ? { word: counts.join(" · ") } : {}), note, foot: note, lists: [{ heading: "Mirror log", lines: seats.map((log, seat) => logLine(who(game, seat), log.map(nameOf))) }] });
  }
  return dials;
}

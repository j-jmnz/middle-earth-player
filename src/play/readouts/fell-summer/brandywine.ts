// Rules: rr.restricted, rr.player-elimination, rr.active-location, alep.river-deck (data/rules/entries.json); ledger lines 310085:A:1 to A:3, 310086:A:2, 310086:B:2, 310099:A:1, 310107:A:2, 310108:B:3, 310109:B:3, 310110:B:1 to B:3 (docs/scenarios/fell-summer/the-brandywine-pursuit.md, Table).
//
// What the table shows of The Brandywine Pursuit beside its cards: each player's Raft on its threat dial (the cards it carries against its tokens), a dial for Drogo, a dial for the victory display the River stages need (the enemies left at Sarn Ford),
// the warning on the Pass that ends a round in which Drogo drowns, and the owner on a row of a pick between Rafts. The engine decided every number; nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { printedOf } from "../../../rules/core/printed.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { fallenBase } from "../../../rules/core/derived-card.ts";
import { flagged, inPlay, livingSeats, type CardInstance, type ScenarioState } from "../../../rules/core/state.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { raftLoad, raftOf, raftRoom } from "../../../rules/families/fellsummer/brandywine/raft.ts";
import { windowPoint } from "../../phases/rail.ts";
import { ownerWords } from "../../words/owner.ts";

import { dialPanel, type TableDial } from "../dials.ts";
import type { HandMark } from "../isengard.ts";
import * as words from "./brandywine-words.ts";

const SCENARIO = "the-brandywine-pursuit";
const DROGO = "310086";
const TORCH_WIELDER = "310099";
const ROPES = "310107";
const STAGES: Readonly<Record<string, number>> = { "310108": 3, "310109": 6 };
const SARN_FORD = "310110";

const stageCode = (game: ScenarioState): string => game.cards[game.questStage ?? ""]?.code ?? "";

const explored = (game: ScenarioState): boolean => flagged(game, "table", "brandywineActiveExplored");

/** What the Forced effects in play now take from the seat's Raft at the end of this round: the Raft's own, each Torch Wielder engaged with the player and each Unravelling Ropes. */
function roundLoss(game: ScenarioState, seat: number): number {
  const torches = (game.seats[seat]?.engaged ?? []).filter((id) => game.cards[id]?.code === TORCH_WIELDER).length;
  const ropes = game.staging.filter((id) => game.cards[id]?.code === ROPES).length;
  return (explored(game) ? 2 : 1) + torches + ropes * 2;
}

/** Each living seat's mark while its Raft is in play. */
export function brandywineHands(game: ScenarioState, ctx: ReduceContext): readonly HandMark[] {
  if (game.scenarioId !== SCENARIO) return [];
  return livingSeats(game).flatMap((seat) => {
    const raft = raftLoad(game, seat, ctx);
    if (!raft) return [];
    const load = raft.load.length;
    const loss = roundLoss(game, seat);
    const warn = words.raftWarning(load, raft.tokens, loss);
    const note = words.raftNote(ownerWords(game.seatCount, seat, true), load, raft.tokens, loss, explored(game));
    return [{ seat, label: words.raftLabel(game.seatCount > 1 ? seat : null, load, raft.tokens), short: words.raftShort(load, raft.tokens), note: warn ? `${warn.words} ${note}` : note, panel: note, ...(warn ? { warn } : {}) }];
  });
}

const drogo = (game: ScenarioState): CardInstance | undefined => Object.values(game.cards).find((card) => fallenBase(card.code) === DROGO && inPlay(card.zone));

/** Drogo's damage against his hit points: `last` when 1 more destroys him. */
function drogoState(game: ScenarioState, ctx: ReduceContext) {
  const card = drogo(game);
  if (!card) return null;
  const hitPoints = modifiedStat(game, card, "hitPoints", ctx.cards) || (printedOf(ctx.cards, card.code).health ?? 0);
  return { card, hitPoints, drowning: card.zone === "staging", last: card.damage + 1 >= hitPoints };
}

const someRoom = (game: ScenarioState, ctx: ReduceContext): boolean => livingSeats(game).some((seat) => raftRoom(game, seat, ctx));

function drogoDial(game: ScenarioState, ctx: ReduceContext): TableDial | null {
  const state = drogoState(game, ctx);
  if (!state) return null;
  const { card, hitPoints, drowning, last } = state;
  // Boating with no damage there is nothing to count, and the room goes to the Raft marks.
  if (!drowning && card.damage === 0) return null;
  const holder = card.controller == null ? "" : game.seatCount > 1 ? `Player ${card.controller + 1} controls` : "You control";
  const warn = drowning
    ? last
      ? { level: "critical" as const, words: someRoom(game, ctx) ? words.DROWNS_NOW : words.DROWNS_NO_ROOM }
      : { level: "near" as const, words: words.DROWNS_NEXT }
    : last
      ? { level: "near" as const, words: words.DROGO_HURT }
      : null;
  const note = drowning ? words.drogoDrowningNote(card.damage, hitPoints) : words.drogoBoatingNote(holder, card.damage, hitPoints);
  return {
    id: "brandywine-drogo",
    testID: "brandywine-drogo",
    label: drowning ? "Drowning" : "Drogo",
    name: "Damage on Drogo Baggins:",
    value: card.damage,
    limit: hitPoints,
    limitWords: "At that much damage Drogo leaves play and the players lose",
    ...(drowning ? { warms: true as const } : {}),
    ...(warn ? { warn } : {}),
    note,
    ...dialPanel(note, warn?.words),
    icon: "damage",
    cardId: card.id,
  };
}

const victoryLocations = (game: ScenarioState, ctx: ReduceContext): number => Object.values(game.cards).filter((card) => card.zone === "victory" && printedOf(ctx.cards, card.code).type === "location").length;

function riverDial(game: ScenarioState, ctx: ReduceContext): TableDial | null {
  const code = stageCode(game);
  const stage = game.questStage ?? undefined;
  if (code === SARN_FORD) {
    const enemies = game.staging.concat(game.seats.flatMap((seat) => seat.engaged)).filter((id) => printedOf(ctx.cards, game.cards[id]?.code ?? "").type === "enemy").length;
    const note = words.fordNote(enemies);
    return { id: "brandywine-ford", testID: "brandywine-ford", label: "Enemies", name: "Enemies in play. With none, the players win:", value: enemies, note, ...dialPanel(note), ...(stage ? { cardId: stage } : {}) };
  }
  const need = STAGES[code];
  if (!need) return null;
  const count = victoryLocations(game, ctx);
  const note = words.riverNote(count, need, explored(game));
  return {
    id: "brandywine-river",
    testID: "brandywine-river",
    label: "River",
    name: "River locations in the victory display:",
    value: count,
    limit: need,
    goal: true,
    limitWords: words.riverLimitWords(need),
    note,
    ...dialPanel(note),
    ...(stage ? { cardId: stage } : {}),
  };
}

/** The top-bar dials, in the order they are drawn: the River stages' count (Sarn Ford's enemies), then Drogo; Drogo stands first while he drowns. None in any other scenario. */
export function brandywineDials(game: ScenarioState, ctx: ReduceContext): readonly TableDial[] {
  if (game.scenarioId !== SCENARIO) return [];
  const dials = [riverDial(game, ctx), drogoDial(game, ctx)];
  return (drogo(game)?.zone === "staging" ? dials.reverse() : dials).filter((dial) => dial != null);
}

/** At the window before the round ends, with Drowning Drogo one damage from leaving play: what the Pass must say, and the sentence over the window. Else null. */
export function brandywineRoundEnd(game: ScenarioState, ctx: ReduceContext): { armed: string; note: string } | null {
  if (game.scenarioId !== SCENARIO || windowPoint(game)?.id !== "7.4") return null;
  const state = drogoState(game, ctx);
  if (!state?.drowning || !state.last) return null;
  return { armed: words.DROWNING_ARMED, note: someRoom(game, ctx) ? words.DROWNS_NOW : words.DROWNS_NO_ROOM };
}

/** The row of a Raft in a pick between several players' Rafts: whose it is, and what it holds. Undefined for any other row. */
export function brandywineRowLabel(game: ScenarioState, ctx: ReduceContext, id: string): string | undefined {
  if (game.scenarioId !== SCENARIO) return undefined;
  const card = game.cards[id];
  if (!card) return undefined;
  if (game.seatCount < 2 || card.controller == null || raftOf(game, card.controller, ctx.cards)?.id !== id) return undefined;
  return `Makeshift Raft \u00b7 Player ${card.controller + 1}'s, ${card.resources} tokens`;
}

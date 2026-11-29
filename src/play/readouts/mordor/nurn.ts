// Rules: rr.quest-advancement, rr.damage, rr.victory, rr.in-play-and-out-of-play (data/rules/entries.json); ledger lines 22148:A:2, 22159:A:1, 22159:B:2, 22159:B:3, 22160:B:2, 22158:A:2, 22161:A:1 (docs/scenarios/vengeance-of-mordor/the-fortress-of-nurn.md, Table).
//
// The numbers The Fortress of Nurn keeps in view: the Castle side quests in the victory display against the 3 stage 1B waits for (a goal dial), the damage on Thane Ulchor against the progress on stage 2B that caps it, his Threat X, the progress placed this round against the 4 The Dungeons of Dol Rhugar
// allows, and a mark on each seat for its cards facedown under the Castle side quests. Nothing here names a Storm the Castle card's B side. The engine decided every number (`modifiedStat`, `questCapTally`, the cards under a card); nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { inPlay, livingSeats } from "../../../rules/core/state.ts";
import type { CardInstance, ScenarioState } from "../../../rules/core/state.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { heldUnder } from "../../../rules/families/mordor/dial.ts";
import { frameScope, resolveAmount } from "../../../rules/interpret/amounts.ts";
import type { ReduceContext } from "../../../rules/interpret/interpret.ts";
import type { Amount } from "../../../catalog/boundary.ts";
import { fitsCaption } from "../../chrome/top-bar-layout.ts";
import { cardsOf, type TableDial } from "../dials.ts";
import type { HandMark } from "../isengard.ts";
import { roundCapDial } from "../round-cap.ts";
import { NURN, perSeat, STORMS } from "./nurn-cards.ts";
import { castlesFullWords, castlesLimitWords, castlesWords, deckLine, damageFullWords, damageLimitWords, damageWords, dungeonsWords, ulchorXWords, underMarkCaption, underMarkLabel, underMarkWords } from "./nurn-words.ts";

const ULCHOR = "22148";
const STAGE_ONE = "22159";
const STAGE_TWO = "22160";
const STAGES: ReadonlySet<string> = new Set([STAGE_ONE, STAGE_TWO]);
const DUNGEONS = "22158";
/** The Castle side quests in the victory display that let stage 1B be defeated. */
const CASTLES_AT = 3;

/** "The Castle side quests in the victory display", the engine's own count (either face is up there). */
const CASTLES: Amount = { count: { type: "card", control: "any", from: "victory", cardType: "encounter-side-quest", trait: "Castle" } };

const stagingOrEngaged = (card: CardInstance): boolean => card.zone === "staging" || card.zone === "engaged";

/** The dials the table holds now, most important first: Castles (stage 1) or the damage cap on Thane Ulchor (stage 2B), his Threat X, and the Dungeons' cap. None in any other scenario. */
export function nurnDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  if (game.scenarioId !== NURN) return [];
  const dials: TableDial[] = [];
  const stage = game.questStage ? game.cards[game.questStage] : undefined;
  const ulchor = cardsOf(game, ULCHOR).find(stagingOrEngaged);
  const castles = resolveAmount(game, CASTLES, frameScope(game, 0, stage?.id ?? null), ctx);
  if (stage?.code === STAGE_ONE) {
    const full = stage.progress >= modifiedStat(game, stage, "questPoints", ctx.cards);
    const under = Object.values(game.cards).filter((card) => STAGES.has(card.code)).flatMap((card) => heldUnder(game, card.id));
    dials.push({ id: "castles", testID: "nurn-castles", label: "Castles", name: "Castle side quests in the victory display:", value: castles, limit: CASTLES_AT, goal: true, limitWords: castlesLimitWords(), ...(full && stage.face === "B" ? { warn: { level: "near" as const, words: castlesFullWords(castles) } } : {}), cardId: stage.id, note: castlesWords(castles, stage.progress, modifiedStat(game, stage, "questPoints", ctx.cards), stage.face === "B" ? "B" : "A", deckLine(under.length, perSeat(game, under))) });
  }
  if (stage?.code === STAGE_TWO && stage.face === "B" && ulchor) {
    const hitPoints = modifiedStat(game, ulchor, "hitPoints", ctx.cards);
    const full = ulchor.damage >= stage.progress;
    dials.push({ id: "damage", testID: "nurn-damage", label: "Damage", name: `Damage on ${nameOf(ULCHOR)}, no more than the progress on the stage:`, value: ulchor.damage, ...(stage.progress > 0 ? { limit: stage.progress, limitWords: damageLimitWords(stage.progress) } : {}), ...(full ? { warn: { level: "near" as const, words: damageFullWords(stage.progress) } } : {}), cardId: stage.id, extra: [ulchor.id], note: damageWords(ulchor.damage, stage.progress, hitPoints) });
  }
  if (ulchor) {
    const x = modifiedStat(game, ulchor, "threat", ctx.cards);
    dials.push({ id: "ulchor", testID: "nurn-ulchor", label: "Ulchor", name: `Threat of ${nameOf(ULCHOR)}, X:`, value: x, cardId: ulchor.id, note: ulchorXWords(x, castles) });
  }
  const dungeons = cardsOf(game, DUNGEONS)[0];
  const cap = dungeons && stage ? roundCapDial(game, stage, nameOf(DUNGEONS), "nurn-dungeons", dungeonsWords) : null;
  if (cap && dungeons) dials.push({ ...cap, label: "Dungeons", short: `Cap ${cap.limit ?? ""}`, cardId: dungeons.id });
  return dials;
}

/** The facedown cards of a seat under each card of the codes, in play or not. */
function heldBy(game: ScenarioState, seat: number, codes: ReadonlySet<string>, onlyInPlay: boolean): number {
  return Object.values(game.cards).filter((card) => codes.has(card.code) && (!onlyInPlay || inPlay(card.zone))).reduce((sum, card) => sum + heldUnder(game, card.id).filter((id) => game.cards[id]?.owner === seat).length, 0);
}

/** Each living seat's mark: its cards facedown under the Castle side quests ("P1 · Under 32", solo "Under 32"); the note adds the cards under the quest deck. Never a title. None before any card lies there and in any other scenario. */
export function nurnHands(game: ScenarioState): readonly HandMark[] {
  if (game.scenarioId !== NURN) return [];
  const marks: HandMark[] = [];
  for (const seat of livingSeats(game)) {
    const castle = heldBy(game, seat, STORMS, true);
    const deck = heldBy(game, seat, STAGES, false);
    if (castle + deck === 0) continue;
    const label = underMarkLabel(game.seatCount > 1 ? seat : null, castle);
    // The caption says the seat when the whole label fits under the disc; the bare "Under 32" stands in only when it does not.
    marks.push({ seat, label, ...(fitsCaption(label) ? {} : { short: underMarkCaption(castle) }), note: underMarkWords(game.seatCount, seat, castle, deck) });
  }
  return marks;
}

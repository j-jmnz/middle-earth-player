// Rules: rr.damage, rr.constant-ability, rr.reveal, rr.objective-cards (data/rules/entries.json); ledger lines 305168:A:1, 305168:A:2, 305179:A:1, 305180:B:2, 305165:B:1, 305166:B:1, 305167:B:1 (docs/scenarios/oaths-of-the-rohirrim/mustering-of-the-rohirrim.md, Table).
// The pieces Mustering of the Rohirrim holds on the table: the Massing dial (the damage tokens on Massing at the Isen against 5, the Massing cards left), the Mustering dial (the side quests set aside, in play or flipped), the Foes dial (the Traitors and Assassins in play or set aside),
// the preview of Massing at the Isen, the beats of a Massing reveal, a flip, an engagement and Bitter Betrayal, and the Defeat note. The engine decided every number (the `damage` on the card, the set-aside cards, the `face` of a side quest); nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { inPlay, type CardInstance, type ScenarioState } from "../../../rules/core/state.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";

import type { TableDial } from "../dials.ts";
import {
  BETRAYAL_TITLE, FOES_FOOT, FOES_LABEL, FOES_TITLE, MASSING_BEAT_TITLE, MASSING_FOOT, MASSING_LABEL, MASSING_LIMIT, MASSING_LOSS_REASON, MASSING_TITLE, MUSTERING_FOOT, MUSTERING_LABEL, MUSTERING_LIMIT_WORDS, MUSTERING_FOES_TITLE, MUSTERING_SHORT, MUSTERING_TITLE, TRAITOR_TITLE,
  betrayalEnemyLine, betrayalGoneLine, engagesLine, flipLine, foeEntry, foesNote, massingDetail, massingDiscWords, massingEmptyWords, massingLimitWords, massingLines, massingLossNote, massingLostLine, massingNearWords, massingPanel, massingRevealLine, movesLine, musteringDiscWords, musteringNote, questEntry, type QuestStatus,
} from "./massing-words.ts";

const SCENARIO = "mustering-of-the-rohirrim";
export const ISEN = "305168";
const MASSING_CODES = ["305155", "305156", "305157", "305158", "305159"];
const SIDE_QUESTS = ["305165", "305166", "305167"];
const STAGE_1 = "305179";
const BITTER_BETRAYAL = "305157";
const ASSASSINS = ["305161", "305162", "305163"];
const TRAITORS = ["305170", "305171", "305172", "305173"];
/** What a card's side B prints (name, type, traits), read from the card data: the beats name a flipped side quest by its back. */
export type BackOf = (cardId: string) => { readonly name: string | null; readonly typeName?: string; readonly traits?: readonly string[] } | undefined;

// What the flipped side B is, in the words of the line that says it flipped (305165:B:1 an objective ally the first player controls, 305166:B:1 a Mount objective, 305167:B:1 a Condition objective).
function flippedAs(back: ReturnType<BackOf>): string {
  if (back?.typeName === "Objective Ally") return "an objective ally under the first player's control";
  const trait = back?.traits?.[0];
  return trait != null ? `a${/^[AEIOU]/.test(trait) ? "n" : ""} ${trait} objective` : "an objective";
}

/** Whether the game is Mustering of the Rohirrim: every piece below is empty in any other game. */
export const live = (game: ScenarioState): boolean => game.scenarioId === SCENARIO;

const cardsWith = (game: ScenarioState, codes: readonly string[]): CardInstance[] => Object.values(game.cards).filter((card) => codes.includes(card.code));
const isen = (game: ScenarioState): CardInstance | undefined => Object.values(game.cards).find((card) => card.code === ISEN && inPlay(card.zone));

/** The Massing cards still set aside: the Massing deck (the Setup sets the five aside; one leaves it for each reveal). */
export const massingLeft = (game: ScenarioState): number => cardsWith(game, MASSING_CODES).filter((card) => card.zone === "setAside").length;

function questStatus(game: ScenarioState, ctx: ReduceContext, card: CardInstance): QuestStatus {
  if (card.zone === "setAside") {
    const back = printedOf(ctx.cards, card.code).back?.name;
    return back ? { kind: "set aside", flipsTo: back } : { kind: "set aside" };
  }
  if (!inPlay(card.zone) && card.zone !== "victory") return { kind: "gone" };
  if (card.face === "B") {
    const host = card.host ? game.cards[card.host] : undefined;
    // On a hero, else in the staging area, else in a player's play area (an objective ally).
    const holder = card.zone === "staging" ? "staging area" : card.controller != null ? (game.seatCount > 1 ? `under Player ${card.controller + 1}'s control` : "your play area") : null;
    return { kind: "flipped", where: host ? `on ${printedOf(ctx.cards, host.code).name}` : holder };
  }
  return { kind: "play", progress: card.progress, points: printedOf(ctx.cards, card.code).questPoints ?? 0 };
}

const foeWhere = (game: ScenarioState, card: CardInstance): "staging" | "set aside" | "gone" | { seat: number; seats: number } => {
  if (card.zone === "setAside") return "set aside";
  if (card.zone === "staging") return "staging";
  if (inPlay(card.zone) && card.controller != null) return { seat: card.controller, seats: game.seatCount };
  return "gone";
};

/** The entries by heading, each heading once, in the order they first appear. */
function grouped(entries: readonly { heading: string; text: string }[]): { heading: string; lines: string[] }[] {
  const lists: { heading: string; lines: string[] }[] = [];
  for (const entry of entries) {
    const held = lists.find((list) => list.heading === entry.heading);
    if (held) held.lines.push(entry.text);
    else lists.push({ heading: entry.heading, lines: [entry.text] });
  }
  return lists;
}

/** The three dials, in the order the top bar draws them: Massing, Mustering, Foes. */
export function massingDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  if (!live(game)) return [];
  const dials: TableDial[] = [];
  const left = massingLeft(game);
  const holder = isen(game);
  if (holder) {
    const tokens = holder.damage;
    const lines = massingLines(tokens, left);
    const empty = left === 0;
    const warn = empty ? { level: "critical" as const, words: massingEmptyWords(tokens) } : tokens >= MASSING_LIMIT - 1 ? { level: "near" as const, words: massingNearWords(tokens, left) } : null;
    dials.push({
      id: "massing",
      testID: "massing-tokens",
      label: MASSING_LABEL,
      name: `Damage tokens on ${nameOf(ISEN)}:`,
      title: MASSING_TITLE,
      value: Math.min(tokens, MASSING_LIMIT),
      limit: MASSING_LIMIT,
      ...(empty ? { warms: true as const } : {}),
      word: massingDiscWords(tokens),
      limitWords: massingLimitWords,
      ...(warn ? { warn } : {}),
      note: `${lines.join(" ")}${warn ? ` ${warn.words}` : ""}`,
      lists: [...(warn ? [{ heading: "Warning", lines: [warn.words] }] : []), ...massingPanel(tokens, left)],
      said: lines.join(" "),
      foot: MASSING_FOOT,
    });
  }
  const assassins = cardsWith(game, ASSASSINS);
  const traitors = cardsWith(game, TRAITORS).filter((card) => inPlay(card.zone));
  const foes = [...assassins.filter((card) => card.zone !== "setAside"), ...traitors].filter((card) => inPlay(card.zone));
  const assassinsSet = assassins.filter((card) => card.zone === "setAside").length;
  const listed = (title: string, cards: readonly CardInstance[]) => grouped(cards.map((card) => foeEntry(nameOf(card.code), foeWhere(game, card)))).map((list) => ({ heading: `${title} ${list.heading.toLowerCase()}`, lines: list.lines }));
  const foesLists = [...listed("Assassins", assassins), ...(traitors.length > 0 ? listed("Traitors", traitors) : [{ heading: "Traitors in play", lines: ["None"] }])];
  const foesSaid = `${foesNote(foes.length, assassinsSet)} ${foesLists.map((list) => `${list.heading}: ${list.lines.join(", ")}`).join(". ")}.`;
  const hasFoes = assassins.length > 0 || traitors.length > 0;
  // Two or more seats at stage 2 draw five dials, which do not fit a 667 pt bar: the Foes dial gives way and its lists join the Mustering panel, behind a tap on the same bar (docs/design-system-table.md, Top bar, Dials that share a panel).
  const folded = hasFoes && game.seatCount > 1;
  const quests = SIDE_QUESTS.map((code) => cardsWith(game, [code])[0]).filter((card): card is CardInstance => card != null);
  // The side quests come into play at stage 2 (305180:A:1): at stage 1 the dial would say 0/3 of nothing.
  const stage = game.questStage ? game.cards[game.questStage] : undefined;
  const quested = quests.length > 0 && stage != null && stage.code !== STAGE_1;
  if (quested) {
    const rows = quests.map((card) => ({ card, status: questStatus(game, ctx, card) }));
    const flipped = rows.filter((row) => row.status.kind === "flipped").length;
    const set = rows.filter((row) => row.status.kind === "set aside").length;
    const play = rows.filter((row) => row.status.kind === "play").length;
    const entries = rows.map((row) => questEntry(row.card.face === "B" ? (printedOf(ctx.cards, row.card.code).back?.name ?? nameOf(row.card.code)) : nameOf(row.card.code), row.status));
    const lists = grouped(entries);
    dials.push({
      id: "mustering",
      testID: "mustering-quests",
      label: MUSTERING_LABEL,
      short: MUSTERING_SHORT,
      name: "Mustering side quests flipped:",
      title: folded ? MUSTERING_FOES_TITLE : MUSTERING_TITLE,
      value: flipped,
      limit: SIDE_QUESTS.length,
      goal: true,
      word: musteringDiscWords(flipped),
      limitWords: MUSTERING_LIMIT_WORDS,
      note: `${musteringNote(set, play, flipped)} ${folded ? `${foesNote(foes.length, assassinsSet)} ` : ""}${MUSTERING_FOOT}`,
      lists: folded ? [...lists, ...foesLists] : lists,
      said: `${musteringNote(set, play, flipped)} ${lists.map((list) => `${list.heading}: ${list.lines.join(", ")}`).join(". ")}.${folded ? ` ${foesSaid}` : ""}`,
      foot: folded ? `${MUSTERING_FOOT} ${FOES_FOOT}` : MUSTERING_FOOT,
    });
  }
  if (hasFoes && !(folded && quested)) {
    dials.push({
      id: "foes",
      testID: "mustering-foes",
      label: FOES_LABEL,
      name: "Traitors and Assassins in play:",
      title: FOES_TITLE,
      value: foes.length,
      word: `${foes.length}`,
      note: `${foesNote(foes.length, assassinsSet)} ${FOES_FOOT}`,
      lists: foesLists,
      said: foesSaid,
      foot: FOES_FOOT,
    });
  }
  return dials;
}

/** The line of the preview of Massing at the isen: the tokens against 5 and the cards left. Null for any other card and game. */
export function massingPreview(game: ScenarioState, cardId: string): string | null {
  const card = game.cards[cardId];
  return live(game) && card?.code === ISEN ? massingDetail(card.damage, massingLeft(game)) : null;
}

/** The Defeat note when the Massing deck was empty at 5 tokens (305168:A:2). Null for any other loss and game. */
export const massingLoss = (game: ScenarioState): string | null => (live(game) && game.lost && game.lossReason === MASSING_LOSS_REASON ? massingLossNote : null);

type Beat = { rank: number; title: string; tone: "good" | "bad" | "plain"; lines: readonly string[] };

const seatOf = (game: ScenarioState, id: string): number | null => {
  const seat = game.seats.findIndex((one) => one.play.includes(id));
  return seat >= 0 ? seat : null;
};

/** The groups one intent tells that no engine step does (rank 7): a Massing card revealed (or the loss for none), a side quest flipped, a Traitor or Assassin engaging a player or moving to another, and Bitter Betrayal's allies turning and leaving. None in any other game. */
export function massingBeats(before: ScenarioState, after: ScenarioState, nameOf: (cardId: string) => string, backOf?: BackOf): readonly Beat[] {
  if (!live(after)) return [];
  const beats: Beat[] = [];
  const revealed = cardsWith(before, MASSING_CODES).filter((card) => card.zone === "setAside" && after.cards[card.id]?.zone !== "setAside");
  const left = massingLeft(after);
  const lines: string[] = [];
  let allyTurned = false;
  // Bitter Betrayal's allies: only an intent that reveals it or resolves it (its frame stood on the stack before) moves them.
  const betrayal = revealed.some((card) => card.code === BITTER_BETRAYAL) || before.stack.some((frame) => frame.cardId != null && before.cards[frame.cardId]?.code === BITTER_BETRAYAL);
  for (const card of betrayal ? Object.values(after.cards) : []) {
    const was = before.cards[card.id];
    if (was == null || SIDE_QUESTS.includes(card.code) || MASSING_CODES.includes(card.code)) continue;
    const seat = seatOf(before, card.id);
    if (card.zone === "staging" && was.zone !== "staging" && seat != null && after.seats[seat]?.play.includes(card.id) !== true) {
      lines.push(betrayalEnemyLine(nameOf(card.id), seat, after.seatCount));
      allyTurned = true;
    }
    else if (card.zone === "removed" && (was.zone === "staging" || was.zone === "engaged") && ![...ASSASSINS, ...TRAITORS].includes(card.code)) lines.push(betrayalGoneLine(nameOf(card.id)));
  }
  const turned = allyTurned && revealed.some((card) => card.code === BITTER_BETRAYAL);
  // Rank 2: the reveal leads the line (the staging step's "Staging" group, rank 3, comes after it).
  if (revealed.length > 0) beats.push({ rank: 2, title: MASSING_BEAT_TITLE, tone: "bad", lines: revealed.map((card) => massingRevealLine(nameOf(card.id), left, turned && card.code === BITTER_BETRAYAL)) });
  else if (after.lost && !before.lost && after.lossReason === MASSING_LOSS_REASON) beats.push({ rank: 2, title: MASSING_BEAT_TITLE, tone: "bad", lines: [massingLostLine] });
  const flips = cardsWith(after, SIDE_QUESTS).filter((card) => card.face === "B" && before.cards[card.id]?.face !== "B");
  if (flips.length > 0) beats.push({ rank: 7, title: MUSTERING_TITLE, tone: "good", lines: flips.map((card) => flipLine(backOf?.(card.id)?.name ?? nameOf(card.id), flippedAs(backOf?.(card.id)))) });
  const engaged = cardsWith(after, [...ASSASSINS, ...TRAITORS]).flatMap((card) => {
    const was = before.cards[card.id];
    if (card.zone !== "engaged" || card.controller == null || was == null) return [];
    if (was.zone === "engaged" && was.controller !== card.controller && was.controller != null) return [movesLine(nameOf(card.id), was.controller, card.controller)];
    return was.zone === "staging" ? [engagesLine(nameOf(card.id), card.controller, after.seatCount)] : [];
  });
  if (engaged.length > 0) beats.push({ rank: 7, title: TRAITOR_TITLE, tone: "bad", lines: engaged });
  if (lines.length > 0) beats.push({ rank: 7, title: BETRAYAL_TITLE, tone: "bad", lines });
  return beats;
}

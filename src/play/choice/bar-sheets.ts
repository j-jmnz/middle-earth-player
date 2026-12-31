// The sheets of an ordinary action window (the window itself, the quest commit, the Actions list) and those a tap on a card
// opens (playing it, paying for it, using its Action), and the intents a multi-choice or distribute sheet sends for what the
// player picked. The reducer still checks every intent.
import { legalAttackEnemies } from "../../rules/combat/combat.ts";
import { playsOntoHost, printedOf } from "../../rules/core/printed.ts";
import { flagged } from "../../rules/core/state.ts";
import { flagStandingWords } from "../words/scenarios/ring-maker/fords-table.ts";
import { hostTarget } from "../store/selection.ts";
import { questSeat, type ZoneId } from "../store/selectors.ts";
import { questStatOf, stagingThreat } from "../../rules/quest/quest.ts";
import type { PlayerIntent, LegalIntent, ReduceContext, ScenarioState } from "../../rules/engine/reduce.ts";
import { legalTargets, mustCommitMissing } from "../../rules/engine/reduce.ts";

import { checkFor, playCaution } from "../cards/not-applied.ts";
import { hostName, playWords } from "../cards/host-words.ts";
import { playIntoRule } from "../../rules/families/attachments/play.ts";
import { playStop } from "./playable/play-stop.ts";
import { lonePreselect, playRequest, type PayRequest, type Share } from "./pay.ts";
import { travelActionsNote } from "../words/scenarios/glittering-caves/arrival.ts";
import { brandywineRoundEnd } from "../readouts/fell-summer/brandywine.ts";
import { fatePassCaution } from "../words/scenarios/fate.ts";
import { gundabadPassCaution } from "../words/scenarios/gundabad.ts";
import { topFrame } from "../../rules/windows/windows.ts";
import { answeredCard, responseNote } from "./sheet-notes.ts";
import { STEP_WORDS, windowPoint } from "../phases/rail.ts";
import type { DistributePurpose, DistributeSheet, MultiSheet, PickSheet, Sheet, SheetNames, TriggerOption, TriggerSheet, WindowSheet } from "./sheet-types.ts";
import { option, statOf, step } from "./sheet-parts.ts";
import { questStatNow, type QuestStat } from "../phases/quest-stat.ts";
import { triggerOptions } from "./sheets.ts";
import { currentSideQuest } from "../../rules/families/wilderland/night-quest.ts";
import { listWords, wordsNow, type Words } from "../../ui/words/index.ts";
import { offTurnPlanning } from "../phases/planning-turn.ts";
import { ALLY_PLAN_NOTE, ALLY_PLAN_TITLE, ALLY_SOLO_PASS_NOTE, isAllySeat } from "../words/seat.ts";

// The Response keyword, as printed on the cards (it stays English in every language).
const RESPONSE = "Response";

// The commit names the quest it is to: the side quest a player made the current quest until the end of the phase (emce.side-quests-in-play), else the main quest.
function commitTitle(game: ScenarioState, names: SheetNames, w: Words): string {
  const current = currentSideQuest(game);
  return current ? w.chCommitToSide({ name: names.card(current) }) : w.chCommitTo;
}

// The stat's word in the table's language, as written: a message that needs it lowercase derives that (chCommitNote's statLower), since German keeps the noun's capital.
function statWord(stat: QuestStat, w: Words): string {
  return stat === "willpower" ? w.plStatWillpower : stat === "attack" ? w.plStatAttack : w.plStatDefense;
}

// A table flag that makes a commit cost a card (`commitDiscardsRandom`, 08096:B:3) says so on the sheet, in the words the cycle keeps for the flag.
function commitDiscardWords(game: ScenarioState): string {
  return flagged(game, "table", "commitDiscardsRandom") ? flagStandingWords("commitDiscardsRandom") : "";
}

export function commitSheet(game: ScenarioState, ctx: ReduceContext, names: SheetNames, w: Words = wordsNow()): MultiSheet {
  return {
    kind: "multi",
    key: `commit:${game.round}`,
    step: "Quest",
    title: commitTitle(game, names, w),
    note: [w.chCommitNote({ stat: statWord(questStatNow(game, ctx), w) }), commitDiscardWords(game)].filter((part) => part !== "").join(" "),
    verb: "Commit",
    options: legalTargets(game, { type: "Commit" }, ctx).map((id) => ({ ...option(game, names, id), stats: statOf(game, ctx, id, questStatOf(game, id, ctx.cards)) })),
    build: { kind: "Commit" },
    allowEmpty: false,
    preselected: [],
    alternative: null,
  };
}

/** The Actions the seat can use in an ordinary action window, as a trigger sheet the bar opens. */
export function actionsSheet(game: ScenarioState, ctx: ReduceContext, legal: readonly LegalIntent[], names: SheetNames, w: Words = wordsNow()): TriggerSheet {
  return {
    kind: "trigger",
    key: `actions:${game.round}:${game.mode}`,
    step: step(game),
    title: w.chActions,
    sourceId: null,
    timing: "Action",
    note: w.chActionsNote,
    hide: null,
    options: triggerOptions(game, ctx, legal, names),
    pass: null,
  };
}

// The armed line of Commit no one: the quest still resolves, against the threat in staging and what the reveal adds.
export function noOneQuests(threat: number, w: Words = wordsNow()): string {
  return threat > 0 ? w.chNoOneQuestsThreat({ threat }) : w.chNoOneQuests;
}

/**
 * The words of a commit window that still owes a hero: "Aragorn must commit to the quest (A Fell Dread)". The heroes are those of the commit options the rules say must commit (the flag `mustCommit`), and each card that says so is named once.
 * Null when none is owed, or when Pass is still legal (the engine decides: `legal` holds no Pass while a hero is owed, rejectionReason in rules/engine/legal.ts).
 */
export function mustCommitWords(game: ScenarioState, names: SheetNames, commit: MultiSheet, legal: readonly LegalIntent[], w: Words = wordsNow()): string | null {
  if (legal.some((intent) => intent.type === "Pass")) return null;
  return owedWords(game, names, commit.options.filter((item) => flagged(game, item.id, "mustCommit")).map((item) => item.id), w);
}

/** What a pick for the quest commit still leaves out: the characters that must be in the seat's one commit (mustCommitMissing, rules/engine/legal.ts), in the same words, or null when the pick may be sent. */
export function leftOutWords(table: { game: ScenarioState; ctx: ReduceContext; names: SheetNames }, ids: readonly string[], w: Words = wordsNow()): string | null {
  return owedWords(table.game, table.names, mustCommitMissing(table.game, ids, table.ctx), w);
}

function owedWords(game: ScenarioState, names: SheetNames, owed: readonly string[], w: Words): string | null {
  if (owed.length === 0) return null;
  const sources = [...new Set(game.modifiers.filter((modifier) => modifier.stat === "mustCommit" && owed.includes(modifier.instanceId ?? "")).map((modifier) => names.card(modifier.sourceId)))];
  const who = listWords(owed.map((id) => names.card(id)), "and", w);
  return sources.length > 0 ? w.chMustCommitBy({ who, by: sources.join(", "), count: owed.length }) : w.chMustCommit({ who, count: owed.length });
}

/**
 * The ordinary action window as the table answers it: what can be played and used now, the quest commit in the commit
 * window, and Pass. Every card it names comes from legalIntents.
 */
export function windowSheet(game: ScenarioState, ctx: ReduceContext, legal: readonly LegalIntent[], names: SheetNames, w: Words = wordsNow()): WindowSheet {
  const offered = legal.flatMap((intent) => (intent.type === "PlayCard" ? [intent.cardId] : []));
  const unpaid = offered.filter((id) => playStop(game, ctx, id) != null);
  const plays = offered.filter((id) => !unpaid.includes(id));
  const triggers = triggerOptions(game, ctx, legal, names);
  const commit = game.mode === "questCommit" && legal.some((intent) => intent.type === "Commit") ? commitSheet(game, ctx, names, w) : null;
  const usable = plays.length > 0 || triggers.length > 0;
  // A card played from the discard pile is not on the table: the note says where it is.
  const fromPile = plays.filter((id) => game.cards[id]?.zone === "discard");
  // In combat with no enemy any of the seat's characters could attack (none engaged: Éowyn's +9 would buy nothing), the window says so.
  const noFight = game.phase === "Combat" && !canFight(game, ctx) ? w.chNoFight : null;
  const pileNote = fromPile.length > 0 ? w.chPileNote({ names: listWords([...new Set(fromPile.map((id) => names.card(id)))], "or", w) }) : null;
  // The eyebrow is the phase; the title says what the window is for.
  const base = { kind: "window" as const, key: `window:${game.round}:${game.mode}:${game.activeSeat}:${game.stepWindows.length}`, step: game.phase, commit, plays, unpaid, triggers };
  // The seat's turn to commit is over (faq.commit-at-once): its window stays open for Actions. An action window that opens inside the step (a Sailing test, an attack) is worded as any other.
  if (!commit && game.mode === "questCommit" && game.window?.kind === "pass") {
    const howTo = usable ? w.chTapUse : null;
    const said = (hint: string | null) => [w.chCommitClosed, hint, pileNote].filter((part) => part != null).join(" ");
    return {
      ...base,
      title: commitTitle(game, names, w),
      note: said(howTo),
      howTo,
      readerNote: said(triggers.length > 0 ? w.chReaderUses : null),
      pass: w.dockDone,
      passNote: game.seatCount === 1 ? w.chPassMoves({ pass: w.dockDone }) : windowPassNote(game, w),
      armed: w.dockPassArmed,
    };
  }
  if (commit) {
    // A character an effect committed is on the quest already: passing sends no one else rather than no one.
    const some = Object.values(game.cards).some((card) => card.committed && card.controller === game.activeSeat);
    // A hero that must commit has not: passing is not legal, so the window offers Commit only (the dock's primary waits for a pick).
    const owed = mustCommitWords(game, names, commit, legal, w);
    if (owed != null) return { ...base, title: commitTitle(game, names, w), note: w.chMustCommitTap({ owed }), mustCommit: owed, pass: null, passNote: null, armed: null };
    return some
      ? { ...base, title: commitTitle(game, names, w), note: w.chCommitMore, pass: w.dockDone, passNote: w.chDoneEnds({ done: w.dockDone }), armed: w.chNoElseQuests }
      : {
          ...base,
          title: commitTitle(game, names, w),
          note: w.chTapToQuest,
          pass: w.dockCommitNone,
          passNote: w.chPassSendsNone({ pass: w.dockPass }),
          // The quest is never skipped (rr.step-3-3): staging still reveals and its threat still counts against no willpower.
          armed: noOneQuests(stagingThreat(game, ctx.cards, questSeat(game)), w),
        };
  }
  // A screen reader hears what its buttons say in place of a glow or a drag (card-speech.ts: "Can be played", "Can use its Action").
  const readerPlays = plays.length > 0 ? w.chReaderPlays : null;
  const readerUses = triggers.length > 0 ? w.chReaderUses : null;
  const readerUsable = [readerPlays, readerUses].filter((part) => part != null).join(" ") || null;
  const tapToUse = usable ? w.chTapUse : null;
  // Another player's planning turn: this seat is asked for its actions only (planning-turn.ts).
  const offTurn = offTurnPlanning(game, w);
  if (offTurn) {
    return {
      ...base,
      title: offTurn.title,
      note: [offTurn.lead, tapToUse, pileNote].filter((part) => part != null).join(" "),
      howTo: tapToUse,
      readerNote: [offTurn.lead, readerUsable, pileNote].filter((part) => part != null).join(" "),
      pass: offTurn.pass,
      passNote: offTurn.passNote,
      armed: offTurn.armed,
      ...(offTurn.endsPhase ? { passReach: "phase" as const } : {}),
    };
  }
  if (game.mode === "planning" && isAllySeat(game, game.activeSeat)) return { ...base, ...allyPlanning(w) };
  if (game.mode === "planning") {
    // With no card to play and an Action to use, what glows is used, not played: the note says so instead of naming a play or a drag.
    const planHowTo = plays.length > 0 ? w.chPlanTapGlow : tapToUse;
    const nothing = plays.length > 0 ? null : w.chPlanNothing;
    return {
      ...base,
      title: w.chPlanTitle,
      note: [nothing, planHowTo, pileNote].filter((part) => part != null).join(" "),
      howTo: planHowTo,
      readerNote: [nothing, readerUsable, pileNote].filter((part) => part != null).join(" "),
      // Its word says it ends the phase, and the dock draws it in gold: a Pass from the window before must not end planning by habit.
      pass: w.chEndPlanning,
      passNote: w.chEndPlanningNote({ end: w.chEndPlanning }),
      armed: w.chPlanningEnds,
      passReach: "phase",
    };
  }
  // The window is named by what comes next, so the player knows what an action here can still change (rail.ts).
  const point = windowPoint(game, questStatNow(game, ctx));
  // A Pass that lets the round end with Drogo drowning loses the game (310086:A:2, B:2): the window says so and its Pass is armed with it.
  const drowning = brandywineRoundEnd(game, ctx);
  return {
    ...base,
    title: point?.title ?? w.chActionWindow,
    note: [drowning?.note, travelActionsNote(game, triggers), point?.note, noFight, tapToUse, pileNote].filter((part) => part != null).join(" ") || null,
    howTo: tapToUse,
    readerNote: [drowning?.note, travelActionsNote(game, triggers), point?.note, noFight, readerUsable, pileNote].filter((part) => part != null).join(" ") || null,
    pass: w.dockPass,
    passNote: windowPassNote(game, w),
    armed: drowning?.armed ?? w.dockPassArmed,
    ...(drowning ? { loses: true as const } : {}),
  };
}

// The Bree-landers' own planning turn: they have no hand, so it is not one to play cards in (alep.bree-landers-player).
function allyPlanning(w: Words) {
  return { title: ALLY_PLAN_TITLE, note: ALLY_PLAN_NOTE, readerNote: ALLY_PLAN_NOTE, pass: w.chEndPlanning, passNote: w.chEndPlanningNote({ end: w.chEndPlanning }), armed: w.chPlanningEnds, passReach: "phase" as const };
}

// What a pass of the window does, by who else is at the table. With the Bree-landers' seat there are two or three seats and one or two people.
function windowPassNote(game: ScenarioState, w: Words): string {
  if (game.seatCount === 1) return w.chPassMoves({ pass: w.dockPass });
  if (game.ally == null) return w.chBothPass;
  return game.seatCount > 2 ? w.chAllPass : ALLY_SOLO_PASS_NOTE;
}

// Some character of the acting seat could attack an enemy this combat phase, exhausted or not (it may be readied first).
function canFight(game: ScenarioState, ctx: ReduceContext): boolean {
  const seat = game.activeSeat;
  return [...(game.seats[seat]?.heroes ?? []), ...(game.seats[seat]?.play ?? [])].some((id) => legalAttackEnemies(game, seat, id, ctx.cards, true).length > 0);
}

/**
 * Playing one card the player picked on the table: an attachment asks for its host first, a card with a cost asks which
 * pools pay it, and a free card asks only to confirm. Null when the rules do not let it be played now.
 */
export function playSheet(game: ScenarioState, ctx: ReduceContext, legal: readonly LegalIntent[], names: SheetNames, cardId: string, hostId: string | null = null, w: Words = wordsNow()): Sheet | null {
  const instance = game.cards[cardId];
  if (!instance || !legal.some((intent) => intent.type === "PlayCard" && intent.cardId === cardId)) return null;
  const name = names.card(cardId);
  const request = playRequest(game, ctx, cardId, hostId);
  const printed = printedOf(ctx.cards, instance.code);
  // A card the app does not fully apply says so before it is paid for; an attachment that would do nothing asks twice.
  const warn = playCaution(instance.code, printed.type, names.text?.(instance.code) ?? null, request?.total ?? 0, checkFor(ctx.effects));
  const caution = warn?.armed ? { caution: warn.armed } : {};
  const said = (note: string | null): string | null => (warn ? [warn.words + ".", note].filter((part) => part != null).join(" ") : note);
  const at = (host: string | null): PlayerIntent => (host ? { type: "PlayCard", cardId, payments: [], hostId: host } : { type: "PlayCard", cardId, payments: [] });
  const pay = (host: string | null, asked: PayRequest): DistributeSheet => {
    const sheet = paySheet(game, names, asked, { kind: "play", cardId, hostId: host }, w);
    return { ...sheet, note: said(sheet.note) ?? sheet.note, ...caution };
  };
  // Each host asks for its own cost: a discount can hold on one host only ("the first restricted attachment you play on each of
  // your heroes each round", 22049:A:2), so the cost read with no host is not what a picked host pays.
  const onto = (id: string) => {
    const asked = playRequest(game, ctx, cardId, id);
    return asked ? { next: pay(id, asked) } : { intent: at(id) };
  };
  // A host that is a zone is picked by a tap in it, as a drop there picks it.
  const zoned = (id: string): { zone?: ZoneId } => {
    const target = hostTarget(game, id);
    return target?.kind === "zone" ? { zone: target.zone } : {};
  };
  if (playsOntoHost(printed) && hostId == null) {
    const hosts = legalTargets(game, { type: "PlayCard", cardId }, ctx);
    // The one place it can go, when that place is a zone of this table: the note names it, as the row in List does.
    const only = hosts.length === 1 && hosts[0] ? zoned(hosts[0]).zone : undefined;
    const into = only === "staging" ? w.chIntoStaging : only && playIntoRule(ctx, instance.code)?.into === "threatDial" ? w.chOnThreatDial : only ? w.chIntoPlayArea : null;
    return {
      kind: "pick",
      key: `play:${cardId}`,
      step: step(game),
      title: w.chPlay({ name }),
      note: said(hosts.length === 0 ? w.chNoHost : hosts.every((id) => game.cards[id] != null) ? w.chTapHost : (into ?? w.chChooseHost)),
      verb: w.chAttachTo,
      options: hosts.map((id) => ({ ...option(game, names, id), ...zoned(id), ...onto(id) })),
      primary: null,
      alternative: null,
      about: [cardId],
      ...caution,
    };
  }
  if (request) return pay(hostId, request);
  const sheet: PickSheet = {
    kind: "pick",
    key: `play:${cardId}:${hostId ?? ""}`,
    step: step(game),
    title: hostId ? playWords(name, hostName(names.card, hostId, game.ally), hostId, playIntoRule(ctx, instance.code)?.into, game.seatCount, false, game.ally) : w.chPlay({ name }),
    note: said(w.chCostsNothing),
    verb: "",
    options: [],
    primary: { label: w.chPlay({ name }), intent: at(hostId) },
    alternative: null,
    selectionMade: true,
    about: [cardId],
    ...caution,
  };
  return sheet;
}

/** Using an Action of one card the player picked on the table: its options only, each with its printed line. */
export function cardTriggerSheet(game: ScenarioState, names: SheetNames, triggers: readonly TriggerOption[], cardId: string, w: Words = wordsNow()): TriggerSheet | null {
  const options = triggers.filter((item) => item.cardId === cardId);
  if (options.length === 0) return null;
  return {
    kind: "trigger",
    key: `use:${cardId}`,
    step: step(game),
    title: names.card(cardId),
    sourceId: cardId,
    timing: options[0]?.timing ?? "Action",
    note: options.length > 1 ? w.chOtherAbility : null,
    hide: null,
    options,
    pass: null,
    // The tap on the card was the pick when it has one ability.
    ...(options.length === 1 && options[0] ? { preselect: options[0].id } : {}),
  };
}

/** The intent a multi-choice sheet sends for the chosen ids. */
export function multiIntent(sheet: MultiSheet, ids: readonly string[]): PlayerIntent {
  switch (sheet.build.kind) {
    case "Commit":
      return { type: "Commit", cardIds: [...ids] };
    case "CommitHide":
      return { type: "CommitHide", cardIds: [...ids] };
    case "CommitFortitude":
      return { type: "CommitFortitude", cardIds: [...ids] };
    case "CommitEscape":
      return { type: "CommitEscape", cardIds: [...ids] };
    case "attack":
      return { type: "DeclareAttackers", enemyId: sheet.build.enemyId, attackerIds: [...ids] };
  }
}

// The card's own rule on how many pools pay (PayDistinctHeroes): "from 3 different heroes' pools", "from a single hero's pool".
function distinctWords(distinct: PayRequest["distinct"], w: Words): string {
  if (!distinct) return "";
  if (distinct.max === 1) return ` ${w.chPayOne}`;
  if (distinct.min != null && distinct.max != null) return ` ${w.chPayBetween({ min: distinct.min, max: distinct.max })}`;
  if (distinct.min != null) return ` ${w.chPayAtLeast({ min: distinct.min })}`;
  return distinct.max != null ? ` ${w.chPayAtMost({ max: distinct.max })}` : "";
}

/** The pay sheet for a card or an effect whose cost takes resources. */
export function paySheet(game: ScenarioState, names: SheetNames, request: PayRequest, purpose: DistributePurpose, w: Words = wordsNow()): DistributeSheet {
  const source = names.card(request.cardId);
  return {
    kind: "distribute",
    key: `pay:${request.cardId}:${purpose.kind}`,
    step: STEP_WORDS[game.mode],
    // A paid cancel says what the payment buys (cancelSheet, pay.ts).
    title: purpose.kind === "trigger" && purpose.cancels ? w.chPayPrevent({ total: request.total, source }) : request.exact ? w.chPayFor({ total: request.total, source }) : w.chPayForX({ source }),
    note: `${request.exact ? "" : `${w.chPayX} `}${w.chPayTap}${distinctWords(request.distinct, w)}`,
    total: request.total,
    exact: request.exact,
    options: request.pools.map((pool) => ({ ...option(game, names, pool.heroId), max: pool.max })),
    purpose,
    ...(request.distinct ? { distinct: request.distinct } : {}),
    ...(request.cap != null ? { cap: request.cap } : {}),
  };
}

/** The intent a distribute sheet sends for the chosen shares. */
export function distributeIntent(sheet: DistributeSheet, shares: readonly Share[]): PlayerIntent {
  const given = shares.filter((share) => share.amount > 0);
  switch (sheet.purpose.kind) {
    case "archery":
      return { type: "Distribute", assignments: given.map((share) => ({ cardId: share.id, amount: share.amount })) };
    case "play": {
      const payments = given.map((share) => ({ heroId: share.id, amount: share.amount }));
      return sheet.purpose.hostId ? { type: "PlayCard", cardId: sheet.purpose.cardId, payments, hostId: sheet.purpose.hostId } : { type: "PlayCard", cardId: sheet.purpose.cardId, payments };
    }
    case "trigger":
      return { type: "Trigger", cardId: sheet.purpose.cardId, effectId: sheet.purpose.effectId, payments: given.map((share) => ({ heroId: share.id, amount: share.amount })) };
  }
}

/**
 * True when the sheet's own buttons already send Pass (a Response's Pass, an action window's Continue, Look's Done) or the
 * game is over, so the table adds no second Pass beside them.
 */
export function sheetSendsPass(sheet: Sheet): boolean {
  switch (sheet.kind) {
    case "trigger":
      return sheet.pass != null;
    case "pick": {
      const alternative = sheet.alternative;
      return sheet.primary?.intent.type === "Pass" || (alternative != null && "intent" in alternative && alternative.intent.type === "Pass");
    }
    case "outcome":
    case "window":
      return true;
    case "multi": {
      // The Sailing commit names its own Pass (sea-sheets.ts): the dock does not add another.
      const alternative = sheet.alternative;
      return alternative != null && "intent" in alternative && alternative.intent.type === "Pass";
    }
    case "distribute":
      return false;
  }
}

// Rules: rr.response, rr.triggering-condition (data/rules/entries.json).
/** The sheet of the open Response window, `options` being the Responses `triggerOptions` lists. */
export function responseSheet(game: ScenarioState, ctx: ReduceContext, options: readonly TriggerOption[], names: SheetNames, w: Words = wordsNow()): Sheet {
  const frame = topFrame(game);
  const data = frame?.data;
  const responses = data?.kind === "responses" ? data : null;
  const endOfRound = responses?.event.trigger === "endOfRound";
  // The end of the round has no card it is about: the one card whose Response is offered names the sheet (The Oath's tokens).
  const sole = endOfRound && options.length > 0 && options.every((item) => item.cardId === options[0]?.cardId) ? (options[0]?.cardId ?? null) : null;
  const about = sole ?? (responses ? answeredCard(responses.event, responses.offers, options) : (frame?.cardId ?? null));
  // A Response whose passing leaves the game unwinnable arms the Pass (words/scenarios/gundabad.ts).
  const cards = options.map((item) => item.cardId);
  const passCaution = responses ? (gundabadPassCaution(game, ctx, responses.event, cards) ?? fatePassCaution(game, ctx, responses.event, cards)) : null;
  const seat = game.window?.kind === "response" ? game.window.seat : game.activeSeat;
  return {
    kind: "trigger",
    key: `response:${frame?.id ?? ""}:${options.length}`,
    // The end of the round has no framework step of its own to name: the Response window says when it is.
    step: endOfRound ? "End of round" : step(game),
    title: about ? names.card(about) : RESPONSE,
    sourceId: about,
    timing: "Response",
    note: responseNote(game, names, responses?.offers ?? [], options, ctx, responses?.event ?? null),
    hide: null,
    options: [...options],
    pass: w.dockPass,
    ...(passCaution ? { passCaution } : {}),
    ...lonePreselect(options, responses?.offers ?? [], seat),
  };
}

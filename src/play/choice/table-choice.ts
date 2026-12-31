// Rules: rr.action-windows, rr.step-3-1, rr.travel, rr.optional-engagement, rr.step-6-4-3, rr.step-6-8-1, mec109.archery
// (data/rules/entries.json).
//
// How the player answers the open moment on the table. A sheet (sheets.ts, bar-sheets.ts) says what the rules allow; this
// file says what a tap on a card does with it and which buttons confirm it. A tap only picks: it never sends an intent.
// Every intent goes out from a button, and a button that sends one without anything picked first (Pass, Keep, Leave
// undefended, Do not travel) must be tapped twice: once to arm it, once to confirm (docs/design-system-table.md). The one
// exception is a moment with a single answer (`onlyAnswer`): there is no decision to take back, so its answer is picked
// already and one tap, on the card or the button, sends it.
//
// When every choice of a sheet is a card drawn whole on the table, the cards are picked on the canvas and the dock beside the
// table holds the buttons. Otherwise (an either/or of an effect, a seat, a card out of play, an attachment that only peeks
// out under its host) the sheet opens as a paper panel whose tiles are picked the same way. The numbers beside the choice
// are readout.ts.
import type { PlayerIntent, ReduceContext, ScenarioState } from "../../rules/engine/reduce.ts";

import { cardTriggerSheet, distributeIntent, leftOutWords, multiIntent, paySheet, playSheet, sheetSendsPass } from "./bar-sheets.ts";
import type { CombatMark } from "../layout/layout.ts";
import { firstShares, shareLimit, shareOf, sharesReady, tapShare, type Share } from "./pay.ts";
import type { LegalIntent } from "../store/store.ts";
import type { Sheet, SheetNames, SheetStat } from "./sheet-types.ts";
import { fortitudeCommitCaution } from "../readouts/fortitude.ts";
import { commitTap, stillOffered } from "./commit-limit.ts";
import { wordsNow, type Words } from "../../ui/words/index.ts";
import { forAlly, isAllySeat } from "../words/seat.ts";
import { dockNote, multiLabel, verbOf } from "./dock/words.ts";
import { zonePicks } from "./zone-pick.ts";

/** What the player has picked for the open sheet. `key` is the sheet's: a new sheet starts a new choice. */
export type Choice = { key: string; ids: readonly string[]; shares: readonly Share[] };

/**
 * The choice a sheet starts with: the characters already put toward a commit, the first guess of a payment, or the one
 * ability of a card the player tapped to use.
 */
export function startChoice(sheet: Sheet): Choice {
  const none: Choice = { key: sheet.key, ids: [], shares: [] };
  if (sheet.kind === "multi") return { ...none, ids: sheet.preselected.filter((id) => sheet.options.some((item) => item.id === id)) };
  if (sheet.kind === "distribute" && sheet.purpose.kind !== "archery") return { ...none, shares: firstShares(poolsOf(sheet)) };
  if (sheet.kind === "trigger" && sheet.preselect) return { ...none, ids: [sheet.preselect] };
  return none;
}

/**
 * The choice for this sheet: the one held if it is the sheet's, else the moment's only answer when it has one
 * (`onlyAnswer`), else a fresh one.
 */
export function choiceFor(sheet: Sheet, held: Choice | null, only: Choice | null = null): Choice {
  if (held && held.key === sheet.key) return stillOffered(sheet, held);
  return only ?? startChoice(sheet);
}

function poolsOf(sheet: Extract<Sheet, { kind: "distribute" }>) {
  return { total: sheet.total, exact: sheet.exact, pools: sheet.options.map((item) => ({ heroId: item.id, max: item.max })), ...(sheet.distinct ? { distinct: sheet.distinct } : {}) };
}

// The ways a fixed total can be shared: none when the cards cannot take it all, one when a single card takes it or every
// card must give all it can, more otherwise (and always more for a total that need not be met).
function shareWays(sheet: Extract<Sheet, { kind: "distribute" }>): "none" | "one" | "more" {
  if (!sheet.exact) return "more";
  const room = sheet.options.reduce((sum, item) => sum + item.max, 0);
  if (room < sheet.total) return "none";
  return sheet.options.length === 1 || room === sheet.total ? "one" : "more";
}

/**
 * The moment's only answer, when it has exactly one (user request, 2026-10-25: one tap when there is only one legal
 * choice): the choice it starts from, with the card picked or the shares given, or no pick for a lone button (Pass,
 * Continue, Leave undefended). Null when there is more than one answer, or none. The engine's list must hold a single
 * intent as well, so an Action event the sheet does not show, or the Pass behind a sheet opened from the table, keeps the
 * moment a decision.
 */
export function onlyAnswer(sheet: Sheet, legal: readonly LegalIntent[]): Choice | null {
  if (legal.length !== 1) return null;
  const none: Choice = { key: sheet.key, ids: [], shares: [] };
  const lone = (ids: readonly string[], buttons: number): Choice | null => (ids.length + buttons !== 1 ? null : { ...none, ids: ids.slice(0, 1) });
  switch (sheet.kind) {
    case "pick":
      return lone(
        sheet.options.map((item) => item.id),
        (sheet.primary ? 1 : 0) + (sheet.alternative ? 1 : 0),
      );
    case "multi":
      if (sheet.alternative) return null;
      if (sheet.options.length === 0) return sheet.allowEmpty ? none : null;
      return !sheet.allowEmpty ? lone(
        sheet.options.map((item) => item.id),
        0,
      ) : null;
    case "distribute":
      return shareWays(sheet) === "one" ? { ...none, shares: firstShares(poolsOf(sheet)) } : null;
    case "trigger":
      return lone(
        sheet.options.map((item) => item.id),
        sheet.pass ? 1 : 0,
      );
    case "window":
      return (sheet.commit?.options.length ?? 0) + sheet.plays.length + sheet.triggers.length === 0 ? none : null;
    case "outcome":
      return null;
  }
}

// What the table needs to open the sheets a tap leads to.
// `w`: the words table of the moment (the render's), for a sheet a tap opens; absent, the table in force when the tap lands.
export type TapContext = { game: ScenarioState; ctx: ReduceContext; legal: readonly LegalIntent[]; names: SheetNames; w?: Words };

/** The cards of the seat's discard pile the open window lets it play (Elven-light, 10145:A:1): its pile glows and its list plays them. */
export function discardPlays(game: ScenarioState, seat: number, sheet: Sheet): readonly string[] {
  if (sheet.kind !== "window") return [];
  return sheet.plays.filter((id) => game.cards[id]?.zone === "discard" && game.cards[id]?.controller === seat);
}

/** The cards a tap does something with while this sheet is open: they glow on the table. */
export function tappable(sheet: Sheet): ReadonlySet<string> {
  switch (sheet.kind) {
    case "pick":
    case "multi":
    case "distribute":
      return new Set(sheet.options.map((item) => item.id));
    case "trigger":
      return new Set(sheet.options.map((item) => item.cardId));
    case "window":
      return new Set([...(sheet.commit?.options.map((item) => item.id) ?? []), ...sheet.plays, ...sheet.triggers.map((item) => item.cardId)]);
    case "outcome":
      return new Set();
  }
}

// `said`: a line for the dock beside the choice (the allies a hero's unpick put back); `refused`: a tap the table will not take, with its reason (commit-limit.ts).
export type TapResult = { kind: "choice"; choice: Choice; said?: string } | { kind: "refused"; reason: string } | { kind: "open"; sheet: Sheet } | { kind: "none" };

function toggle(ids: readonly string[], id: string): readonly string[] {
  return ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
}

/**
 * What a tap on a card (or on its tile in a panel) does: it picks or unpicks it, adds one to its share, or opens the sheet
 * that card leads to (a host for an attachment, the attackers of an enemy, the payment of a card). Never an intent. A trigger
 * tile names its ability (`cardId|effectId`); a tap on the card moves through its abilities.
 */
export function tap(sheet: Sheet, held: Choice | null, id: string, table: TapContext): TapResult {
  const choice = choiceFor(sheet, held);
  switch (sheet.kind) {
    case "pick": {
      const item = sheet.options.find((candidate) => candidate.id === id);
      if (!item) return { kind: "none" };
      // Choosing an enemy to attack, or a host for an attachment, is not a decision yet: it opens the next question.
      if ("next" in item) return { kind: "open", sheet: item.next };
      return { kind: "choice", choice: { ...choice, ids: choice.ids[0] === id ? [] : [id] } };
    }
    case "multi":
      if (!sheet.options.some((item) => item.id === id)) return { kind: "none" };
      return sheet.build.kind === "Commit" ? commitTap(choice, id, table) : { kind: "choice", choice: { ...choice, ids: toggle(choice.ids, id) } };
    case "distribute": {
      const item = sheet.options.find((candidate) => candidate.id === id);
      if (!item) return { kind: "none" };
      return { kind: "choice", choice: { ...choice, shares: tapShare(choice.shares, id, item.max, shareLimit(sheet)) } };
    }
    case "trigger": {
      if (sheet.options.some((item) => item.id === id)) return { kind: "choice", choice: { ...choice, ids: [id] } };
      const options = sheet.options.filter((item) => item.cardId === id);
      if (options.length === 0) return { kind: "none" };
      const at = options.findIndex((item) => item.id === choice.ids[0]);
      const next = options[(at + 1) % options.length];
      return { kind: "choice", choice: { ...choice, ids: next ? [next.id] : [] } };
    }
    case "window": {
      if (sheet.commit?.options.some((item) => item.id === id)) return commitTap(choice, id, table);
      if (sheet.plays.includes(id)) {
        const opened = playSheet(table.game, table.ctx, table.legal, table.names, id, null, table.w);
        return opened ? { kind: "open", sheet: opened } : { kind: "none" };
      }
      const use = cardTriggerSheet(table.game, table.names, sheet.triggers, id, table.w);
      return use ? { kind: "open", sheet: use } : { kind: "none" };
    }
    case "outcome":
      return { kind: "none" };
  }
}

/** How a card the sheet names is marked on the table: picked, given a share (with the amount), or only choosable. */
export function marked(sheet: Sheet, choice: Choice): ReadonlyMap<string, number> {
  const marks = new Map<string, number>();
  if (sheet.kind === "distribute") {
    for (const share of choice.shares) if (share.amount > 0) marks.set(share.id, share.amount);
    return marks;
  }
  if (sheet.kind === "trigger") {
    for (const id of choice.ids) {
      const item = sheet.options.find((option) => option.id === id);
      if (item) marks.set(item.cardId, 1);
    }
    return marks;
  }
  for (const id of choice.ids) marks.set(id, 1);
  return marks;
}

/** The share a distribute sheet has given a card, for a panel tile. */
export function shareFor(sheet: Sheet, choice: Choice, cardId: string): number {
  return sheet.kind === "distribute" ? shareOf(choice.shares, cardId) : 0;
}

/**
 * The fight the pick would make, drawn on the table before it is confirmed: the defender picked beside the attacking enemy,
 * the hero an undefended attack would hit, or the attackers picked against an enemy.
 */
export function fightPreview(game: ScenarioState, sheet: Sheet, choice: Choice): { enemyId: string; ids: readonly string[]; kind: CombatMark["kind"] } | null {
  if (sheet.kind === "multi" && sheet.build.kind === "attack") return choice.ids.length > 0 ? { enemyId: sheet.build.enemyId, ids: choice.ids, kind: "attack" } : null;
  const enemyId = game.pendingAttack?.enemyId;
  if (sheet.kind !== "pick" || !enemyId) return null;
  // No defender to pick: the hero Leave undefended names already stands beside the enemy.
  const leave = sheet.alternative && "intent" in sheet.alternative && sheet.alternative.intent.type === "Undefended" ? sheet.alternative.intent.heroId : undefined;
  if (!choice.ids[0]) return leave && sheet.options.length === 0 ? { enemyId, ids: [leave], kind: "undefended" } : null;
  const item = sheet.options.find((option) => option.id === choice.ids[0]);
  if (!item || !("intent" in item)) return null;
  if (item.intent.type === "DeclareDefender") return { enemyId, ids: [item.id], kind: "defense" };
  if (item.intent.type === "Undefended") return { enemyId, ids: [item.id], kind: "undefended" };
  return null;
}

export type DockAction =
  | { kind: "intent"; intent: PlayerIntent }
  // Pass this window and every step window up to the next stop (stops.ts).
  | { kind: "passToStop" }
  // Takes the pause off the window the game is at, or puts it back: a setting only, nothing is sent (use-table-choice.ts).
  | { kind: "pauseOff"; point: string }
  | { kind: "pauseBack"; point: string }
  // Set this free Response to Always, and use it now (stops.ts).
  | { kind: "alwaysUse"; effectId: string; intent: PlayerIntent }
  | { kind: "open"; sheet: Sheet }
  // The scenario is over: the resolution screen.
  | { kind: "outcome" }
  // Put the picks back: nothing is sent.
  | { kind: "clear" }
  // Close a sheet the player opened (a payment, a host): nothing is sent.
  | { kind: "close" };

// `arm`: the button sends an intent with nothing picked first, so the first tap only arms it, and `armed` is the caption the
// button shows under it while armed (what the second tap does). `reach` marks an answer that goes past one window
// (docs/design-system-table.md, Two taps): "phase" ends the player's phase (End planning, in gold), "run" passes up to the next stop (Skip to …, edged in the accent with the skip mark).
export type DockReach = "phase" | "run";
// `plain`: the button arms only because nothing is picked, and its armed line names no loss: under the One tap setting it sends on the first press (dock/one-press.ts).
export type DockButton = { label: string; action: DockAction; arm: boolean; armed?: string; testID: string; reach?: DockReach; plain?: true };

// The dock's reason line at one of the player's pauses (phases/pause-reason.ts): the Pauses panel's mark, two or three words, and the one control that turns the
// pause off or puts it back, which sends on one tap since it changes a setting and no game state.
export type DockReason = { mark: "pause" | "pass"; text: string; button: DockButton };

export type Dock = {
  // The one filled button, always in the same place: the confirm of what is picked, or (with nothing picked) Pass,
  // Continue, Done or Keep.
  primary: DockButton | null;
  // Why the primary is not ready yet, or null.
  why: string | null;
  // Beginner hints is off and the line over the primary would only say how to pick or that one tap sends: it is not drawn, and a screen reader hears it in the primary's label (dock/armed-room.ts, waitingLine).
  quiet?: true;
  // The line over the primary only says how to pick ("Tap a glowing card"), so the sentence that says where the card is may take its place (other/other-choice.ts, windowDock).
  howTo?: true;
  secondary: readonly DockButton[];
  // The moment has one answer: the primary sends it on one tap, and so does a tap on its card.
  single: boolean;
  // Nothing can be sent now (an online table whose connection is down): every answer is drawn dimmed and a press does nothing, `why` says so.
  held?: boolean;
  // The reason line above the buttons, at a step window while Pauses are on (use-table-choice.ts sets it).
  reason?: DockReason | null;
};

// Whether the caution of a multi sheet applies to the characters picked: always, unless the sheet ties it to the damage the attackers deal (`cautionOver`).
function dealsDamage(sheet: Extract<Sheet, { kind: "multi" }>, ids: readonly string[]): boolean {
  const over = sheet.cautionOver;
  // An attacker that ignores Defense only while it attacks alone (Mirkwood Runner) counts for one picked; the enemy's own uncounted Defense is in every row.
  const defense = ids.length === 1 && over?.uncounted.includes(ids[0] ?? "") ? 0 : (over?.defense ?? 0);
  return over == null || ids.reduce((sum, id) => sum + (over.strengths[id] ?? 0), 0) > defense;
}

// The name in a tile's label, without the numbers a tile adds.
function short(label: string): string {
  return label.split(" · ")[0] ?? label;
}

function alternativeButton(alternative: NonNullable<Extract<Sheet, { kind: "pick" | "multi" }>["alternative"]>): DockButton {
  return {
    label: alternative.label,
    action: "intent" in alternative ? { kind: "intent", intent: alternative.intent } : { kind: "open", sheet: alternative.next },
    arm: "intent" in alternative,
    ...("intent" in alternative && alternative.caution ? { armed: alternative.caution } : {}),
    testID: "sheet-alternative",
  };
}

const PASS = (label: string, testID: string, armed: string): DockButton => ({ label, action: { kind: "intent", intent: { type: "Pass" } }, arm: true, armed, testID });

/**
 * The buttons that answer the sheet. `overlay` is true for a sheet the player opened from the table (a payment, a host, an
 * Action), which gets a Cancel that sends nothing. `passLegal` adds Pass when the rules allow it and the sheet has none.
 * `surface` words the sentence under a primary that waits for a pick. `single` (the moment has one answer) arms nothing.
 */
export function dockFor(
  sheet: Sheet,
  choice: Choice,
  table: TapContext,
  options: {
    overlay: boolean;
    passLegal: boolean;
    surface: "table" | "panel";
    single?: boolean;
    // The armed line of the pass to the next pause, when this window can be passed that way (stops.ts).
    stopPass?: string | null;
    // The pause that run ends at, in a few words, for the button's label ("Shadow"; pause-rows.ts, pauseWord).
    stopWord?: string | null;
    // The free Responses the player may set to Always (stops.ts, isFreeResponse).
    free?: ReadonlySet<string>;
    // Leave out the lines that only say how to pick (Beginner hints off, or a screen that says it itself).
    quiet?: boolean;
    // The words table for the dock's fixed buttons; the table of the moment when absent.
    w?: Words;
  },
): Dock {
  const w = options.w ?? wordsNow();
  const secondary: DockButton[] = [];
  let primary: DockButton | null = null;
  let why: string | null = null;
  // The sentence only says where to pick, not what the rules or a payment still need.
  let howTo = false;
  const pickWords = options.surface === "panel" ? w.dockPickAbove : w.dockPickGlow;
  switch (sheet.kind) {
    case "pick": {
      if (sheet.primary) {
        const armed = sheet.caution ?? (sheet.primary.intent.type === "Pass" ? w.dockArmedClose : w.dockArmedDefault({ label: sheet.primary.label }));
        primary = { label: sheet.primary.label, action: { kind: "intent", intent: sheet.primary.intent }, arm: !sheet.selectionMade || sheet.caution != null, armed, testID: "sheet-primary", ...(sheet.caution == null ? { plain: true as const } : {}) };
      } else if (sheet.options.length > 0) {
        const item = sheet.options.find((option) => option.id === choice.ids[0]) ?? null;
        const label = item?.confirm ?? sheet.confirm ?? verbOf(sheet.verb);
        const action: DockAction = !item ? { kind: "clear" } : "intent" in item ? { kind: "intent", intent: item.intent } : { kind: "open", sheet: item.next };
        // A pick whose result the player may not expect (the game lost, resources spent for nothing) asks twice.
        const caution = action.kind === "intent" ? (item?.caution ?? sheet.caution) : undefined;
        primary = caution ? { label, action, arm: true, armed: caution, testID: "sheet-primary" } : { label, action, arm: false, testID: "sheet-primary" };
        // A glow points at a card on the table; rows of words (a sphere, a branch of a Choose) have none, so the sentence points at the rows.
        const glows = sheet.options.some((option) => table.game.cards[option.id] != null);
        if (!item) {
          why = options.surface === "panel" ? pickWords : zonePicks(sheet).length > 0 ? w.dockPickZone : glows ? w.dockPickGlowOne : w.dockPickRow;
          howTo = true;
        }
      }
      // With nothing to pick (no defender is ready, no location to travel to), the alternative is the one filled button.
      if (sheet.alternative && !primary) primary = { ...alternativeButton(sheet.alternative), testID: "sheet-alternative" };
      else if (sheet.alternative) secondary.push(alternativeButton(sheet.alternative));
      break;
    }
    case "multi": {
      const count = choice.ids.length;
      const label = multiLabel(sheet.verb, count, count === 0 && sheet.allowEmpty, w);
      // A Fortitude commit that cannot pass names the failure it makes certain; no one committed is armed either way. No one committed to a Hide X
      // or an Escape test fails it for certain too: its armed line names that, and One tap does not send it (dock/one-press.ts).
      const failing = (sheet.fortitude ? fortitudeCommitCaution(sheet.fortitude, choice.ids) : null) ?? (count === 0 ? (sheet.emptyCaution ?? null) : (dealsDamage(sheet, choice.ids) ? (sheet.caution ?? null) : null));
      primary = { label, action: { kind: "intent", intent: multiIntent(sheet, choice.ids) }, arm: count === 0 || failing != null, armed: failing ?? w.dockNobodyCommitted, testID: "sheet-primary", ...(failing == null ? { plain: true as const } : {}) };
      if (!sheet.allowEmpty && count === 0) {
        why = sheet.options.length === 0 ? w.dockNoCharacter : options.surface === "panel" ? w.dockPickAboveMany : w.dockPickGlowMany;
        howTo = sheet.options.length > 0;
      } else if (sheet.build.kind === "Commit") {
        why = leftOutWords(table, choice.ids, w);
      }
      if (sheet.alternative) secondary.push(alternativeButton(sheet.alternative));
      break;
    }
    case "distribute": {
      const purpose = sheet.purpose;
      const paid = purpose.kind === "trigger" && purpose.cancels === true;
      const label = purpose.kind === "archery" ? w.dockAssign : purpose.kind === "play" ? w.dockPlay : paid ? w.dockPay : w.dockUse;
      const action: DockAction = { kind: "intent", intent: distributeIntent(sheet, choice.shares) };
      primary = sheet.caution ? { label, action, arm: true, armed: sheet.caution, testID: "sheet-primary" } : { label, action, arm: false, testID: "sheet-primary" };
      if (!sharesReady(choice.shares, sheet.total, sheet.exact)) why = sheet.options.length === 0 ? w.dockNothingPays : w.dockAssignAll({ total: sheet.total });
      if (choice.shares.length > 0) secondary.push({ label: w.dockClear, action: { kind: "clear" }, arm: false, testID: "sheet-clear" });
      break;
    }
    case "trigger": {
      const item = sheet.options.find((option) => option.id === choice.ids[0]) ?? null;
      if (item) {
        const intent: PlayerIntent = { type: "Trigger", cardId: item.cardId, effectId: item.effectId };
        const purpose = { kind: "trigger" as const, cardId: item.cardId, effectId: item.effectId, ...(item.cancels ? { cancels: true as const } : {}) };
        const action: DockAction = item.pay ? { kind: "open", sheet: paySheet(table.game, table.names, item.pay, purpose) } : { kind: "intent", intent };
        // An ability that can lose the game asks twice, with the loss named (item.caution). A paid cancel says what the tap does ("prevent", pay.ts).
        const use = item.cancels ? w.dockPayPrevent : w.dockUse;
        primary = item.caution ? { label: use, action, arm: true, armed: item.caution, testID: "sheet-primary" } : { label: use, action, arm: false, testID: "sheet-primary" };
        if (sheet.pass) secondary.push(PASS(sheet.pass, "sheet-pass", sheet.passCaution ?? w.dockPassWithout({ pass: sheet.pass })));
        // A free Response may be set to Always: the table then uses it whenever it is offered (a standing answer).
        if (!item.pay && !item.caution && options.free?.has(item.effectId)) secondary.push({ label: w.dockAlwaysUse, action: { kind: "alwaysUse", effectId: item.effectId, intent }, arm: true, armed: w.dockAlwaysArmed, testID: "sheet-always" });
      } else if (sheet.pass) {
        // Nothing picked: the window's own Pass is the one filled button, in the same place.
        primary = PASS(sheet.pass, "sheet-pass", sheet.passCaution ?? w.dockNothingUsed);
      } else if (sheet.options.length > 0) {
        primary = { label: w.dockUse, action: { kind: "clear" }, arm: false, testID: "sheet-primary" };
        why = pickWords;
        howTo = true;
      }
      break;
    }
    case "window": {
      const count = choice.ids.length;
      if (sheet.commit && count > 0) {
        primary = { label: w.dockCommitN({ count }), action: { kind: "intent", intent: { type: "Commit", cardIds: [...choice.ids] } }, arm: false, testID: "table-commit" };
        // The seat commits once, so a pick that leaves out a character that must commit waits for it.
        why = leftOutWords(table, choice.ids, w);
      } else if (sheet.mustCommit != null) {
        // A hero must commit (A Fell Dread): Pass is not legal, so the primary waits for a pick and says who.
        primary = { label: w.dockCommit, action: { kind: "clear" }, arm: false, testID: "table-commit" };
        why = sheet.mustCommit;
      } else if (sheet.pass != null && sheet.armed != null) {
        // Nothing picked: Pass is the filled button. In the commit window it sends no one on the quest.
        // In planning it ends the player's phase, so it is the gold End planning.
        const pass: DockButton = { ...PASS(sheet.pass, "table-pass", sheet.armed), ...(sheet.loses ? {} : { plain: true as const }) };
        primary = sheet.passReach ? { ...pass, reach: sheet.passReach } : pass;
      }
      if (options.stopPass && count === 0 && sheet.loses !== true) secondary.push({ label: options.stopWord ? w.dockSkipTo({ word: options.stopWord }) : w.dockSkipNext, action: { kind: "passToStop" }, arm: true, armed: options.stopPass, testID: "table-pass-to-stop", reach: "run", plain: true });
      break;
    }
    case "outcome":
      primary = { label: sheet.action, action: { kind: "outcome" }, arm: false, testID: "sheet-outcome" };
      break;
  }
  if (options.passLegal && !sheetSendsPass(sheet) && !options.overlay) secondary.push(PASS(w.dockPass, "sheet-pass-window", w.dockPassArmed));
  if (options.overlay) secondary.push({ label: w.dockCloseSheet, action: { kind: "close" }, arm: false, testID: "sheet-cancel" });
  const single = options.single ?? false;
  const quiet = options.quiet === true && (howTo || (single && why == null)) ? ({ quiet: true } as const) : {};
  const pointing = howTo ? ({ howTo: true } as const) : {};
  if (!single) return { primary, why, secondary, single, ...quiet, ...pointing };
  const once = (button: DockButton): DockButton => ({ ...button, arm: false });
  return { primary: primary ? once(primary) : null, why, secondary: secondary.map(once), single, ...quiet, ...pointing };
}

/** True when the dock's primary can be pressed now. */
export function primaryReady(dock: Dock): boolean {
  return dock.primary != null && dock.why == null && dock.primary.action.kind !== "clear";
}

/**
 * True when the sheet is answered on the table: every card it asks about is drawn there whole (`onTable`), or it asks about
 * no card at all. Otherwise it opens as a paper panel.
 */
export function onTheTable(sheet: Sheet, onTable: (cardId: string) => boolean): boolean {
  switch (sheet.kind) {
    case "pick":
    case "multi":
    case "distribute":
      return sheet.options.every((item) => onTable(item.id));
    case "trigger":
      return sheet.options.every((item) => onTable(item.cardId));
    case "window":
    case "outcome":
      return true;
  }
}

/**
 * The words over a sheet, in the dock or on a panel: the step (with the timing of a Response or an Action, and the seat in
 * two-handed play), the moment, a sentence, and the engine's numbers for it.
 */
export function headerOf(sheet: Sheet, game: ScenarioState, who?: (seat: number) => string): { step: string; lead: string; title: string; note: string | null; stats: readonly SheetStat[] } {
  // What leads the dock's title: the seat that is asked in two-handed play ("Player 1 · "). A Response or an Action names its timing after the
  // card ("Pathless Country · Response"), since the step overline is not drawn: on a short screen the title is cut at its end, so the
  // card's name stays and only the timing can go. The step names both for a screen reader too.
  // At an online table `who` names the seat ("You", the other player's name) where a local table says "Player 2".
  // The Bree-landers' seat is decided by the first player (alep.bree-landers-player): the lead says for whom.
  const asked = isAllySeat(game, game.activeSeat) ? forAlly(game, who?.(game.firstPlayer)) : (who?.(game.activeSeat) ?? `Player ${game.activeSeat + 1}`);
  const seat = game.seatCount > 1 ? `${asked} · ` : "";
  switch (sheet.kind) {
    case "pick":
    case "multi":
      return { step: `${seat}${sheet.step}`, lead: seat, title: sheet.title, note: dockNote(sheet.title, sheet.note), stats: sheet.stats ?? [] };
    case "distribute":
      return { step: `${seat}${sheet.step}`, lead: seat, title: sheet.title, note: dockNote(sheet.title, sheet.note), stats: [] };
    case "trigger": {
      // A title that already says the timing ("Response") is not led by it twice.
      const title = sheet.title.startsWith(sheet.timing) ? sheet.title : `${sheet.title} · ${sheet.timing}`;
      return { step: `${seat}${sheet.timing} · ${sheet.step}`, lead: seat, title, note: dockNote(sheet.title, sheet.note), stats: [] };
    }
    case "window":
      return { step: `${seat}${sheet.step}`, lead: seat, title: sheet.title, note: dockNote(sheet.title, sheet.note), stats: [] };
    case "outcome":
      return { step: sheet.step, lead: "", title: sheet.title, note: sheet.note, stats: [] };
  }
}

/** The cards picked so far, in words, for the line above the primary: a trigger's ability is its printed line. */
export function pickedWords(sheet: Sheet, choice: Choice, names: SheetNames): string | null {
  if (sheet.kind === "trigger") {
    const item = sheet.options.find((option) => option.id === choice.ids[0]);
    return item ? `${short(item.label)}: ${item.text ?? item.timing}` : null;
  }
  if (sheet.kind === "pick") {
    const item = sheet.options.find((option) => option.id === choice.ids[0]);
    return item ? short(item.label) : null;
  }
  return choice.ids.length > 0 ? choice.ids.map((id) => names.card(id)).join(", ") : null;
}

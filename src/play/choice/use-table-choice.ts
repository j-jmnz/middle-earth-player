// The table's gesture-to-intent state (docs/architecture.md, Modules: src/play owns it): the open sheet (the window's own, or one the player opened from the table: a payment, a host, an Action), what is picked for it, whether it is answered on the
// table or on a paper panel, the dock's buttons, the engine's numbers beside them, and the last move's line. Taps, drops and tiles pick; only a dock button sends an intent, through the store (table-choice.ts).
import { useCallback, useEffect, useMemo, useState } from "react";
import { useStore } from "zustand";

import { actionsSheet, commitSheet, playSheet, windowSheet } from "./bar-sheets.ts";
import type { BeatStore } from "../store/beat-store.ts";
import { tickSent } from "../../ui/haptics.ts";
import { refusedFeedback } from "../../ui/sound/feedback.ts";
import { playSound } from "../../ui/sound/sound.ts";
import { undoWithFeedback } from "./undo-feedback.ts";
import { pointTitle } from "../phases/rail.ts";
import { questStatNow } from "../phases/quest-stat.ts";
import { pauseReason } from "../phases/pause-reason.ts";
import { pauseTrail } from "../phases/pause-trail.ts";
import { isFreeResponse, passableWindow } from "../phases/stops.ts";
import { reasonFor, runWords, withReason } from "./dock/pause-dock.ts";
import { turnPause } from "./dock/turn-pause.ts";
import { useAutoAnswer, useLastMove, useGuide, useSettle } from "./table-hooks.ts";
import { tableSettings, toggleAlways } from "../../ui/table-settings.ts";
import type { Moment } from "../store/outcome.ts";
import { readoutFor, type Readout } from "../readouts/readout.ts";
import { useReaderMode, useScreenReader } from "../../ui/screen-reader.ts";
import { hidesFace, actingSeat, isDead, isLooked, onTableFor } from "../store/selectors.ts";
import { stackHost } from "../readouts/against-the-shadow/stewards-fear.ts";
import { dropOutcome, targetFromKey } from "../store/selection.ts";
import { cannotPay } from "./playable/why.ts";
import { announce } from "../../ui/announce.ts";
import { notedHeader } from "./dock/words.ts";
import { readerDock } from "./reader-moment.ts";
import { useReaderChoice } from "./use-reader-choice.ts";
import { orInWindow, windowDock, type OtherChoice } from "./other-choice.ts";
import { useOtherChoice } from "./use-other-choice.ts";
import type { Sheet, SheetNames, Unavailable } from "./sheet-types.ts";
import { dockExtras } from "./dock/extras.ts";
import { useWords } from "../../ui/words/index.ts";
import { withConfirmTime } from "./dock/one-press.ts";
import { usePeeking } from "../store/use-peek.ts";
import { useSeatWho } from "../store/use-seat-who.ts";
import { useStable } from "../../ui/use-stable.ts";
import { boardUnlit, fightOf, highlightKeys, highlightOf, playedCard } from "../canvas/highlight-of.ts";
import { listedOnPaper, pickResult } from "./pick-route.ts";
import { listsResponses, tapAction, tapRoute, trayOpen } from "./tray-logic.ts";
import { sheetFor } from "./sheets.ts";
import { tapTarget } from "../canvas/hand-copies.ts";
import { attachedOnAvatar, fanTap } from "./avatar/avatar-fan-tap.ts";
import { effectById } from "../../rules/windows/listen.ts";
import type { LegalIntent, PlayerIntent, ReduceContext, ScenarioState, TableStore } from "../store/store.ts";
import type { LayoutOptions } from "../layout/layout.ts";
import type { FanOpen, ReaderSeed, TableHighlight } from "../canvas/table-canvas-types.ts";
import type { DockExtra } from "./dock/buttons.tsx";
import { cavesLead } from "../words/scenarios/glittering-caves/lead.ts";
import { usePreviewUse, type PreviewUse } from "./preview/use-preview-use.ts";
import { commitLimitWords, dropOnto, keptAside, openedChoice } from "./commit-limit.ts";
import { choiceFor, dockFor, fightPreview, headerOf, onTheTable, onlyAnswer, pickedWords, tap, tappable, type Choice, type Dock, type DockButton, type TapContext } from "./table-choice.ts";

// A sheet the player opened from the table, for the game it was opened in. `panel` keeps it on paper even when its choices are cards on the table (the Actions list reads the printed lines).
const NONE: readonly Unavailable[] = [];
// `kept`: the window's picks put aside while the sheet is open (a commit begun before Actions was opened), given back when it closes or what it sent is accepted.
type Overlay = { sheet: Sheet; game: ScenarioState; panel: boolean; kept: Choice | null };

// The cards the card preview offers Use for, and the Use (preview-use.ts). `other`: the other player of a two-handed game (use-other-choice.ts), null at any other table.
export type TableChoice = PreviewUse & { other: OtherChoice | null } & {
  sheet: Sheet;
  choice: Choice;
  dock: Dock;
  header: { step: string; lead: string; title: string; note: string | null };
  picked: string | null;
  unavailable: readonly Unavailable[];
  // The rows of a commit the tray lists as refused, no longer as choices (commit-limit.ts).
  refusedRows: readonly Unavailable[];
  // The limit a commit holds, with the count picked, as its own line on the tray (commit-limit.ts).
  limitLine: string | null;
  readout: Readout | null;
  highlight: TableHighlight;
  // What the reader table needs besides the highlight; null with no phone screen reader on, so the canvas gets nothing new.
  readerSeed: ReaderSeed | null;
  raised: string | null;
  fight: LayoutOptions["preview"];
  // The choice is on a paper panel, and the panel is open (not folded).
  panelOpen: boolean;
  overlayOpen: boolean;
  extras: readonly DockExtra[];
  // Changes with the moment and the pick, so an armed button goes back to unarmed.
  resetKey: string;
  move: Moment | null;
  // The moment's number: a new one enters the line afresh.
  moveKey: string;
  // The first-game guide's line for this moment, and turning the guide off.
  guide: string | null;
  // A screen reader's focus stays where it is when the moment changes: it is on a card the new moment still asks about (use-reader-choice.ts).
  stayFocus: boolean;
  // The Undo button: puts back the pick being made, or goes back one intent (store.ts, undo-history.ts); null when there is neither. It is also the first of `extras`.
  undo: DockExtra | null;
  onTap: (cardId: string) => void;
  // A tap on the canvas that hits nothing: closes an open row of attachments, and folds an open tray as `foldOutside` does.
  onEmptyTap: () => void;
  // The Avatars look: the host whose attachments are open as a row over it, because the moment asks about one of them; null for none (use-table-choice.ts, onTap).
  fan: FanOpen | null;
  onTile: (id: string) => void;
  // A screen reader's increment or decrement action on a share row: one share more or less (tray-logic.ts, stepChoice).
  onStep: (id: string, delta: 1 | -1) => void;
  onDrop: (cardId: string, key: string) => void;
  onButton: (button: DockButton) => void;
  fold: () => void;
  // A tap outside the open tray (the canvas, the top bar, the empty part of the command column): folds it and reports true, so
  // the caller swallows the tap. With a screen reader on it does nothing and reports false.
  foldOutside: () => boolean;
  closeOverlay: () => void;
};

export function useTableChoice({
  store,
  ctx,
  names,
  beats,
  onPreview,
  onPile,
  onOutcome,
  hold = false,
}: {
  store: TableStore;
  ctx: ReduceContext;
  names: SheetNames;
  // Where the last move's line rings the cards it names (beat-store.ts); only the canvas reads them.
  beats: BeatStore;
  // A tap on a card the moment does not ask about shows it large; `extra` are cards to list with it (the Look window's).
  onPreview: (cardId: string, extra?: readonly string[]) => void;
  // A tap on a pile: the screen opens a discard pile's list; a tap on a fold stack names its row ("staging", "engaged") and opens the row's list.
  onPile: (pile: string) => void;
  // The scenario is over and the player goes to its resolution.
  onOutcome: () => void;
  // A screen over the table holds the moment (the quest advance screen): the table answers nothing for the player meanwhile, and the options sit on that screen, so the dock's waiting words say "above" (dockFor, surface panel).
  hold?: boolean;
}): TableChoice {
  const w = useWords();
  const game = useStore(store, (state) => state.game);
  const legal = useStore(store, (state) => state.legal);
  const moment = useStore(store, (state) => state.moment);
  const canUndo = useStore(store, (state) => state.history.length > 0);
  // The heroes the table saw destroyed: the Defeat note tells a seat's last hero was destroyed from them.
  const destroyed = useStore(store, (state) => state.destroyedHeroes);
  // The phone's screen reader (not the web list) hears a sheet's readerNote and the words of each card (reader-table.tsx); the tray lists for any reader.
  const readerMode = useReaderMode();
  const reader = useScreenReader() || readerMode;
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [held, setHeld] = useState<Choice | null>(null);
  // The hand copy tapped for the offered copy it stands for, in the moment `key` (hand-copies.ts).
  const [tappedCopy, setTappedCopy] = useState<{ key: string; offered: string; copy: string } | null>(null);
  const [folded, setFolded] = useState<string | null>(null);
  // The host whose attachments a tap opened as a row over it, in the moment `key` (the Avatars look): a new moment closes it.
  const [fanned, setFanned] = useState<{ host: string; key: string } | null>(null);
  const [listed, setListed] = useState<string | null>(null);
  // Everything here answers for the acting seat; a peek at the other seat (peek.ts) changes only what is drawn. It reads each setting by itself.
  const acting = actingSeat(game);
  const stopsOn = useStore(tableSettings, (state) => state.settings.stopsOn);
  const stops = useStore(tableSettings, (state) => state.settings.stops);
  const alwaysUse = useStore(tableSettings, (state) => state.settings.alwaysUse);
  const guideOn = useStore(tableSettings, (state) => state.settings.guide);
  const confirmTime = useStore(tableSettings, (state) => state.settings.confirmTime);
  const guideSeen = useStore(tableSettings, (state) => state.settings.guideSeen);
  const settings = useMemo(() => ({ stopsOn, stops, alwaysUse, guide: guideOn, guideSeen }), [stopsOn, stops, alwaysUse, guideOn, guideSeen]);
  // The last move's line, lean: what the table does not show of the last moment worth one (table-hooks.ts).
  const { move, moveKey, close: closeMove } = useLastMove(store, ctx, names, beats);

  const base = useMemo(() => sheetFor(game, ctx, legal, names, destroyed, w) ?? windowSheet(game, ctx, legal, names, w), [game, ctx, legal, names, destroyed, w]);
  const live = overlay && overlay.game === game ? overlay : null;
  const sheet = live?.sheet ?? base;
  const table: TapContext = useMemo(() => ({ game, ctx, legal, names, w }), [game, ctx, legal, names, w]);
  // A card folded into a row's stack is not drawn whole: a pick that reaches one opens as the choice tray (row-fold.ts).
  const rowFolds = useStore(store, (state) => state.rowFolds);
  const rowFolded = useMemo(() => new Set([...rowFolds.staging, ...rowFolds.engaged]), [rowFolds]);
  // In the Avatars look an attachment is a diamond on its host, and a card of the moment is picked in the row a tap on the host opens (layout/avatar-fan.ts).
  const avatars = useStore(tableSettings, (state) => state.settings.tableLook === "avatars");
  const avatarAttached = useMemo(() => (avatars ? (id: string) => attachedOnAvatar(game, ctx, id) : undefined), [avatars, game, ctx]);
  // In two-handed play a card the other player's window draws is on the table too (use-other-choice.ts).
  const { drawn, other, whose } = useOtherChoice({ store, ctx, game, sheet, names });
  const onTable = useMemo(() => orInWindow(onTableFor(game, acting, rowFolded, avatarAttached), drawn), [game, acting, rowFolded, avatarAttached, drawn]);
  // A moment that is not this one (a new sheet key) ends a peek; while it lasts a tap on a card only previews it.
  const peeking = usePeeking(store, sheet.key);
  const { readerSeed, stayFocus, touch: touchReader, reset: resetReader, onStep } = useReaderChoice({ readerMode, sheet, held, setHeld, peeking, cards: ctx.cards });
  // On paper: when the player asked, when a screen reader is on (a card drawn only on the canvas is no control for it), or when the choices are not cards drawn whole on the table. The action window itself stays on the table.
  // A Response the player may use opens listed, beside the dock's Pass (user request, 2026-10-29).
  const responses = listsResponses(sheet, game.window?.kind);
  // `!!`: the compiler reads a call's result as an object that may change later, which a boolean read by a callback below is not.
  // The sheet's choices are counted only for a reader, who lists them on paper.
  const choices = reader ? tappable(sheet).size : 0;
  const asked = !!listedOnPaper((live?.panel ?? false) || listed === sheet.key, responses, reader, sheet.kind, choices, sheet.kind === "pick" && sheet.look != null);
  const panel = asked || !onTheTable(sheet, onTable);
  const panelOpen = trayOpen(panel, folded, sheet.key);
  const passLegal = legal.some((intent) => intent.type === "Pass");
  // A moment with one answer has it picked already, and one tap sends it (table-choice.ts, onlyAnswer).
  const only = useMemo(() => onlyAnswer(sheet, legal), [sheet, legal]);
  const single = only != null;
  const choice = useMemo(() => choiceFor(sheet, held, only), [sheet, held, only]);
  // The pass to the next pause, on a step window the table could pass, named by the pause it runs to (stops.ts). It is offered while stops are on, naming where the run ends at the latest (a choice on the way ends it sooner).
  const run = useMemo(() => runWords(game, settings, pointTitle, w), [game, settings, w]);
  const stopPass = run.button != null && !live && !single && passableWindow(game, sheet, legal) ? w.dockSkipArmed({ end: run.end }) : null;
  const stopWord = run.button;
  // The top bar's Next (pause-trail.ts) while the game is at a window.
  useEffect(() => {
    pauseTrail.getState().setNext(run.top);
  }, [run.top]);
  // At one of the player's pauses the dock says so, with the control that turns it off or puts it back (phases/pause-reason.ts).
  const off = useStore(pauseTrail, (state) => state.off);
  const reason = useMemo(() => (live ? null : reasonFor(pauseReason({ game, sheet, legal, settings, off, w }), w)), [live, game, sheet, legal, settings, off, w]);
  const free = useMemo(() => new Set(sheet.kind === "trigger" && game.window?.kind === "response" ? sheet.options.filter((item) => isFreeResponse(effectById(ctx, item.effectId))).map((item) => item.effectId) : []), [sheet, game, ctx]);
  const plainDock = dockFor(sheet, choice, table, { overlay: live != null, passLegal, surface: panelOpen || hold ? "panel" : "table", single, stopPass, stopWord, free, quiet: hold || (!guideOn && !reader), w });
  // No card glows on a reader's table: the sentence under a waiting primary names the list instead (reader-moment.ts, readerDock).
  const said = windowDock(readerDock(withConfirmTime(plainDock, confirmTime, w), sheet, readerMode), panelOpen || single || choice.ids.length > 0 ? null : whose, w);
  const dock = withReason(said.dock, reason);
  const readout = useMemo(() => readoutFor(game, ctx, sheet, choice, names.card), [game, ctx, sheet, choice, names]);
  // The canvas's props keep their identity while their contents are the same, so a change elsewhere in the game (a threat)
  // does not draw the table again (docs/architecture.md, State). Card ids carry no commas.
  // The board glows, dims and marks the sheet's own cards whenever any of them is drawn on the table, the tray open or not (boardUnlit).
  const shown = tappedCopy?.key === sheet.key ? tappedCopy : null;
  // A table that limits the allies or the characters a commit may hold adds what is picked to the note and lists the rows it refuses (commit-limit.ts).
  const limit = commitLimitWords(game, ctx, sheet, choice.ids, names);
  const { glow, picked: pickedKey, share, dim, marks: markKey, muted: mutedKey, keep: keepKey } = highlightKeys({ game, seat: acting, sheet, choice, panel: boardUnlit(panel, sheet, onTable), shown, refused: limit?.refused.map((row) => row.id) ?? [] });
  const highlight = useMemo((): TableHighlight => highlightOf({ glow, picked: pickedKey, share, dim, marks: markKey, muted: mutedKey, keep: keepKey }), [glow, pickedKey, share, dim, markKey, mutedKey, keepKey]);
  const fightNow = fightPreview(game, sheet, choice);
  const fightKey = fightNow ? `${fightNow.enemyId}:${fightNow.kind}:${fightNow.ids.join(",")}` : "";
  const fight = useMemo(() => fightOf(fightKey), [fightKey]);
  // The hand card being played rises whole above the bottom edge.
  const raised = live ? playedCard(live.sheet) : null;
  const headed = headerOf(sheet, game, useSeatWho(store));
  const noted = notedHeader(headed, sheet, { readerMode, howTo: guideOn || reader });
  const baseHeader = { ...noted, note: [said.note, noted.note, limit?.note].filter(Boolean).join(" ") || null };
  // While stops are on, the eyebrow says so first (a long eyebrow is cut at its end): the table passes some windows.
  const header = settings.stopsOn ? { ...baseHeader, step: `Pauses on, ${baseHeader.step}` } : baseHeader;
  const guide = useGuide(settings, game, sheet, legal, live != null, header.note, questStatNow(game, ctx));
  const reset = useCallback(() => {
    setOverlay(null);
    setHeld(null);
    setFolded(null);
    setListed(null);
  }, []);
  // When the moment on the dock last changed, or its spotlight ended: a send just after it is the tail of a double tap (table-hooks.ts).
  const settled = useSettle(store, `${sheet.key}:${moment?.seq ?? 0}`);
  // The table answers for the player where the player's settings say so (stops.ts); the pass to the next pause starts a run.
  const sheetOf = useCallback((at: ScenarioState, offered: readonly LegalIntent[]) => sheetFor(at, ctx, offered, names, destroyed, w) ?? windowSheet(at, ctx, offered, names, w), [ctx, names, destroyed, w]);
  const { startRun, follow } = useAutoAnswer({ store, ctx, game, sheet, legal, settings, moment, opened: live != null, sheetOf, hold });
  // `confirm`: a dock button or a card's tap sent it, so its acceptance plays the confirm click (docs/design-system-table.md, Sound).
  const dispatch = useCallback(
    (intent: PlayerIntent, confirm = false) => {
      // The Sent tick plays the moment the reducer accepts the intent, before the next state is built and the save written; a refused intent
      // gets the Refused tick, never both. The moments the table answers after it are answered in the same tap (table-hooks.ts, follow).
      // The commit picked before a sheet was opened over the window waits for the window to come back (choiceFor drops what
      // the window no longer offers).
      const kept = live?.kept ?? null;
      if (store.getState().dispatch(intent, tickSent)) {
        // The player's own send ends the last move's line; the moment this send makes brings its own.
        closeMove();
        if (confirm) playSound("ui.confirm");
        reset();
        if (kept) setHeld(kept);
        // An accepted send keeps the card the reader last activated, so focus can stay on it in the next moment.
        resetReader("send");
        follow();
      } else {
        refusedFeedback();
        if (readerMode) announce(store.getState().refusal ?? "");
      }
    },
    [store, reset, follow, readerMode, resetReader, closeMove, live],
  );

  // A pick being made is put back first; otherwise the last intent is taken back.
  const picking = held != null && held.key === sheet.key && (choice.ids.length > 0 || choice.shares.length > 0);
  const undo = useCallback(() => {
    if (picking) {
      setHeld(null);
      return;
    }
    // Undo goes back exactly when there is an intent to take back, so the tick can play before it does the work (undo-feedback.ts).
    if (!undoWithFeedback(store)) return;
    reset();
    resetReader("undo");
  }, [picking, store, reset, resetReader]);
  // A payment the pools cannot make: the reject haptic, and the reason on the dock as a reducer refusal shows.
  const refuse = useCallback(
    (reason: string) => {
      refusedFeedback();
      store.getState().refuse(reason);
      if (readerMode) announce(reason);
    },
    [store, readerMode],
  );
  // A line on the dock with no refusal tick: what a pick did beyond the pick (the allies a hero's unpick put back).
  const say = useCallback(
    (words: string) => {
      store.getState().refuse(words);
      if (readerMode) announce(words);
    },
    [store, readerMode],
  );
  // Every sheet the player opens comes through here: a payment sheet (or an attachment's host pick) the pools cannot pay is refused
  // instead of opened (why.ts, cannotPay), whichever path asked for it.
  const open = useCallback(
    (next: Sheet, asPanel = false) => {
      const game = store.getState().game;
      const short = cannotPay(game, ctx, next);
      if (short) return refuse(short);
      // The commit window's picks are kept aside; a sheet opened over another sheet keeps what the first one kept aside.
      const kept = live ? live.kept : keptAside(base, held);
      setOverlay({ sheet: next, game, panel: asPanel, kept });
      setHeld(openedChoice(next, kept));
    },
    [store, ctx, refuse, live, held, base],
  );
  // Cancel gives the window back its picks.
  const closeOverlay = useCallback(() => {
    setOverlay(null);
    setHeld(live?.kept ?? null);
  }, [live]);
  const onButton = useCallback(
    (button: DockButton) => {
      const action = button.action;
      if ((action.kind === "intent" || action.kind === "outcome" || action.kind === "passToStop" || action.kind === "alwaysUse") && !settled()) return;
      if (action.kind === "intent") dispatch(action.intent, true);
      else if (action.kind === "passToStop") {
        startRun();
        dispatch({ type: "Pass" }, true);
      } else if (action.kind === "pauseOff" || action.kind === "pauseBack") {
        turnPause(store.getState().game, action.kind === "pauseOff", action.point);
      } else if (action.kind === "alwaysUse") {
        const current = tableSettings.getState().settings;
        tableSettings.getState().update({ alwaysUse: toggleAlways(current.alwaysUse.filter((id) => id !== action.effectId), action.effectId) });
        dispatch(action.intent, true);
      }
      // A button that sends nothing sounds as it is pressed: the next question or the outcome opened, the pick put back.
      else if (action.kind === "open") {
        playSound("ui.confirm");
        open(action.sheet);
      } else if (action.kind === "outcome") {
        playSound("ui.confirm");
        onOutcome();
      } else if (action.kind === "clear") {
        playSound("ui.toggle-off");
        setHeld({ key: sheet.key, ids: [], shares: [] });
      } else {
        playSound("ui.toggle-off");
        closeOverlay();
      }
    },
    [store, settled, dispatch, startRun, open, onOutcome, sheet, closeOverlay],
  );
  const pick = useCallback(
    (id: string): boolean => {
      // The only answer of the moment: the tap on its card sends it.
      const result = pickResult(sheet, held, id, table, dock);
      if (result.kind === "primary" && dock.primary) {
        onButton(dock.primary);
        return true;
      }
      if (result.kind === "refused") refuse(result.reason);
      else if (result.kind === "choice") {
        // A card picked or given a share, and a card put back, each sound (docs/design-system-table.md, Sound).
        const chosen = result.choice.ids.includes(id) || result.choice.shares.some((share) => share.id === id);
        playSound(chosen ? "ui.pick" : "ui.unpick");
        setHeld(result.choice);
        if (result.said) say(result.said);
      } else if (result.kind === "open") {
        playSound("ui.pick");
        open(result.sheet);
      }
      return result.kind !== "none";
    },
    [dock, onButton, sheet, held, table, open, refuse, say],
  );
  // A tap or a drop outside the open tray folds it and is swallowed (tapRoute).
  const foldOutside = useCallback((): boolean => {
    if (tapRoute({ panelOpen, reader, cardId: "" }) !== "fold") return false;
    setFolded(sheet.key);
    return true;
  }, [panelOpen, reader, sheet.key]);
  // A tap on the table: a pile, a pick for the open moment, or (on a card the moment does not ask about) the card large.
  const onTap = useCallback(
    (cardId: string) => {
      // A tap on an avatar that holds a card the moment asks about opens its attachments as a row over it; a second tap on the avatar closes the row, and a tap on a card of the row picks it as any card is picked.
      if (avatarAttached && !peeking && !panelOpen) {
        const move = fanTap(game, tappable(sheet), cardId, fanned?.key === sheet.key ? fanned.host : null, avatarAttached);
        if (move === "open") {
          playSound("ui.select");
          return setFanned({ host: cardId, key: sheet.key });
        }
        if (move === "close") return setFanned(null);
        if (move === "drop") setFanned(null);
      }
      touchReader(cardId);
      // A hand copy the engine did not offer picks the offered copy of the same card, and wears the mark (hand-copies.ts).
      const target = tapTarget(game, sheet, cardId);
      // A card of the open sheet glows on the table while the tray lists it (a Response listed beside Pass, or any choice in the open
      // tray), and a tap on it picks it through the same pick as its tray row, so the tray's selection and the board stay in step; a tap
      // on any other card folds the tray.
      const answers = (responses || panelOpen) && tappable(sheet).has(target);
      // A facedown card of The Steward's Fear's underworld stack opens the location it lies under; no other facedown card opens anything.
      const host = stackHost(game, cardId);
      const action = tapAction({ panelOpen, reader, cardId: target, peeking, faceDown: hidesFace(game.cards[cardId]) && !isDead(game.cards[cardId]) && !isLooked(game, cardId) && host == null, answers }, pick);
      if (action === "picked") setTappedCopy(target === cardId ? null : { key: sheet.key, offered: target, copy: cardId });
      if (action === "fold") setFolded(sheet.key);
      else if (action === "pile") onPile(cardId.slice(5));
      else if (action === "preview") onPreview(host ?? cardId);
    },
    [panelOpen, reader, touchReader, peeking, sheet, responses, pick, onPile, onPreview, game, avatarAttached, fanned],
  );
  const onTile = useCallback(
    (id: string) => {
      touchReader(id);
      setTappedCopy(null);
      void pick(id);
    },
    [pick, touchReader],
  );
  const tapOnTable = useStable(onTap);
  const previewUse = usePreviewUse({ store, sheet, game, names, open, pick });
  const fanHost = avatarAttached && fanned?.key === sheet.key ? fanned.host : null;
  // The row's first disc is the host itself when the moment asks about it too.
  const fanSelf = fanHost != null && tappable(sheet).has(fanHost);
  const fan = useMemo(() => (fanHost != null ? { host: fanHost, self: fanSelf } : null), [fanHost, fanSelf]);
  const emptyTap = useCallback(() => {
    setFanned(null);
    foldOutside();
  }, [foldOutside]);
  const onDrop = useCallback(
    (cardId: string, key: string) => {
      if (foldOutside()) return;
      const outcome = dropOutcome(game, ctx, legal, cardId, targetFromKey(key));
      store.getState().select(null);
      if (outcome.kind === "play") {
        const opened = playSheet(game, ctx, legal, names, cardId, outcome.hostId, w);
        if (opened) open(opened);
      } else if (outcome.kind === "commit" || outcome.kind === "choose") {
        const result = tap(base, dropOnto(base, live, held), cardId, table);
        if (result.kind === "refused") refuse(result.reason);
        else if (result.kind === "choice") {
          setOverlay(null);
          setHeld(result.choice);
          if (result.said) say(result.said);
        }
      }
    },
    [foldOutside, game, ctx, legal, names, store, open, base, live, held, table, refuse, say, w],
  );

  const dropOnTable = useStable(onDrop);

  // The dock's extra buttons (dock/extras.ts).
  const undoButton: DockExtra | null = !live && (canUndo || picking) ? { label: w.dockUndo, testID: "table-undo", accessibilityHint: picking ? w.dockUndoPickHint : w.dockUndoLastHint, onPress: undo } : null;
  const extras = dockExtras({
    sheet,
    undoButton,
    panel,
    panelOpen,
    onRead: onPreview,
    onList: () => setListed(sheet.key),
    onCommit: () => open(commitSheet(game, ctx, names, w), true),
    onActions: () => open(actionsSheet(game, ctx, legal, names, w), true),
    w,
    onChoose: () => setFolded(null),
  });

  const resetKey = `${sheet.key}:${moment?.seq ?? 0}:${choice.ids.join(",")}:${choice.shares.map((share) => `${share.id}=${share.amount}`).join(",")}:${reason?.button.testID ?? ""}`;
  return {
    sheet,
    choice,
    dock,
    header,
    readerSeed: readerSeed,
    // No line shows it (the cards' marks and the primary's verb say it); the primary's hint speaks it.
    picked: pickedWords(sheet, choice, names),
    unavailable: sheet.kind === "pick" ? (sheet.unavailable ?? []) : [],
    refusedRows: limit?.refused ?? NONE,
    limitLine: limit?.note ?? cavesLead(game, sheet),
    readout,
    highlight,
    raised,
    fight,
    panelOpen,
    overlayOpen: live != null,
    extras,
    resetKey,
    move,
    moveKey,
    guide,
    stayFocus: stayFocus,
    undo: undoButton,
    onTap: tapOnTable,
    ...previewUse, other,
    onEmptyTap: emptyTap,
    fan,
    onTile,
    onStep,
    onDrop: dropOnTable,
    onButton,
    fold: () => setFolded(sheet.key),
    foldOutside,
    closeOverlay,
  };
}

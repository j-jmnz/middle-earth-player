// The table of an open game, campaign or standalone, always in landscape (each table route's stack option,
// routes/_layout.tsx). The canvas, the dock and the panels are src/play; the route opens the session and keeps each accepted
// intent in user.db, and this view hands the canvas the pictures in the image cache and lays the pieces out. The reducer is
// the only writer of the game; how a tap becomes an intent is src/play/choice/use-table-choice.ts.
import { useRouter } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStore } from "zustand";

import { createBeats } from "../../play/store/beat-store";
import { useCanvasReads } from "./use-canvas-reads";
import { CardPreview } from "../../play/cards/card-preview";
import { usePreviewHand } from "../../play/cards/preview/use-preview-hand";
import { standInText } from "../../play/cards/dungeon-preview";
import { dockPills, dockTextWidth, foldAids, SORT_ID, titleRead } from "../../play/choice/dock/extras";
import { ChoiceTray } from "../../play/choice/tray";
import { isDense } from "../../play/choice/dock/budget";
import { HandSortPopover, useHandSort } from "../../play/choice/dock/hand-sort";
import { MorePopoverView, useMorePopover } from "../../play/choice/dock/more";
import { railFor } from "../../play/phases/rail";
import type { SeatThreat } from "../../play/store/selectors";
import type { ReduceContext, TableStore } from "../../play/store/store";
import { createHandoff } from "../../play/spotlight/handoff";
import { PicturedCanvas, PicturedSpotlight } from "./pictured";
import { TableDock } from "../../play/choice/dock/table-dock";
import type { Dock } from "../../play/choice/table-choice";
import { TableLayers } from "../../play/chrome/table-layers";
import { openReading, readingBack, type Reading } from "../../play/chrome/reading";
import { stopAheadOf } from "../../play/phases/carousel";
import { useLook } from "../../ui/display-prefs";
import { useWords } from "../../ui/words";
import { tableSettings } from "../../ui/table-settings";
import { useKeepAwake } from "../../play/chrome/use-keep-awake";
import { ResignAsk } from "./resign-ask";
import { UpdateTableMenu } from "./update-menu";
import type { OnlineBits } from "./online-bits";
import type { TableNav } from "./table-nav";
import { localResign, useMenuRow } from "./use-menu-row";
import type { GameStateSource } from "./copy-state";
import type { MenuItemId } from "../../play/chrome/table-menu-items";
import { earlierStageSides, previewCards, readCode } from "../../play/cards/table-preview";
import { nameOfCard, pictureKey } from "../../play/canvas/picture-key";
import { advanceButton, advanceFace, advanceGrid, advanceSides, advanceWords, revealLines } from "../../play/readouts/quest-advance";
import { QuestAdvanceView } from "../../play/readouts/quest-advance-view";
import { HalfDials } from "../../play/both-players/half-dials";
import { useBothPlayers } from "../../play/both-players/use-both-players";
import { dockStrip, stripRoom } from "../../play/choice/dock/strip";
import { halvesDock, halvesFrame } from "../../play/layout/halves";
import { useQuestAdvance } from "../../play/readouts/use-quest-advance";
import { usePeek } from "../../play/store/use-peek";
import { AreaSummary } from "../../play/canvas/area-summary";
import { useTableChoice } from "../../play/choice/use-table-choice";
import { useTableWiring, type PreviewTarget } from "../../play/chrome/use-table-wiring";
import { trayCount } from "../../play/choice/tray-logic";
import { withAlphaHex } from "../../ui/tokens";
import { useTableTokens } from "../../ui/use-table-tokens";
import { dockReadout } from "../../play/readouts/readout";
import { questScaleOf } from "../../play/readouts/quest-scale";
import { CommandHead } from "../../play/readouts/command-head-view";
import { dockWithNumbers, NUMBERS_ROW } from "../../play/readouts/command-head";
import { useSteady } from "../../play/choice/dock/steady";
import type { RowFeet } from "../../play/layout/column-reach";
import { useBarReads } from "./use-bar-reads";
import { whyNotChosen } from "../../play/choice/playable/why";
import { ledgerLine, sideText } from "../../play/cards/ledger";
import { ruleTip, scenarioRuleDoc } from "../rules/glossary";
import { notApplied } from "../../play/cards/not-applied";
import { BodyText, NavBar, Screen } from "../kit/chrome";
import { TableFrame } from "./frame";
import { usePausesBridge } from "./use-pauses-bridge";
import { useTableBack } from "./use-table-back";
import { TableTopBar } from "./top-bar";
import { WindowSlot } from "../../play/chrome/other-player/window-icon";
import { RevealVeilCover } from "../../play/motion/reveal-veil-cover";
import { useTableLayout } from "./use-table-layout";
import { goBack } from "../nav/go-back";
import { scenarioName } from "../data/campaign-data";
import { useTablePictures } from "./use-table-pictures";
import { pictureAt, useCardLookups } from "./card-lookups";
import { useLog } from "./use-log";
import { useImageRevision } from "../images/store";
import type { World } from "../../campaign/world";
import type { CardFacts } from "../session/open-game";
import { useTableWindow } from "../../ui/use-size-class";
import { commandWidth as commandWidthOf } from "./command";
import { useDialSpots } from "./dial-boxes";
import type { PlayClock } from "../session/play-clock";
import { usePlayClock } from "../session/use-play-clock";
import { useUiScale } from "../../ui/ui-scale";
import { SEAT_BAND_ROOM, SeatNoticeBand } from "../online/sat-down/band";
import { useSeatNotice } from "../online/sat-down/notice";

/** What the table draws from: the opened world, the reducer context, and each card's picture source and text. */
export type OpenedTable = { world: World; ctx: ReduceContext; facts: ReadonlyMap<string, CardFacts> };

// The Nightmare setup card on the table, if the game has one (docs/scenarios/nightmare.md, Nightmare).
function setupCodes(game: { cards: Readonly<Record<string, { zone: string; code: string }>> }): string[] {
  return Object.values(game.cards).filter((card) => card.zone === "nightmare").map((card) => card.code);
}

export type { OnlineBits, OnlineRequest } from "./online-bits";

// The bar draws no seat dial while each half has its own.
const NO_THREATS: readonly SeatThreat[] = [];
// The dock with nothing to press: the line stands in its title.
const NO_DOCK: Dock = { primary: null, why: null, secondary: [], single: false };

export function TableView({ session, difficulty, store, clock, nav, intents, online }: { session: OpenedTable; difficulty: string | null; store: TableStore; clock: PlayClock; nav: TableNav; intents: GameStateSource["intents"]; online?: OnlineBits }) {
  usePlayClock(clock);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const screen = useTableWindow();
  const s = useUiScale();
  const t = useTableTokens();
  // The canvas wrapper's size (the command column lies over its right edge), and its left edge in the row.
  const [size, setSize] = useState<{ width: number; height: number; x: number } | null>(null);
  // The plan and clock the table canvas hands the combat spotlight's full-screen layer, created once (spotlight/handoff.ts).
  const [handoff] = useState(createHandoff);
  // The pieces that draw pictures read the image cache's revision themselves (PicturedCanvas), so this view does not render for a file landing.
  const game = useStore(store, (state) => state.game);
  const resumed = useStore(store, (state) => state.resumed);
  const refusal = useStore(store, (state) => state.refusal);
  const seatNames = useStore(store, (state) => state.seatNames);
  // A spectator is no seat: the dials name both players (the store keeps the home seat the table is drawn from).
  const mySeat = useStore(store, (state) => (state.spectating ? null : state.mySeat));
  const peek = usePeek(store);
  // Both players of a two-handed game side by side (docs/design-system-table.md, Both players), and the dock's width there.
  const both = useBothPlayers(store, screen, s);
  const halfDock = both ? halvesDock(screen.width - insets.left - insets.right, s) : null;
  const halves = useMemo(() => (halfDock == null ? null : { dock: halfDock }), [halfDock]);
  // The last move's line rings the cards it names on the canvas, which reads them from here (beat-store.ts).
  const [beats] = useState(createBeats);
  const ctx = session.ctx;

  const [menuOpen, setMenuOpen] = useState(false);
  // The card preview closes with its own animation; the Back layers call it through this (back.ts).
  const previewClose = useRef<(() => void) | null>(null);
  // The one reading layer over the table (reading.ts): a dial's threat panel, the Pauses panel (the rail), the table settings, the log (the menu's rows), a discard pile's list. Opening one replaces the last.
  const [reading, setReading] = useState<Reading | null>(null);
  // The screen y of the top of the dock's content: the tap layer that folds the choice's rows covers the column above it.
  const [anchor, setAnchor] = useState<number | null>(null);
  // The command column's height and the dock's own: the head (the quest meter) fills the room between them.
  const [columnHeight, setColumnHeight] = useState(0);
  const [dockHeight, setDockHeight] = useState(0);
  // The readout's numbers row, as last measured (the dock drops it while the meter shows the numbers).
  const [numbersRow, setNumbersRow] = useState(NUMBERS_ROW * s);
  // Whether the dock, as last measured, drew that row.
  const [dockHasNumbers, setDockHasNumbers] = useState(true);
  // The feet of the canvas's staging and engagement rows, as the canvas last laid them out (column-reach.ts).
  const [feet, setFeet] = useState<RowFeet | null>(null);
  // Only the settings this view uses: a change to another (the theme, the scale, a haptics switch) does not render it.
  const stopsOn = useStore(tableSettings, (state) => state.settings.stopsOn);
  const stops = useStore(tableSettings, (state) => state.settings.stops);
  useKeepAwake();
  const look = useLook();
  // The card shown large, and cards listed with it that are not on the table (the Look window's).
  const [preview, setPreview] = useState<PreviewTarget | null>(null);
  // The cards listed in the preview from the menu's Setup card (large, a preview of its own: the card need not be on the table; user request, 2026-11-01) or the quest advance screen's Earlier stages, or null.
  const [listed, setListed] = useState<"setup" | "earlier" | null>(null);
  const setupShown = listed != null;

  // The pictures of the hand, the table and the screen about to open, and of a card picked up (use-table-pictures.ts).
  useTablePictures(store, session, game, peek.shown);

  // Names, spheres, pictures and not-applied marks by picture key (card-lookups.ts).
  const { nameOf, sphereOf, lostIsland, ownSide, pictureOf, names, inactive, revealFacts } = useCardLookups(session, store);
  const reads = useBarReads({ store, ctx, game, nameOf, seat: peek.shown });
  const { threats, nightmareId } = reads;
  // Read from the state the canvas holds and the seat it draws, never from the store in a render.
  const { info, avatars } = useCanvasReads(ctx);
  const rail = useMemo(() => railFor(game), [game]);
  // The rail opens the Pauses panel, and so do S, the Pauses button and the menu's row through the panel's store (use-pauses-bridge.ts); the rail's S (a pause lies ahead) is read apart.
  const pausesOpen = reading?.kind === "pauses";
  usePausesBridge(pausesOpen, setReading);
  const w = useWords();
  const stopAhead = useMemo(() => stopAheadOf(game, { stopsOn, stops }), [game, stopsOn, stops]);
  const log = useLog(store, session, game, names, nameOf, difficulty);

  // A menu row closes the menu and then acts (use-menu-row.ts).
  const [resigning, setResigning] = useState(false);
  const leaveTable = nav.leave ?? (() => goBack(router, nav.back));
  const onOutcome = useCallback(() => router.replace(nav.outcome), [router, nav]);
  // The printed facts, the preview opener, the pile taps, the Heading dial and the Island Map chip (use-table-wiring.ts).
  const { facts, success, onPreview, onPile, detailsOf, headingDial, island } = useTableWiring({ store, ctx, game, setReading, setPreview });
  // The stage the quest just advanced to, shown large until Progress (src/play/readouts/quest-advance.ts); the table answers nothing meanwhile.
  const advance = useQuestAdvance(store);
  const choice = useTableChoice({ store, ctx, names, beats, onPreview, onPile, onOutcome, hold: advance.held, both });
  // A card shown large reads its picture from the cache, so it is described again when a file lands (pictureAt) while it is up.
  const revision = useImageRevision(preview != null || advance.shown != null);
  const previewHand = usePreviewHand({ store, ctx, names, choice, preview, setPreview, hold: advance.held });
  // The quiet pills: Undo and up to two others, or Undo and More, or every one behind More at a larger text size when the room is short (dock/extras.ts); More opens a popover (dock/more.tsx).
  // Sort hand is the last of them (dock/hand-sort.tsx); a sheet opened from the table leaves it out.
  const handSort = useHandSort(store, choice.overlayOpen || choice.sheet.kind === "outcome", choice.resetKey);
  const onMenuRow = useMenuRow(store, nav, { closeMenu: () => setMenuOpen(false), setReading, clearPreview: () => setPreview(null), showSetup: () => setListed("setup"), sortHand: handSort.show }, online?.resign ?? localResign(w), online ? () => setResigning(true) : undefined, online?.hands);
  const extras = handSort.pill ? [...choice.extras, handSort.pill] : choice.extras;
  const dockRow = { width: dockTextWidth(halfDock ?? commandWidthOf(screen.width, s, screen.small), s), s, text: screen.fontScale };
  const strip = both && size ? dockStrip({ row: halvesFrame(size.width, size.height, s).row, canvas: size.height, hasMove: choice.move != null }, s, screen.fontScale) : null;
  // The dock at the end of the shared row has that row's room, not a column's.
  const dockRoomLess = strip && size ? size.height - stripRoom(strip, choice.panelOpen) : 0;
  const aidsFolded = foldAids({ height: screen.height - dockRoomLess, s, text: screen.fontScale, insets, width: dockRow.width, trayOpen: choice.panelOpen, dock: choice.dock, readout: choice.readout, refusal, extras, w });
  const pills = dockPills(extras, aidsFolded, dockRow);
  const sortOnDock = [...pills.pills, ...pills.more].some((item) => item.testID === SORT_ID);
  const request = online?.request ?? null;
  const line = request?.title ?? online?.line ?? null;
  const scale = useMemo(() => questScaleOf(game, ctx, choice.readout), [game, ctx, choice.readout]);
  const more = useMorePopover(pills.more.length, choice.resetKey);
  const { open: moreOpen, lines: linesOpen, close: closeMore } = more;

  // Android hardware Back peels one layer at a time and only then leaves the table; a hardware keyboard's Escape peels without leaving and Z is Undo (use-table-back.ts).
  const onKeyDown = useTableBack({
    store,
    advance,
    open: { menu: menuOpen, more: moreOpen, lines: linesOpen || handSort.open, preview: preview != null || setupShown, reading: reading != null, overlay: choice.overlayOpen, panel: choice.panelOpen },
    close: {
      menu: () => setMenuOpen(false),
      more: handSort.open ? handSort.close : closeMore,
      preview: () => (previewClose.current ?? (() => (setupShown ? setListed(null) : setPreview(null))))(),
      reading: () => setReading(readingBack),
      overlay: choice.closeOverlay,
      panel: choice.fold,
    },
    log: { open: reading?.kind === "log", show: () => setReading({ kind: "log" }) },
    undo: choice.undo,
    leave: leaveTable,
  });

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height, x } = event.nativeEvent.layout;
    setSize((current) => (current && current.width === width && current.height === height && current.x === x ? current : { width, height, x }));
  };

  const questNumbers = choice.readout?.kind === "quest" && choice.readout.stats.length > 0;
  // The sat-down notice (src/screens/online/sat-down) takes a band under the connection banner, so it covers no control of the bar.
  const seatNotice = useSeatNotice();
  const connectionRoom = online?.banner ? (online.bannerRoom ?? 0) * s : 0;
  // The dock's height as it is planned against, the same whether or not the meter has taken its numbers row (dock/steady.ts).
  const planDock = useSteady(dockWithNumbers(dockHeight, numbersRow, questNumbers && !dockHasNumbers));
  // The plan of the command column's room, the reach of the top rows and the spotlight's screen (use-table-layout.ts).
  const { commandWidth, footPad, peekRoom, reach, room, bare, meterShown, numbersTaken, headMode, barTop, barBottom, stageArea, narrow, columnClear } = useTableLayout({
    screen, insets, s, bannerRoom: connectionRoom + (seatNotice ? SEAT_BAND_ROOM * s : 0), canvasX: size?.x ?? 0, columnHeight, dockHeight, planDock, numbersRow, feet, peekWords: peek.words != null, separate: game.separate === true, questNumbers, scaleLive: scale.live, dock: halfDock,
  });
  const onThreat = (threatSeat: number) => { choice.foldOutside(); setReading(!both && peek.tap(threatSeat) ? null : { kind: "threat", seat: threatSeat }); };
  // The seat threat dials' places (an online table's), published again when the room above the canvas or the scale moves.
  const onDialBoxes = useDialSpots(online?.dials?.publish, peekRoom, s);
  // How a card code is shown large, by picture key (src/play/canvas/picture-key.ts): the preview's cards and the advanced stage.
  const describe = (code: string, key = code) => ({
    name: nameOf(key), ...(key === code ? {} : { side: "B" as const }),
    source: pictureAt(key, revision, ownSide(key)),
    landscape: session.world.cards.get(code)?.type === "quest",
    // A revealed quest stage reads its B side.
    text: (key !== code ? sideText(code, "B") : null) ?? session.facts.get(code)?.text ?? standInText(session.world.cards, code, (base) => session.facts.get(base)?.text ?? null),
    notApplied: lostIsland(key) ? null : notApplied(code, session.world.cards.get(code)?.type, session.facts.get(code)?.text ?? null, undefined, w),
  });
  const advancedCard = advance.shown ? game.cards[advance.shown.stageId] : undefined;
  // The stage's side A, when the advance screen offers it, and the side it opens on (quest-advance.ts advanceSides).
  const sides = advance.shown && advancedCard ? advanceSides(game, ctx, advance.shown, sideText(advancedCard.code, "A"), resumed) : null;
  const previewed = preview
    ? previewCards(
        game,
        ctx,
        preview.id,
        describe,
        names.card,
        preview.extra,
        ledgerLine,
        (cardId) => whyNotChosen(game, ctx, cardId, choice.sheet),
        { ruleDoc: scenarioRuleDoc(session.world.scenario.id, session.world.campaign.bookletId), seatNames, w },
      )
    : null;
  const shown = previewed?.cards[previewed.start];
  // The setup card: the scenario's campaign card on its Setup side (rr.campaign-cards), then the Nightmare setup card on Nightmare.
  // The menu's rows a game has nothing behind: no booklet (a cycle's scenario), no setup card (no campaign card, no Nightmare deck).
  const menuWithout: readonly MenuItemId[] = [...(nav.booklet ? [] : (["booklet"] as const)), ...(session.world.scenario.campaignCard !== undefined || setupCodes(game).length > 0 ? [] : (["setup"] as const)), ...(handSort.pill && !sortOnDock ? [] : (["sortHand"] as const))];
  const earlier = advance.shown ? earlierStageSides(game, ctx, advance.shown.stageId, describe, sideText, w) : [];
  const setupCards = listed === "earlier" ? earlier : listed === "setup" ? [...(session.world.scenario.campaignCard === undefined ? [] : [session.world.scenario.campaignCard]), ...setupCodes(game)].map((code) => ({ code, ...describe(code) })) : [];

  // The stack locks the table to landscape, but iPadOS can still give the app a portrait window (a resizable window, Split
  // View). The table is not laid out for one, so it asks to be turned.
  if (screen.height > screen.width) {
    return (
      <Screen testID="table-portrait" scene="table">
        <NavBar onBack={leaveTable} backTestID="table-back" backLabel={nav.backLabel} />
        <View className="flex-1 items-center justify-center px-6">
          <BodyText tone="muted">{w.tbPortrait}</BodyText>
        </View>
      </Screen>
    );
  }

  return (
    <TableFrame onKeyDown={onKeyDown}>
      {/* Never flattened: with "auto" alone this view is layout-only and the renderer drops it, so the menu or a popover turning
          it to "no-hide-descendants" would add a native view and move the canvas into it, and the canvas would flash. */}
      <View className="flex-1" collapsable={false} importantForAccessibility={menuOpen || more.open || more.lines || handSort.open ? "no-hide-descendants" : "auto"} style={{ paddingTop: barTop, paddingLeft: insets.left, paddingRight: insets.right }}>
        {online?.banner?.(insets.top) ?? null}
        {seatNotice ? <SeatNoticeBand notice={seatNotice} compact top={insets.top + connectionRoom} left={0} right={0} /> : null}
        <TableTopBar
          threats={both ? NO_THREATS : threats}
          seatNames={seatNames} ally={game.ally}
          mySeat={mySeat}
          acting={peek.acting} asked={peek.asked}
          viewed={peek.viewed}
          life={reads.life}
          burdenDeck={reads.burdenDeck}
          tokens={reads.tokens}
          heading={headingDial} island={island}
          onIsland={() => setReading({ kind: "island" })}
          onNightmare={nightmareId ? () => onPreview(nightmareId) : null}
          onDial={onPreview} onDialPile={onPile} onDialReading={(id) => setReading({ kind: "dial", id })} rail={rail}
          stopAhead={stopAhead} pausesOpen={pausesOpen}
          narrow={narrow} areas={game.separate === true}
          ticks={reads.ticks}
          limits={reads.limits}
          pursuit={reads.pursuit}
          defense={reads.defense}
          scenarioDials={reads.scenarioDials}
          hands={reads.hands}
          held={reads.held}
          beside={choice.other ? (dialSeat, captioned, tight) => <WindowSlot store={store} other={choice.other} moment={choice.sheet.key} seat={dialSeat} captioned={captioned} narrow={tight} /> : undefined}
          menuOpen={menuOpen}
          trail={online?.pill} trailWidth={online?.pillWidth}
          onDialBoxes={onDialBoxes} onDialHold={online?.dials?.hold}
          onThreat={onThreat}
          onRail={() => setReading((now) => openReading(now, { kind: "pauses" }))}
          onMenu={() => setMenuOpen((open) => !open)}
        />
        <View className="min-h-0 flex-1 flex-row">
          {/* The command column's fade (below), under the canvas. */}
          <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, ...(strip ? { height: strip.row } : { bottom: 0 }), width: commandWidth, backgroundImage: `radial-gradient(100% 100% at 100% 100%, ${t.night} 0%, ${withAlphaHex(t.night, 0.92)} 35%, ${withAlphaHex(t.night, 0)} 100%)` }} />
          <View className="min-h-0 flex-1" style={{ paddingTop: peekRoom }} onLayout={onLayout}>
            {/* Once stage 2B splits the table: whose staging area, which stage and how many cards, as one accessible line (words/scenarios/area.ts). */}
            <AreaSummary store={store} nameOf={nameOf} />
            {size ? (
              <PicturedCanvas
                store={store}
                width={size.width - (both ? 0 : commandWidth)}
                height={size.height - peekRoom}
                column={both ? 0 : commandWidth}
                halves={halves}
                reach={both || (columnHeight > 0 && dockHeight > 0 && feet != null) ? reach : null}
                onRowFeet={setFeet}
                picture={pictureOf}
                nameOf={nameOf}
                sphereOf={sphereOf}
                inactive={inactive}
                revealFacts={revealFacts}
                facts={facts}
                success={success}
                info={info}
                avatars={avatars}
                highlight={choice.highlight}
                readerSeed={choice.readerSeed}
                beats={beats}
                raised={choice.raised}
                fight={choice.fight}
                bottomInset={insets.bottom}
                stageArea={stageArea}
                handoff={handoff}
                look={look}
                onTap={choice.onTap}
                onEmptyTap={choice.onEmptyTap}
                fan={choice.fan}
                onPreview={online?.hold ? (id) => (online.hold?.(id) ? undefined : onPreview(id)) : onPreview}
                onShow={onPreview}
                onDrop={choice.onDrop}
              />
            ) : null}
            {both && size ? <HalfDials reads={reads} asked={peek.asked} width={size.width} height={size.height} onThreat={onThreat} /> : null}
            {size ? online?.layer?.({ top: peekRoom, width: size.width - commandWidth, height: size.height - peekRoom, open: preview?.id ?? null, view: onPreview, tap: choice.onTap }) : null}
          </View>
          {/* The command column lies over the canvas's right edge, its empty top passing taps to the canvas. It stands on a fade to the night at its foot and right edge, clear (0 alpha) at its left edge and at its top so no straight edge shows (one radial gradient of the column's own width and height from the bottom-right corner), drawn under the canvas (above) so a row that runs on under the column stays clear; the dock has no panel of its own. */}
          <View testID="command" pointerEvents="box-none" className="justify-between px-2" onLayout={(event) => setColumnHeight(Math.round(event.nativeEvent.layout.height))} style={{ position: "absolute", top: 0, right: 0, width: commandWidth, ...(strip ? null : { bottom: 0, paddingBottom: footPad }) }}>
            <TableDock
              step={choice.header.step}
              lead={line ? "" : choice.header.lead}
              title={line ?? choice.header.title}
              onTitle={line ? undefined : titleRead(choice.extras)}
              note={request ? (request.note ?? null) : line ? null : choice.header.note}
              lineCap={choice.sheet.kind === "outcome" ? 3 : undefined}
              picked={choice.picked} unavailable={choice.unavailable}
              readout={line ? null : dockReadout(choice.readout, meterShown)}
              refusal={request?.problem ?? refusal}
              dock={request ? { primary: request.primary, why: request.why ?? null, secondary: request.secondary, single: false } : line ? NO_DOCK : online?.offline ? { ...choice.dock, why: online.offline, held: true, quiet: undefined } : choice.dock}
              onButton={request ? request.answer : choice.onButton}
              onArm={online?.arm}
              extras={pills.pills}
              more={pills.more} aidsFolded={aidsFolded} onMore={more.show} onLines={more.showLines}
              resetKey={choice.resetKey} momentKey={choice.sheet.key} stay={choice.stayFocus}
              guide={line ? null : choice.guide} hidden={advance.shown != null && advance.asks}
              trayOpen={choice.panelOpen}
              count={trayCount(choice.sheet, choice.choice)}
              // The head, laid out by the dock (table-dock.tsx, `head`).
              above={online?.above}
              head={<CommandHead scale={scale} mode={headMode} room={strip ? 0 : room} bare={strip?.move ?? bare} move={choice.move} moveKey={choice.moveKey} onMeter={() => setReading({ kind: "stagingThreat" })} onMove={() => setReading({ kind: "log", latest: true })} />}
              strip={strip}
              tray={line ? null : <ChoiceTray open={choice.panelOpen} sheet={choice.sheet} choice={choice.choice} refusedRows={choice.refusedRows} limitLine={choice.limitLine} picture={pictureOf} dense={isDense(screen.height, s)} onTile={choice.onTile} onRead={onPreview} onStep={choice.onStep} />}
              onTop={setAnchor}
              onHeight={(height, hasNumbers) => {
                setDockHeight(height);
                setDockHasNumbers(hasNumbers);
              }}
              onNumbers={setNumbersRow}
              numbersTaken={line ? 0 : numbersTaken}
            />
          </View>
        </View>
        {/* A revealed card's night veil, over the header and the room above the rows: the canvas draws it over the rest (motion/reveal-veil.ts). */}
        {size ? <RevealVeilCover bottom={size.height - peekRoom} color={t.night} /> : null}
      </View>
      <TableLayers
        store={store}
        ctx={ctx}
        names={names}
        nameOf={nameOf}
        scenarioName={scenarioName(game.scenarioId)}
        picture={pictureOf}
        choice={choice}
        reading={reading}
        onReading={setReading}
        log={log}
        screen={screen}
        insets={insets}
        barBottom={barBottom}
        commandWidth={commandWidth}
        anchorTop={anchor}
        columnClear={columnClear}
        columnTaken={meterShown || columnClear > 0}
        onPreview={onPreview}
        onAllSettings={() => {
          // The panel closes first, so it is not still open when the player comes back.
          setReading(null);
          router.push({ pathname: "/settings", params: { from: "table" } });
        }}
      />
      {/* The combat spotlight: a full-screen canvas over the table, the bar and the dock, mounted only while it plays and deaf to touches
          (the table canvas and the scrim in TableLayers catch the skip). The preview and the menu stay above it. */}
      <PicturedSpotlight handoff={handoff} picture={pictureOf} nameOf={nameOf} sphereOf={sphereOf} />
      {online?.overlay ?? null}
      {advance.shown && advancedCard ? (
        <QuestAdvanceView
          key={advance.shown.seq}
          card={{ code: advancedCard.code, ...describe(advancedCard.code, pictureKey({ code: advancedCard.code, face: advanceFace(game, advancedCard) })) }}
          sideA={sides?.sideA != null ? { code: advancedCard.code, ...describe(advancedCard.code), text: sides.sideA } : null}
          opensOn={sides?.opensOn ?? "B"}
          revealed={advance.shown.revealed ? revealLines(advance.shown.revealed, (id) => nameOfCard(game.cards, id, nameOf)) : []}
          words={advanceWords(game, ctx, advance.shown.stageId, nameOf(advancedCard.code), ledgerLine, advance.shown.also, nameOf, advance.shown.back, w)}
          button={advanceButton(game, ctx, advance.shown, ledgerLine, resumed, w)}
          asks={advance.asks} grid={advance.asks ? advanceGrid(game, ctx, nameOf) : null}
          choice={choice}
          picture={pictureOf}
          onRead={onPreview}
          pickedCard={(readId) => {
            const code = readCode(game, ctx.cards, readId);
            return code ? { code, ...describe(code) } : null;
          }}
          onProgress={advance.close}
          onEarlier={earlier.length > 0 ? () => setListed("earlier") : null}
        />
      ) : null}
      {/* After the quest advance screen, so a card read from its options stands over it. */}
      {preview && previewed && shown ? (
        <CardPreview
          key={preview.key ?? preview.id}
          hand={previewHand}
          card={shown}
          related={previewed.cards.filter((_, index) => index !== previewed.start)}
          onClose={() => setPreview(null)}
          ownsBack={false}
          usable={choice.usable}
          onUse={choice.onUse}
          closeRef={previewClose}
          onDetails={(code, id) => router.push({ pathname: "/card/[code]", params: detailsOf(code, id) })}
          rule={ruleTip}
          onOpenRule={(id) => (setPreview(null), router.push({ pathname: "/rule/[id]", params: { id } }))}
        />
      ) : null}
      {setupCards[0] ? (
        <CardPreview
          key={listed ?? "setup"}
          card={setupCards[0]}
          related={setupCards.slice(1)}
          onClose={() => setListed(null)}
          ownsBack={false}
          closeRef={previewClose}
          onDetails={(code, id) => router.push({ pathname: "/card/[code]", params: detailsOf(code, id) })}
        />
      ) : null}
      {/* Last, so the layer Back closes first is the one on top. */}
      {online ? <ResignAsk open={resigning} words={online.resign} onClose={() => setResigning(false)} onConfirm={() => { setResigning(false); store.getState().dispatch({ type: "Resign" }); }} /> : null}
      <UpdateTableMenu open={menuOpen} nav={nav} without={menuWithout} ctx={ctx} state={{ store, nameOf, intents }} top={barBottom} right={insets.right + 8 * s} bottom={insets.bottom + 8 * s} onClose={() => setMenuOpen(false)} onSelect={onMenuRow} />
      <MorePopoverView more={more} items={pills.more} words={{ title: choice.header.lead + choice.header.title, guide: choice.guide, note: choice.header.note, unavailable: choice.unavailable, result: choice.readout?.result, refusal }} commandWidth={commandWidth} insetRight={insets.right} down={both} onClose={more.close} />
      <HandSortPopover open={handSort.open} footPad={footPad} top={both ? barBottom + 8 * s : undefined} owner={both ? w.seatLabel({ player: peek.shown + 1 }) : undefined} store={store} ctx={ctx} commandWidth={commandWidth} insetRight={insets.right} onClose={handSort.close} />
      {/* Since your last move comes after the quest advance screen: that layer makes every other layer of the page inert while it is open (src/ui/web/modal-layers.ts), so a sheet opened over it could not be pressed. */}
      {advance.shown ? null : (online?.since?.(line ?? choice.header.title) ?? null)}
    </TableFrame>
  );
}


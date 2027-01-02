// The layers over the table that read or answer (phase 21): the one reading panel (a discard pile, the set-aside cards, the log, the threat panel, the staging threat's cards, the
// table settings, the Pauses panel; reading-panels.tsx), with the hit layers that close them on a tap outside, and the hit
// layers that fold the choice's rows (choice/tray.tsx), which stand in the dock. The table view hands them the numbers; they send no intent. One reading layer at a time (reading.ts):
// a new one replaces the last.
//   - The choice folds on a tap on the canvas (use-table-choice.ts, onTap), on the top bar except its menu button and its dials, or on the empty
//     part of the command column above the dock. That tap is swallowed.
//   - A reading panel has a scrim from the top bar's foot down: a tap anywhere else closes it and does nothing
//     more. The top bar stays live, so a dial or the rail replaces the layer.
//   - While the combat spotlight plays, its scrim (spotlight/scrim.tsx) is over the top bar and the dock, above all of these.
//   - The peek banner (peek-banner.tsx) is the lowest of them, over the canvas only: the scrims and panels sit above it, and the spotlight's
//     scrim (the bar and the dock column) never covers it.
import { useEffect, useEffectEvent, useMemo } from "react";
import { Pressable } from "react-native";
import { useStore } from "zustand";

import { grappleDetail } from "../words/scenarios/grapple.ts";
import { threatRows, threatVerdict } from "../store/foresight.ts";
import { playerSeats } from "../choice/other/seats.ts";
import { tokenSeat } from "../store/first-player.ts";
import { useDialsEdge } from "./bar-edge.ts";
import { PEEK_TOP, PeekBanner } from "../readouts/peek-banner.tsx";
import { PortraitsNotice } from "./portraits-notice.tsx";
import { OtherPlayerWindow } from "./other-player/window.tsx";
import { otherWindow } from "./other-player/window-store.ts";
import { PhaseSweep } from "../phases/phase-sweep.tsx";
import type { Reading } from "./reading.ts";
import { copiesLabel, copiesSaid, keptWords, kindWords, setAsideWords, threatSourceSaid, threatSourceWords, victorySaid, victoryWords } from "../words/list.ts";
import { setAsideFromKey, setAsideKey } from "../store/set-aside.ts";
import { knownCards } from "../store/seen-top.ts";
import { deckContentsFromKey, deckContentsKey, type ListedDeck } from "../store/deck-contents.ts";
import { adjustWords, threatSourcesOf } from "../readouts/threat-sources.ts";
import { pictureKey } from "../canvas/picture-key.ts";
import { seatDialLimit } from "../readouts/threat-level.ts";
import { gridDialIds, scenarioDials, seatMarks } from "../readouts/scenario-dials.ts";
import { heldDials } from "../readouts/widgets.ts";
import { useGridPick } from "./grid-pick.ts";
import { DeckList, DeckTop, DialPanel, PileList, RowList, SetAsideList, ThreatPanel, ThreatSourceList, type ListCard } from "./reading-panels.tsx";
import { LogReading, type LogSource } from "./log/log-reading.tsx";
import { logWidth } from "./log/log-width.ts";
import { PAUSES_COLUMN_MIN, PAUSES_COLUMN_WIDTH, PAUSES_FLOW_MAX, PausesPanel } from "./pauses-panel.tsx";
import { SettingsPanel } from "./settings-panel.tsx";
import { IslandPanel } from "../dream-chaser/island-panel.tsx";
import { WAITING, islandFit, islandPanelWidth, islandReadout, standingWords } from "../dream-chaser/island-table.ts";
import { foldTitle } from "../layout/row-fold.ts";
import { areaKind, areaRoleOf } from "../store/stormcaller-table.ts";
import { areaWordsOf } from "../words/area-words.ts";
import { facedownSplitWords } from "../words/scenarios/against-the-shadow/stewards-fear.ts";
import { alwaysRows } from "./settings-words.ts";
import { useSizeClass } from "../../ui/use-size-class";
import { useReaderMode, useScreenReader } from "../../ui/screen-reader.ts";
import { hidesFace, PILE_WORDS, pileIds, type PileId } from "../store/selectors.ts";
import type { Sheet, SheetNames } from "../choice/sheet-types.ts";
import { SpotlightScrim } from "../spotlight/scrim.tsx";
import type { ReduceContext, ScenarioState, TableStore } from "../store/store.ts";
import type { PictureSource } from "../canvas/table-canvas-types.ts";
import { victoryPointsOf } from "../../rules/core/printed-stat.ts";
import { settingsPanelWidth } from "./settings-panel-width.ts";
import { tableSettings } from "../../ui/table-settings.ts";
import { TrayFrame, useHeld } from "../choice/tray-frame.tsx";
import { usePeek } from "../store/use-peek.ts";
import { useSpotlightHold } from "../spotlight/use-spotlight.ts";
import { BAR_PAD, MENU_BUTTON } from "./top-bar-layout.ts";
import { outsideLayers, trayBox } from "../choice/tray-logic.ts";
import { discardPlays } from "../choice/playable/hand-plays.ts";
import { touch, useUiScale } from "../../ui/ui-scale.ts";
import type { TableChoice } from "../choice/use-table-choice.ts";
import { Text } from "../../ui/text.tsx";
import { useWords, type Words } from "../../ui/words/index.ts";
import { ALLY_THREAT_TITLE, BREE_SEAT_NAME, isAllySeat } from "../words/seat.ts";

// The menu button's zone at the top bar's right (at the UI scale, `menuZone`). A tap there is the menu's, never the tray's.
const READING_MIN = 300;
const EDGE = 8;
// The width of a dial panel that draws a grid (the Caves Map), in points: 4 tiles of about 100 each.
const GRID_WIDE = 470;

type Pictures = (key: string) => PictureSource | null;

// A card of a list as the table shows it: its name, its picture on the side it lies (`key`, its picture key; "" while facedown), and the
// line under it: `detail` when given (what a grapple says of a folded location), else its type and sphere, read from its printing.
function listCard(id: string, code: string, key: string, names: SheetNames, picture: Pictures, cards: ReduceContext["cards"], detail: string | null, w: Words): ListCard {
  const facedown = key === "";
  return { id, label: facedown ? w.facedownCard : names.card(id), detail: detail ?? (facedown ? null : kindWords(cards.get(code))), picture: facedown ? null : picture(key), pictureKey: key || id };
}

// The discard pile list, the log and the threat panel read the game themselves, so the layers above them do not render on every state.
// A discard pile's line is each card's type and sphere; the victory display's adds the Victory points each card scores (words/list.ts).
// `owner`: "Player 2 · " for a pile or a deck opened on the table that shows both players, so its heading says whose it is; "" on one player's table.
function PileReading({ store, ctx, pile, seat, owner, names, picture, sheet, peeking, onRead, onPlay, onClose }: { store: TableStore; ctx: ReduceContext; pile: PileId; seat: number; owner: string; names: SheetNames; picture: Pictures; sheet: Sheet; peeking: boolean; onRead: (cardId: string) => void; onPlay: (cardId: string) => void; onClose: () => void }) {
  const w = useWords();
  const game = useStore(store, (state) => state.game);
  const cards = [...pileIds(game, pile, seat)].reverse().map((id) => {
    const card = game.cards[id];
    const made = listCard(id, card?.code ?? "", card ? pictureKey(card) : "", names, picture, ctx.cards, null, w);
    if (pile !== "victory") return made;
    const points = victoryPointsOf(game, id, ctx.cards);
    return { ...made, detail: victoryWords(made.detail ?? null, points), said: victorySaid(made.detail ?? null, points) };
  });
  return (
    <PileList
      title={pile === "discard" ? w.pileDiscard : pile === "encounterDiscard" ? w.pileEncounterDiscard : pile === "victory" ? w.pileVictory : PILE_WORDS[pile]}
      owner={owner}
      cards={cards}
      playable={pile === "discard" && !peeking ? discardPlays(game, seat, sheet) : []}
      onRead={onRead}
      onPlay={onPlay}
      onClose={onClose}
    />
  );
}

// The cards a row folded away, as the canvas last laid the table out (store.ts, `folded`): a row shows one large. It subscribes to what it
// draws of them, as one key each: the card's code and picture key ("" for a card the table hides the face of, which is not named: selectors.ts,
// hidesFace) and what a folded location says of the enemies grappled under it (the count and the Threat they add), so a state that changes
// none of that does not render it.
function RowReading({ store, ctx, row, seat, owner, names, picture, onRead, onClose }: { store: TableStore; ctx: ReduceContext; row: "staging" | "engaged"; seat?: number; owner: string; names: SheetNames; picture: Pictures; onRead: (cardId: string) => void; onClose: () => void }) {
  const w = useWords();
  const folds = useStore(store, (state) => state.rowFolds[row]);
  // Both players' engagement rows fold into one list of ids: this row's are the ones engaged with its player.
  const engaged = useStore(store, (state) => (seat == null ? null : (state.game.seats[seat]?.engaged ?? null)));
  const ids = useMemo(() => (row === "engaged" && engaged ? folds.filter((id) => engaged.includes(id)) : folds), [row, engaged, folds]);
  const rowsKey = useStore(store, (state) =>
    ids
      .map((id) => {
        const card = state.game.cards[id];
        const key = card && !hidesFace(card) ? pictureKey(card) : "";
        return [card?.code ?? "", key, grappleDetail(state.game, id) ?? ""].join("\t");
      })
      .join("\n"),
  );
  // A stack that holds only the area's cards is titled for it (stormcaller-table.ts); its stage never folds.
  const areaOnly = useStore(store, (state) => row === "staging" && ids.length > 0 && ids.every((id) => areaRoleOf(state.game, id) != null));
  const kind = useStore(store, (state) => areaKind(state.game));
  const rows = rowsKey.split("\n");
  const cards = ids.map((id, at) => {
    const [code = "", key = "", grapple = ""] = (rows[at] ?? "").split("\t");
    return listCard(id, code, key, names, picture, ctx.cards, grapple || null, w);
  });
  return <RowList title={areaOnly ? areaWordsOf(kind).listTitle : foldTitle(row)} owner={owner} cards={cards} onRead={onRead} onClose={onClose} />;
}

// The set-aside cards the players may read, the copies of one card as one row, and the count of the facedown ones (store/set-aside.ts). The panel subscribes to the list as one string,
// so a state that changes nothing it draws does not render it. Nothing of a facedown card but the count reaches this component.
function SetAsideReading({ store, ctx, names, picture, onRead, onClose }: { store: TableStore; ctx: ReduceContext; names: SheetNames; picture: Pictures; onRead: (cardId: string) => void; onClose: () => void }) {
  const w = useWords();
  const key = useStore(store, (state) => setAsideKey(state.game, ctx));
  const list = setAsideFromKey(key);
  const cards = list.rows.map((row) => {
    const made = listCard(row.id, row.code, row.picture, names, picture, ctx.cards, setAsideWords(kindWords(ctx.cards.get(row.code)), keptWords(row.kept)), w);
    return { ...made, label: copiesLabel(made.label, row.count), spoken: copiesSaid(made.label, row.count), ...(list.grouped === true ? { group: row.set === "" ? w.setAsideOther : row.set } : {}) };
  });
  return <SetAsideList title={w.setAsideTitle} head={w.setAsideHead({ count: list.total })} cards={cards} facedown={list.facedown === 0 ? null : list.deck ? facedownSplitWords(list.facedown, list.deck) : w.setAsideFacedown({ count: list.facedown })} onRead={onRead} onClose={onClose} />;
}

// A deck's list (store/deck-contents.ts): every card of the shown seat's deck or of the encounter deck in the game, by printed card, never by the copy on the table, so nothing says
// where a copy lies. The panel subscribes to the list as one string, so a state that changes nothing it draws (a draw, a shuffle, a card played) does not render it. A row's tap
// shows the printed card by its code (table-preview.ts, previewCards).
function DeckListReading({ store, ctx, deck, seat, owner, nameOf, picture, onRead, onClose }: { store: TableStore; ctx: ReduceContext; deck: ListedDeck; seat: number; owner: string; nameOf: (code: string) => string; picture: Pictures; onRead: (code: string) => void; onClose: () => void }) {
  const w = useWords();
  const key = useStore(store, (state) => deckContentsKey(state.game, ctx, deck, seat));
  const list = deckContentsFromKey(key);
  const cards = list.rows.map((row): ListCard => {
    const name = nameOf(row.code);
    return { id: row.code, label: copiesLabel(name, row.count), spoken: copiesSaid(name, row.count), detail: kindWords(ctx.cards.get(row.code)), picture: picture(row.picture), pictureKey: row.picture, ...(list.grouped ? { group: row.group === "" ? w.setAsideOther : row.group } : {}) };
  });
  return <DeckList title={deck === "deck" ? w.deckListPlayer : w.deckListEncounter} owner={owner} cards={cards} total={list.total} onRead={onRead} onClose={onClose} />;
}

// The cards the player knows on top of a deck (store/seen-top.ts), numbered from the top. The panel subscribes to their ids as one string and to the deck's size, so a state that changes neither does not
// render it. Once none is known (the last one was drawn, or the deck was shuffled) it is the deck's list, which a tap on the deck then opens.
function DeckTopReading({ store, ctx, deck, seat, owner, names, nameOf, picture, onRead, onList, onClose }: { store: TableStore; ctx: ReduceContext; deck: ListedDeck; seat: number; owner: string; names: SheetNames; nameOf: (code: string) => string; picture: Pictures; onRead: (id: string) => void; onList: () => void; onClose: () => void }) {
  const w = useWords();
  const key = useStore(store, (state) => knownCards(state, deck, seat).map((id) => [id, state.game.cards[id]?.code ?? ""].join("\t")).join("\n"));
  const size = useStore(store, (state) => (deck === "deck" ? state.game.seats[seat]?.deck : state.game.encounterDeck)?.length ?? 0);
  if (key === "") return <DeckListReading store={store} ctx={ctx} deck={deck} seat={seat} owner={owner} nameOf={nameOf} picture={picture} onRead={onRead} onClose={onClose} />;
  const cards = key.split("\n").map((row, at) => {
    const [id = "", code = ""] = row.split("\t");
    const made = listCard(id, code, pictureKey({ code, face: "A" }), names, picture, ctx.cards, null, w);
    return { ...made, label: `${at + 1}. ${made.label}` };
  });
  return <DeckTop title={deck === "deck" ? w.deckTopPlayer : w.deckTopEncounter} owner={owner} cards={cards} below={size - cards.length} onRead={onRead} onList={onList} onClose={onClose} />;
}

// The cards that make up the staging threat the quest meter draws (threat-sources.ts), each with the Threat it adds. `game` is the table
// the meter reads: with the picks for the quest committed (choice/commit/commit-picks.ts). A card the table hides the face of is not named.
function ThreatSourceReading({ game, ctx, names, picture, onRead, onClose }: { game: ScenarioState; ctx: ReduceContext; names: SheetNames; picture: Pictures; onRead: (cardId: string) => void; onClose: () => void }) {
  const w = useWords();
  const read = threatSourcesOf(game, ctx);
  const cards = read.sources.map((source) => {
    const card = game.cards[source.id];
    const made = listCard(source.id, card?.code ?? "", card && !hidesFace(card) ? pictureKey(card) : "", names, picture, ctx.cards, null, w);
    return { ...made, detail: threatSourceWords(made.detail ?? null, source.threat, source.from, source.area), said: threatSourceSaid(made.detail ?? null, source.threat, source.from, source.area) };
  });
  const person = read.seat == null ? w.threatSourcesTitle : w.threatSourcesSeat({ player: read.seat + 1 });
  const title = read.seat != null && isAllySeat(game, read.seat) ? ALLY_THREAT_TITLE : person;
  return <ThreatSourceList title={title} total={read.total} cards={cards} adjust={adjustWords(read.adjust)} onRead={onRead} onClose={onClose} />;
}

// The Island Map: the map as the game lays it out, fitted to the room the panel has (island-table.ts); a tile shows its card large.
function IslandReading({ store, ctx, width, maxHeight, onRead, onClose }: { store: TableStore; ctx: ReduceContext; width: number; maxHeight: number; onRead: (cardId: string) => void; onClose: () => void }) {
  const s = useUiScale();
  const w = useWords();
  const game = useStore(store, (state) => state.game);
  const readout = useMemo(() => islandReadout(game, ctx.cards), [game, ctx]);
  const fit = useMemo(() => islandFit(width, maxHeight, s, readout ? standingWords(readout, w) : "", readout?.cols), [width, maxHeight, s, readout, w]);
  return readout ? <IslandPanel readout={readout} fit={fit} onRead={onRead} onClose={onClose} /> : null;
}

// A scenario dial's lists (the Investigation List's names), read from the dial as the game stands now; nothing renders once the dial is gone.
// While a question offers caves, a tap on an outlined tile of the grid picks one through the tray's `onTile` and closes the panel, so the row picked and the dock's button stand clear (dial-grid.tsx, GridPick).
function DialReading({ store, ctx, nameOf, id, choice, onRead, onClose }: { store: TableStore; ctx: ReduceContext; nameOf: (code: string) => string; id: string; choice: TableChoice; onRead: (cardId: string) => void; onClose: () => void }) {
  const game = useStore(store, (state) => state.game);
  const dial = useMemo(() => scenarioDials(game, ctx, nameOf).find((one) => one.id === id), [game, ctx, nameOf, id]);
  const sheet = choice.sheet;
  const pick = useGridPick(dial?.grid, sheet.kind === "pick" ? sheet.options.map((option) => option.id) : [], choice.choice.ids, choice.onTile, onClose);
  return dial?.lists ? <DialPanel title={dial.title ?? dial.name.replace(/:$/, "")} lists={dial.lists} grid={dial.grid} pick={pick} said={dial.said ?? dial.name} note={dial.foot ?? null} onRead={onRead} onCard={dial.cardId ? () => onRead(dial.cardId ?? "") : null} onClose={onClose} /> : null;
}

function ThreatReading({ store, ctx, names, seat, onClose }: { store: TableStore; ctx: ReduceContext; names: SheetNames; seat: number; onClose: () => void }) {
  const w = useWords();
  const game = useStore(store, (state) => state.game);
  const person = game.seatCount > 1 ? w.seatLabel({ player: seat + 1 }) : null;
  const token = tokenSeat(game);
  const dialName = isAllySeat(game, seat) ? BREE_SEAT_NAME : person;
  return (
    <ThreatPanel
      seatLabel={dialName} copied={isAllySeat(game, seat)}
      threat={game.seats[seat]?.threat ?? 0}
      limit={seatDialLimit(game, seat)}
      rows={threatRows(game, ctx, seat).map((row) => ({ id: row.id, name: names.card(row.id), cost: row.cost, verdict: threatVerdict(row, seat, game.ally) }))}
      held={heldDials(game, (code) => ctx.cards.get(code)?.name ?? code, (code) => ctx.cards.get(code)?.type === "enemy").filter((dial) => dial.seat === seat).map((dial) => dial.words)}
      marks={seatMarks(game, ctx).filter((mark) => mark.seat === seat && mark.panel != null).map((mark) => mark.panel ?? "")}
      first={token != null ? w.seatLabel({ player: token + 1 }) : null}
      onClose={onClose}
    />
  );
}

export function TableLayers({
  store,
  ctx,
  names,
  nameOf,
  scenarioName,
  choice,
  reading,
  onReading,
  log,
  screen,
  insets,
  barBottom,
  commandWidth,
  anchorTop,
  columnClear = 0,
  columnTaken = false,
  picture,
  onPreview,
  onAllSettings,
}: {
  store: TableStore;
  ctx: ReduceContext;
  names: SheetNames;
  // A card's picture by its picture key, as the table and the choice's rows draw it.
  picture: Pictures;
  nameOf: (code: string) => string;
  // The scenario's printed name, over its music in the settings panel.
  scenarioName: string;
  choice: TableChoice;
  reading: Reading | null;
  onReading: (next: Reading | null) => void;
  log: LogSource;
  screen: { width: number; height: number };
  insets: { left: number; right: number; top: number; bottom: number };
  // The screen y under the top bar.
  barBottom: number;
  commandWidth: number;
  // The screen y of the top of the dock's content (its words, the choice's rows and its buttons), or null until it is measured.
  anchorTop: number | null;
  // How far down from the bar the table's top rows run on under the command column (column-reach.ts): taps there reach the canvas, which
  // folds the tray or picks itself, so the outside layer over the column starts under them. 0 when no row reaches under it.
  columnClear?: number;
  // The quest's numbers or a table row are drawn in the column over the dock, so the other player's window does not open there.
  columnTaken?: boolean;
  onPreview: (cardId: string) => void;
  // The settings panel's All settings: leave the table for the Settings tab (the game is saved), as the menu's Rules does.
  onAllSettings: () => void;
}) {
  // The UI scale (ui-scale.ts): the layers' sizes below are Medium's times it.
  const s = useUiScale();
  const w = useWords();
  const short = useSizeClass().short;
  const menuZone = touch(s, MENU_BUTTON) + BAR_PAD * s;
  // The settings panel reads the settings itself; no state of the game renders this view (the panels that
  // read the game below subscribe to it on their own, and only while they are open).
  const settings = useStore(tableSettings, (state) => state.settings);
  // The tray stays open for a reader and for the list table (Show the table as a list): neither has a canvas to fold it onto.
  const readerMode = useReaderMode();
  const reader = useScreenReader() || readerMode;
  // The discard pile list is the shown seat's; the banner over the canvas says when that is not the acting seat's (peek.ts).
  const peek = usePeek(store);
  const dialsEdge = useDialsEdge();
  const windowOpen = useStore(otherWindow, (state) => state.open);
  const held = useHeld(reading);
  // A pile, a deck or a row of the table that shows both players says whose it is.
  const readSeat = held && "seat" in held ? held.seat : undefined;
  const seat = readSeat ?? peek.shown;
  const owner = readSeat == null ? "" : `${w.seatLabel({ player: readSeat + 1 })} · `;
  const close = () => onReading(null);
  // A spotlight plays over the table, so a reading layer closes as one begins instead of hiding it.
  const spotlit = useSpotlightHold(store);
  const closeReading = useEffectEvent(() => onReading(null));
  useEffect(() => {
    if (spotlit) closeReading();
  }, [spotlit]);
  const anchor = anchorTop ?? Math.round(screen.height * 0.55);
  const canvas = screen.width - insets.left - insets.right - commandWidth;
  const box = trayBox({ commandWidth, insetRight: insets.right, screenHeight: screen.height, barBottom, anchorTop: anchor }, s);
  const trayShown = choice.panelOpen;
  // A dial panel that draws a grid (the Caves Map) is wider than the reading frame, so its tiles hold a cave's name on a line or two (dial-grid.tsx).
  const heldDial = held?.kind === "dial" ? held.id : null;
  const gridDial = useStore(store, (state) => heldDial != null && gridDialIds(state.game, ctx, nameOf).has(heldDial));
  const settingsOpen = held?.kind === "settings";
  const scenarioId = useStore(store, (state) => state.game.scenarioId);
  // An online table's settings panel leads with the Online table group (chat, the other player's marks, the view of their area).
  const online = useStore(store, (state) => state.mySeat != null || state.spectating);
  const twoHanded = useStore(store, (state) => playerSeats(state.game, state) != null);
  const pausesOpen = held?.kind === "pauses";

  // A pile's list (a discard pile, the victory display), a deck's list, a deck's known cards and the set-aside cards' list stand on the banner's plain fill (user request, 2026-11-08); the settings panel and the
  // other card lists (a row's, the staging threat's) on night; the log, the threat panel and the Island Map on paper.
  const night = settingsOpen || pausesOpen || held?.kind === "row" || held?.kind === "stagingThreat";
  const surface = held?.kind === "pile" || held?.kind === "setAside" || held?.kind === "deckList" || held?.kind === "deckTop" ? "notice" : night ? "night" : "paper";
  // The settings panel is wider than the other panels, so its three-word switches fit (settings-panel-width.ts); the Pauses panel is as wide, or wider on a short screen.
  const widest = screen.width - insets.left - insets.right - 2 * EDGE * s;
  // Where the frame is too short for the Pauses panel's seven rows one under the other, the panel is wide and its phases flow in lines, so none scrolls away (pauses-panel.tsx).
  const pausesFlow = screen.height - barBottom - Math.max(insets.bottom, EDGE * s) - EDGE * s < PAUSES_COLUMN_MIN * s;
  const pausesWidth = pausesFlow ? Math.min(widest, PAUSES_FLOW_MAX * s) : Math.max(settingsPanelWidth(canvas, s, widest), Math.min(widest, PAUSES_COLUMN_WIDTH * s));
  const wideWidth = pausesOpen ? pausesWidth : settingsPanelWidth(canvas, s, widest);
  const width = settingsOpen || pausesOpen ? wideWidth : Math.max(READING_MIN * s, box.width);
  const foot = Math.max(insets.bottom, EDGE * s);
  // The Island Map's panel is wider than the reading frame, so its words stand beside the grid (island-table.ts); the "Choice waiting" line under it takes its room from the height.
  // The Log has a list of rounds beside its lines where the window has the room.
  const logFrame = logWidth(width, widest, short, s);
  const shown = held?.kind === "log" ? logFrame.width : held?.kind === "island" ? islandPanelWidth(width, widest, s) : gridDial ? Math.max(width, Math.min(widest, GRID_WIDE * s)) : width;
  const room = screen.height - barBottom - foot - EDGE * s;
  // The Log keeps its full height on a short round: its round buttons stay under the finger, never over the scrim, where a second tap would close it.
  const logTop = held?.kind === "log" ? screen.height - foot - room : undefined;
  return (
    <>
      {peek.words ? <PeekBanner words={peek.words} top={barBottom + PEEK_TOP * s} left={insets.left} width={canvas} onBack={peek.back} /> : null}
      {/* The phase title crosses the screen's center (user request, 2026-11-01); taps pass through it. */}
      <PhaseSweep store={store} area={{ left: 0, top: 0, width: screen.width, height: screen.height }} />
      {/* A tap outside the open tray, away from the canvas (which folds it itself): the top bar but its menu button and its dials (a dial
          cannot pick: the table view folds the tray on its tap and then peeks), and the empty part of the command column above the dock. A screen reader leaves the tray open. */}
      {outsideLayers({ trayShown, reading: reading != null, reader }) ? (
        <>
          <Pressable testID="tray-outside-bar" accessible={false} importantForAccessibility="no" onPress={choice.foldOutside} style={{ position: "absolute", top: 0, left: insets.left + dialsEdge, right: insets.right + menuZone, height: barBottom }} />
          <Pressable testID="tray-outside-column" accessible={false} importantForAccessibility="no" onPress={choice.foldOutside} style={{ position: "absolute", top: barBottom + columnClear, right: insets.right, width: commandWidth, height: Math.max(0, anchor - barBottom - columnClear) }} />
        </>
      ) : null}
      {/* The other player's window in two-handed play: over the table, the bar and the dock, under every reading layer. A peek already draws that player's table, and a spotlight plays over it. */}
      <OtherPlayerWindow
        store={store}
        ctx={ctx}
        choice={choice}
        names={names}
        picture={picture}
        hidden={spotlit || peek.words != null}
        bounds={{ left: insets.left, top: insets.top, right: screen.width - insets.right, bottom: screen.height - insets.bottom }}
        barBottom={barBottom}
        column={{ left: screen.width - insets.right - commandWidth, bottom: anchor, taken: columnTaken }}
        onPreview={onPreview}
      />
      {reading ? <Pressable testID="reading-scrim" accessibilityRole="button" accessibilityLabel={w.a11yClosePanel} onPress={close} style={{ position: "absolute", top: barBottom, left: 0, right: 0, bottom: 0 }} /> : null}
      <TrayFrame open={reading != null} surface={surface} testID="reading" onClose={close} place={{ right: insets.right, width: shown, bottom: foot, maxHeight: room, top: logTop }}>
        {held?.kind === "pile" ? (
          <PileReading
            store={store}
            ctx={ctx}
            picture={picture}
            pile={held.pile}
            seat={seat}
            owner={owner}
            names={names}
            sheet={choice.sheet}
            peeking={peek.words != null || seat !== peek.shown}
            onRead={onPreview}
            onPlay={(cardId) => {
              close();
              choice.onTile(cardId);
            }}
            onClose={close}
          />
        ) : null}
        {held?.kind === "row" ? <RowReading store={store} ctx={ctx} row={held.row} seat={held.seat} owner={owner} names={names} picture={picture} onRead={onPreview} onClose={close} /> : null}
        {held?.kind === "deckList" ? <DeckListReading store={store} ctx={ctx} deck={held.deck} seat={seat} owner={owner} nameOf={nameOf} picture={picture} onRead={onPreview} onClose={close} /> : null}
        {held?.kind === "deckTop" ? <DeckTopReading store={store} ctx={ctx} deck={held.deck} seat={seat} owner={owner} names={names} nameOf={nameOf} picture={picture} onRead={onPreview} onList={() => onReading({ kind: "deckList", deck: held.deck, known: true, seat: held.seat })} onClose={close} /> : null}
        {held?.kind === "setAside" ? <SetAsideReading store={store} ctx={ctx} names={names} picture={picture} onRead={onPreview} onClose={close} /> : null}
        {held?.kind === "stagingThreat" ? <ThreatSourceReading game={choice.committed} ctx={ctx} names={names} picture={picture} onRead={onPreview} onClose={close} /> : null}
        {held?.kind === "log" ? <LogReading store={store} log={log} latest={held.latest === true} wide={logFrame.wide} onClose={close} /> : null}
        {held?.kind === "threat" ? <ThreatReading store={store} ctx={ctx} names={names} seat={held.seat} onClose={close} /> : null}
        {held?.kind === "dial" ? <DialReading store={store} ctx={ctx} nameOf={nameOf} id={held.id} choice={choice} onRead={onPreview} onClose={close} /> : null}
        {held?.kind === "island" ? <IslandReading store={store} ctx={ctx} width={shown} maxHeight={room - (trayShown ? WAITING * s : 0)} onRead={onPreview} onClose={close} /> : null}
        {held?.kind === "settings" ? (
          <SettingsPanel
            settings={settings}
            always={alwaysRows(settings.alwaysUse, ctx.effects, nameOf)}
            onChange={(change) => tableSettings.getState().update(change)}
            onAllSettings={onAllSettings}
            onClose={close}
            online={online}
            twoHanded={twoHanded}
            scenario={{ id: scenarioId, name: scenarioName }}
            music={held.music === true}
            onMusic={(open) => onReading(open ? { kind: "settings", music: true } : { kind: "settings" })}
          />
        ) : null}
        {held?.kind === "pauses" ? <PausesPanel store={store} ctx={ctx} flow={pausesFlow} height={pausesFlow ? null : room - 18 * s} onClose={close} /> : null}
        {/* A choice is still open under the panel: say so, and the dock's armed button is untouched by closing it. */}
        {trayShown && reading ? (
          <Text testID="choice-waiting" className={`pt-1 text-center text-label ${surface === "paper" ? "text-inkMuted" : "text-muted"}`}>
            {w.choiceWaiting}
          </Text>
        ) : null}
      </TrayFrame>
      {/* The notice that suggests Portraits on a crowded table, over the canvas side under the top bar (portraits-notice.tsx): only at a plain window with no tray open, never over a spotlight, a reading layer or the peek banner. */}
      <PortraitsNotice store={store} quiet={!spotlit && !windowOpen && reading == null && !trayShown && peek.words == null && choice.sheet.kind === "window"} top={barBottom + PEEK_TOP * s} left={insets.left + EDGE * s} width={canvas - 2 * EDGE * s} />
      {/* The combat spotlight dims the bar and the dock while it plays; a tap on it skips and reaches nothing under it. */}
      <SpotlightScrim store={store} insets={insets} barBottom={barBottom} commandWidth={commandWidth} />
    </>
  );
}

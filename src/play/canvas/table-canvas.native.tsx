// The table: one Skia canvas, not a view per card (docs/architecture.md, Screens), played in landscape. Zustand subscribers
// read the zone and pile slices it draws. A drag, a card lift and the return run on the UI thread with Gesture Handler and
// Reanimated; JavaScript hears about a drag only when a card is picked up (to compute that card's drop targets) and when the
// finger lifts. A tap picks (the screen decides what), a long press previews; neither sends an intent.
//
// When the state changes, each card moves from where it was to where it is now, a new card comes in from its deck or grows
// in, and a card that left goes to its pile (motion.ts, run by card-motion.native.tsx). The motion runs on the UI thread, never
// gates a rule, and snaps under reduced motion; a touch finishes it at once, and a new gesture cancels the lift in progress.
import { Canvas, Group, RoundedRect, Text, vec, type SkFont } from "@shopify/react-native-skia";
import { memo, useCallback, useEffectEvent, useLayoutEffect, useMemo, useState } from "react";
import { PixelRatio } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import { useSharedValue } from "react-native-reanimated";
import { useStore } from "zustand";

import type { CardInstance } from "../../rules/core/state.ts";
import { beatIds } from "../store/beat-store.ts";
import { cardCorner } from "../../ui/card-corner.ts";
import { Leaving, useCardMotion, type LetGo } from "../motion/card-motion.native.tsx";
import { activeSlotTag, halvesLocationTag, seatTag, stagingWord } from "../words/scenarios/area.ts";
import { emptyEngagedWord } from "../readouts/haradrim/serpent.ts";
import { lookIdsOf } from "../words/scenarios/wilderland.ts";
import { CardBody, RADIUS } from "./pieces.native.tsx";
import { AttackerMark, CombatMarkView, SlotTag, StagingTag } from "./mark-pieces.native.tsx";
import { sphereIcon } from "../../ui/icon-map.ts";
import { HandScrub } from "./hand-scrub.native.tsx";
import { useTableGestures } from "./hand-gestures.native.ts";
import { tableLayout, type CardSlot, type Rect } from "../layout/layout.ts";
import { slotBounds, zoneRect } from "../layout/hits.ts";
import { inHand } from "../layout/slots.ts";
import type { HalfViews } from "../layout/halves.ts";
import { bothLayout, engagedZones, fullStagingTag, halfTally, locationTagRect } from "./both/both-layout.ts";
import { EngagedHaze } from "./both/engaged-haze.native.tsx";
import { HalfGrounds } from "./both/half-grounds.native.tsx";
import { useOtherHalf } from "./both/use-other-half.ts";
import { rowFeet } from "../layout/column-reach.ts";
import { areaFacts } from "../store/stormcaller-table.ts";
import { areaWordsOf } from "../words/area-words.ts";
import { NO_DRAG, NO_HIGHLIGHT, NO_TARGETS } from "../store/peek.ts";
import { zoneRects } from "../choice/zone-pick.ts";
import { seenTop } from "../store/seen-top.ts";
import { actingSeat, lookedOf, shownSeat, stacksUnder } from "../store/selectors.ts";
import type { TableCanvasProps } from "./table-canvas-types.ts";
import type { AvatarStats } from "../cards/avatar/avatar-stats.ts";
import { ReaderTable } from "./reader-table.tsx";
import { useReaderMode } from "../../ui/screen-reader.ts";
import { usePictureHold } from "../../ui/showcase/use-picture-hold.ts";
import { resourceMark, stripText, useViews } from "./table-canvas-views.ts";
import { sphereTotals, TALLY_H, tallyBox } from "./tally/sphere-tally.ts";
import { SphereTally } from "./tally/sphere-tally.native.tsx";
import { useBackImages, useTokenImages } from "./table-assets.native.ts";
import { useTableFonts } from "./table-fonts.native.ts";
import { usePlainTitles } from "../../ui/display-prefs.ts";
import { useTableImages } from "./table-images.native.ts";
import { pictureBoxes, pictureRatio } from "./table-pictures.ts";
import { tableSettings } from "../../ui/table-settings.ts";
import { AvatarLayer, type AvatarAssets } from "./avatars/avatar-layer.native.tsx";
import { useAvatarFonts } from "./avatars/avatar-fonts.native.ts";
import { useAvatarImages } from "./avatars/avatar-tints.native.ts";
import { avatarPictureBox, discPictureBox } from "./avatars/avatar-geometry.ts";
import { FanLayer } from "./avatars/avatar-fan.native.tsx";
import { fanHostOf, fanSlots, fannedOf } from "../layout/avatar-fan.ts";
import { asCard } from "./avatars/avatar-ghost.ts";
import { useSmallOption } from "./band/use-small-option.ts";
import { useAvatarOf, useAvatarsOn, usePortraitFactor } from "./avatars/use-avatar-of.ts";
import { TokenFx } from "../motion/token-fx.native.tsx";
import { showPlace, type RevealHit } from "../motion/reveal.ts";
import { CAPTION_H, Visiting } from "../motion/reveal-visit.native.tsx";
import { HOLD_W, PANEL_LEAST, PANEL_W, RevealHoldEach, RevealPanel } from "../motion/reveal-panel.tsx";
import { asideOf } from "../motion/reveal-aside.ts";
import { captionOf } from "../motion/reveal-run.ts";
import { revealCaption, revealLines } from "../store/reveal-words.ts";
import { searcherOf } from "../store/log/search-words.ts";
import type { TableTokens } from "../../ui/tokens.ts";
import { useSpotlight } from "../spotlight/use-spotlight.ts";
import { drawBody, TablePiece } from "./table-piece.native.tsx";
import { bodyProps, pieceProps, type PieceContext } from "./table-piece.ts";
import { handRow, NO_ROW } from "./hand/hand-row.ts";
import { withMoved } from "../store/hand-order.ts";
import { attentionOf } from "../store/attention.ts";
import { publishSlots } from "../store/slot-reads.ts";
import { publishPlaces } from "../store/spot-reads.ts";
import { spotRects } from "../layout/spots.ts";
import { useUiScale } from "../../ui/ui-scale.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";

const NO_CARDS: readonly CardInstance[] = [];

// No card is ringed by the last move's line while the table peeks.
const NO_BEAT: ReadonlySet<string> = new Set();
const NO_SLOTS: readonly CardSlot[] = [];

// What a fan disc's ring needs of its card: from the host's attachments (a face-down shadow card is none of them and wears the plain ring).
function heldOf(host: AvatarStats | null, hostId: string, id: string): { encounter: boolean; sphere: string | null } {
  // The host's own disc (the row's first when the moment asks about it): its own sphere, danger for an encounter card.
  if (id === hostId) return { encounter: host?.kind === "enemy" || host?.kind === "location", sphere: host?.sphere ?? null };
  const held = host?.attachments.find((candidate) => candidate.id === id);
  return { encounter: held?.encounter ?? false, sphere: held?.sphere ?? null };
}

// A zone that takes the open moment's tap or the dragged card's drop; `picked`: it is the answer picked and not confirmed yet.
function ZoneOutline({ rect, picked, t, s }: { rect: Rect; picked: boolean; t: TableTokens; s: number }) {
  return <RoundedRect x={rect.x - 4 * s} y={rect.y - 4 * s} width={rect.w + 8 * s} height={rect.h + 8 * s} r={RADIUS * s * 2} color={t.accent} style="stroke" strokeWidth={(picked ? 3 : 1.5) * s} />;
}

// A faint word in an empty zone, so the player knows what the space is for. `foot`: the y a card above the zone reaches into it (the staging row's peeks over an empty engagement row); the word stands under it.
function ZoneWord({ rect, text, font, t, s, foot }: { rect: Rect; text: string; font: SkFont; t: TableTokens; s: number; foot?: number }) {
  return <Text x={rect.x + 6 * s} y={Math.max(rect.y, foot ?? rect.y) + 16 * s} text={text} font={font} color={t.faint} />;
}

// `assets`: the Avatars look's frames and fonts, or null in the Cards look. `other`: the half of the player who is not asked, on the table that shows both players.
type DrawnTable = TableCanvasProps & { assets: AvatarAssets | null; other?: HalfViews | null };

function Table({ assets, store, width, height, column, reach, onRowFeet, avatars, fan, picture, pictureRevision, nameOf, sphereOf, inactive, revealFacts, facts, success, info, highlight: marked, beats, raised, fight, bottomInset, stageArea, handoff, look, halves, other, onTap, onEmptyTap, onPreview, onDrop }: DrawnTable) {
  // The UI scale, read once here and handed down with the tokens: to the layout, the fonts, every piece and the spotlight (user request, 2026-10-28).
  const s = useUiScale();
  const contrast = look?.contrast ?? false;
  // The theme's tokens, read once here and handed to every piece the canvas draws (user request, 2026-10-28).
  const t = useTableTokens();
  // The seat drawn is the seat peeked at, if any (phase 26); the seat acting is the engine's. While peeking nothing glows, nothing can be
  // lifted or dropped, and the hand carries a veil: a tap only opens a preview (use-table-choice.ts).
  const seat = useStore(store, (state) => shownSeat(state.game, state.viewedSeat, state.mySeat));
  const acting = useStore(store, (state) => actingSeat(state.game));
  const searcher = useStore(store, searcherOf);
  const peeking = useStore(store, (state) => state.viewedSeat != null || state.watching);
  const highlight = peeking ? NO_HIGHLIGHT : marked;
  // The cards the last move's line names are ringed; this canvas alone reads them, so a beat draws it and not the screen (beat-store.ts).
  const beatKey = useStore(beats, (state) => state.key);
  const beat = useMemo(() => beatIds(beatKey), [beatKey]);
  const beating = peeking ? NO_BEAT : beat;
  const { views, piles } = useViews(store, seat, facts);
  // The cards a Sailing test looked at stand in a strip over the table (look-strip.ts); the rest of the table carries the night veil meanwhile.
  const lookedCards = useStore(store, (state) => lookedOf(state.game));
  // Discover X's cards that went to the encounter discard pile lie in the same strip while the last move's line rings them (emce.discover), in the engagement and play bands only: the table carries the veil, and the Loot
  // objective and the Hazard the beat rings stand above it in staging. A card that has since left the discard pile (reshuffled, or drawn into staging) is not shown.
  const game = useStore(store, (state) => state.game);
  const discoverKey = useMemo(() => lookIdsOf(beating).join(","), [beating]);
  const discovered = useMemo(() => (discoverKey === "" ? NO_CARDS : discoverKey.split(",").flatMap((id) => (game.cards[id]?.zone === "encounterDiscard" ? [game.cards[id]] : []))), [discoverKey, game]);
  const strip = useMemo(() => [...lookedCards.map((card) => ({ card, success: success(card.code) })), ...discovered.map((card) => ({ card, success: 0 }))], [lookedCards, discovered, success]);
  const looking = lookedCards.length > 0 || discovered.length > 0;
  // A sea game, or one with the Harad deck (the enemies under The Black Gate), stacks the cards under a staging card into one counted peek (layout.ts); every other game peeks each as it always did.
  const stacks = useStore(store, stacksUnder);
  const selected = useStore(store, (state) => state.selected);
  const targets = useStore(store, (state) => (state.viewedSeat != null || state.watching ? NO_TARGETS : state.targets));
  const draggable = useStore(store, (state) => (state.viewedSeat != null || state.watching ? NO_DRAG : state.draggable));
  // The state the numbers on cards are read from (info): the effects in play, the shown seat's threat (which enemies in staging engage
  // it), the delayed effects and the attack in progress. The compiler sees this as the dependency, so they are never read stale.
  const attacker = useStore(store, (state) => state.game.pendingAttack?.enemyId ?? null);
  const deckTopId = useStore(store, (state) => state.game.seats[seat]?.deck[0] ?? null);
  const deckTopCard = useStore(store, (state) => (deckTopId ? (state.game.cards[deckTopId] ?? null) : null));

  // The top of the deck is a card while the rules let it be played from there (Gandalf, 142002), and lies face up on the pile while a hero of the seat says to play with it faceup (142002:A:1) or the player knows it (store/seen-top.ts).
  const deckFaceUp = useStore(store, (state) => seenTop(state, "deck", seat) != null);
  const deckTop = deckTopId && draggable.includes(deckTopId) ? deckTopCard : null;
  const deckShown = deckFaceUp && !deckTop ? deckTopCard : null;
  const targetIds = useMemo(() => new Set(targets.flatMap((target) => (target.kind === "card" ? [target.cardId] : []))), [targets]);
  // What a row's fold must keep on the table: the cards the open moment asks about, the picked ones, a card being dragged and the cards the last move's line rings (row-fold.ts).
  // The moment's own cards (`marked.keep`) count while the tray is open or the table peeks, when nothing glows.
  const keep = useMemo(() => new Set([...marked.keep, ...targetIds, ...beating, ...(selected ? [selected] : [])]), [marked, targetIds, beating, selected]);
  // The Avatars look (docs/design-system-table.md, Avatars): the layout sizes each card that is an avatar as its frame; the Cards look passes nothing.
  const avatarOf = useAvatarOf(store, avatars);
  const portraitFactor = usePortraitFactor();
  const small = useSmallOption(store, avatars);
  const layout = useMemo(
    () => {
      const options = { raised, attacker, preview: fight, bottomInset, scale: s, keep, look: strip, lookLeavesStaging: discovered.length > 0, stacks, ...(avatarOf ? { avatars: avatarOf, portraitFactor } : {}) };
      return halves && other
        ? bothLayout(width, height, { seat, views, piles, deckTop, deckShown }, other, { ...options, dock: halves.dock })
        : tableLayout(width, height, views, piles, { ...options, deckTop, deckShown, column, small, reach: reach ?? 0 });
    },
    [width, height, seat, views, piles, raised, deckTop, deckShown, attacker, fight, bottomInset, s, keep, strip, discovered, stacks, column, reach, small, avatarOf, portraitFactor, halves, other],
  );
  // The row of attachments a tap on an avatar opened, over the avatar: in the list a tap finds, and in none that moves (the motions, the pops and the spotlight read the table's own).
  const fanned = useMemo(() => {
    const host = fan ? layout.slots.find((slot) => slot.id === fan.host && slot.frame != null) : undefined;
    const entry = fan ? fanHostOf([views, ...(other ? [other.views] : [])].flatMap((side) => Object.values(side)).flatMap((view) => view.entries), fan.host, (id) => game.cards[id]) : undefined;
    // The host is the row's first disc when the moment asks about it too.
    return host && entry && fan ? fanSlots(host, [...(fan.self ? [entry.card] : []), ...fannedOf(entry)], width, s) : NO_SLOTS;
  }, [fan, layout, views, other, width, s, game]);
  const reachable = useMemo(() => (fanned.length === 0 ? layout : { ...layout, slots: [...layout.slots, ...fanned] }), [layout, fanned]);
  // The rows' feet go up to the screen, which counts how many the command column's empty top covers (column-reach.ts). They do not move with the reach.
  const feet = rowFeet(layout);
  useLayoutEffect(() => {
    onRowFeet?.({ staging: feet.staging, engaged: feet.engaged });
  }, [onRowFeet, feet.staging, feet.engaged]);
  // Sphere totals over the shown seat's deck and discard pile, while the setting is on and the play row leaves room above them (sphere-tally.ts).
  // A small phone's piles stand under the encounter pair, with no room for the totals over them (docs/design-system-table.md, Small phones).
  const tallyAt = look?.sphereTally && !small ? tallyBox(layout.piles.deck, layout.piles.discard, layout.zones.play.y, s, (piles.deck.attached?.length ?? 0) > 0) : null;
  // With both players on the table each half has its own.
  const tallies = layout.halves
    ? layout.halves.map((half) => ({ box: look?.sphereTally ? halfTally(half, s, ((half.seat === seat ? piles : other?.piles)?.deck.attached?.length ?? 0) > 0) : null, slots: layout.slots.filter((slot) => slot.seat === half.seat) }))
    : [{ box: tallyAt, slots: layout.slots }];
  // The canvas draws under the command column too.
  const drawnWidth = width + (column ?? 0);
  // The cards the rows folded away are told to the table's pick (a folded card is not on the table) and to the row list (row-fold.ts).
  const foldedKey = (layout.folds ?? []).map((fold) => `${fold.zone}:${fold.cards.join(",")}`).join("|");
  useLayoutEffect(() => {
    const folds = { staging: [] as string[], engaged: [] as string[] };
    for (const fold of layout.folds ?? []) folds[fold.zone].push(...fold.cards);
    store.getState().setRowFolds(folds);
    store.getState().setCrowded(layout.crowded === true);
  }, [store, foldedKey, layout]);

  // Each new layout: where every card comes from, which tokens changed, and the clock that runs them (card-motion.native.tsx).
  // Both players' cards stay on the table that shows both, so a handoff there moves no card and hides none: the seat it is drawn from never changes.
  // A card let go on a drop target: its copy glides home, and a state that plays it at once moves it on from there (card-motion.native.tsx, LetGo).
  const [letGo, setLetGo] = useState<LetGo | null>(null);
  const { moves, clock, fxClock, k, hurry, step } = useCardMotion(store, layout, other ? 0 : seat, other ? 0 : acting, letGo);
  // The attacks the state resolved are planned and clocked here, and drawn by the full-screen layer over the whole table
  // (spotlight/layer.native.tsx); the touch that skips them does nothing else.
  const spot = useSpotlight(store, layout, stageArea, k);
  const { swallow, live } = spot;

  // Each face-up code at the largest size it is drawn: a hand card at the scrub's lifted size (table-pictures.ts).
  // A revealed card shown large is decoded at that size (motion/reveal.ts).
  // A card that leaves the table or is revealed is a card, drawn at the centre of its avatar's box (avatars/avatar-ghost.ts); an avatar's picture is decoded whole, at the crop's scale.
  const ghosts = useMemo(() => moves.ghosts.map((ghost) => (ghost.slot.frame ? { ...ghost, slot: asCard(ghost.slot, layout.card) } : ghost)), [moves, layout.card]);
  const visits = useMemo(() => moves.visits.map((visit) => (visit.slot.frame ? { ...visit, slot: asCard(visit.slot, layout.card) } : visit)), [moves, layout.card]);
  // The Cards look has no framed slot, so its pictures do not depend on the game: the memo keeps one value there.
  const portraitGame = useAvatarsOn() ? game : null;
  const boxes = useMemo(
    () =>
      pictureBoxes([...layout.slots, ...fanned, ...ghosts.map((ghost) => ghost.slot), ...visits.map((visit) => ({ ...visit.slot, w: visit.slot.w * visit.show.scale, h: visit.slot.h * visit.show.scale }))], layout.card, (slot) => {
        if (slot.underRow) return discPictureBox(slot.w);
        const portrait = slot.frame && portraitGame ? avatars(portraitGame, slot.id)?.portrait : null;
        return slot.frame && portrait ? avatarPictureBox(slot.frame, slot, portrait.region, portrait.focus) : null;
      }),
    [layout, fanned, ghosts, visits, avatars, portraitGame],
  );
  const quality = useStore(tableSettings, (state) => state.settings.cardQuality);
  const images = useTableImages(boxes, picture, pictureRevision, pictureRatio(PixelRatio.get(), quality));
  // The showcase build waits while a face-up card with a picture is still drawn as its name (ui/showcase/picture-loads.ts).
  const decoding = [...boxes.keys()].some((code) => !images.has(code) && picture(code) != null);
  usePictureHold(decoding);
  const tokens = useTokenImages();
  const backs = useBackImages();
  const fonts = useTableFonts(s, usePlainTitles());
  // The plan, the clock and the table's decodes go to the layer when the plan, whether it plays, the pictures to decode ahead or the motion scale changes; only the
  // layer listens, so this canvas does not render again for it. The decodes are a fallback until the layer's own are ready.
  const { plan, progress, playing, warm } = spot;
  const decoded = useEffectEvent(() => images);
  useLayoutEffect(() => {
    handoff.setState({ plan, progress, k, playing, warm, tableImages: decoded() });
  }, [handoff, plan, progress, playing, warm, k]);

  const select = useCallback((cardId: string | null) => store.getState().select(cardId), [store]);
  const onLetGo = useCallback(
    (cardId: string, dx: number, dy: number, scale: number) => {
      const from = layout.slots.find((slot) => slot.id === cardId && slot.kind === "card");
      setLetGo(from ? { cardId, from, dx, dy, scale } : null);
    },
    [layout],
  );
  // The hand the player may order by dragging (hand-row.ts): their own, while no card of it is raised to be played.
  const ordering = useStore(store, (state) => state.viewedSeat == null && !state.spectating) && raised == null;
  const row = useMemo(() => (ordering ? handRow(layout) : NO_ROW), [ordering, layout]);
  // The order is the view's own (store/hand-order.ts). A card let go over another place in the hand moves there from where it was let go.
  const onOrder = useCallback((cardId: string, to: number) => store.getState().setHandOrder(seat, withMoved(row.ids, cardId, to)), [store, seat, row]);
  const onPlaced = useCallback(
    (cardId: string, to: number, dx: number, dy: number, scale: number) => {
      const from = layout.slots.find((slot) => slot.id === cardId && inHand(slot));
      // Under reduced motion the card stands in its new place at once, with no copy on its way.
      setLetGo(from && k !== 0 ? { cardId, from, dx, dy, scale, placed: true } : null);
      store.getState().select(null);
      onOrder(cardId, to);
    },
    [store, layout, k, onOrder],
  );
  const onHomed = useCallback((cardId: string) => setLetGo((now) => (now?.cardId === cardId ? null : now)), []);
  // The revealed card that waits for a tap, as drawn large (set below, once its place is known).
  const revealed = useSharedValue<RevealHit | null>(null);
  // The drag, the tap, the press and the hand scrub (hand-gestures.native.ts).
  // An online table lets the player's hand be seen by the other player (docs/design-system-table.md, Live signals): the gestures report a resting finger and a drag, and the layout's slots are kept for what draws over the canvas. Local play passes and keeps nothing.
  const online = useStore(store, (state) => state.mySeat != null);
  const signalling = useStore(store, (state) => state.mySeat != null && !state.spectating);
  const attention = useMemo(() => (signalling ? attentionOf(store) : null), [signalling, store]);
  useLayoutEffect(() => {
    if (online) publishSlots(store, reachable.slots);
  }, [online, store, reachable]);
  // The places a Point can name (zones and piles of the seat shown), made again only when the layout changes.
  const spots = online ? spotRects(reachable, seat) : null;
  // The zones the open moment asks about, where the gestures test a tap and the outline is drawn.
  const asked = useMemo(() => zoneRects(reachable, highlight.zones), [reachable, highlight]);
  const { gesture, liftTransform, scrub } = useTableGestures({ layout: reachable, canvas: { width, height, bottom: bottomInset }, draggable, targets, asked, row, k, hurry, revealed, live, swallow, select, onTap, onEmptyTap, onPreview, onDrop, onLetGo, onHomed, onPlaced, onOrder, ...(attention ? { onRest: attention.rest, onDragAt: attention.drag, onHoldAt: attention.hold } : {}) });
  // The lifted copy: the selected card's, or the copy of one let go on a target on its way home, while the card still stands where it was let go from.
  const homing = letGo ? (layout.slots.find((slot) => slot.id === letGo.cardId && slot.kind === "card" && slot.x === letGo.from.x && slot.y === letGo.from.y) ?? null) : null;
  const lifted = (selected ? (layout.slots.find((slot) => slot.id === selected && slot.kind === "card") ?? null) : null) ?? homing;

  // Whose area the staging row is once the table is split between players: the tag at the row's left end, the empty row's word, and the quest strip's seat.
  const owner = seatTag(game, seat);
  // The zones outlined, once each: those the open moment asks about, and those the dragged card may be dropped in.
  const outlined = useMemo(() => [...new Set([...highlight.zones.map((item) => item.zone), ...targets.flatMap((target) => (target.kind === "zone" ? [target.zone] : []))])], [highlight, targets]);

  // The Stormcaller's stage wears its number and, while the players are at another stage, the Apart plate.
  const stageFacts = areaFacts(game);
  const stageMarks = stageFacts ? { pill: areaWordsOf(stageFacts.who).pill(stageFacts), apart: !stageFacts.together } : null;
  // Everything a card's drawing reads, for this render; a card whose props did not change is not drawn again (table-piece.ts).
  const ctx: PieceContext = { stageMarks, highlight, targetIds, looking, peeking, beating, liftedId: lifted?.id ?? null, motions: moves.motions, clock, images, game, seat, owner, contrast, nameOf, sphereOf, inactive, info, stats: avatars, fonts, backs, tokens, t, s };
  // The lifted copy draws the same picture, name and sphere as its card on the table.
  const lift = lifted ? bodyProps(lifted, ctx) : null;
  const piece = (slot: CardSlot) => <TablePiece key={`${slot.kind}:${slot.id}`} {...pieceProps(slot, ctx)} />;
  // Each revealed card's line, under the place it is shown at: which card of the tap's reveals it is and what it did, its own steps or its When Revealed's
  // (store/reveal-words.ts). A card that waits for a tap shows none: its panel says what it did.
  const shownAt = showPlace(layout);
  // The line stays clear of the hand, which the player may need while the cards have their turns.
  const captionAt = { x: shownAt.x, y: Math.min(shownAt.y + shownAt.h / 2 + 10 * s, layout.zones.hand.y - (CAPTION_H + 4) * s) };
  const lines = useMemo(() => {
    const card = (cardId: string) => nameOf(game.cards[cardId]?.code ?? "");
    return moves.visits.map((visit) => revealLines({ ...visit.reveal, searcher }, card, revealFacts?.(visit.slot.code) ?? null));
  }, [moves, game, nameOf, revealFacts, searcher]);
  const captions = useMemo(() => {
    // The pill is at most the card's width as drawn large plus 40 pt on each side, so it reads as the card's (its 12 pt padding inside).
    return moves.visits.map((visit, index) => {
      const most = Math.min(layout.width * 0.9, visit.slot.w * visit.show.scale + 80 * s) - 24 * s;
      return revealCaption(visit.index, visit.count, lines[index] ?? [], (text) => fonts.label.getTextWidth(text) <= most);
    });
  }, [moves, lines, fonts, layout.width, s]);
  // A card that waits for a tap has its panel beside it (its When Revealed, what it did, Continue and Stop holding), and a run that moves on by itself its
  // Hold each card button there, 12 pt beside the card as drawn large and out of the command column (motion/reveal-aside.ts, motion/reveal-panel.tsx).
  const waitingVisit = step.waiting ? visits[step.waiting.index] : undefined;
  const asideVisit = waitingVisit ?? visits[0];
  const drawn = waitingVisit ? { w: waitingVisit.slot.w * waitingVisit.show.scale, h: waitingVisit.slot.h * waitingVisit.show.scale } : { w: 0, h: 0 };
  const asideW = asideVisit ? asideVisit.slot.w * asideVisit.show.scale : 0;
  const asideFor = (want: number, least: number) => asideOf({ x: shownAt.x, w: asideW }, width, layout.zones.hand.y, want * s, least * s, s, layout.halves?.[0]?.box.y);
  const waitingWords = waitingVisit ? { name: nameOf(waitingVisit.slot.code), text: revealFacts?.(waitingVisit.slot.code).text ?? null, result: (lines[waitingVisit.index] ?? []).join(" · ") } : null;
  // A touch on the card that waits opens its preview (hand-gestures.native.ts); set before the frame is drawn, so the first touch on it finds it.
  const waitingId = waitingVisit?.reveal.cardId ?? null;
  const hitX = shownAt.x - drawn.w / 2;
  const hitY = shownAt.y - drawn.h / 2;
  useLayoutEffect(() => {
    revealed.set(waitingId == null ? null : { cardId: waitingId, x: hitX, y: hitY, w: drawn.w, h: drawn.h });
  }, [revealed, waitingId, hitX, hitY, drawn.w, drawn.h]);
  const attackerSlot = layout.attacker ? (layout.slots.find((slot) => slot.id === layout.attacker && slot.kind === "card") ?? null) : null;
  const engagedWord = (at: number) => emptyEngagedWord(game, at, (id) => nameOf(game.cards[id]?.code ?? ""));
  const emptyWords: [Rect, string, number?][] = [
    ...(views.staging.entries.length === 0 ? [[layout.zones.staging, stagingWord(game, seat)] as [Rect, string]] : []),
    ...(layout.halves ? layout.halves.filter((half) => half.empty).map((half): [Rect, string, number?] => [half.zones.engaged, engagedWord(half.seat)]) : []),
    ...(!layout.halves && views.engaged.entries.length === 0 ? [[layout.zones.engaged, engagedWord(seat), layout.stagingFoot] as [Rect, string, number?]] : []),
    ...(views.activeLocation.entries.length === 0 ? [[layout.zones.activeLocation, "No location"] as [Rect, string]] : []),
  ];

  // The words of the empty zones, as rects: a Point's chip keeps clear of them.
  const words = online ? emptyWords.map(([rect, text, foot]) => ({ x: rect.x, y: Math.max(rect.y, foot ?? rect.y), w: fonts.small.getTextWidth(text) + 12 * s, h: 22 * s })) : null;
  useLayoutEffect(() => {
    if (spots && words) publishPlaces(store, { spots, words });
  }, [spots, words, store]);

  return (
    <>
      <GestureDetector gesture={gesture}>
        <Canvas style={{ width: drawnWidth, height }}>
          {/* No felt and no zone boxes: the screen's fog (ember over the encounter, moonlight over the fellowship) shows through, and
              a red haze tells the engagement area apart. */}
          {layout.halves ? <HalfGrounds halves={layout.halves} height={height} t={t} s={s} /> : null}
          {engagedZones(layout).map((zone, index) => (
            <EngagedHaze key={index} zone={zone} across={layout.halves?.[index]?.box} t={t} s={s} />
          ))}
          {(owner || layout.halves) && views.staging.entries.length > 0 ? <StagingTag rect={layout.zones.staging} text={stagingWord(game, seat)} font={fonts.small} t={t} s={s} full={fullStagingTag(layout, s)} /> : null}
          {(["activeLocation", "secondActiveLocation"] as const).map((slot) => {
            if (views[slot].entries.length === 0) return null;
            // Where the location shares a row with staging, every filled slot says it is the active location, under the cards that peek out below it.
            const text = layout.halves ? halvesLocationTag(game, slot, views.secondActiveLocation.entries.length > 0) : activeSlotTag(game, slot);
            const rect = layout.halves ? locationTagRect(layout, slot) : layout.zones[slot];
            return text ? <SlotTag key={slot} rect={rect} text={text} font={fonts.small} t={t} s={s} full={layout.halves != null} /> : null;
          })}
          {emptyWords.map(([rect, text, foot]) => (
            <ZoneWord key={`${text}:${rect.x}`} rect={rect} text={text} font={fonts.small} t={t} s={s} {...(foot != null ? { foot } : {})} />
          ))}
          {outlined.map((zone) => (
            <ZoneOutline key={zone} rect={zoneRect(reachable, zone)} picked={highlight.zones.some((item) => item.zone === zone && highlight.picked.has(item.id))} t={t} s={s} />
          ))}
          {ghosts.map((ghost) => (
            <Leaving key={`ghost:${ghost.slot.id}:${moves.at}`} ghost={ghost} clock={clock}>
              {drawBody(bodyProps(ghost.slot, ctx), ghost.slot, false)}
            </Leaving>
          ))}
          {layout.slots.filter((slot) => !inHand(slot) && slot.frame == null).map(piece)}
          {avatarOf ? <AvatarLayer slots={layout.slots.filter((slot) => slot.frame != null)} ctx={ctx} stats={(id) => avatars(game, id)} assets={assets} card={layout.card} /> : null}
          {assets && fanned.length > 0 ? <FanLayer slots={fanned} held={(id) => heldOf(avatars(game, fan?.host ?? ""), fan?.host ?? "", id)} ctx={ctx} backs={backs} fonts={assets.fonts} nameOf={nameOf} /> : null}
          {tallies.map(({ box, slots }, index) => (box ? <SphereTally key={index} box={box} entries={sphereTotals(slots, sphereOf)} font={box.h < TALLY_H * s ? fonts.small : fonts.badge} t={t} s={s} /> : null))}
          <HandScrub slots={layout.slots.filter(inHand)} scrub={scrub} width={drawnWidth} height={height} t={t} piece={piece} />
          <TokenFx fx={moves.fx} layout={layout} clock={fxClock} images={tokens} fonts={fonts} t={t} s={s} sphereMarkOf={(code) => resourceMark(sphereOf(code), t)} stripOf={(slot) => stripText(slot, info(game, slot.seat ?? seat, slot.id).questPoints, slot.zone === "questStage" ? owner : null, info(game, slot.seat ?? seat, slot.id).stageLoses)} contrast={contrast} />
          {attackerSlot ? <AttackerMark rect={slotBounds(attackerSlot)} t={t} s={s} /> : null}
          {visits.map((visit, index) => (
            <Visiting key={`visit:${visit.slot.id}:${moves.at}`} visit={visit} clock={clock} width={drawnWidth} height={height} caption={captionOf(captions[index] ?? "", visit, index, step.waiting, step.released)} at={captionAt} font={fonts.label} t={t} s={s} back={drawBody(bodyProps(visit.slot, ctx), { ...visit.slot, zone: "staging", faceDown: true }, false)}>
              {drawBody(bodyProps(visit.slot, ctx), visit.slot, false)}
            </Visiting>
          ))}
          {layout.marks.map((mark) => (
            <CombatMarkView key={`mark:${mark.enemyId}`} mark={mark} t={t} s={s} />
          ))}
          {lifted && lift ? (
            <Group transform={liftTransform} origin={vec(lifted.x + lifted.w / 2, lifted.y + lifted.h / 2)}>
              <CardBody slot={{ ...lifted, tilt: 0, exhausted: false }} image={lift.image} name={lift.name} sphere={sphereIcon(lift.sphere)} fonts={fonts} encounterBack={false} backs={backs} t={t} s={s} />
              <RoundedRect x={lifted.x} y={lifted.y} width={lifted.w} height={lifted.h} r={cardCorner(lifted.w, lifted.h)} color={t.accent} style="stroke" strokeWidth={2 * s} />
            </Group>
          ) : null}
        </Canvas>
      </GestureDetector>
      {step.waiting && waitingWords ? <RevealPanel wait={step.waiting} words={waitingWords} aside={asideFor(PANEL_W, PANEL_LEAST)} onContinue={step.next} onStopHolding={step.stopHolding} /> : null}
      {step.holdable ? <RevealHoldEach aside={asideFor(HOLD_W, HOLD_W)} onPress={step.holdEach} /> : null}
    </>
  );
}

// Until the screen has measured the command column and its dock (`reach` null) the table is not laid out: this only tells the screen the rows' feet, which
// do not depend on the reach, so the first table that is drawn, folded and answered is the one the reach decides, and a resumed game opens as the same moment reached in play.
function RowFeetProbe({ store, width, height, column, onRowFeet, facts, bottomInset, avatars }: TableCanvasProps) {
  const s = useUiScale();
  const avatarOf = useAvatarOf(store, avatars);
  const portraitFactor = usePortraitFactor();
  const small = useSmallOption(store, avatars);
  const seat = useStore(store, (state) => shownSeat(state.game, state.viewedSeat, state.mySeat));
  const { views, piles } = useViews(store, seat, facts);
  const stacks = useStore(store, stacksUnder);
  const feet = rowFeet(tableLayout(width, height, views, piles, { bottomInset, scale: s, stacks, column, small, ...(avatarOf ? { avatars: avatarOf, portraitFactor } : {}) }));
  useLayoutEffect(() => {
    onRowFeet?.({ staging: feet.staging, engaged: feet.engaged });
  }, [onRowFeet, feet.staging, feet.engaged]);
  return null;
}

// With a screen reader on the phone the reader table takes the canvas's place (reader-table.tsx); the probe keeps answering the rows' feet so the command column lays out as it does over the canvas.
function TableOrProbe(props: TableCanvasProps) {
  const reader = useReaderMode();
  if (reader && props.readerSeed) {
    return (
      <>
        <RowFeetProbe {...props} />
        <ReaderTable {...props} readerSeed={props.readerSeed} />
      </>
    );
  }
  if (props.halves) return <Both {...props} />;
  return props.reach === null ? <RowFeetProbe {...props} /> : <Looked {...props} />;
}

// The Avatars look loads its tinted frames and fonts here, outside the canvas, and only while it is on: the Cards look mounts none of it, and a change of look swaps the one table for the other at once.
function AvatarTable(props: TableCanvasProps & { other?: HalfViews | null }) {
  const t = useTableTokens();
  const s = useUiScale();
  const frames = useAvatarImages(t);
  const fonts = useAvatarFonts(s);
  const assets = useMemo(() => (frames ? { frames, fonts } : null), [frames, fonts]);
  return <Table {...props} assets={assets} />;
}

function Looked(props: TableCanvasProps & { other?: HalfViews | null }) {
  const avatars = useAvatarsOn();
  return avatars ? <AvatarTable {...props} /> : <Table {...props} assets={null} />;
}

// The table that shows both players reads the other half here, so the table of one player subscribes to nothing of the other's.
function Both(props: TableCanvasProps) {
  return <Looked {...props} other={useOtherHalf(props.store, props.facts)} />;
}

// Drawn again only when its props change: the screen keeps them stable while their contents are the same.
export const TableCanvas = memo(TableOrProbe);

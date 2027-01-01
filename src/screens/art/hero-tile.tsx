import type { ReactNode } from "react";
import { printedName, shownNameOf, useShownName, type ShownName } from "../../play/cards/spanish/card-names";
import { Pressable, View } from "react-native";

import { CroppedArt } from "./art";
import { COVER, PAINTING, type Region } from "../../ui/art/crop";
import { Chevron, FanMadeMark, markedSphere, RingMark, sphereLabel, SphereMark, usePressedNight } from "../kit/chrome";
import { shortToShow } from "../deck/status";
import { FavouriteButton } from "../deck/favourite";
import { HeroTrio } from "./hero-trio";
import { CardThumb, useCardPreview } from "../images/picture";
import { longPressA11y, mergeA11yActions, type A11yActions } from "../../ui/long-press-action";
import { dropShadowOf, nightFade, rowSurface, selectedRingOf, slateSurface } from "../../ui/surfaces";
import { useTableTokens } from "../../ui/use-table-tokens";
import type { PictureSource } from "../../play/canvas/table-canvas-types";
import { withAlphaHex } from "../../ui/tokens";
import { usePalette } from "../kit/palette-hook";
import { textSize, useUiScale } from "../../ui/ui-scale";
import { withSound } from "../../ui/sound/sound";
import { Text } from "../../ui/text";
import { useWords, type Words } from "../../ui/words";

export type HeroFace = {
  code: string;
  name: string;
  sphereCode: string | null;
  sphereName: string | null;
  imagesrc: string | null;
};

/** A party's hero tile height in Medium's points: the briefing's picked fellowship and History's runs show the same tiles (dense, three or four to a row). */
export const PARTY_TILE_HEIGHT = 128;

/** The face of a hero the catalog lacks: its code (or a name the caller knows), with no sphere and no picture. */
export function heroFace(faces: ReadonlyMap<string, HeroFace>, code: string, name: string = code): HeroFace {
  return faces.get(code) ?? { code, name, sphereCode: null, sphereName: null, imagesrc: null };
}

export function HeroTile({
  hero,
  height,
  onRemove,
  removeLabel,
  onPress,
  onLongPress,
  flush = false,
  dense = false,
  bare = false,
  loss = null,
  fanMade = false,
  ringBearer = false,
  card,
  crop,
  lapped,
  shadow,
}: {
  hero: HeroFace;
  height: number;
  onRemove?: () => void;
  // What a screen reader hears for the ✕, when it does more than remove the hero ("Take back Aragorn: Merry's place opens again").
  removeLabel?: string;
  // The deck editor opens the hero's card on a tap and previews it on a long press, as it does a card row.
  onPress?: () => void;
  onLongPress?: (source: PictureSource | null) => void;
  flush?: boolean;
  dense?: boolean;
  // The picture alone, with no name band: the deck list's covers, where the deck's own name is the only text.
  bare?: boolean;
  // What the app leaves out of this hero's text ("Ability not applied"), under its sphere; null when it applies all of it.
  loss?: string | null;
  // A hero of a fan-made set, in the deck editor's whole-card tile: the Fan-made mark on the card's top left, its own element beside the loss line.
  fanMade?: boolean;
  // The hero carries the One Ring: an accent edge and the Ring mark in the corner.
  ringBearer?: boolean;
  // The whole card at this width instead of its painting with a name band: the deck editor's hero cards.
  card?: number;
  // The region of the picture the tile fills, when not the default (the painting; the cover for a bare tile): a tile taller than
  // it is wide takes the cover, which leaves out the card's frame (the Campaigns fellowship).
  crop?: Region;
  // The width of this tile's right edge the next one laps over, in Medium's points: its name stays clear of it (the Campaigns fellowship).
  lapped?: number;
  // The tile's depth in place of its own drop: the Campaigns fellowship's lap shadow, cast onto the painting before it.
  shadow?: string;
}) {
  const palette = usePalette();
  const t = useTableTokens();
  const s = useUiScale();
  const preview = useCardPreview(hero.code, hero.imagesrc);
  const w = useWords();
  const name = useShownName()(hero.code, hero.name);
  const sphere = sphereLabel(hero.sphereName, w);
  const mark = markedSphere(hero.sphereCode);
  // The long press is also an action in the reader's menu (docs/design-system.md, Screen reader); its hint joins the tap's.
  const longPress = onLongPress ? longPressA11y(w.a11yShowCard, () => onLongPress(preview), w) : null;
  // The tile's face: the whole card (the deck editor) or the painting with its name band.
  const face =
    card != null ? (
      <View>
        <CardThumb code={hero.code} imagesrc={hero.imagesrc} width={card} height={height} />
        {hero.sphereCode === "fellowship" ? (
          <View className="absolute left-1 rounded-control px-1.5 py-0.5" style={{ top: 4 * s, backgroundColor: withAlphaHex(palette.night, 0.82) }}>
            <Text testID={`saga-only-${hero.code}`} className="text-micro font-semibold text-accentHigh" numberOfLines={1}>
              {w.heroSagaOnly}
            </Text>
          </View>
        ) : null}
        {fanMade ? (
          <View pointerEvents="none" className="absolute left-1" style={{ top: 4 * s }}>
            <FanMadeMark testID={`hero-fan-made-${hero.code}`} onArt />
          </View>
        ) : null}
        {loss ? (
          <View className="absolute left-1 right-1 rounded-control px-1 py-0.5" style={{ bottom: 4 * s, backgroundColor: withAlphaHex(palette.night, 0.82) }}>
            <Text testID={`hero-loss-${hero.code}`} className="text-center text-micro text-muted" numberOfLines={1}>
              {loss}
            </Text>
          </View>
        ) : null}
      </View>
    ) : (
      <CroppedArt card={hero} region={crop ?? (bare ? COVER : PAINTING)} height={height}>
        {bare ? null : (
          <>
            {/* Night rises from the foot, so the name reads on the painting; it grows past a third of the tile rather than lose the name. */}
            <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: height * 0.62, ...nightFade(0, 0.78, undefined, t) }} />
            <View pointerEvents="none" className={`justify-end pb-2 ${lapped == null ? "px-2" : "pl-1.5"}`} style={{ position: "absolute", left: 0, right: 0, bottom: 0, minHeight: height / 3, ...(lapped == null ? null : { paddingRight: (lapped + 1) * s }) }}>
              {/* A dense tile (four to a row in the briefing) gives the name the tile's whole width on two lines, its marks on a
                  line above it: the sphere's printed icon, and the Ring for the Ring-bearer. */}
              {dense && (mark || ringBearer) ? (
                <View className="mb-0.5 flex-row items-center gap-1">
                  {mark ? <SphereMark sphere={mark} size={11} /> : null}
                  {ringBearer ? <RingMark size={10} state="current" /> : null}
                </View>
              ) : null}
              <Text className={`font-display ${dense ? "" : "text-heading"} ${ringBearer ? "text-accentHigh" : "text-bone"}`} style={dense ? { fontSize: textSize(s, 12), lineHeight: 15 * s } : undefined} numberOfLines={dense && name !== hero.name ? 3 : 2} {...printedName(name, hero.name)}>
                {name}
              </Text>
              {dense ? null : (
                <View className="mt-0.5 flex-row flex-wrap items-center gap-x-1">
                  {mark ? <SphereMark sphere={mark} /> : null}
                  <Text className="text-label text-bone" numberOfLines={1}>
                    {sphere}
                  </Text>
                  {hero.sphereCode === "fellowship" ? (
                    <Text testID={`saga-only-${hero.code}`} className="text-label text-accent" numberOfLines={1}>
                      {w.heroSagaOnly}
                    </Text>
                  ) : null}
                </View>
              )}
              {loss ? (
                <Text testID={`hero-loss-${hero.code}`} className="text-label text-muted" numberOfLines={1}>
                  {loss}
                </Text>
              ) : null}
            </View>
            {ringBearer && !dense ? (
              <View pointerEvents="none" className="absolute left-1.5 top-1.5 h-6 w-6 items-center justify-center rounded-control" style={{ backgroundColor: withAlphaHex(palette.night, 0.8) }}>
                <RingMark size={12} state="current" />
              </View>
            ) : null}
          </>
        )}
      </CroppedArt>
    );
  return (
    <View
      className={`flex-1 overflow-hidden ${flush ? "" : "rounded-item"}`}
      style={{ height, ...(flush ? {} : { boxShadow: ringBearer ? selectedRingOf(t, 1.5) : (shadow ?? dropShadowOf(t, 8, 18, 0.8)) }) }}
    >
      {onPress ? (
        // The button holds the face, as the deck grid's cards and the editor's fan do: an empty button laid over the picture took no
        // tap on a phone.
        <Pressable
          testID={`hero-${hero.code}`}
          collapsable={false}
          accessibilityRole="button"
          accessibilityLabel={`${name}, ${sphere}${loss ? `, ${loss}` : ""}${fanMade ? `, ${w.groupFanMade.toLowerCase()}` : ""}`}
          accessibilityHint={[w.a11yOpensCard, longPress?.accessibilityHint].filter(Boolean).join(". ")}
          {...(longPress ? { accessibilityActions: longPress.accessibilityActions, onAccessibilityAction: longPress.onAccessibilityAction } : {})}
          onPress={onPress}
          onLongPress={onLongPress ? () => onLongPress(preview) : undefined}
          delayLongPress={350}
          style={{ flex: 1 }}
        >
          {({ pressed }) => (
            <>
              {face}
              {pressed ? <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: withAlphaHex(palette.night, 0.25) }} /> : null}
            </>
          )}
        </Pressable>
      ) : (
        face
      )}
      {onRemove ? (
        <Pressable
          testID={`hero-remove-${hero.code}`}
          collapsable={false}
          accessibilityRole="button"
          accessibilityLabel={removeLabel ?? `Remove ${name}`}
          onPress={onRemove}
          className="absolute right-0 top-0 min-h-touch min-w-touch items-center justify-center"
        >
          {({ pressed }) => (
            <View className="h-7 w-7 items-center justify-center rounded-control" style={{ backgroundColor: pressed ? palette.pressed : withAlphaHex(palette.night, 0.78) }}>
              <Text style={{ color: palette.bone, fontSize: 13 * s, lineHeight: 15 * s, fontWeight: "700" }}>{"\u2715"}</Text>
            </View>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

// `lead`: a line in danger over the "+" (a campaign briefing's fallen hero: "Merry fell"), with `action` in place of "Add hero" and `spoken` for a screen reader.
export function EmptyHeroSlot({ height, label = "Hero", onPress, testID, lead, action, spoken }: { height: number; label?: string; onPress: () => void; testID?: string; lead?: string; action?: string; spoken?: string }) {
  const t = useTableTokens();
  const pressedNight = usePressedNight();
  const w = useWords();
  const frame = { height, ...slateSurface(false, t) };
  return (
    <Pressable
      testID={testID}
      collapsable={false}
      accessibilityRole="button"
      accessibilityLabel={spoken ?? (label === "Hero" ? w.dkAddHero : `Add ${label.toLowerCase()}`)}
      onPress={onPress}
      className="w-full overflow-hidden rounded-item"
      style={frame}
    >
      {({ pressed }) => (
        <View className="flex-1 items-center justify-center px-1" style={pressed ? pressedNight : undefined}>
          {lead ? (
            <Text className="text-center text-label text-danger" numberOfLines={2}>
              {lead}
            </Text>
          ) : null}
          <Text className="font-display text-title text-accent">+</Text>
          <Text className="text-center font-display text-label text-accent" numberOfLines={2}>
            {action ?? (label === "Hero" ? w.dkAddHero : `Add ${label.toLowerCase()}`)}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

type DeckSummary = {
  name: string;
  heroes: readonly HeroFace[];
  // "3 heroes · 47 of 50 cards": spoken with the deck.
  detail: string;
  // "47 of 50 cards" while the deck is short (deck/status.ts, deckShortLine); the cover and row show the count only then.
  short?: string | null;
  // A ready deck shows no status and is heard without one; a deck that is not ready shows what it needs, in danger (Readiness).
  status: { ready: boolean; text: string };
  // "6 cards with text not applied" (deck/status.ts, notAppliedLine), under the status; not a readiness rule.
  note?: string | null;
  onPress: () => void;
  onLongPress?: () => void;
  // The list can be reordered: a screen reader cannot drag, so each direction that has room is an action ("Move up", "Move down").
  onMove?: (direction: "up" | "down") => void;
  canMove?: { up: boolean; down: boolean };
  testID: string;
  // The Decks tab's star (deck/favourite.tsx): on the cover's paintings, at the end of a row. Left out in the briefing's picker.
  favourite?: { on: boolean; onToggle: () => void };
  // "Threat 29" at a row's end (the briefing's picker in a large window). The cover leaves it out.
  threat?: string | null;
  // The row of actions under the deck while the list is managed, or Open in Decks in the briefing.
  children?: ReactNode;
  // Set in the briefing's picker: the deck is a radio, accent-edged with the word Selected when picked, dimmed when it
  // cannot be picked (the status line says why).
  selected?: boolean;
  disabled?: boolean;
  // The Decks tab beside its pane (a large window): a first press shows the deck there, a second opens it. The one shown is ringed.
  beside?: { shown: boolean };
};

// The press props of a deck in the list (a button) or in the briefing's picker (a radio).
function pressProps({ name, heroes, detail, status, note, onPress, onLongPress, onMove, canMove, testID, selected, disabled, beside }: DeckSummary, w: Words, shown: ShownName) {
  const picker = selected !== undefined;
  const moves = onMove && canMove ? [...(canMove.up ? [{ name: "moveUp", label: w.a11yActionMoveUp }] : []), ...(canMove.down ? [{ name: "moveDown", label: w.a11yActionMoveDown }] : [])] : [];
  const said = status.ready ? "" : `, ${status.text}`;
  const moveActions: Partial<A11yActions> | null =
    moves.length > 0
      ? {
          accessibilityActions: moves,
          onAccessibilityAction: (event) => {
            if (event.nativeEvent.actionName === "moveUp") onMove?.("up");
            if (event.nativeEvent.actionName === "moveDown") onMove?.("down");
          },
        }
      : null;
  // The long press (Manage) is also an action, beside Move up and Move down.
  const actions = onLongPress ? mergeA11yActions(moveActions, longPressA11y(w.a11yManageDecks, onLongPress, w)) : moveActions;
  return {
    testID,
    collapsable: false,
    accessibilityRole: picker ? ("radio" as const) : ("button" as const),
    accessibilityState: picker ? { selected, disabled: disabled ?? false } : beside ? { selected: beside.shown } : undefined,
    accessibilityLabel: `${name}, ${heroNames(heroes, w, shown)}, ${detail}${said}${note ? `, ${note}` : ""}`,
    accessibilityHint: picker ? undefined : beside && !beside.shown ? w.scnShowsBeside : w.a11yOpensDeck,
    accessibilityActions: actions && actions.accessibilityActions && actions.accessibilityActions.length > 0 ? actions.accessibilityActions : undefined,
    onAccessibilityAction: actions?.onAccessibilityAction,
    disabled: disabled ?? false,
    // Opening a deck clicks; picking one in the briefing plays the choice's sound.
    onPress: withSound(onPress, picker ? "ui.select" : "ui.confirm"),
    onLongPress,
    delayLongPress: 350,
  };
}

function SelectedMark({ selected }: { selected: boolean | undefined }) {
  const w = useWords();
  if (selected === undefined) return null;
  return (
    <View className="flex-row items-center gap-1.5">
      <RingMark size={14} state={selected ? "done" : "locked"} />
      {selected ? <Text className="text-label font-semibold text-accentHigh">{w.selectedMark}</Text> : null}
    </View>
  );
}

function heroNames(heroes: readonly HeroFace[], w: Words, shown: ShownName = shownNameOf(null)): string {
  return heroes.length > 0 ? heroes.map((hero) => shown(hero.code, hero.name)).join(", ") : w.heroNoneYet;
}

function StatusLine({ testID, short, status, note }: { testID: string; short?: string | null; status: DeckSummary["status"]; note?: string | null }) {
  const w = useWords();
  const count = shortToShow(short, status, w);
  return (
    <View>
      {count || !status.ready ? (
        <View className="mt-1 flex-row flex-wrap items-center gap-x-2">
          {count ? <Text className="text-label text-muted">{count}</Text> : null}
          <Readiness testID={`${testID}-status`} status={status} />
        </View>
      ) : null}
      {note ? (
        <Text testID={`${testID}-not-applied`} className="mt-0.5 text-label text-muted">
          {note}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * A saved deck in the deck list's Cards view: its three heroes' paintings side by side, split by 1 pt of the ground and fading into
 * the cover's foot, then the deck's name, the heroes' names, and, for a deck that is not ready, what it needs on a line of its own under them (two lines at most; "47 of 50 cards" follows while the deck is short and the words do not say so). The selected
 * deck (the briefing's picker) carries the silver ring. A FlashList row: a solid fill and no shadow (docs/design-system.md, Performance).
 */
export function DeckCover(props: DeckSummary & { height: number }) {
  const palette = usePalette();
  const t = useTableTokens();
  const s = useUiScale();
  const { name, heroes, short, status, note, height, testID, children, selected, disabled, favourite, beside } = props;
  const w = useWords();
  const shown = useShownName();
  const count = shortToShow(short, status, w);
  const foot = t.depth === "light" ? palette.raised : palette.dusk;
  return (
    <View className="overflow-hidden rounded-item" style={{ backgroundColor: foot, ...(selected || beside?.shown ? { boxShadow: selectedRingOf(t) } : {}) }}>
      <Pressable {...pressProps(props, w, shown)}>
        {({ pressed }) => (
          <View style={pressed && !disabled ? rowSurface(true, t) : undefined}>
            <View className="flex-row" style={{ height, opacity: disabled ? 0.45 : 1, gap: 1, backgroundColor: palette.night }}>
              {heroes.length > 0 ? (
                heroes.map((hero) => <HeroTile key={hero.code} hero={hero} height={height} flush bare />)
              ) : (
                <View className="flex-1 items-center justify-center bg-dusk">
                  <Text className="text-label text-faint">{w.heroNoneYet}</Text>
                </View>
              )}
              <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: height * 0.5, ...nightFade(0, 1, foot, t) }} />
            </View>
            <View className="px-3 pb-3" style={{ marginTop: -18 * s }}>
              <View className="flex-row items-start justify-between gap-2">
                <Text className={`shrink font-display ${disabled ? "text-faint" : selected ? "text-accentHigh" : "text-bone"}`} style={{ fontSize: 20 * s, lineHeight: 25 * s }} numberOfLines={2}>
                  {name}
                </Text>
                <View className="pt-1.5">
                  <SelectedMark selected={selected} />
                </View>
              </View>
              <Text className="mt-0.5 min-w-0 text-label text-muted" numberOfLines={1} {...printedName(heroNames(heroes, w, shown), heroNames(heroes, w))}>
                {heroNames(heroes, w, shown)}
              </Text>
              <Readiness testID={`${testID}-status`} status={status} lines={2} />
              {count ? <Text className="text-label text-faint">{count}</Text> : null}
              {note ? (
                <Text testID={`${testID}-not-applied`} className="mt-0.5 text-label text-muted">
                  {note}
                </Text>
              ) : null}
            </View>
          </View>
        )}
      </Pressable>
      {favourite ? (
        <View className="absolute right-1 top-1">
          <FavouriteButton testID={`${testID}-favourite`} name={name} on={favourite.on} onToggle={favourite.onToggle} onArt />
        </View>
      ) : null}
      {children ? <View className="px-1" style={{ backgroundColor: withAlphaHex(palette.night, 0.3) }}>{children}</View> : null}
    </View>
  );
}

/**
 * What a deck that is not ready still needs, in danger, with no dot; nothing for a ready deck (user instruction, 2026-11-05: the deck
 * rows, covers, editor and picker carry no readiness mark). `testID` names the words.
 */
export function Readiness({ testID, status, lines = 1 }: { testID: string; status: DeckSummary["status"]; lines?: number }) {
  const palette = usePalette();
  if (status.ready) return null;
  return (
    <Text verbatim testID={testID} className="shrink text-label" style={{ color: palette.danger }} numberOfLines={lines}>
      {status.text}
    </Text>
  );
}

/** A saved deck in the deck list's List view: the heroes as small pictures, the name, the counts and what a deck that is not ready needs. */
export function DeckRow(props: DeckSummary) {
  const palette = usePalette();
  const t = useTableTokens();
  const { name, heroes, short, status, note, testID, children, selected, disabled, favourite, threat, beside } = props;
  const w = useWords();
  const shown = useShownName();
  return (
    <View className="mb-1.5 overflow-hidden rounded-item" style={selected || beside?.shown ? { boxShadow: selectedRingOf(t) } : undefined}>
      <View>
        {/* The surface is on a view inside: NativeWind drops a style function on a Pressable that also has a className. */}
        <Pressable {...pressProps(props, w, shown)}>
          {({ pressed }) => (
            <View className={`min-h-16 flex-row items-center gap-3 py-2 pl-3 ${favourite ? "pr-12" : "pr-3"}`} style={rowSurface(pressed && !disabled, t)}>
              <HeroTrio heroes={heroes} placeholder dim={disabled} />
              <View className="flex-1">
                <Text className={`font-display text-heading ${disabled ? "text-faint" : selected ? "text-accentHigh" : "text-bone"}`} numberOfLines={1}>
                  {name}
                </Text>
                <StatusLine testID={testID} short={short} status={status} note={note} />
              </View>
              {threat ? <Text className="text-label text-muted">{threat}</Text> : null}
              {favourite ? null : selected === undefined ? <Chevron direction="right" color={palette.faint} size={8} /> : <SelectedMark selected={selected} />}
            </View>
          )}
        </Pressable>
        {/* The star takes the chevron's place at the row's end, centred on the row: it sits beside the row's button, never inside it. */}
        {favourite ? (
          <View className="absolute bottom-0 right-0.5 top-0 justify-center">
            <FavouriteButton testID={`${testID}-favourite`} name={name} on={favourite.on} onToggle={favourite.onToggle} />
          </View>
        ) : null}
      </View>
      {children}
    </View>
  );
}

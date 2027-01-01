// The card pool's two ways to show a card (docs/design-system.md, Card pool): a row of the list, and a card of the grid. While adding to
// a deck each has the stepper. card-pool.tsx lays them out. Both are memoized: the pool re-renders on every keystroke and every
// change to the draft, and only the cards whose count or limit changed draw again.
import { memo } from "react";
import { Pressable, View } from "react-native";

import { FanMadeMark, ListRow, SphereMark, markedSphere } from "../kit/chrome";
import { CountStepper } from "../kit/count-stepper";
import { addDraftCard, announceDraftChange, takeDraftCard, type TitleLookup } from "../deck/draft";
import { CardThumbFrame, RowCardImage, useCardPreview } from "../images/picture";
import { cardCorner } from "../../ui/card-corner";
import { longPressA11y } from "../../ui/long-press-action";
import type { PictureSource } from "../../play/canvas/table-canvas-types";
import { dropShadowOf, selectedRingOf } from "../../ui/surfaces";
import { withAlphaHex } from "../../ui/tokens";
import { useTableTokens } from "../../ui/use-table-tokens";
import { usePalette } from "../kit/palette-hook";
import { useUiScale } from "../../ui/ui-scale";
import { poolDetail, sideRefusedNote, type PoolCard } from "./filter";
import type { Peek } from "./peek";
import { CARD_RATIO } from "./grid";
import { statLabel, type PoolSortKey } from "./stats";
import { StatMark } from "./sheet-parts";
import { Text } from "../../ui/text";
import { useWords, type Words } from "../../ui/words";
import { printedName, useShownName } from "../../play/cards/spanish/card-names";

export type PoolRowCard = PoolCard & {
  typeName: string;
  sphereName: string | null;
  deckLimit: number | null;
  deckLegal: boolean;
  imagesrc: string | null;
  // The publisher's id of a fan-made card; null or absent on an official one.
  origin?: string | null;
};

const thumb = { width: 32, height: 44 };

// A card outside the collection is drawn at this opacity, always with the words "Not owned", so the dimming is never the only cue.
const UNOWNED_OPACITY = 0.5;

// A row's line: "Ally · Spirit · 2", the sorted stat ("Attack 3") unless it is the cost or threat the line already ends in, then what
// the app does not apply and "Not owned" when they hold.
function rowDetail(detail: string, refused: string | null, loss: string | null, unowned: boolean, stat: string | null, statKey: PoolSortKey, fanMade: boolean, w: Words): string {
  const sorted = stat != null && statKey !== "cost" && statKey !== "threat" ? `${statLabel(statKey, w)} ${stat}` : null;
  return [detail, sorted, refused, loss, fanMade ? w.groupFanMade : null, unowned ? unownedLabel(fanMade, w) : null].filter((part) => part != null).join(" · ");
}

// What a card outside the collection says: "Set off" for a card of a fan-made set that is off, "Not owned" for an official card the player did not switch on.
function unownedLabel(fanMade: boolean, w: Words): string {
  return fanMade ? w.coSetOff : w.coNotOwned;
}

// The sorted stat on a grid card's top corner: its printed icon (HP for Hit points) and the number, on night.
function StatPill({ stat, statKey }: { stat: string; statKey: PoolSortKey }) {
  const palette = usePalette();
  const s = useUiScale();
  return (
    <View pointerEvents="none" className="absolute left-1 top-1 flex-row items-center rounded-control px-1.5 py-0.5" style={{ gap: 3 * s, backgroundColor: withAlphaHex(palette.night, 0.82) }}>
      {statKey === "name" ? null : <StatMark stat={statKey} size={12} tint="bone" />}
      <Text className="font-display text-label text-bone">{stat}</Text>
    </View>
  );
}

// The sphere's printed icon before the row's words ("Ally · Spirit · 2").
function RowIcons({ sphere }: { sphere: string | null }) {
  const mark = markedSphere(sphere);
  return mark ? <SphereMark sphere={mark} size={12} /> : null;
}

export const PoolCardRow = memo(function PoolCardRow({
  item,
  adding,
  count,
  full,
  lookup,
  onOpen,
  onPreview,
  loss = null,
  unowned = false,
  side = false,
  stat = null,
  statKey = "name",
  englishName = false,
}: {
  item: PoolRowCard;
  adding: boolean;
  // While the pool is sorted by a stat: the card's number for it, and the stat.
  stat?: string | null;
  statKey?: PoolSortKey;
  // Adding to the side deck: the count and the stepper are the side deck's.
  side?: boolean;
  // What the app does not apply of this card, in a few words ("Ability not applied"), or null.
  loss?: string | null;
  // Outside the player's collection: the line ends "Not owned" and the picture is dimmed. It can still be added.
  unowned?: boolean;
  count: number;
  // Whether + would be refused: the title is at its copy limit (any printing), or the hero is taken or the slots are full.
  full: boolean;
  lookup: TitleLookup;
  onOpen: (code: string) => void;
  onPreview: (code: string, name: string, source: PictureSource | null) => void;
  // The search found the card by its English name, not by the one shown.
  englishName?: boolean;
}) {
  const picture = useCardPreview(item.code, item.imagesrc);
  const s = useUiScale();
  const w = useWords();
  const card = { code: item.code, name: item.name, typeCode: item.typeCode, deckLimit: item.deckLimit };
  // The name shown; `item.name` stays what the draft, the preview and the search are handed.
  const name = useShownName()(item.code, item.name);
  const detail = rowDetail(poolDetail(item, w), sideRefusedNote(side, item.typeCode, w), loss, unowned, stat, statKey, item.origin != null, w);
  return (
    <ListRow
      testID={`card-${item.code}`}
      label={name}
      labelProps={printedName(name, item.name)}
      // A row the search found by the English name says it first, on a line that does not wrap.
      detail={englishName ? `${item.name} · ${detail}` : detail}
      detailLines={englishName ? 1 : undefined}
      detailIcons={<RowIcons sphere={item.sphereCode} />}
      leading={
        <View style={unowned ? { opacity: UNOWNED_OPACITY } : undefined}>
          <CardThumbFrame code={item.code} source={picture} width={thumb.width * s} height={thumb.height * s} />
        </View>
      }
      onPress={() => onOpen(item.code)}
      onLongPress={() => onPreview(item.code, item.name, picture)}
      trailing={
        adding ? (
          <CountStepper
            code={item.code}
            name={name}
            count={count}
            full={full}
            minus={count > 0}
            ids={{ dec: `take-${item.code}`, count: `pool-count-${item.code}`, inc: `add-${item.code}` }}
            where={side ? "side deck" : undefined}
            onChange={(delta) => announceDraftChange(delta > 0 ? addDraftCard(card, lookup) : takeDraftCard(card, lookup))}
          />
        ) : undefined
      }
    />
  );
});

// One card in the grid: its picture (the name and type on night while the file is missing), its name under it in label type, the
// count the deck holds (accent) and, while adding, − and + under it. A tap opens the card, a long press shows it large, as a row does.
// `offset` is how far it sits into its column (gridOffset).
export const PoolCardCell = memo(function PoolCardCell({
  item,
  width,
  offset,
  adding,
  count,
  full,
  lookup,
  onOpen,
  onPreview,
  loss = null,
  unowned = false,
  selected = false,
  side = false,
  stat = null,
  statKey = "name",
  pointer = null,
}: {
  item: PoolRowCard;
  width: number;
  // While the pool is sorted by a stat: the card's number for it on the picture's corner, and the stat.
  stat?: string | null;
  statKey?: PoolSortKey;
  offset: number;
  // The card whose detail is open beside the grid (the Cards hub on a tablet in landscape): the silver ring.
  selected?: boolean;
  adding: boolean;
  // Adding to the side deck: the count, the badge and the stepper are the side deck's.
  side?: boolean;
  loss?: string | null;
  unowned?: boolean;
  count: number;
  full: boolean;
  lookup: TitleLookup;
  onOpen: (code: string) => void;
  onPreview: (code: string, name: string, source: PictureSource | null) => void;
  // A pointer resting on the card fills the pane beside the grid (peek.ts).
  pointer?: Peek | null;
}) {
  const palette = usePalette();
  const t = useTableTokens();
  const s = useUiScale();
  const picture = useCardPreview(item.code, item.imagesrc);
  const w = useWords();
  const card = { code: item.code, name: item.name, typeCode: item.typeCode, deckLimit: item.deckLimit };
  const height = Math.round(width * CARD_RATIO);
  const fan = item.origin != null;
  const name = useShownName()(item.code, item.name);
  // A card with no picture wears the mark under its name; one with a picture says Fan-made in its foot strip.
  const fanMadePicture = fan && picture != null;
  return (
    <View style={{ width, marginLeft: offset, marginBottom: 14 * s }}>
      <Pressable
        testID={`card-${item.code}`}
        collapsable={false}
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${poolDetail(item, w)}${stat != null && statKey !== "cost" && statKey !== "threat" ? `, ${statLabel(statKey, w)} ${stat}` : ""}${loss ? `, ${loss}` : ""}${item.origin != null ? `, ${w.groupFanMade.toLowerCase()}` : ""}${unowned ? `, ${unownedLabel(item.origin != null, w).toLowerCase()}` : ""}${adding && count > 0 ? `, ${w.a11yStepCount({ count, side: side === true })}` : ""}`}
        {...longPressA11y(w.a11yShowCard, () => onPreview(item.code, item.name, picture), w)}
        accessibilityHint={w.a11yOpensCardHold}
        onPress={() => onOpen(item.code)}
        onLongPress={() => onPreview(item.code, item.name, picture)}
        delayLongPress={350}
        onHoverIn={pointer ? () => pointer.enter(item.code) : undefined}
        onHoverOut={pointer ? () => pointer.leave() : undefined}
      >
        {({ pressed }) => (
          <View
            style={{ width, height, borderRadius: cardCorner(width, height), overflow: "hidden", opacity: pressed ? 0.75 : 1, backgroundColor: palette.raised, ...(selected ? { boxShadow: selectedRingOf(t) } : {}) }}
          >
            {picture ? (
              <View style={unowned ? { opacity: UNOWNED_OPACITY } : undefined}>
                <RowCardImage code={item.code} source={picture} width={width} height={height} />
              </View>
            ) : (
              <View className="flex-1 justify-between p-2">
                <Text {...printedName(name, item.name)} className="font-display text-label text-bone" numberOfLines={4}>
                  {name}
                </Text>
                <View className="items-start gap-1">
                  {item.origin != null ? <FanMadeMark testID={`fan-made-${item.code}`} /> : null}
                  <View className="flex-row items-center gap-1">
                    <RowIcons sphere={item.sphereCode} />
                    <Text className="text-micro text-muted" numberOfLines={1}>
                      {item.typeName}
                    </Text>
                  </View>
                </View>
              </View>
            )}
            {stat != null ? <StatPill stat={stat} statKey={statKey} /> : null}
            {loss || unowned || fanMadePicture ? (
              <View className="absolute bottom-1 left-1 right-1 rounded-control px-1 py-0.5" style={{ backgroundColor: withAlphaHex(palette.night, 0.82) }}>
                {/* The picture's corners stay clear (its cost, the sorted stat): "Fan-made" is a word of the foot strip, before what the card is outside of. Not owned (or Set off) before the
                    loss: it is what the player is choosing by; a card can be both. */}
                <Text testID={fanMadePicture ? `fan-made-${item.code}` : undefined} className={`text-center text-micro ${unowned ? "text-moon" : "text-muted"}`} numberOfLines={1}>
                  {[fanMadePicture ? w.groupFanMade : null, unowned ? unownedLabel(fan, w) : loss].filter((part) => part != null).join(" · ")}
                </Text>
              </View>
            ) : null}
          </View>
        )}
      </Pressable>
      <Text {...printedName(name, item.name)} className={`mt-1 text-label ${selected ? "text-accentHigh" : "text-muted"}`} numberOfLines={1}>
        {name}
      </Text>
      {adding && count > 0 ? (
        <View pointerEvents="none" className="absolute h-6 min-w-6 items-center justify-center rounded-control px-1.5" style={{ right: -6 * s, top: -6 * s, backgroundColor: palette.night, boxShadow: `0 0 0 1.5px ${palette.accentHigh}, ${dropShadowOf(t, 2, 6, 0.9)}` }}>
          <Text className="font-display text-label text-bone">{String(count)}</Text>
        </View>
      ) : null}
      {adding ? (
        <View className="mt-1.5 items-center">
          <CountStepper
            code={item.code}
            name={name}
            count={count}
            full={full}
            minus={count > 0}
            ids={{ dec: `take-${item.code}`, count: `pool-count-${item.code}`, inc: `add-${item.code}` }}
            where={side ? "side deck" : undefined}
            onChange={(delta) => announceDraftChange(delta > 0 ? addDraftCard(card, lookup) : takeDraftCard(card, lookup))}
          />
        </View>
      ) : null}
    </View>
  );
});

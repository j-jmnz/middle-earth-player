// A picked deck's heroes in a briefing seat (docs/design-system.md, Briefing): a tile for each hero the seat plays, the Ring-bearer as one more,
// and in a campaign the place of a fallen hero as a slot that chooses a new one. A hero played in place of one the deck holds carries a ✕ that
// takes the swap back, and a line says whose place it takes. The saved deck is never changed (src/campaign/heroes/hero-swaps.ts).
import { Pressable, View } from "react-native";

import { swappedFor, type HeroSwap } from "../../campaign/heroes/hero-swaps";
import { useUiScale } from "../../ui/ui-scale";
import { Text } from "../../ui/text";
import { HeroTile, PARTY_TILE_HEIGHT, type HeroFace } from "../art/hero-tile";
import { Label, TextButton } from "../kit/chrome";
import { usePalette } from "../kit/palette-hook";

// The swaps a campaign seat keeps; a standalone seat has none and offers no slot or trade.
export type SeatSwaps = {
  swaps: readonly HeroSwap[];
  onReplace: (out: string) => void;
  onTrade: () => void;
  onUnswap: (played: string) => void;
};

export function PartyHeroes({
  index,
  heroes,
  fallen,
  campaign,
  slot,
  ringBearer,
  carries,
  faceOf,
  nameOf,
  openCard,
  onRingBearer,
}: {
  index: number;
  heroes: readonly string[];
  fallen: readonly string[];
  campaign: SeatSwaps | null;
  // The seat carries the Ring-bearer's place (the first seat of a saga whose deck brings none).
  slot: boolean;
  ringBearer: string | null;
  carries: (code: string) => boolean;
  faceOf: (code: string) => HeroFace;
  nameOf: (code: string) => string;
  openCard: (code: string) => void;
  onRingBearer: (code: string | null) => void;
}) {
  const s = useUiScale();
  const palette = usePalette();
  const height = PARTY_TILE_HEIGHT * s;
  // The heroes played in place of one the deck holds, each with the hero it stands for.
  const played = campaign ? heroes.flatMap((code) => {
    const out = swappedFor(campaign.swaps, index, code);
    return out ? [{ code, out }] : [];
  }) : [];
  return (
    <>
      <View className="mt-3.5 flex-row gap-2">
        {heroes.map((code) =>
          campaign && fallen.includes(code) ? (
            // A fallen hero cannot start (ltp.fellowship-of-heroes): its place is a slot that opens the hero list.
            <Pressable key={code} testID={`hero-replace-${index}-${code}`} accessibilityRole="button" accessibilityLabel={`${nameOf(code)} fell. Choose a new hero`} onPress={() => campaign.onReplace(code)} className="flex-1">
              {({ pressed }) => (
                <View className="items-center justify-center gap-1 rounded-item px-1.5" style={{ height, borderWidth: 1.5, borderStyle: "dashed", borderColor: palette.accentLine, backgroundColor: pressed ? palette.pressed : "transparent" }}>
                  <Text className="text-center text-label text-danger" numberOfLines={2}>{`${nameOf(code)} fell`}</Text>
                  <Text className="text-center text-label font-semibold text-accent" numberOfLines={2}>
                    Choose a hero
                  </Text>
                </View>
              )}
            </Pressable>
          ) : (
            <HeroTile
              key={code}
              hero={faceOf(code)}
              height={height}
              dense
              ringBearer={!slot && carries(code)}
              onPress={() => openCard(code)}
              onLongPress={() => openCard(code)}
              {...(campaign && swappedFor(campaign.swaps, index, code) ? { onRemove: () => campaign.onUnswap(code) } : {})}
            />
          ),
        )}
        {slot ? (
          ringBearer ? (
            <HeroTile hero={faceOf(ringBearer)} height={height} dense ringBearer onPress={() => openCard(ringBearer)} onLongPress={() => openCard(ringBearer)} onRemove={() => onRingBearer(null)} />
          ) : (
            // The fourth place stays as room, so the tiles keep their width when the Ring-bearer is picked.
            <View className="flex-1" />
          )
        ) : null}
      </View>
      {played.map((item) => (
        <Label key={item.code} tone="muted" className="mt-2">{`${nameOf(item.code)} plays for ${nameOf(item.out)} in this campaign. The saved deck is not changed.`}</Label>
      ))}
      {campaign ? (
        <View className="-mx-3 mt-1 items-start">
          <TextButton label="Trade a hero" testID={`hero-trade-${index}`} tone="accent" accessibilityLabel={`Trade a hero of seat ${index + 1} for a new one, for a permanent +1 threat penalty`} onPress={campaign.onTrade} />
        </View>
      ) : null}
    </>
  );
}

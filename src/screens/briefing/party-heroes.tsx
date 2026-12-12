// A picked deck's heroes in a briefing seat (docs/design-system.md, Briefing): a tile for each hero the seat plays, the Ring-bearer as one more,
// and in a campaign the place of a fallen hero as a slot that chooses a new one. A hero played in place of one the deck holds carries a ✕ that
// takes the swap back, and a line says whose place it takes. The saved deck is never changed (src/campaign/heroes/hero-swaps.ts).
import { View } from "react-native";

import { swappedFor, type HeroSwap } from "../../campaign/heroes/hero-swaps";
import { useUiScale } from "../../ui/ui-scale";
import { EmptyHeroSlot, HeroTile, PARTY_TILE_HEIGHT, type HeroFace } from "../art/hero-tile";
import { useWords } from "../../ui/words";
import { Label, TextButton } from "../kit/chrome";

// The swaps a campaign seat keeps; a standalone seat has none and offers no slot or trade.
export type SeatSwaps = {
  swaps: readonly HeroSwap[];
  // The log lists the seat's heroes, so a trade is a trade (ltp.fellowship-of-heroes): the first scenario records them, and offers none.
  canTrade: boolean;
  onReplace: (out: string) => void;
  onTrade: () => void;
  onUnswap: (played: string) => void;
};

export function PartyHeroes({
  index,
  heroes,
  deckHeroes,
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
  // The saved deck's heroes, in the order of `heroes`: the hero each played one stands for.
  deckHeroes: readonly string[];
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
  const w = useWords();
  const height = PARTY_TILE_HEIGHT * s;
  // The heroes played in place of one the deck holds, each with the deck's hero it stands for (the first of a chain of swaps).
  const played = campaign ? heroes.flatMap((code, at) => {
    const out = deckHeroes[at];
    return out != null && out !== code ? [{ code, out }] : [];
  }) : [];
  return (
    <>
      <View className="mt-3.5 flex-row gap-2">
        {heroes.map((code) =>
          campaign && fallen.includes(code) ? (
            // A fallen hero cannot start (ltp.fellowship-of-heroes): its place is the empty hero slot, which opens the hero list.
            <View key={code} className="flex-1">
              <EmptyHeroSlot height={height} testID={`hero-replace-${index}-${code}`} lead={w.partyFell(nameOf(code))} action={w.partyChooseHero} spoken={`${nameOf(code)} fell. Choose a new hero`} onPress={() => campaign.onReplace(code)} />
            </View>
          ) : (
            <HeroTile
              key={code}
              hero={faceOf(code)}
              height={height}
              dense
              ringBearer={!slot && carries(code)}
              onPress={() => openCard(code)}
              onLongPress={() => openCard(code)}
              {...(campaign && swappedFor(campaign.swaps, index, code) ? { onRemove: () => campaign.onUnswap(code), removeLabel: `Take back ${nameOf(code)}: ${nameOf(swappedFor(campaign.swaps, index, code) ?? code)} plays again` } : {})}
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
        <Label key={item.code} tone="muted" className="mt-2">{w.partyPlaysFor(nameOf(item.code), nameOf(item.out))}</Label>
      ))}
      {campaign?.canTrade ? (
        <View className="-mx-3 mt-1 items-start">
          <TextButton label={w.partyTrade} testID={`hero-trade-${index}`} tone="accent" accessibilityLabel={`Trade a hero of seat ${index + 1} for a new one, for a permanent +1 threat penalty`} onPress={campaign.onTrade} />
        </View>
      ) : null}
    </>
  );
}

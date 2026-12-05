// The hero list a campaign briefing opens for a seat (docs/design-system.md, Briefing): a fallen hero's place, or a trade of a living hero, filled
// for this campaign only. The choice is a hero swap in the save's log (src/campaign/heroes/hero-swaps.ts); the saved deck is never changed, and the
// briefing's checklist counts the change and its +1 penalty (ltp.fellowship-of-heroes).
import { FlashList } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { useDeferredValue, useState } from "react";
import { Pressable, View } from "react-native";

import { swapBar, withSwap } from "../../campaign/heroes/hero-swaps";
import { unownedCodes } from "../../catalog/collection";
import { longPressA11y } from "../../ui/long-press-action";
import { rowSurface } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { useTableTokens } from "../../ui/use-table-tokens";
import { collectionPacks } from "../collection/sets";
import { useNotOwned } from "../collection/store";
import { useDatabases } from "../data/databases";
import { useSave } from "../data/use-save";
import { BodyText, Chevron, NavBar, Screen, ScreenTitle, SearchField, Section, ToggleChip, sphereWord } from "../kit/chrome";
import { usePalette } from "../kit/palette-hook";
import { RadioTile } from "../kit/radio-tile";
import { goBack } from "../nav/go-back";
import { useListGutter } from "../nav/list-gutter";
import { poolOf, type PoolEntry } from "../pool/cache";
import { matchCard, searchIndexOf, searchTerms } from "../pool/card-search";
import { HeroPainting } from "./card-thumb";

type HeroRow = { hero: PoolEntry; bar: string | null; pack: string };

const FALLEN_WORDS = "The new hero plays in this campaign, and the saved deck is not changed.";
const TRADE_WORDS = "A player may trade 1 hero for a hero with a different name between scenarios. The saved deck is not changed.";
const PENALTY_WORDS = "Each player takes a permanent +1 starting threat penalty, unless the campaign card waives it.";

export function HeroChoice({ saveId, seat, out, party, others }: { saveId: string; seat: number; out: string | null; party: readonly string[]; others: readonly string[] }) {
  const router = useRouter();
  const palette = usePalette();
  const t = useTableTokens();
  const list = useListGutter("readable", 0);
  const pad = list.inset > 0 ? { paddingHorizontal: Math.max(list.inset, 24) } : undefined;
  const { catalog } = useDatabases();
  const { save, update } = useSave(saveId);
  // The React Compiler memoizes these on their inputs (the pool's rows are the same objects for a catalog's life).
  const { rows, byCode, packs } = poolOf(catalog);
  const heroes = rows.filter((row) => row.typeCode === "hero");
  const packNames = new Map(packs.map((pack) => [pack.code, pack.name]));
  const notOwnedList = useNotOwned();
  const unowned = unownedCodes(heroes, collectionPacks(), new Set(notOwnedList));
  // My collection is on while the collection leaves a hero out, as on the pool; the chip is gone while everything is owned.
  const collectionSet = unowned.size > 0;
  const [owned, setOwned] = useState(true);
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search);
  const fallen = save?.log.fallenHeroesBySeat.flat() ?? [];
  // A trade names the hero it gives up first: one the seat plays that has not fallen.
  const [traded, setTraded] = useState<string | null>(null);
  const replaced = out ?? traded;
  const tradable = party.filter((code) => !fallen.includes(code));
  const nameOf = (code: string): string => byCode.get(code)?.name ?? code;
  const terms = searchTerms(query);
  const parties = seat === 0 ? [party, others] : [others, party];
  const shown: HeroRow[] = heroes
    .filter((hero) => !(owned && collectionSet && unowned.has(hero.code)))
    .filter((hero) => terms.length === 0 || matchCard(searchIndexOf(hero), terms) != null)
    .map((hero) => ({ hero, bar: replaced ? swapBar(hero, { out: replaced, parties, seat, fallen, nameOf }) : null, pack: packNames.get(hero.packCode) ?? "" }));
  const back = () => goBack(router, { pathname: "/path/[saveId]", params: { saveId } });
  const openCard = (code: string) => router.push({ pathname: "/card/[code]", params: { code } });

  function choose(code: string): void {
    if (!save || !replaced) return;
    update({ ...save, log: { ...save.log, heroSwaps: withSwap(save.log.heroSwaps, { seat, out: replaced, in: code }) } });
    back();
  }

  function renderRow({ item }: { item: HeroRow }) {
    const { hero, bar, pack } = item;
    const blocked = bar != null || replaced == null;
    const detail = [sphereWord(hero.sphereName), pack].filter((word) => word !== "").join(" · ");
    return (
      <View className="px-6 pb-2" style={pad}>
        <Pressable
          testID={`hero-choice-${hero.code}`}
          collapsable={false}
          accessibilityRole="button"
          accessibilityLabel={`Choose ${hero.name}, ${detail}${bar ? `. ${bar}` : ""}`}
          accessibilityState={{ disabled: blocked }}
          disabled={blocked}
          {...longPressA11y("Show card", () => openCard(hero.code))}
          onPress={() => choose(hero.code)}
          onLongPress={() => openCard(hero.code)}
          delayLongPress={350}
        >
          {({ pressed }) => (
            <View className="min-h-14 flex-row items-center gap-3 rounded-item px-3 py-2" style={{ ...rowSurface(pressed, t), opacity: blocked ? 0.5 : 1 }}>
              <HeroPainting face={hero} />
              <View className="min-w-0 flex-1">
                <Text className="font-display text-heading text-bone">{hero.name}</Text>
                <Text className="text-label text-muted">{detail}</Text>
                {bar ? <Text className="text-label text-danger">{bar}</Text> : null}
              </View>
              {blocked ? null : <Chevron direction="right" color={palette.faint} size={8} />}
            </View>
          )}
        </Pressable>
      </View>
    );
  }

  const head = (
    <View className="px-6 pb-2" style={pad}>
      <ScreenTitle>{out ? `In place of ${nameOf(out)}` : "Trade a hero"}</ScreenTitle>
      <BodyText tone="muted" className="mt-1">
        {`${out ? `${nameOf(out)} fell. ${FALLEN_WORDS}` : TRADE_WORDS} ${PENALTY_WORDS}`}
      </BodyText>
      {out ? null : (
        <View testID="hero-trade-out" className="mt-4 gap-2" accessibilityRole="radiogroup" accessibilityLabel="Hero to trade">
          <Section title="Hero to trade" />
          {tradable.map((code) => (
            <RadioTile key={code} selected={traded === code} testID={`hero-trade-out-${code}`} label={nameOf(code)} onPress={() => setTraded(code)} className="min-h-touch flex-row items-center px-3 py-2">
              <Text className="font-display text-heading text-bone">{nameOf(code)}</Text>
            </RadioTile>
          ))}
        </View>
      )}
      <View className="mt-4 flex-row flex-wrap items-center gap-2">
        <SearchField value={search} onChangeText={setSearch} placeholder="Search heroes" testID="hero-choice-search" accessibilityLabel="Search heroes" accessibilityHint="Name, trait or sphere" minWidth={200} />
        {collectionSet ? <ToggleChip label="My collection" selected={owned} asSwitch testID="hero-choice-owned" onPress={() => setOwned(!owned)} /> : null}
      </View>
      {replaced ? null : (
        <BodyText tone="muted" className="mt-3">
          Pick the hero to trade first.
        </BodyText>
      )}
      {shown.length === 0 ? (
        <BodyText tone="muted" className="mt-3" testID="hero-choice-none">
          No heroes match.
        </BodyText>
      ) : null}
    </View>
  );

  return (
    <Screen scene="calm" inset={false}>
      <View className="px-6">
        <NavBar backLabel="Briefing" backTestID="hero-choice-back" title="Choose a hero" subtitle={`Seat ${seat + 1}`} onBack={back} />
      </View>
      <View className="min-h-0 flex-1" onLayout={list.onLayout}>
        <FlashList data={shown} keyExtractor={(item) => item.hero.code} renderItem={renderRow} ListHeaderComponent={head} ListFooterComponent={<View className="pb-safe" />} extraData={replaced} style={{ flex: 1 }} />
      </View>
    </Screen>
  );
}

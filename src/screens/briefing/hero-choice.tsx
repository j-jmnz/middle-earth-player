// The hero list a campaign briefing opens for a seat (docs/design-system.md, Briefing): a fallen hero's place, or a trade of a living hero, filled
// for this campaign only. The choice is a hero swap in the save's log (src/campaign/heroes/hero-swaps.ts); the saved deck is never changed, and the
// briefing's checklist counts the change and its +1 penalty (ltp.fellowship-of-heroes).
import { printedName, useShownName, useSpanishNames, useSpanishSearch } from "../../play/cards/spanish/card-names";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { useDeferredValue, useRef, useState } from "react";
import { View } from "react-native";

import { withSwap } from "../../campaign/heroes/hero-swaps";
import { heroBar } from "./hero-bars";
import { unownedCodes } from "../../catalog/collection";
import { useReduceMotion } from "../../ui/motion-run";
import { Text } from "../../ui/text";
import { useWords } from "../../ui/words";
import { collectionPacks } from "../collection/sets";
import { useNotOwned } from "../collection/store";
import { useDatabases } from "../data/databases";
import { useSave } from "../data/use-save";
import { BodyText, NavBar, Screen, ScreenTitle, SearchField, Section, ToggleChip, sphereLabel } from "../kit/chrome";
import { usePalette } from "../kit/palette-hook";
import { RadioTile } from "../kit/radio-tile";
import { goBack } from "../nav/go-back";
import { useListGutter } from "../nav/list-gutter";
import { textSize } from "../../ui/ui-scale";
import { PAGE_INSET } from "../../ui/size-class";
import { useSizeClass } from "../../ui/use-size-class";
import { poolOf, type PoolEntry } from "../pool/cache";
import { matchCard, searchIndexOf, searchTerms, spanishRow } from "../pool/card-search";
import { inShownOrder } from "../pool/filter";
import { HeroPainting } from "./card-thumb";
import { HeroRow } from "./hero-row";

type Shown = { hero: PoolEntry; bar: string | null };

// The saga spheres have places of their own (the Ring-bearer, the Hobbit box's Bilbo), never this list's: their heroes are not listed.
const SAGA_SPHERES = new Set(["fellowship", "baggins"]);

export function HeroChoice({
  saveId,
  scenarioId,
  seat,
  out,
  party,
  others,
  free,
}: {
  saveId: string;
  // The briefing Back returns to when there is no history (a reload on the web).
  scenarioId: string | null;
  seat: number;
  out: string | null;
  party: readonly string[];
  others: readonly string[];
  // The scenario's campaign card waives the +1 penalty, and with it the limit of 1 trade (142019:A:2).
  free: boolean;
}) {
  const router = useRouter();
  const w = useWords();
  const list = useListGutter("readable", 0);
  const pad = list.rowPad;
  // Beside a rail or sidebar Back is at the page inset too (docs/design-system.md, Tablets).
  const { rail, s, small } = useSizeClass();
  const palette = usePalette();
  const edge = PAGE_INSET * s;
  const { catalog } = useDatabases();
  const { save, loaded, update } = useSave(saveId);
  // The React Compiler memoizes these on their inputs (the pool's rows are the same objects for a catalog's life).
  const { rows, byCode, packs } = poolOf(catalog);
  const names = useSpanishNames();
  const shownName = useShownName();
  const spanish = useSpanishSearch();
  const heroes = inShownOrder(rows, names).filter((row) => row.typeCode === "hero" && !SAGA_SPHERES.has(row.sphereCode ?? ""));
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
  const listRef = useRef<FlashListRef<Shown>>(null);
  const reduceMotion = useReduceMotion();
  const replaced = out ?? traded;
  const tradable = party.filter((code) => !fallen.includes(code));
  // What is drawn and said. The trade's rules compare English titles (hero-bars.ts).
  const nameOf = (code: string): string => shownName(code, byCode.get(code)?.name ?? code);
  const faceOf = (code: string) => byCode.get(code) ?? { code, name: code, sphereCode: null, sphereName: null, imagesrc: null };
  const detailOf = (code: string): string => {
    const row = byCode.get(code);
    return row ? [sphereLabel(row.sphereName, w), packNames.get(row.packCode) ?? ""].filter((word) => word !== "").join(", ") : "";
  };
  const terms = searchTerms(query);
  const words = terms.length > 0 ? spanish?.() : undefined;
  const parties = seat === 0 ? [party, others] : [others, party];
  // The heroes that can be chosen first, then the ones that cannot, each in name order.
  const matched: Shown[] = heroes
    .filter((hero) => !(owned && collectionSet && unowned.has(hero.code)))
    .filter((hero) => terms.length === 0 || matchCard(searchIndexOf(hero, spanishRow(words, hero.code)), terms) != null)
    .map((hero) => ({ hero, bar: replaced ? heroBar(hero, byCode, { out: replaced, parties, seat, fallen }) : null }));
  const shown = [...matched.filter((item) => item.bar == null), ...matched.filter((item) => item.bar != null)];
  const back = () => goBack(router, scenarioId ? { pathname: "/briefing/[saveId]/[scenarioId]", params: { saveId, scenarioId } } : { pathname: "/path/[saveId]", params: { saveId } });
  const openCard = (code: string) => router.push({ pathname: "/card/[code]", params: { code } });

  function choose(code: string): void {
    if (!save || !replaced) return;
    update({ ...save, log: { ...save.log, heroSwaps: withSwap(save.log.heroSwaps, { seat, out: replaced, in: code }) } });
    back();
  }

  // A row that waits on the hero to trade answers a tap with the line that says so, over the list.
  function toTheTop(): void {
    listRef.current?.scrollToOffset({ offset: 0, animated: !reduceMotion });
  }

  function renderRow({ item }: { item: Shown }) {
    const { hero, bar } = item;
    return (
      <View className="px-6 pb-2" style={pad}>
        <HeroRow face={hero} testID={`hero-choice-${hero.code}`} detail={detailOf(hero.code)} reason={bar} waits={replaced ? null : w.heroPickTradeFirst} onWait={toTheTop} spoken={w.a11yChooseHero({ name: nameOf(hero.code), pack: detailOf(hero.code) })} onPress={() => choose(hero.code)} onShow={() => openCard(hero.code)} />
      </View>
    );
  }

  const trade = free ? w.heroWordsTradeFree : w.heroWordsTrade;
  const penalty = free ? w.briefingPenaltyWaived : w.heroWordsPenalty;
  const title = out ? w.heroInPlaceOf({ name: nameOf(out) }) : w.partyTrade;
  // The bar says the title once; only a replacement on a larger window has both, what to do in the bar and whose place it is under it.
  const nav = <NavBar backLabel={w.navBriefing} backTestID="hero-choice-back" title={small || !out ? title : w.partyChooseHero} wrap={small} subtitle={w.seatTitleSeat({ seat: seat + 1 })} onBack={back} />;
  if (loaded && !save) {
    return (
      <Screen scene="calm">
        {nav}
        <BodyText tone="danger" className="mt-4" testID="hero-choice-missing">
          {w.heroMissing}
        </BodyText>
      </Screen>
    );
  }

  const head = (
    <View className="px-6 pb-2" style={pad}>
      {small || !out ? null : <ScreenTitle>{title}</ScreenTitle>}
      <BodyText tone="muted" className="mt-1">
        {`${out ? w.heroWordsFell({ name: nameOf(out) }) : trade} ${penalty}`}
      </BodyText>
      {out ? null : (
        <View testID="hero-trade-out" className="mt-4 gap-2" accessibilityRole="radiogroup" accessibilityLabel={w.heroPickTradeFirst}>
          <Section title={w.heroPickTradeFirst} />
          {small ? (
            // Two to a row, by face and name, so the heroes to choose from start on the first screen.
            <View className="flex-row flex-wrap justify-between gap-y-2">
              {tradable.map((code) => (
                <View key={code} className="flex-row" style={{ width: "48.5%" }}>
                  <RadioTile selected={traded === code} testID={`hero-trade-out-${code}`} label={`${nameOf(code)}, ${detailOf(code)}`} onPress={() => setTraded(code)} className="min-h-touch flex-1 flex-row items-center gap-2 px-2 py-1">
                    <View>
                      <HeroPainting face={faceOf(code)} />
                      {/* On the painting's corner: beside the name it would leave too little room for one word. */}
                      {traded === code ? (
                        <View className="absolute items-center justify-center rounded-full bg-accent" style={{ right: 0, bottom: 0, width: 20 * s, height: 20 * s }}>
                          <Text style={{ color: palette.onAccent, fontSize: textSize(s, 13), lineHeight: 17 * s, fontWeight: "700" }}>✓</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text {...printedName(nameOf(code), byCode.get(code)?.name ?? code)} className="min-w-0 flex-1 font-display text-body text-bone" numberOfLines={2}>
                      {nameOf(code)}
                    </Text>
                  </RadioTile>
                </View>
              ))}
            </View>
          ) : (
            tradable.map((code) => (
              <RadioTile key={code} selected={traded === code} testID={`hero-trade-out-${code}`} label={`${nameOf(code)}, ${detailOf(code)}`} onPress={() => setTraded(code)} className="min-h-14 flex-row items-center gap-3 px-3 py-2">
                <HeroPainting face={faceOf(code)} />
                <View className="min-w-0 flex-1">
                  <Text {...printedName(nameOf(code), byCode.get(code)?.name ?? code)} className="font-display text-heading text-bone">{nameOf(code)}</Text>
                  <Text className="text-label text-muted">{detailOf(code)}</Text>
                </View>
                {traded === code ? <Text className="text-label font-semibold text-accent">{w.selectedMark}</Text> : null}
              </RadioTile>
            ))
          )}
        </View>
      )}
      <View className="mt-4 flex-row flex-wrap items-center gap-2">
        <SearchField value={search} onChangeText={setSearch} placeholder={w.heroSearch} testID="hero-choice-search" accessibilityLabel={w.heroSearch} accessibilityHint={w.a11yHeroSearchHint} minWidth={200} />
        {collectionSet ? <ToggleChip label={w.heroMyCollection} selected={owned} asSwitch testID="hero-choice-owned" onPress={() => setOwned(!owned)} /> : null}
      </View>
      {shown.length === 0 ? (
        <BodyText tone="muted" className="mt-3" testID="hero-choice-none">
          {w.heroNone}
        </BodyText>
      ) : null}
    </View>
  );

  return (
    <Screen scene="calm" inset={false}>
      <View className="px-6" style={rail ? { paddingHorizontal: edge } : undefined}>{nav}</View>
      <View className="min-h-0 flex-1" onLayout={list.onLayout}>
        <FlashList ref={listRef} data={shown} keyExtractor={(item) => item.hero.code} renderItem={renderRow} ListHeaderComponent={head} ListFooterComponent={<View className="pb-safe" />} extraData={replaced} style={{ flex: 1 }} />
      </View>
    </Screen>
  );
}

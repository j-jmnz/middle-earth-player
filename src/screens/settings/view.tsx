// The Settings screens (docs/design-system.md, Settings; user decision, 2026-11-21): a first page of categories, each with what it is set to
// now, a search over every setting and the quick presets; a category opens its own page. In an expanded window the categories stay at the
// left and the open category, or the search's results, fill the right. Every change applies at once and is saved by bindTableSettings; the
// page itself reflows when the scale or the theme changes, which is the feedback.
import { useShownName } from "../../play/cards/spanish/card-names";
import { useCallback, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { BackHandler, ScrollView, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useStore } from "zustand";

import { Column, IconButton, Screen, ScreenScroll, ScreenTitle, SearchField, TwoPane } from "../kit/chrome";
import { goBack } from "../nav/go-back";
import { cardNames } from "../data/card-names";
import { useDatabases } from "../data/databases";
import { EFFECTS } from "../../effects";
import { categoryOf, type CategoryId } from "../../play/chrome/settings-catalog";
import { alwaysCodes, alwaysRows } from "../../play/chrome/settings-words";
import { tableSettings } from "../../ui/table-settings";
import { offerTitle } from "../../ui/update/offer";
import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { useMovedFocus } from "../../ui/use-open-focus";
import { useSizeClass } from "../../ui/use-size-class";
import { SEARCH_WIDTH } from "../../ui/size-class";
import { APP_VERSION } from "../update/offer";
import { useShownOffer } from "../update/shown-offer";
import { CategoryList, changeSettings, QuickSetups, SearchResults } from "./home";
import { type MusicPlace, placeAbove, placeHref, placeTitle } from "./music/place";
import { MusicView } from "./music/view";
import { CategoryPage } from "./page";
import { PhoneSaves } from "./phone-saves";

/**
 * A pushed screen with Back beside its title (docs/design-system.md, Navigation). With no `category` it is the first page, whose Back goes
 * to the hub whose gear opened it, or, when `fromTable` is set (route param `from=table`, the table's All settings), to the table. With a
 * `category` it is that category's page, whose Back goes to the first page. With `music` it is one of the Sound page's lists or a scenario's music, whose Back goes to the place above it. `saves` is the web's and the desktop's Saves page (view.canvaskit.tsx); without it the page is the phone's (phone-saves.native.tsx).
 */
export function SettingsView({ fromTable = false, category, music, saves }: { fromTable?: boolean; category?: CategoryId; music?: MusicPlace; saves?: ReactNode }) {
  const s = useUiScale();
  const w = useWords();
  const { size, rail, short } = useSizeClass();
  const router = useRouter();
  const settings = useStore(tableSettings, (state) => state.settings);
  const { catalog } = useDatabases();
  const codes = useMemo(() => alwaysCodes(settings.alwaysUse, EFFECTS), [settings.alwaysUse]);
  const names = useMemo(() => cardNames(catalog, codes), [catalog, codes]);
  const shownName = useShownName();
  const always = alwaysRows(settings.alwaysUse, EFFECTS, (code) => {
    const name = names.get(code);
    return name === undefined ? undefined : shownName(code, name);
  });
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<CategoryId>(category ?? (music ? "sound" : "look"));
  // Expanded, what is open in the Sound page's place at the right.
  const [list, setList] = useState<MusicPlace | null>(music ?? null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offer = useShownOffer();
  const aboutLine = offer ? offerTitle(offer, w) : w.settingsVersion({ version: APP_VERSION });
  const query = search.trim();
  const expanded = size === "expanded";
  // The pane's list opens and closes in place: focus follows to the pane's title, and the phone's Back goes up a place before it leaves Settings.
  const paneTitle = useRef<ComponentRef<typeof View>>(null);
  const paneHead = useRef<ComponentRef<typeof View>>(null);
  useMovedFocus(paneTitle, list ?? "", paneHead);
  const openList = expanded ? list : null;
  useFocusEffect(
    useCallback(() => {
      if (openList == null) return;
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        setList(placeAbove(openList));
        return true;
      });
      return () => subscription.remove();
    }, [openList]),
  );
  const soundTitle = categoryOf("sound", w).title;
  const backFrom = (place: MusicPlace) => {
    const above = placeAbove(place);
    return w.a11yBackTo({ name: above ? placeTitle(above, w) : soundTitle });
  };
  const back = music && !expanded ? backFrom(music) : category ? w.a11yBackToSettings : fromTable ? w.a11yBackToTable : w.plBack;
  // With nothing below (the web opened on a Settings link), a category's Back opens the first page and the first page's opens Campaigns.
  const above = music ? placeAbove(music) : null;
  const fallback = music && !expanded ? (above ? placeHref(above) : "/settings/sound") : category ? "/settings" : "/";
  // A phone or a medium window pushes the category's page; an expanded window opens it at the right.
  const open = (id: CategoryId) => {
    if (expanded) {
      setPicked(id);
      setList(null);
      setSearch("");
    } else router.push({ pathname: "/settings/[category]", params: { category: id } });
  };
  const openMusic = (id: MusicPlace) => {
    if (expanded) {
      setPicked("sound");
      setList(id);
      setSearch("");
    } else router.push(placeHref(id));
  };
  // Expanded, the title row starts at the list's edge; otherwise it sits in the page's reading column.
  const header = (title: string) => {
    const row = (
      <View className="flex-row items-center gap-3 pb-1 pt-2">
        <IconButton chevron testID="app-settings-back" label={back} onPress={() => goBack(router, fallback)} />
        {/* The title takes the rest of the row: sized to its own words, Android cut the last letter on a second visit ("Gamepla"). */}
        <View className="min-w-0 flex-1">
          <ScreenTitle>{title}</ScreenTitle>
        </View>
      </View>
    );
    return expanded ? row : <Column>{row}</Column>;
  };
  // Beside the rail the presets lead the list's column, above the fold; a short window keeps the categories first.
  const presetsFirst = rail && !short;
  const searchField = (
    <View className="mt-1 flex-row" style={size === "medium" ? { maxWidth: SEARCH_WIDTH * s } : undefined}>
      <SearchField testID="app-settings-search" value={search} onChangeText={setSearch} placeholder={w.settingsSearch} accessibilityLabel={w.settingsSearch} accessibilityHint={w.a11ySettingsSearchHint} />
    </View>
  );
  const page = (id: CategoryId) => <CategoryPage id={id} settings={settings} always={always} onChange={changeSettings} saves={saves ?? <PhoneSaves />} scrollRef={scroll} onOpen={openMusic} />;
  const musicView = (place: MusicPlace, head?: ReactNode) => <MusicView place={place} settings={settings} onChange={changeSettings} onOpen={openMusic} scrollRef={scroll} head={head} />;
  const results = <SearchResults query={query} settings={settings} always={always} onChange={changeSettings} onOpen={open} onOpenMusic={openMusic} />;

  // The open page's title in the title face, a step above its own section headings.
  const paneHeader = (
    <View className="flex-row items-center gap-3 pb-2">
      {list && !query ? <IconButton chevron testID="app-settings-music-back" label={backFrom(list)} onPress={() => setList(placeAbove(list))} /> : null}
      <View ref={paneHead} tabIndex={-1} className="min-w-0 flex-1" style={{ outlineWidth: 0 }}>
        <ScreenTitle size="title" titleRef={paneTitle}>{query ? w.settingsFound : list ? placeTitle(list, w) : categoryOf(picked, w).title}</ScreenTitle>
      </View>
    </View>
  );

  if (expanded) {
    // The presets and the list at the left; the picked category, or the search's results, at the right in a reading column.
    return (
      <Screen scene="calm" scrim testID="app-settings">
        {header(w.settingsTitle)}
        <TwoPane
          kind="list-detail"
          testID="app-settings-columns"
          start={
            <>
              {searchField}
              <ScrollView className="min-h-0 flex-1" contentContainerStyle={{ paddingTop: 12 * s, paddingBottom: 32 * s }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                {presetsFirst ? <QuickSetups settings={settings} onChange={changeSettings} first /> : null}
                <View className={presetsFirst ? "mt-4" : undefined}>
                  <CategoryList settings={settings} aboutLine={aboutLine} picked={query ? null : picked} onOpen={open} />
                </View>
                {presetsFirst ? null : <QuickSetups settings={settings} onChange={changeSettings} />}
              </ScrollView>
            </>
          }
          end={
            list && !query ? (
              musicView(list, paneHeader)
            ) : (
              // The Language page holds two lists side by side, so it takes the wider column.
              <ScreenScroll key={query ? "search" : picked} top={8} bottom={32} testID="app-settings-scroll" scrollRef={scroll} max={picked === "language" && !query ? "wide" : "readable"} align="start">
                {paneHeader}
                {query ? results : page(picked)}
              </ScreenScroll>
            )
          }
        />
      </Screen>
    );
  }

  if (music) {
    return (
      <Screen scene="calm" scrim testID="app-settings">
        {header(placeTitle(music, w))}
        {musicView(music)}
      </Screen>
    );
  }

  if (category) {
    return (
      <Screen scene="calm" scrim testID="app-settings">
        {header(categoryOf(category, w).title)}
        <ScreenScroll top={8} bottom={32} testID="app-settings-scroll" scrollRef={scroll} max="readable">
          {page(category)}
        </ScreenScroll>
      </Screen>
    );
  }

  return (
    <Screen scene="calm" scrim testID="app-settings">
      {header(w.settingsTitle)}
      <ScreenScroll top={4} bottom={32} testID="app-settings-scroll" scrollRef={scroll} max="readable">
        {searchField}
        {query ? (
          results
        ) : (
          <View className="mt-3">
            <CategoryList settings={settings} aboutLine={aboutLine} onOpen={open} />
            <QuickSetups settings={settings} onChange={changeSettings} />
          </View>
        )}
      </ScreenScroll>
    </Screen>
  );
}

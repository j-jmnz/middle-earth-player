// One category's page of Settings (docs/design-system.md, Settings): its note when it has one, then its rows, the same rows the search and
// the table's panel draw. About is its own page (about.tsx); Saves is the page it is handed (`saves`: phone-saves.native.tsx, or web/backup-group.tsx on the web and the desktop). Language is its own page
// too (language/page.tsx): the menu language and the card pictures' language, on every platform.
import type { ComponentRef, ReactNode, RefObject } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";

import { Label } from "../kit/chrome";
import { SettingRows, type MusicPage } from "../../play/chrome/setting-row";
import { ownScenarios } from "./music/listed";
import { categoryOf, rowsFor, type CategoryId } from "../../play/chrome/settings-catalog";
import { SETTINGS_PLATFORM } from "../../play/chrome/settings-platform";
import type { AlwaysRow } from "../../play/chrome/settings-words";
import type { TableSettings } from "../../ui/table-settings";
import { ScrollRevealContext, type RevealNode } from "../../play/chrome/scroll-reveal";
import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { AboutPage } from "./about";
import { UpdatesPage } from "./updates-page";
import { FanMadeStoragePage } from "./fan-made-storage";
import { LanguagePage } from "./language/page";
import { ScrollToEnd } from "./saves-scroll";
import { OnlineSettingsPage } from "../online/block/settings-page";
import { StatisticsPage } from "../stats/settings-page";

export function CategoryPage({
  id,
  settings,
  always,
  onChange,
  saves,
  scrollRef,
  onOpen,
}: {
  id: CategoryId;
  settings: TableSettings;
  always: readonly AlwaysRow[];
  onChange: (change: Partial<TableSettings>) => void;
  saves?: ReactNode;
  scrollRef: RefObject<ComponentRef<typeof ScrollView> | null>;
  // Opens a list of the Sound page (music/view.tsx).
  onOpen: (page: MusicPage) => void;
}) {
  const s = useUiScale();
  const w = useWords();
  const { height: windowHeight } = useWindowDimensions();
  // A row that opens something under itself (the Starting resources notice) asks to be seen: when its foot is below the window, the page scrolls so it stands 40% down.
  const reveal = (node: RevealNode | null): void => {
    const scroll = scrollRef.current;
    const inner = scroll?.getInnerViewRef();
    if (!node || !scroll || !inner) return;
    node.measureInWindow((_x: number, top: number, _width: number, height: number) => {
      if (top + height + 24 * s <= windowHeight) return;
      node.measureLayout(inner, (_left: number, y: number) => scroll.scrollTo({ y: Math.max(0, y - windowHeight * 0.4), animated: true }), () => undefined);
    });
  };
  const category = categoryOf(id, w);
  if (id === "language") return <LanguagePage settings={settings} onChange={onChange} />;
  if (id === "storage") return <FanMadeStoragePage />;
  if (id === "online") return <OnlineSettingsPage rows={<SettingRows rows={rowsFor(category.rows, SETTINGS_PLATFORM)} settings={settings} onChange={onChange} always={always} testPrefix="app-settings" />} />;
  if (id === "community") return <StatisticsPage />;
  if (id === "updates") return <UpdatesPage settings={settings} onChange={onChange} />;
  if (id === "about") return <AboutPage settings={settings} onChange={onChange} scrollRef={scrollRef} />;
  return (
    <ScrollRevealContext.Provider value={reveal}>
      <View testID={`app-settings-page-${id}`} style={{ gap: 4 * s }}>
        {category.note ? (
          <Label testID={`app-settings-page-${id}-note`} className="pb-1">
            {category.note}
          </Label>
        ) : null}
        {id === "saves" ? <ScrollToEnd.Provider value={() => scrollRef.current?.scrollToEnd({ animated: false })}>{saves}</ScrollToEnd.Provider> : <SettingRows rows={rowsFor(category.rows, SETTINGS_PLATFORM)} settings={settings} onChange={onChange} always={always} testPrefix="app-settings" onOpen={onOpen} ownScenarios={ownScenarios(settings.scenarioMusic).length} />}
        {id === "playing" ? (
          <Label testID="app-settings-feats-note" className="pt-1">
            {w.featsNote}
          </Label>
        ) : null}
      </View>
    </ScrollRevealContext.Provider>
  );
}

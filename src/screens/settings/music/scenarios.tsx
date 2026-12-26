// Music by scenario (docs/design-system.md, The music pages; user request, 2026-12-26): the scenarios with a piece of their own first, each with a Reset, then every scenario the app deals under
// its box, folded, in the Scenarios tab's order, with the fan-made boxes last under their publisher and the Fan-made mark. A row says what the scenario plays and opens its Calm and Fight pieces.
import type { ComponentRef, Ref, RefObject } from "react";
import { type Pressable, type ScrollView, View } from "react-native";

import { OpenRow } from "../../../play/chrome/music/open-row";
import { announce } from "../../../ui/announce";
import { ITEM_RADIUS } from "../../../ui/radius";
import { scenarioMusicLine } from "../../../ui/sound/own-music";
import { resetMusic } from "../../../ui/sound/scenario-music";
import { fieldCap } from "../../../ui/size-class";
import { sunkSurface } from "../../../ui/surfaces";
import type { TableSettings } from "../../../ui/table-settings";
import { Text } from "../../../ui/text";
import { useUiScale } from "../../../ui/ui-scale";
import { useSizeClass } from "../../../ui/use-size-class";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { useWords } from "../../../ui/words";
import { searchHub } from "../../campaign/hub-items";
import { scenarioName } from "../../data/campaign-data";
import { publisherName } from "../../data/fan-made";
import { BodyText, FanMadeMark, Label, SearchField, Section, TextButton } from "../../kit/chrome";
import { FoldSection, useFolds } from "../../kit/fold-section";
import { ownScenarios, shownBoxes } from "./listed";
import { type OpenedRow, useOpenedRow } from "./opened-row";

type Props = {
  settings: TableSettings;
  onChange: (change: Partial<TableSettings>) => void;
  // The search, kept by the caller while a scenario is open in the list's place.
  query: string;
  onQuery: (query: string) => void;
  onOpen: (scenarioId: string) => void;
  // The scroll the list stands in, and the row last opened from it, both the caller's (opened-row.ts).
  scrollRef: RefObject<ComponentRef<typeof ScrollView> | null>;
  openedRef: RefObject<OpenedRow | null>;
};

export function ScenarioMusicList({ settings, onChange, query, onQuery, onOpen, scrollRef, openedRef }: Props) {
  const s = useUiScale();
  const w = useWords();
  const folds = useFolds();
  const { size } = useSizeClass();
  const { rowRef, open } = useOpenedRow(scrollRef, openedRef);
  const rowProps = (id: string, testID: string) => ({ testID, title: scenarioName(id), pressRef: rowRef(testID), onPress: () => open(testID, () => onOpen(id)) });
  const found = searchHub(shownBoxes(), [], query, scenarioName);
  return (
    <View testID="app-settings-page-scenario-music" style={{ gap: 8 * s }}>
      <Label>{settings.music ? w.scenarioMusicNote : w.setLineMusicOff}</Label>
      <View className="flex-row" style={fieldCap(size, s)}>
        <SearchField testID="app-settings-scenario-music-search" value={query} onChangeText={onQuery} placeholder={w.scnSearch} accessibilityLabel={w.scnSearchLabel} />
      </View>
      {found.searching ? null : <OwnChoices settings={settings} onChange={onChange} rowProps={rowProps} />}
      {found.boxes.length === 0 ? (
        <BodyText testID="app-settings-scenario-music-no-match" tone="muted">
          {w.onFrPickNone}
        </BodyText>
      ) : null}
      <View>
        {found.boxes.map(({ box, playable }, index) => {
          const id = `music-${box.id}`;
          const folded = !found.searching && folds.folded(id, true);
          const publisher = box.publisher === found.boxes[index - 1]?.box.publisher ? undefined : box.publisher;
          return (
            <View key={box.id}>
              {publisher ? <PublisherHeading publisher={publisher} /> : null}
              <FoldSection id={id} title={box.name} summary={w.unitScenario({ count: playable.length })} folded={folded} onFold={found.searching ? undefined : (next) => folds.setFolded(id, next, true)}>
                {/* A folded box names no scenario, so opening the list reads no scenario file. */}
                {folded ? null : playable.map((entry) => <OpenRow key={entry.id} {...rowProps(entry.id, `app-settings-scenario-music-open-${entry.id}`)} detail={Object.hasOwn(settings.scenarioMusic, entry.id) ? `${w.scenarioMusicOwn} · ${scenarioMusicLine(settings, entry.id, w)}` : scenarioMusicLine(settings, entry.id, w)} />)}
              </FoldSection>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** A fan-made publisher's name with the mark, a step over its boxes' titles, as on the Scenarios tab. */
function PublisherHeading({ publisher }: { publisher: string }) {
  return (
    <View testID={`app-settings-scenario-music-by-${publisher}`} className="mt-2 min-h-touch flex-row items-center gap-3">
      <Text accessibilityRole="header" className="shrink font-display text-title text-bone">
        {publisherName(publisher)}
      </Text>
      <FanMadeMark />
    </View>
  );
}

type RowProps = { testID: string; title: string; onPress: () => void; pressRef: Ref<ComponentRef<typeof Pressable>> };

/** The scenarios with a piece of their own, by name; nothing while there is none. No chevron: beside Reset it would read as Reset's. */
function OwnChoices({ settings, onChange, rowProps }: Pick<Props, "settings" | "onChange"> & { rowProps: (id: string, testID: string) => RowProps }) {
  const s = useUiScale();
  const t = useTableTokens();
  const w = useWords();
  const chosen = ownScenarios(settings.scenarioMusic)
    .map((own) => ({ ...own, name: scenarioName(own.id) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (chosen.length === 0) return null;
  return (
    <View testID="app-settings-scenario-music-own" style={{ gap: 8 * s }}>
      <Section title={w.scenarioMusicYours} />
      {chosen.map(({ id, name, fanMade }) => (
        <View key={id} testID={`app-settings-scenario-music-${id}`} className="flex-row items-center" style={{ gap: 4 * s, paddingLeft: 14 * s, paddingRight: 2 * s, borderRadius: ITEM_RADIUS * s, ...sunkSurface(t) }}>
          <View className="min-w-0 flex-1">
            <OpenRow {...rowProps(id, `app-settings-scenario-music-${id}-open`)} chevron={false} detail={fanMade ? `${w.groupFanMade} · ${scenarioMusicLine(settings, id, w)}` : scenarioMusicLine(settings, id, w)} />
          </View>
          <TextButton
            tone="accent"
            testID={`app-settings-scenario-music-${id}-reset`}
            label={w.musicReset}
            accessibilityLabel={w.a11yResetScenarioMusic({ scenario: name })}
            onPress={() => {
              onChange({ scenarioMusic: resetMusic(settings.scenarioMusic, id) });
              announce(w.a11yScenarioMusicReset({ scenario: name }));
            }}
          />
        </View>
      ))}
    </View>
  );
}

// Music by scenario (docs/design-system.md, The music pages; user request, 2026-12-26): the scenarios with a piece of their own first, each with a Reset, then every scenario the app deals under
// its box, folded, in the Scenarios tab's order, with the fan-made boxes last under their publisher and the Fan-made mark. A row says what the scenario plays and opens its Calm and Fight pieces.
import { View } from "react-native";

import { OpenRow } from "../../../play/chrome/music/open-row";
import { announce } from "../../../ui/announce";
import { ITEM_RADIUS } from "../../../ui/radius";
import { scenarioMusicLine } from "../../../ui/sound/own-music";
import { resetMusic } from "../../../ui/sound/scenario-music";
import { sunkSurface } from "../../../ui/surfaces";
import type { TableSettings } from "../../../ui/table-settings";
import { useUiScale } from "../../../ui/ui-scale";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { useWords } from "../../../ui/words";
import { searchHub } from "../../campaign/hub-items";
import { playableBoxes } from "../../campaign/playable-boxes";
import { scenarioName } from "../../data/campaign-data";
import { fanMadeShown, publisherName } from "../../data/fan-made";
import { BodyText, FanMadeMark, Label, SearchField, Section, TextButton } from "../../kit/chrome";
import { FoldSection, useFolds } from "../../kit/fold-section";

// The app's boxes are fixed, so the list is made once, as it is first opened.
let boxes: ReturnType<typeof playableBoxes> | undefined;
const allBoxes = () => (boxes ??= [...playableBoxes("Official"), ...(fanMadeShown() ? playableBoxes("Fan-made") : [])]);

type Props = {
  settings: TableSettings;
  onChange: (change: Partial<TableSettings>) => void;
  // The search, kept by the caller while a scenario is open in the list's place.
  query: string;
  onQuery: (query: string) => void;
  onOpen: (scenarioId: string) => void;
};

export function ScenarioMusicList({ settings, onChange, query, onQuery, onOpen }: Props) {
  const s = useUiScale();
  const w = useWords();
  const folds = useFolds();
  const found = searchHub(allBoxes(), [], query, scenarioName);
  return (
    <View testID="app-settings-page-scenario-music" style={{ gap: 8 * s }}>
      <Label>{w.scenarioMusicNote}</Label>
      <View className="flex-row">
        <SearchField testID="app-settings-scenario-music-search" value={query} onChangeText={onQuery} placeholder={w.scnSearch} accessibilityLabel={w.scnSearchLabel} />
      </View>
      {found.searching ? null : <OwnChoices settings={settings} onChange={onChange} onOpen={onOpen} />}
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
              {publisher ? <Section testID={`app-settings-scenario-music-by-${publisher}`} className="mt-2" title={publisherName(publisher)} right={<FanMadeMark />} /> : null}
              <FoldSection id={id} title={box.name} summary={w.unitScenario({ count: playable.length })} folded={folded} onFold={found.searching ? undefined : (next) => folds.setFolded(id, next, true)}>
                {/* A folded box names no scenario, so opening the list reads no scenario file. */}
                {folded ? null : playable.map((entry) => <OpenRow key={entry.id} testID={`app-settings-scenario-music-open-${entry.id}`} title={scenarioName(entry.id)} detail={scenarioMusicLine(settings, entry.id, w)} onPress={() => onOpen(entry.id)} />)}
              </FoldSection>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** The scenarios with a piece of their own, by name; nothing while there is none. One this build does not list (a fan-made one from another device's save) is left out. */
function OwnChoices({ settings, onChange, onOpen }: Pick<Props, "settings" | "onChange" | "onOpen">) {
  const s = useUiScale();
  const t = useTableTokens();
  const w = useWords();
  const chosen = allBoxes()
    .flatMap(({ box, playable }) => playable.filter(({ id }) => id in settings.scenarioMusic).map(({ id }) => ({ id, name: scenarioName(id), fanMade: box.publisher != null })))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (chosen.length === 0) return null;
  return (
    <View testID="app-settings-scenario-music-own" style={{ gap: 8 * s }}>
      <Section title={w.scenarioMusicYours} />
      {chosen.map(({ id, name, fanMade }) => (
        <View key={id} testID={`app-settings-scenario-music-${id}`} className="flex-row items-center" style={{ gap: 4 * s, paddingLeft: 14 * s, paddingRight: 2 * s, borderRadius: ITEM_RADIUS * s, ...sunkSurface(t) }}>
          <View className="min-w-0 flex-1">
            <OpenRow testID={`app-settings-scenario-music-${id}-open`} title={name} detail={fanMade ? `${w.groupFanMade} · ${scenarioMusicLine(settings, id, w)}` : scenarioMusicLine(settings, id, w)} onPress={() => onOpen(id)} />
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

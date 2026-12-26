// What the Sound page opens (docs/design-system.md, The music pages): My playlist, Music by scenario, or one scenario's Calm and Fight pieces, each in its own scroll. A phone and a medium window
// push each as a screen. Expanded, one view stays in the right pane, so the scenarios' list has its search and its place again after a scenario.
import { useRef, useState, type ComponentRef, type ReactNode, type RefObject } from "react";
import { type ScrollView, View } from "react-native";

import { SlotBar, SlotPieces } from "../../../play/chrome/music/slot-picker";
import type { MusicSlot } from "../../../ui/sound/scenario-music";
import type { TableSettings } from "../../../ui/table-settings";
import { useUiScale } from "../../../ui/ui-scale";
import { Column, ScreenScroll } from "../../kit/chrome";
import { type MusicPlace, scenarioAt, scenarioPlace } from "./place";
import { PlaylistPage } from "./playlist";
import { ScenarioMusicList } from "./scenarios";

type Props = {
  place: MusicPlace;
  settings: TableSettings;
  onChange: (change: Partial<TableSettings>) => void;
  onOpen: (place: MusicPlace) => void;
  scrollRef: RefObject<ComponentRef<typeof ScrollView> | null>;
  // The pane's title row; a pushed screen has its own over the view.
  head?: ReactNode;
};

export function MusicView({ place, settings, onChange, onOpen, scrollRef, head }: Props) {
  const [query, setQuery] = useState("");
  const listTopRef = useRef(0);
  const scenario = scenarioAt(place);
  const align = head ? "start" : undefined;
  if (scenario != null) return <ScenarioPieces key={place} scenarioId={scenario} settings={settings} onChange={onChange} scrollRef={scrollRef} head={head} align={align} />;
  return (
    <ScreenScroll key={place} top={8} bottom={32} testID="app-settings-scroll" scrollRef={scrollRef} max="readable" align={align} topRef={place === "scenarios" ? listTopRef : undefined}>
      {head}
      {place === "playlist" ? <PlaylistPage settings={settings} onChange={onChange} /> : <ScenarioMusicList settings={settings} onChange={onChange} query={query} onQuery={setQuery} onOpen={(id) => onOpen(scenarioPlace(id))} />}
    </ScreenScroll>
  );
}

/** One scenario's pieces. The title and the Calm and Fight switch stay over the scroll. */
function ScenarioPieces({ scenarioId, settings, onChange, scrollRef, head, align }: Pick<Props, "settings" | "onChange" | "scrollRef" | "head"> & { scenarioId: string; align?: "start" }) {
  const [slot, setSlot] = useState<MusicSlot>("calm");
  const s = useUiScale();
  const prefix = "app-settings-scenario-piece";
  return (
    <View testID="app-settings-page-scenario-pieces" className="min-h-0 flex-1">
      <Column align={align}>
        {/* The title stands where the lists have it. */}
        {head ? <View style={{ paddingTop: 8 * s }}>{head}</View> : null}
        <SlotBar settings={settings} scenarioId={scenarioId} slot={slot} onSlot={setSlot} testPrefix={prefix} />
      </Column>
      <ScreenScroll bottom={32} testID="app-settings-scroll" scrollRef={scrollRef} max="readable" align={align}>
        <SlotPieces settings={settings} scenarioId={scenarioId} slot={slot} onChange={onChange} testPrefix={prefix} />
      </ScreenScroll>
    </View>
  );
}

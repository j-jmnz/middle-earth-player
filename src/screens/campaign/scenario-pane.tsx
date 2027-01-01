// The supporting pane of the Scenarios hub in a large window (docs/design-system.md, Scenarios): the selected scenario's scene, its box
// and number, its quest stages as chips, and Set up, which opens its briefing. With nothing selected it says how to fill it.
import { printedName, useShownName } from "../../play/cards/spanish/card-names";
import { ScrollView, View } from "react-native";

import { useWords } from "../../ui/words";
import { useUiScale } from "../../ui/ui-scale";
import { Text } from "../../ui/text";
import { SceneArt } from "../art/art";
import { cardNames } from "../data/card-names";
import { boxOf, scenarioName, scenarioOf } from "../data/campaign-data";
import { useDatabases } from "../data/databases";
import { BodyText, Chip, Panel, PrimaryButton } from "../kit/chrome";
import { SHADOW_ROOM } from "../kit/chrome-frame";

/** `status` is the line and colour of the scenario's standing, the game `standingGame` picks (hub-runs.ts), null for a scenario never dealt. */
export function ScenarioPane({ scenarioId, width, status, onSetUp }: { scenarioId: string | null; width: number; status: { line: string; tone: string } | null; onSetUp: (scenarioId: string) => void }) {
  const w = useWords();
  const s = useUiScale();
  const { catalog } = useDatabases();
  const stages = (scenarioId ? scenarioOf(scenarioId)?.stages : null) ?? [];
  const english = cardNames(catalog, stages);
  const shown = useShownName();
  const names = new Map([...english].map(([code, name]) => [code, shown(code, name)] as const));
  const box = scenarioId ? boxOf(scenarioId) : null;
  const place = box && scenarioId ? `${box.name} · ${w.scnNumber({ number: box.scenarios.indexOf(scenarioId) + 1 })}` : null;
  return (
    <ScrollView testID="scenario-pane" className="min-h-0 flex-1" showsVerticalScrollIndicator={false} style={{ marginHorizontal: -SHADOW_ROOM * s }} contentContainerStyle={{ paddingHorizontal: SHADOW_ROOM * s, paddingTop: 8 * s, paddingBottom: 32 * s }}>
      <Panel padded={false}>
        {scenarioId ? (
          <>
            <SceneArt scenarioId={scenarioId} width={width} height={width * 0.56} />
            <View style={{ padding: 16 * s, gap: 10 * s }}>
              <Text accessibilityRole="header" testID="scenario-pane-title" className="font-display text-title text-bone">
                {scenarioName(scenarioId)}
              </Text>
              {place ? <Text className="text-label text-muted">{place}</Text> : null}
              {status ? (
                <Text className="text-label" style={{ color: status.tone }}>
                  {status.line}
                </Text>
              ) : null}
              <View testID="scenario-pane-stages" accessible accessibilityLabel={w.briefingStages({ stages: stages.map((code) => names.get(code) ?? code).join(", ") })} className="flex-row flex-wrap" style={{ gap: 6 * s }}>
                {stages.map((code, index) => (
                  <Chip key={`${code}:${index}`} label={`${index + 1} ${names.get(code) ?? code}`} labelProps={printedName(names.get(code) ?? code, english.get(code) ?? code)} />
                ))}
              </View>
              <PrimaryButton label={w.scnSetUp} testID="scenario-setup" accessibilityHint={w.hubOpensBriefing} onPress={() => onSetUp(scenarioId)} />
            </View>
          </>
        ) : (
          <View style={{ padding: 16 * s }}>
            <BodyText testID="scenario-pane-empty" tone="muted">
              {w.scnPaneEmpty}
            </BodyText>
          </View>
        )}
      </Panel>
    </ScrollView>
  );
}

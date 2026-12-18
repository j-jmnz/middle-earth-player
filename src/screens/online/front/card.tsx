// The Play online card at the head of the Scenarios tab (docs/design-system.md, Online play, The front door): the table that waits for the player with Go to the table, All tables with the count, and Open a table,
// Join with a code and Public tables. Shown only where online play is live. A signed-out player sees the same actions: each asks for the sign-in where it needs one, as the briefing and the invite do.
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { scenarioName } from "../../data/campaign-data";
import { Chip, Label, Panel, PrimaryButton, SecondaryButton, TextButton } from "../../kit/chrome";
import { Text } from "../../../ui/text";
import { useUiScale } from "../../../ui/ui-scale";
import { JoinSheet } from "./join-sheet";
import { ScenarioSheet, type PickBox } from "./scenario-sheet";
import { useTables } from "./use-tables";
import { doorOf } from "./waiting";
import { allTablesLabel, allTablesSpoken, decisionLine, goHint } from "./words";
import { useWords } from "../../../ui/words";

/** `boxes` are the scenarios the tab lists (the Official or Fan-made side in force), which the picker groups the same way. */
export function PlayOnlineCard({ boxes }: { boxes: readonly PickBox[] }) {
  const w = useWords();
  const router = useRouter();
  const s = useUiScale();
  const { rows } = useTables();
  const [sheet, setSheet] = useState<"pick" | "join" | null>(null);
  const door = doorOf(rows);
  const doorName = door ? scenarioName(door.scenarioId) : null;
  const first = rows.length === 0;
  const open = (
    <TextButton testID="play-online-open" label={w.onFrOpenTable} tone="bone" accessibilityHint={w.onFrOpenTableHint} onPress={() => setSheet("pick")} />
  );
  return (
    <View style={{ paddingBottom: 6 * s }}>
      <Panel testID="play-online">
        <View className="flex-row items-center justify-between gap-3">
          <Text accessibilityRole="header" className="shrink font-display text-title text-bone">
            {w.onFrFrontTitle}
          </Text>
          <Chip testID="play-online-beta" label={w.onPubPublicBeta} tone="accent" />
        </View>
        {door && doorName ? (
          <View className="mt-3 flex-row items-center gap-3">
            <View testID="play-online-turn" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" className="size-2.5 rounded-full bg-accent" />
            <Text testID="play-online-line" className="flex-1 text-body text-bone">
              {decisionLine(doorName, door.other, w)}
            </Text>
          </View>
        ) : (
          <Label testID="play-online-line" className="mt-3">
            {first ? w.onFrFrontEmpty : w.onFrFrontNoneWaits}
          </Label>
        )}
        <View className="mt-4 flex-row flex-wrap items-center gap-3">
          {door && doorName ? (
            <PrimaryButton testID="play-online-go" label={w.onFrGoToTable} compact accessibilityHint={goHint(doorName, w)} onPress={() => router.push({ pathname: "/online/[code]", params: { code: door.code } })} />
          ) : first ? (
            <PrimaryButton testID="play-online-open" label={w.onFrOpenTable} compact accessibilityHint={w.onFrOpenTableHint} onPress={() => setSheet("pick")} />
          ) : null}
          {first ? null : <SecondaryButton testID="online-tables" label={allTablesLabel(rows.length, w)} accessibilityLabel={allTablesSpoken(rows.length, w)} accessibilityHint={w.onFrAllTablesHint} onPress={() => router.push("/online/tables")} />}
        </View>
        <View className="-mx-3 mt-2 flex-row flex-wrap items-center">
          {first ? null : open}
          <TextButton testID="play-online-join" label={w.onInJoinTitle} tone="bone" accessibilityHint={w.onFrJoinHint} onPress={() => setSheet("join")} />
          <TextButton testID="online-public-tables" label={w.onPubPublicTitle} tone="bone" accessibilityHint={w.onPubPublicHint} onPress={() => router.push("/online/public")} />
        </View>
      </Panel>
      <ScenarioSheet visible={sheet === "pick"} boxes={boxes} onClose={() => setSheet(null)} />
      <JoinSheet visible={sheet === "join"} onClose={() => setSheet(null)} />
    </View>
  );
}

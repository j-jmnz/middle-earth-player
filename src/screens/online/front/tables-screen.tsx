// All tables, `/online/tables` (docs/design-system.md, Online play, The front door): the player's own tables. A pushed screen like Public tables, so the Scenarios tab stays one list. The rows are
// `table-list.ts`'s: the state and the other player, the recap line, the accent dot while the table asks the player, and Remind on Discord at the end of a table that waits for the other player (a tap on it never opens the table).
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { playableBoxes, useScenarioSource } from "../../campaign/playable-boxes";
import { scenarioName } from "../../data/campaign-data";
import { Label, ListRow, NavBar, PrimaryButton, Screen, ScreenScroll, ScreenTitle, TextButton } from "../../kit/chrome";
import { goBack } from "../../nav/go-back";
import { RemindRow } from "../remind/row";
import { rowDetail } from "../table-list";
import { openTableHint } from "../words";
import { JoinSheet } from "./join-sheet";
import { ScenarioSheet } from "./scenario-sheet";
import { useTables } from "./use-tables";
import { useSizeClass } from "../../../ui/use-size-class";
import { useWords } from "../../../ui/words";

// Open a table, Join with a code and Public tables, with the Play online card's words and sheets (card.tsx).
function EmptyActions() {
  const w = useWords();
  const router = useRouter();
  const { source } = useScenarioSource();
  const [sheet, setSheet] = useState<"pick" | "join" | null>(null);
  return (
    <View className="mt-3 flex-row flex-wrap items-center gap-3">
      <PrimaryButton testID="online-tables-open" label={w.onFrOpenTable} compact accessibilityHint={w.onFrOpenTableHint} onPress={() => setSheet("pick")} />
      <View className="flex-row flex-wrap items-center">
        <TextButton testID="online-tables-join" label={w.onInJoinTitle} tone="bone" accessibilityHint={w.onFrJoinHint} onPress={() => setSheet("join")} />
        <TextButton testID="online-tables-public" label={w.onPubPublicTitle} tone="bone" accessibilityHint={w.onPubPublicHint} onPress={() => router.push("/online/public")} />
      </View>
      <ScenarioSheet visible={sheet === "pick"} boxes={playableBoxes(source)} onClose={() => setSheet(null)} />
      <JoinSheet visible={sheet === "join"} onClose={() => setSheet(null)} />
    </View>
  );
}

export function TablesScreen() {
  const w = useWords();
  const router = useRouter();
  const { size, rail } = useSizeClass();
  const { rows, signedIn, failed, io } = useTables();
  return (
    <Screen testID="online-tables-screen">
      <NavBar title={rail ? w.onFrAllTablesTitle : undefined} backLabel={w.onFrAllTablesBack} backTestID="online-list-back" onBack={() => goBack(router, "/scenarios")} />
      <ScreenScroll testID="online-list-scroll" bottom={24}>
        {rail ? null : (
          <View className="mt-2">
            <ScreenTitle>{w.onFrAllTablesTitle}</ScreenTitle>
          </View>
        )}
        <View testID="online-list-rows" className="mt-4">
          {rows.length === 0 ? (
            <Label tone={failed ? "danger" : "muted"} testID="online-tables-empty" className="mb-1">
              {failed ? w.onListFailed : w.onNoTables}
            </Label>
          ) : null}
          {/* Outside a phone the empty page offers what the Play online card offers, so it is no dead end. */}
          {rows.length === 0 && size !== "compact" ? <EmptyActions /> : null}
          {failed && rows.length > 0 ? (
            <Label tone="danger" testID="online-tables-failed" className="mb-1">
              {w.onListFailed}
            </Label>
          ) : null}
          {rows.map((row) =>
            row.waiting && signedIn && row.other !== null ? (
              <RemindRow key={row.code} row={row} name={row.other} io={io} />
            ) : (
              <ListRow
                key={row.code}
                testID={`online-table-${row.code}`}
                label={scenarioName(row.scenarioId)}
                detail={rowDetail(row)}
                accessibilityHint={openTableHint(scenarioName(row.scenarioId), w)}
                leading={row.mine ? <View testID={`online-table-turn-${row.code}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" className="size-2.5 rounded-full bg-accent" /> : undefined}
                onPress={() => router.push({ pathname: "/online/[code]", params: { code: row.code } })}
              />
            ),
          )}
        </View>
      </ScreenScroll>
    </Screen>
  );
}

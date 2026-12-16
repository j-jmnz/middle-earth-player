// All tables, `/online/tables` (docs/design-system.md, Online play, The front door): the player's own tables, the rows the Online tables fold had. A pushed screen like Public tables, so the Scenarios tab stays one list. The rows are
// `table-list.ts`'s: the state and the other player, the recap line, the accent dot while the table asks the player, and Remind on Discord at the end of a table that waits for the other player (a tap on it never opens the table).
import { useRouter } from "expo-router";
import { View } from "react-native";

import { scenarioName } from "../../data/campaign-data";
import { Label, ListRow, NavBar, Screen, ScreenScroll, ScreenTitle } from "../../kit/chrome";
import { goBack } from "../../nav/go-back";
import { RemindRow } from "../remind/row";
import { rowDetail } from "../table-list";
import { LIST_FAILED, NO_TABLES, openTableHint } from "../words";
import { useTables } from "./use-tables";
import { ALL_TABLES_BACK, ALL_TABLES_TITLE } from "./words";

export function TablesScreen() {
  const router = useRouter();
  const { rows, signedIn, failed, io } = useTables();
  return (
    <Screen testID="online-tables-screen">
      <NavBar backLabel={ALL_TABLES_BACK} backTestID="online-tables-back" onBack={() => goBack(router, "/scenarios")} />
      <ScreenScroll testID="online-tables-scroll" bottom={24}>
        <View className="mt-2">
          <ScreenTitle>{ALL_TABLES_TITLE}</ScreenTitle>
        </View>
        <View testID="online-table-rows" className="mt-4">
          {rows.length === 0 ? (
            <Label tone={failed ? "danger" : "muted"} testID="online-tables-empty" className="mb-1">
              {failed ? LIST_FAILED : NO_TABLES}
            </Label>
          ) : null}
          {failed && rows.length > 0 ? (
            <Label tone="danger" testID="online-tables-failed" className="mb-1">
              {LIST_FAILED}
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
                accessibilityHint={openTableHint(scenarioName(row.scenarioId))}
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

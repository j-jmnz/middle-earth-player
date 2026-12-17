// The Remind on Discord button on a row of the Online tables list (docs/design-system.md, Online play): a text button at the end of a table that waits for the other player's decision. It shows the same states as the table's
// dock (remind.ts) and sends only on a tap; the line that says why it cannot send (the reminder went, a limit, no Discord) joins the row's own detail line. A tap on it never opens the table: the row's press is a layer under it (SplitListRow).
import { useRouter } from "expo-router";
import { View } from "react-native";

import { scenarioName } from "../../data/campaign-data";
import type { AccountIo } from "../../account/io";
import { ListRow, TextButton } from "../../kit/chrome";
import { remindView } from "./view";
import { useRemind } from "./state";
import { rowDetail, type TableListRow } from "../table-list";
import { useMinute } from "./use-minute";
import { openTableHint } from "../words";
import { useWords } from "../../../ui/words";

export function RemindRow({ row, name, io }: { row: TableListRow; name: string; io: AccountIo }) {
  const w = useWords();
  const router = useRouter();
  const { state, send } = useRemind(row.code, io, row.at);
  const now = useMinute();
  const view = remindView(state, name, now, w);
  const extra = view.why ?? view.problem;
  return (
    <ListRow
      testID={`online-table-${row.code}`}
      label={scenarioName(row.scenarioId)}
      detail={rowDetail(row, extra)}
      accessibilityHint={openTableHint(scenarioName(row.scenarioId), w)}
      trailing={
        <View testID={`online-remind-row-${row.code}`}>
          <TextButton testID={`online-remind-${row.code}`} label={view.label} tone="accent" small disabled={!view.live} accessibilityHint={view.note ?? undefined} onPress={send} />
        </View>
      }
      onPress={() => router.push({ pathname: "/online/[code]", params: { code: row.code } })}
    />
  );
}

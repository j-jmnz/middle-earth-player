// The player's own tables under the public list's empty state (docs/design-system.md, Online play): the rows the Online tables section shows, read once when the part shows. A tap opens the table.
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";

import { listRooms } from "../../account/api";
import type { TableRow } from "../../account/answers";
import type { AccountIo } from "../../account/io";
import { scenarioName } from "../../data/campaign-data";
import { useDatabases } from "../../data/databases";
import { listOnlineGames } from "../../data/online-games";
import { Label, ListRow } from "../../kit/chrome";
import { tableRows } from "../table-list";
import { openTableHint } from "../words";
import { useWords } from "../../../ui/words";

export function YourTables({ io }: { io: AccountIo }) {
  const w = useWords();
  const router = useRouter();
  const { user } = useDatabases();
  const [rooms, setRooms] = useState<TableRow[]>([]);
  useEffect(() => {
    let current = true;
    void listRooms(io).then((answer) => {
      if (current && answer.ok) setRooms(answer.value);
    });
    return () => {
      current = false;
    };
  }, [io]);
  const rows = useMemo(() => tableRows(rooms, listOnlineGames(user), w), [rooms, user, w]);
  if (rows.length === 0) return <Label tone="muted">{w.onNoTables}</Label>;
  return (
    <View testID="public-your-tables">
      {rows.map((row) => (
        <ListRow key={row.code} testID={`public-your-${row.code}`} label={scenarioName(row.scenarioId)} detail={row.detail} accessibilityHint={openTableHint(scenarioName(row.scenarioId), w)} onPress={() => router.push({ pathname: "/online/[code]", params: { code: row.code } })} />
      ))}
    </View>
  );
}

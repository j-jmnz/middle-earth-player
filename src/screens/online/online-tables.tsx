// The Scenarios tab's Online tables section (docs/brief.md, Screens; docs/design-system.md, Online play): its heading, the player's own tables (the account server's list joined with the games this device holds: the other player's
// name, Your turn or Waiting for) and the Join with a code control. A tap on a table opens it. Shown only where online play is live; the list asks the server when the section shows and the player is signed in.
// The section folds like a box of the tab (`folded`, `onFold`: the tab's saved folds); folded, its header says how many tables there are and, in the danger tone, how many wait for the player.
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";

import { listRooms } from "../account/api";
import type { TableRow } from "../account/answers";
import { useDatabases } from "../data/databases";
import { scenarioName } from "../data/campaign-data";
import { listOnlineGames, type OnlineGameRow } from "../data/online-games";
import { Label, ListRow, PrimaryButton, SearchField } from "../kit/chrome";
import { FoldSection } from "../kit/fold-section";
import { RemindRow } from "./remind/row";
import { rowDetail, tableRows } from "./table-list";
import { useOnlineAccount } from "./use-account";
import { joinWith } from "./invite/join-code";
import { JOIN_BUTTON, JOIN_LABEL, JOIN_PLACEHOLDER, JOIN_TITLE } from "./invite/words";
import { ONLINE_TABLES_TITLE, onlineTablesSummary, LIST_FAILED, NO_TABLES, openTableHint } from "./words";
import { PUBLIC_HINT, PUBLIC_TITLE } from "./public/words";

export function OnlineTables({ folded, onFold }: { folded: boolean; onFold?: (folded: boolean) => void }) {
  const router = useRouter();
  const { user } = useDatabases();
  const { io, state } = useOnlineAccount();
  const signedIn = state.kind === "signed-in";
  const [listed, setListed] = useState<{ rooms: TableRow[]; games: OnlineGameRow[] }>(() => ({ rooms: [], games: listOnlineGames(user) }));
  // What the last ask of the server came to: waiting, answered or failed (the list then shows the tables the device holds).
  const [asked, setAsked] = useState<"waiting" | "answered" | "failed">("waiting");
  // The device's games are read when the section is made and again with each answer of the server; the server's list is asked for when the player is known to be signed in. A failed ask keeps the list as it was.
  useEffect(() => {
    if (!signedIn) return undefined;
    let current = true;
    void listRooms(io).then((answer) => {
      if (!current) return;
      if (answer.ok) setListed({ rooms: answer.value, games: listOnlineGames(user) });
      setAsked(answer.ok ? "answered" : "failed");
    });
    return () => {
      current = false;
    };
  }, [io, signedIn, user]);
  const rows = useMemo(() => tableRows(listed.rooms, listed.games), [listed]);
  const yourTurn = rows.filter((row) => row.mine).length;
  const [text, setText] = useState("");
  const [said, setSaid] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  function join(): void {
    if (asking) return;
    setAsking(true);
    void joinWith(text, signedIn, io).then((outcome) => {
      setAsking(false);
      if (outcome.kind === "say") return setSaid(outcome.line);
      setSaid(null);
      setText("");
      router.push({ pathname: "/online/[code]", params: { code: outcome.code } });
    });
  }
  return (
    <View testID="online-tables">
      <FoldSection id="online-tables" title={ONLINE_TABLES_TITLE} folded={folded} {...(onFold ? { onFold } : {})} summary={onlineTablesSummary(rows.length, yourTurn)} attention={yourTurn > 0}>
        {rows.length === 0 ? (
          <Label tone={signedIn && asked === "failed" ? "danger" : "muted"} testID="online-tables-empty" className="mb-1">
            {signedIn && asked === "failed" ? LIST_FAILED : NO_TABLES}
          </Label>
        ) : null}
        {signedIn && asked === "failed" && rows.length > 0 ? (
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
        <ListRow testID="online-public-tables" label={PUBLIC_TITLE} accessibilityHint={PUBLIC_HINT} onPress={() => router.push("/online/public")} />
        <Label tone="muted" className="mb-2 mt-3">
          {JOIN_TITLE}
        </Label>
        <View className="flex-row items-center gap-3">
          <SearchField
            testID="online-join-field"
            value={text}
            onChangeText={(next) => {
              setText(next);
              setSaid(null);
            }}
            onSubmit={join}
            placeholder={JOIN_PLACEHOLDER}
            accessibilityLabel={JOIN_LABEL}
            search={false}
          />
          <PrimaryButton testID="online-join" label={JOIN_BUTTON} disabled={text.trim() === "" || asking} onPress={join} compact />
        </View>
        {said !== null ? (
          <Label tone="danger" testID="online-join-bad" className="mt-2">
            {said}
          </Label>
        ) : null}
      </FoldSection>
    </View>
  );
}

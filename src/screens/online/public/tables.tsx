// The public tables screen, `/online/public` (docs/design-system.md, Online play; docs/plans/online-multiplayer.md, 10): the state tabs, the filters behind one button (a row of chips for the active ones), the list of
// tables and what it says when it is empty or when the filters empty it. In an expanded window the list and the selected table's detail are two panes. The server's list is asked every few seconds while the screen shows
// (public/use-list.ts); the filters stay on the device. A signed-out player is offered the sign-in, which returns here.
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";

import { ENGINE_VERSION } from "../../../campaign/replay";
import type { PublicTable } from "../../account/answers-lobby";
import { deckFaces, listDecks } from "../../deck/store";
import { useDatabases } from "../../data/databases";
import { boxOf, scenarioName } from "../../data/campaign-data";
import { readRow, writeRow } from "../../data/settings-row";
import { ActionBar, BodyText, Chip, Label, NavBar, PrimaryButton, ScreenScroll, ScreenTitle, SecondaryButton, TwoPane, Screen, Section, TextButton, ToggleChip } from "../../kit/chrome";
import { goBack } from "../../nav/go-back";
import { useSizeClass } from "../../../ui/use-size-class";
import { rowSurface } from "../../../ui/surfaces";
import { Text } from "../../../ui/text";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { FiltersSheet } from "./filters-sheet";
import { chipsOf, clearedFilters, drawnRows, failedWithNoList, inTabOf, needsUpdate, readFilters, type Filters, type StateTab } from "./list";
import { PublicDetail } from "./detail";
import { UpdateNeededSheet } from "../../update/needed-sheet";
import { PublicRow, type RowFacts } from "./row";
import { SignInSheet } from "../sheets";
import { useOnlineAccount } from "../use-account";
import { watchRoom } from "../table";
import { useClaimReturn } from "../use-return";
import { finishInviteReturn } from "../return";
import { TellOpenSwitch } from "../tell/switch";
import { usePublicList } from "./use-list";
import { YourTables } from "./your-tables";
import { filtersButton, inPlayHead, matchLine, noMatchBody, removeFilterHint } from "./words";
import { RingLoader } from "../../kit/ring-loader";
import { useWords, type Words } from "../../../ui/words";

const KEY = "online-lobby-filters";
const tabsOf = (w: Words): readonly { id: StateTab; label: string }[] => [
  { id: "join", label: w.onPubTabJoin },
  { id: "all", label: w.onPubTabAll },
  { id: "play", label: w.onPubTabPlay },
];

const numberOf = (scenarioId: string): number | null => {
  const at = boxOf(scenarioId)?.scenarios.indexOf(scenarioId) ?? -1;
  return at < 0 ? null : at + 1;
};

export function PublicTablesScreen() {
  const w = useWords();
  const router = useRouter();
  const { size } = useSizeClass();
  const wide = size !== "compact";
  const t = useTableTokens();
  const { user, catalog } = useDatabases();
  const { io, state } = useOnlineAccount();
  const signedIn = state.kind === "signed-in";
  const [filters, setFilters] = useState<Filters>(() => readFilters(readRow(user, KEY, (value) => value)));
  const [sheet, setSheet] = useState<"filters" | "sign-in" | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [updating, setUpdating] = useState<PublicTable | null>(null);
  const list = usePublicList(io, signedIn, filters.order);
  const [saidReturn, setSaidReturn] = useState<string | null>(null);
  useClaimReturn(
    (claim) => void finishInviteReturn(io, claim).then((done) => setSaidReturn(done?.failed ? done.text : null)),
    () => router.replace("/online/public"),
  );

  // The deck Fits my deck means: the first of the player's saved decks. Read when the screen is made.
  const deck = useMemo(() => listDecks(user)[0] ?? null, [user]);
  const context = useMemo(() => ({ engine: ENGINE_VERSION, myHeroes: deck?.heroes ?? null }), [deck]);
  const tables = useMemo(() => list.rows.map((row) => row.table), [list.rows]);
  const heroCodes = useMemo(() => [...new Set(tables.flatMap((table) => table.heroes))], [tables]);
  const faces = useMemo(() => deckFaces(catalog, heroCodes), [catalog, heroCodes]);
  const rows = useMemo(() => drawnRows(list.rows, filters, context), [list.rows, filters, context]);
  const inTab = useMemo(() => inTabOf(tables, filters), [tables, filters]);
  const waiting = useMemo(() => tables.filter((table) => table.state === "open").length, [tables]);
  const chips = chipsOf(filters, scenarioName, w);
  const scenarios = useMemo(() => [...new Set(tables.map((table) => table.scenarioId))].map((id) => ({ id, name: scenarioName(id) })), [tables]);
  // The empty state holds its own Open a public table, so the bar does not repeat it.
  const failedEmpty = signedIn && failedWithNoList(list.status, list.rows);
  const emptyList = failedEmpty || (signedIn && list.status !== "signed-out" && list.status !== "loading" && inTab.length === 0 && chips.length === 0);
  const detail = rows.find((row) => row.table.code === selected)?.table ?? rows[0]?.table ?? null;

  const change = (next: Filters): void => {
    setFilters(next);
    writeRow(user, KEY, next);
    list.refresh();
  };
  const factsOf = (table: PublicTable): RowFacts => ({ scenarioTitle: scenarioName(table.scenarioId), scenarioNumber: numberOf(table.scenarioId), faces });
  const join = (code: string, watch = false): void => {
    // A table that plays a newer version than this app opens the update sheet instead (src/screens/update/needed-sheet.tsx).
    const stale = list.rows.find((row) => row.table.code === code)?.table;
    if (!watch && stale && needsUpdate(stale, ENGINE_VERSION)) return setUpdating(stale);
    if (watch) watchRoom(code);
    router.push({ pathname: "/online/[code]", params: { code } });
  };
  const open = (like: boolean): void => {
    const scenarioId = like ? filters.scenario : null;
    if (scenarioId) router.push({ pathname: "/standalone/briefing/[scenarioId]", params: { scenarioId, table: "public" } });
    // Pushed on purpose: Back from the Scenarios list returns to Public tables.
    else router.push("/scenarios");
  };

  const stateTabs = tabsOf(w).map((tab) => (
    <ToggleChip key={tab.id} testID={`public-tab-${tab.id}`} label={tab.label} selected={filters.tab === tab.id} onPress={() => change({ ...filters, tab: tab.id })} />
  ));
  const filterChips = (
    <>
      <ToggleChip testID="public-filters-open" label={filtersButton(chips.length, w)} selected={chips.length > 0} onPress={() => setSheet("filters")} />
      {chips.map((chip) => (
        <Pressable key={chip.id} testID={`public-chip-${chip.id}`} accessibilityRole="button" accessibilityLabel={chip.label} accessibilityHint={removeFilterHint(chip.label, w)} onPress={() => change(chip.cleared)} className="min-h-[44px] flex-row items-center gap-2 rounded-control border border-accent px-3">
          <Text className="text-label text-bone">{chip.label}</Text>
          <Text className="text-label text-muted">×</Text>
        </Pressable>
      ))}
    </>
  );
  const head = (
    <View>
      <View className="mt-2 flex-row items-start justify-between gap-3">
        <View className="flex-1 flex-row flex-wrap items-center gap-3">
          <ScreenTitle>{w.onPubPublicTitle}</ScreenTitle>
          <Chip testID="public-beta" label={w.onPubPublicBeta} tone="accent" />
          {wide && !emptyList ? <SecondaryButton testID="public-open" label={w.onPubOpenPublic} onPress={() => open(false)} /> : null}
        </View>
      </View>
      {/* Outside a phone the filters stand on the state tabs' line. */}
      {wide ? (
        <View className="mt-4 flex-row flex-wrap items-center gap-2">
          {stateTabs}
          {filterChips}
        </View>
      ) : (
        <>
          <View className="mt-4 flex-row flex-wrap gap-2">{stateTabs}</View>
          <View className="mt-3 flex-row flex-wrap items-center gap-2">{filterChips}</View>
        </>
      )}
    </View>
  );

  let body;
  if (!signedIn || list.status === "signed-out") {
    body = (
      <View className="mt-6 gap-3">
        <BodyText tone="muted" testID="public-signed-out">
          {w.onPubSignInForPublic}
        </BodyText>
        {saidReturn ? <BodyText tone="danger">{saidReturn}</BodyText> : null}
        <PrimaryButton testID="public-sign-in" label={w.onSignInButton} onPress={() => setSheet("sign-in")} />
      </View>
    );
  } else if (list.status === "loading") {
    body = (
      <View testID="public-loading" className="mt-8">
        <RingLoader label={w.onPubLoadingOpen} />
      </View>
    );
  } else if (failedWithNoList(list.status, list.rows)) {
    // The servers do not answer: say so, never "no table waits". The list asks again on its own beat (poll.ts), and Try again asks at once.
    body = (
      <View className="mt-4 gap-3" testID="public-failed-body">
        <Label tone="danger" testID="public-failed">
          {w.onPubPublicFailed}
        </Label>
        <PrimaryButton testID="public-retry" label={w.onPubPublicRetry} onPress={list.refresh} />
        <SecondaryButton testID="public-failed-open" label={w.onPubOpenPublic} onPress={() => open(false)} />
      </View>
    );
  } else if (inTab.length === 0 && chips.length === 0) {
    const playing = tables.filter((table) => table.state === "playing");
    body = (
      <View className="mt-4 gap-3" testID="public-empty">
        <View className="gap-2 rounded-container p-4" style={rowSurface(false, t)}>
          <Text className="font-display text-title text-bone">{w.onPubEmptyTitle}</Text>
          <BodyText tone="muted">{w.onPubEmptyBody}</BodyText>
          <TellOpenSwitch testID="public-tell-open" />
          <PrimaryButton testID="public-empty-open" label={w.onPubOpenPublic} onPress={() => open(false)} />
        </View>
        {filters.tab === "join" && playing.length > 0 ? (
          <View testID="public-in-play">
            <Section title={inPlayHead(playing.length, w)} />
            {drawnRows(list.rows, { ...filters, tab: "play" }, context).map((row) => (
              <View key={row.table.code} className="mb-2">
                <PublicRow row={row} facts={factsOf(row.table)} now={list.now} engine={ENGINE_VERSION} selected={false} onSelect={null} onJoin={() => join(row.table.code, row.table.state === "playing")} />
              </View>
            ))}
          </View>
        ) : null}
        <Section title={w.onPubYourTables} />
        <YourTables io={io} />
        <Label tone="muted">{w.onPubEmptyNote}</Label>
      </View>
    );
  } else if (rows.length === 0) {
    body = (
      <View className="mt-4 gap-2" testID="public-no-match">
        <Text className="font-display text-title text-bone">{w.onPubNoMatchTitle}</Text>
        <BodyText tone="muted">{noMatchBody(waiting, w)}</BodyText>
        <SecondaryButton testID="public-clear" label={w.onPubClearAll} onPress={() => change(clearedFilters(filters))} />
        <PrimaryButton testID="public-open-like" label={w.onPubOpenLikeThis} onPress={() => open(true)} />
        <Label tone="muted" className="mt-2">
          {w.onPubFiltersKept}
        </Label>
      </View>
    );
  } else {
    body = (
      <View className="mt-4 gap-2" testID="public-list">
        {chips.length > 0 ? (
          <View className="mb-1 flex-row flex-wrap items-center gap-3">
            <Label tone="muted" testID="public-match-line">
              {matchLine(rows.length, inTab.length, w)}
            </Label>
            {wide ? <TextButton testID="public-clear-all" label={w.onPubClearAll} tone="accent" onPress={() => change(clearedFilters(filters))} /> : null}
          </View>
        ) : null}
        {list.status === "failed" ? (
          <Label tone="danger" testID="public-failed">
            {w.onPubPublicFailed}
          </Label>
        ) : null}
        {rows.map((row) => (
          <PublicRow key={row.table.code} row={row} facts={factsOf(row.table)} now={list.now} engine={ENGINE_VERSION} selected={wide && detail?.code === row.table.code} onSelect={wide ? () => setSelected(row.table.code) : null} onJoin={() => join(row.table.code, row.table.state === "playing")} />
        ))}
      </View>
    );
  }

  const sheets = (
    <>
      {sheet === "filters" ? <FiltersSheet filters={filters} onChange={change} onClear={() => change(clearedFilters(filters))} onClose={() => setSheet(null)} count={rows.length} scenarios={scenarios} deckName={deck?.name ?? null} scenarioName={scenarioName} /> : null}
      {updating ? <UpdateNeededSheet open onClose={() => setUpdating(null)} minimum={{ engine: updating.engine }} code={updating.code} /> : null}
      <SignInSheet visible={sheet === "sign-in"} onClose={() => setSheet(null)} io={io} purpose={{ kind: "lobby" }} onSignedIn={() => setSheet(null)} />
    </>
  );

  if (wide) {
    return (
      <Screen testID="public-tables">
        <NavBar backLabel="Scenarios" backTestID="public-back" onBack={() => goBack(router, "/scenarios")} />
        <TwoPane
          kind="list-detail"
          range={{ min: 440, max: 560 }}
          start={
            <ScreenScroll testID="public-scroll" bottom={32}>
              {head}
              {body}
            </ScreenScroll>
          }
          end={detail ? <PublicDetail table={detail} facts={factsOf(detail)} now={list.now} engine={ENGINE_VERSION} myHeroes={context.myHeroes} onJoin={() => join(detail.code)} onWatch={() => join(detail.code, true)} /> : <View />}
        />
        {sheets}
      </Screen>
    );
  }
  return (
    <Screen testID="public-tables">
      <NavBar backLabel="Scenarios" backTestID="public-back" onBack={() => goBack(router, "/scenarios")} />
      <ScreenScroll testID="public-scroll" bottom={24}>
        {head}
        {body}
      </ScreenScroll>
      {emptyList ? null : (
        <ActionBar>
          <SecondaryButton testID="public-open" label={w.onPubOpenPublic} onPress={() => open(false)} />
        </ActionBar>
      )}
      {sheets}
    </Screen>
  );
}

// The progression setup screen the Progression tile on the Campaigns hub opens (docs/design-system.md, Progression): the three rules, the release order, With the Saga Expansions, the step to start at and Begin.
// The Start at row opens the list of steps to begin at. Begin makes the progression (src/screens/progression/begin.ts) and replaces this screen with the briefing of its first quest, where the deck is chosen.
// A window with room (wide.ts) has two columns, the rules and the choices, and the list of steps takes the second. Outside compact the list of steps on its own screen keeps the reading column.
import { FlashList } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { useMemo, useRef, useState } from "react";
import { View } from "react-native";

import { findProgressionPath, progressionPaths } from "../../../campaign/progression/paths";
import { useFanMadeOn } from "../../progression/computed";
import { tryBegin } from "../../progression/begin";
import { groupName } from "../../progression/names";
import { orderWords } from "../../progression/order-words";
import { startItems, stepKind, type StartItem } from "../../progression/release-rows";
import { kindWord } from "../../progression/step-words";
import { twoColumns } from "../../progression/wide";
import { PAGE_INSET, capWidth } from "../../../ui/size-class";
import { ActionBar, BodyText, Label, ListRow, NavBar, PrimaryButton, Screen, ScreenScroll, Section, Segmented, SettingSwitch, TextButton } from "../../kit/chrome";
import { goBack } from "../../nav/go-back";
import { Text } from "../../../ui/text";
import { useSizeClass } from "../../../ui/use-size-class";
import { useWords } from "../../../ui/words";

function Rule({ number, text }: { number: number; text: string }) {
  return (
    <View className="flex-row items-start gap-3" accessible accessibilityLabel={text}>
      <Text importantForAccessibility="no" className="w-5 font-display text-heading text-accentHigh">
        {String(number)}
      </Text>
      <View className="min-w-0 flex-1">
        <BodyText tone="muted">{text}</BodyText>
      </View>
    </View>
  );
}

export default function ProgressionSetup() {
  const router = useRouter();
  const w = useWords();
  const { size, width, height, s, rail, short } = useSizeClass();
  const paths = progressionPaths();
  // The first path of the data (the original release order) is the one the screen opens on.
  const [order, setOrder] = useState(paths[0]?.id ?? "");
  const [sagas, setSagas] = useState(true);
  const [start, setStart] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [failed, setFailed] = useState(false);
  const fanMade = useFanMadeOn();
  // Set by the first press, so a second tap before the screen is replaced cannot make another progression.
  const begun = useRef(false);
  const path = findProgressionPath(order);
  const back = () => goBack(router, "/");
  const steps = useMemo(() => (path ? startItems(path, sagas, fanMade, groupName) : []), [path, sagas, fanMade]);
  // A step the sagas switch took away is no start any more.
  const startStep = path?.steps.find((step) => step.id === start && (sagas || !step.saga) && (fanMade || step.origin === undefined));

  if (!path) return null;
  const first = path.steps[0] ?? null;
  const chosen = startStep ?? first;
  const columns = twoColumns({ width, height, s });
  // One column keeps the reading width, at the start beside a rail or sidebar (an expanded window too narrow or too low for two).
  const cap = capWidth(size, "readable", s);
  // The column holds its own page inset, so the cap is its words' and they start where the other pages' do.
  const column = cap == null ? undefined : ({ width: "100%", maxWidth: cap + 2 * PAGE_INSET * s, alignSelf: rail ? "flex-start" : "center" } as const);

  const renderStep = (item: StartItem) =>
    item.kind === "group" ? (
      <Section key={item.key} title={w.progGroupTitle({ name: item.title, year: item.year })} className="mt-4" />
    ) : (
      <ListRow
        key={item.key}
        testID={`progression-start-${item.step.id}`}
        label={item.step.name}
        detail={w.progKindLine({ kind: kindWord(stepKind(item.step), w), cards: item.year })}
        selected={chosen?.id === item.step.id}
        chevron={false}
        onPress={() => {
          setStart(item.step.id === first?.id ? null : item.step.id);
          setPicking(false);
        }}
      />
    );

  if (picking && !columns) {
    return (
      <Screen scene="calm" testID="progression-start" inset={false}>
        <View className="px-6" style={column}>
          <NavBar backLabel={w.progTileName} backTestID="progression-start-back" onBack={() => setPicking(false)} title={w.progPickStart} subtitle={w.progPickStartNote} wrap />
        </View>
        <View className="min-h-0 flex-1" style={column}>
          <FlashList
            data={steps}
            keyExtractor={(item) => item.key}
            getItemType={(item) => item.kind}
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 24 }}
            ListFooterComponent={<View className="pb-safe" />}
            renderItem={({ item }) => renderStep(item)}
          />
        </View>
      </Screen>
    );
  }

  function onBegin(): void {
    if (begun.current) return;
    begun.current = true;
    setFailed(false);
    const made = tryBegin({ path: order, sagas, start: startStep?.id ?? null });
    if (!made) {
      // Nothing was saved: the screen stays, and a second tap tries again.
      begun.current = false;
      setFailed(true);
      return;
    }
    // The briefing of the first quest reads `progression` (the progression's id); its seat opens on the deck chooser, since the list holds no deck yet.
    router.replace({ pathname: "/standalone/briefing/[scenarioId]", params: { scenarioId: made.scenarioId, progression: made.progression.id } });
  }

  const rules = (
    <View className="gap-3" testID="progression-rules">
      {[w.progRule1, w.progRule2, w.progRule3].map((text, at) => (
        <Rule key={text} number={at + 1} text={text} />
      ))}
    </View>
  );
  const words = orderWords(path, w);
  const choices = (
    <>
      <Label tone="muted" className="mb-1">
        {w.progReleaseOrder}
      </Label>
      <Segmented
        options={paths.map((one) => one.id)}
        value={order}
        onChange={(next) => {
          // A step both orders have skips other quests in each, so the start is chosen again.
          setOrder(next);
          setStart(null);
        }}
        testIDPrefix="progression-order"
        accessibilityLabel={w.progReleaseOrder}
        words={Object.fromEntries(paths.map((one) => [one.id, orderWords(one, w).name]))}
        stretch
      />
      <Label tone="muted" className="mb-3 mt-2" testID="progression-order-note">
        {words.note}
      </Label>
      <SettingSwitch testID="progression-sagas" label={w.progSagas} detail={words.sagas} value={sagas} onChange={setSagas} roomy />
      <View className="mt-3">
        {chosen ? (
          <ListRow
            testID="progression-played-some"
            label={w.progStartAt({ step: chosen.name })}
            detail={startStep ? w.progStartNote : w.progStartFirstNote}
            accessibilityHint={w.progPickStartNote}
            onPress={() => setPicking(true)}
          />
        ) : null}
      </View>
      <Label tone="muted" className="mt-2" testID="progression-deck-next">
        {w.progDeckNext}
      </Label>
      {failed ? (
        <BodyText tone="danger" className="mt-3" testID="progression-begin-failed">
          {w.progBeginFailed}
        </BodyText>
      ) : null}
    </>
  );
  const beginButton = <PrimaryButton label={w.progBegin} testID="progression-begin" accessibilityLabel={w.progBeginLabel({ name: w.progTileName })} onPress={onBegin} />;

  if (columns) {
    return (
      <Screen scene="calm" testID="progression-setup">
        <NavBar backLabel={w.tabCampaigns} backTestID="progression-setup-back" onBack={back} title={w.progTileName} />
        <ScreenScroll top={14} max="wide">
          <View className="flex-row items-start" style={{ gap: 32 * s }}>
            <View className="min-w-0 flex-1">
              {rules}
              {/* A phone on its side: under the choices Begin would start below the window. */}
              {short && !picking ? (
                <View className="mt-4" testID="progression-bar">
                  {beginButton}
                </View>
              ) : null}
            </View>
            <View className="min-w-0 flex-1" testID={picking ? "progression-start" : "progression-choices"}>
              {picking ? (
                <>
                  <View className="flex-row items-center justify-between gap-3">
                    <View className="min-w-0 flex-1" accessible accessibilityRole="header">
                      <Text className="font-display text-heading text-bone">{w.progPickStart}</Text>
                      <Label tone="muted">{w.progPickStartNote}</Label>
                    </View>
                    <TextButton label={w.doneButton} testID="progression-start-back" tone="muted" onPress={() => setPicking(false)} />
                  </View>
                  {steps.map(renderStep)}
                </>
              ) : (
                <>
                  {choices}
                  {short ? null : (
                    <View className="mt-4" testID="progression-bar">
                      {beginButton}
                    </View>
                  )}
                </>
              )}
            </View>
          </View>
        </ScreenScroll>
      </Screen>
    );
  }

  return (
    <Screen scene="calm" testID="progression-setup">
      <NavBar backLabel={w.tabCampaigns} backTestID="progression-setup-back" onBack={back} title={w.progTileName} />
      <ScreenScroll top={14} max="readable">
        {rules}
        <View className="mt-6">{choices}</View>
      </ScreenScroll>
      <ActionBar testID="progression-bar">{beginButton}</ActionBar>
    </Screen>
  );
}

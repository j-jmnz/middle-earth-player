// The progression setup screen the Progression tile on the Campaigns hub opens (docs/design-system.md, Progression): the three rules, With the Saga Expansions, the first deck and Begin.
// "I played some of these" swaps the form for the list of steps to begin at. Begin makes the progression (src/screens/progression/begin.ts) and replaces this screen with the briefing of its
// first quest, or with the deck editor on a new deck of its list.
import { FlashList } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { useMemo, useRef, useState } from "react";
import { View } from "react-native";

import { progressionPaths } from "../../../campaign/progression/paths";
import { deckFaces, listDecks } from "../../deck/store";
import { startNewDeck } from "../../deck/draft";
import { deckListsStore } from "../../deck/deck-lists-store";
import { newDeckName } from "../../deck/status";
import { heroFace } from "../../art/hero-tile";
import { useDatabases } from "../../data/databases";
import { useFanMadeOn } from "../../progression/computed";
import { firstDecks, tryBegin } from "../../progression/begin";
import { groupName } from "../../progression/names";
import { startItems, stepKind } from "../../progression/release-rows";
import { kindWord } from "../../progression/step-words";
import { ActionBar, BodyText, ListRow, NavBar, PrimaryButton, Screen, ScreenScroll, Section, SettingSwitch, TextButton } from "../../kit/chrome";
import { RadioTile } from "../../kit/radio-tile";
import { goBack } from "../../nav/go-back";
import { Text } from "../../../ui/text";
import { useWords } from "../../../ui/words";

const OWN = "own";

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
  const { catalog, user } = useDatabases();
  const [sagas, setSagas] = useState(true);
  const [deckChoice, setDeckChoice] = useState<string>(() => firstDecks()[0]?.id ?? OWN);
  const [start, setStart] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [failed, setFailed] = useState(false);
  const fanMade = useFanMadeOn();
  // Set by the first press, so a second tap before the screen is replaced cannot make another progression.
  const begun = useRef(false);
  const path = progressionPaths()[0];
  const decks = firstDecks();
  const faces = deckFaces(catalog, decks.flatMap((deck) => deck.heroes));
  const back = () => goBack(router, "/");
  const steps = useMemo(() => (path ? startItems(path, sagas, fanMade, groupName) : []), [path, sagas, fanMade]);
  // A step the sagas switch took away is no start any more.
  const startStep = path?.steps.find((step) => step.id === start && (sagas || !step.saga) && (fanMade || step.origin === undefined));

  if (!path) return null;

  if (picking) {
    const first = path.steps[0]?.id ?? null;
    return (
      <Screen scene="calm" testID="progression-start" inset={false}>
        <View className="px-6">
          <NavBar backLabel={w.progTileName} backTestID="progression-start-back" onBack={() => setPicking(false)} title={w.progPickStart} subtitle={w.progPickStartNote} wrap />
        </View>
        <View className="min-h-0 flex-1">
          <FlashList
            data={steps}
            keyExtractor={(item) => item.key}
            getItemType={(item) => item.kind}
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 24 }}
            ListFooterComponent={<View className="pb-safe" />}
            renderItem={({ item }) =>
              item.kind === "group" ? (
                <Section title={w.progGroupTitle({ name: item.title, year: item.year })} className="mt-4" />
              ) : (
                <ListRow
                  testID={`progression-start-${item.step.id}`}
                  label={item.step.name}
                  detail={w.progKindLine({ kind: kindWord(stepKind(item.step), w), cards: item.year })}
                  selected={(startStep?.id ?? first) === item.step.id}
                  onPress={() => {
                    setStart(item.step.id === first ? null : item.step.id);
                    setPicking(false);
                  }}
                />
              )
            }
          />
        </View>
      </Screen>
    );
  }

  function onBegin(): void {
    if (begun.current) return;
    begun.current = true;
    setFailed(false);
    const deck = decks.find((item) => item.id === deckChoice) ?? null;
    const made = tryBegin(user, { sagas, start: startStep?.id ?? null, deck });
    if (!made) {
      // Nothing was saved: the screen stays, and a second tap tries again.
      begun.current = false;
      setFailed(true);
      return;
    }
    if (made.deckId === null) {
      // Build my own: the editor opens on a new deck of the progression's list, which the new deck is saved into.
      deckListsStore.getState().setOpen(made.progression.deckList);
      startNewDeck({ name: newDeckName(listDecks(user).map((item) => item.name), w) });
      router.replace({ pathname: "/deck/[id]", params: { id: "new", progression: made.progression.id, quest: made.scenarioId } });
      return;
    }
    // The briefing of the first quest reads `progression` (the progression's id) and `deck` (the deck to choose).
    router.replace({ pathname: "/standalone/briefing/[scenarioId]", params: { scenarioId: made.scenarioId, progression: made.progression.id, deck: made.deckId } });
  }

  const rules = [w.progRule1, w.progRule2, w.progRule3];
  return (
    <Screen scene="calm" testID="progression-setup">
      <NavBar backLabel={w.tabCampaigns} backTestID="progression-setup-back" onBack={back} title={w.progTileName} />
      <ScreenScroll top={14} max="readable">
        <View className="gap-3" testID="progression-rules">
          {rules.map((text, at) => (
            <Rule key={text} number={at + 1} text={text} />
          ))}
        </View>
        <View className="mt-4">
          <SettingSwitch testID="progression-sagas" label={w.progSagas} detail={w.progSagasDetail} value={sagas} onChange={setSagas} roomy />
        </View>
        <Section title={w.progFirstDeck} className="mt-4" />
        <View className="gap-2" accessibilityRole="radiogroup" accessibilityLabel={w.progFirstDeckGroup}>
          {decks.map((deck) => {
            const selected = deckChoice === deck.id;
            const heroes = deck.heroes.map((code) => heroFace(faces, code).name).join(", ");
            return (
              <RadioTile key={deck.id} selected={selected} testID={`progression-deck-${deck.id}`} label={`${deck.name}, ${heroes}`} onPress={() => setDeckChoice(deck.id)} className="min-h-touch justify-center rounded-item px-4 py-2">
                <Text className={selected ? "text-body font-semibold text-bone" : "text-body text-muted"}>{deck.name.replace(/ Deck$/, "")}</Text>
                <Text className="text-label text-muted">{heroes}</Text>
              </RadioTile>
            );
          })}
          <RadioTile selected={deckChoice === OWN} testID="progression-deck-own" label={`${w.progBuildOwn}, ${w.progBuildOwnDetail}`} onPress={() => setDeckChoice(OWN)} className="min-h-touch justify-center rounded-item px-4 py-2">
            <Text className={deckChoice === OWN ? "text-body font-semibold text-bone" : "text-body text-muted"}>{w.progBuildOwn}</Text>
            <Text className="text-label text-muted">{w.progBuildOwnDetail}</Text>
          </RadioTile>
        </View>
        {failed ? (
          <BodyText tone="danger" className="mt-4" testID="progression-begin-failed">
            {w.progBeginFailed}
          </BodyText>
        ) : null}
        {startStep ? (
          <View className="mt-4" testID="progression-start-line">
            <BodyText tone="muted">{w.progStartAt({ step: startStep.name })}</BodyText>
            <Text className="text-label text-faint">{w.progStartNote}</Text>
          </View>
        ) : null}
      </ScreenScroll>
      <ActionBar testID="progression-bar">
        <View className="gap-1">
          <PrimaryButton label={w.progBegin} testID="progression-begin" accessibilityLabel={w.progBeginLabel({ name: w.progTileName })} onPress={onBegin} />
          <TextButton label={startStep ? w.progChangeStart : w.progPlayedSome} testID="progression-played-some" onPress={() => setPicking(true)} />
        </View>
      </ActionBar>
    </Screen>
  );
}

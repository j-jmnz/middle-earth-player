// The Release order screen (docs/design-system.md, Progression): a progression's steps in the order of their release, a group for each cycle or box, the current step open and scrolled to.
// A quest counts for the progression when it is started from here: Play opens the scenario's briefing with the progression's id (`progression`), which the briefing reads to deal from the progression.
import { FlashList } from "@shopify/flash-list";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { View } from "react-native";

import { findProgressionPath } from "../../../campaign/progression/paths";
import { campaignOf } from "../../data/campaign-data";
import { useDatabases } from "../../data/databases";
import { progressionStore, useProgressions } from "../../data/progression-store";
import { deckListsStore } from "../../deck/deck-lists-store";
import { RunMenu, RunMoreButton, useRunMenu } from "../../campaign/run-menu";
import { useFanMadeOn } from "../../progression/computed";
import { groupName, newCardCount, scenarioName } from "../../progression/names";
import { playParams } from "../../progression/play-link";
import { progressionProgress } from "../../progression/progress";
import { releaseItems, type StepRow } from "../../progression/release-rows";
import { RenameSheet } from "../../progression/release-sheets";
import { StepCard, type StepActions } from "../../progression/step-card";
import { useWonRuns } from "../../progression/use-wins";
import { poolOf } from "../../pool/cache";
import { AskInPlace } from "../../kit/ask-in-place";
import { BodyText, Label, NavBar, PrimaryButton, Screen, Section } from "../../kit/chrome";
import { goBack } from "../../nav/go-back";
import { routeCode } from "../../nav/route-code";
import { capWidth } from "../../../ui/size-class";
import { useSizeClass } from "../../../ui/use-size-class";
import { useWords } from "../../../ui/words";

export default function ReleaseOrder() {
  const router = useRouter();
  const w = useWords();
  const { size, s } = useSizeClass();
  const { catalog, user } = useDatabases();
  const id = routeCode(useLocalSearchParams<{ progressionId: string }>().progressionId);
  const progression = useProgressions().find((item) => item.id === id);
  // A path this build does not hold (a progression saved by a newer one) reads as a progression that is not on this device.
  const path = progression ? findProgressionPath(progression.path) : undefined;
  const wins = useWonRuns(user, path !== undefined);
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const menu = useRunMenu();
  const closeMenu = menu.close;
  const rows = poolOf(catalog).rows;
  const fanMade = useFanMadeOn();
  const cap = capWidth(size, "readable", s);

  useFocusEffect(useCallback(() => closeMenu, [closeMenu]));

  const progress = useMemo(() => (progression && path ? progressionProgress(progression, path, wins, fanMade) : null), [progression, path, wins, fanMade]);
  const listed = useMemo(
    () => (progression && path && progress ? releaseItems({ progression, path, progress, wins, scenarioName, groupName, newCards: (packs) => newCardCount(rows, packs) }) : null),
    [progression, path, progress, wins, rows],
  );
  const back = () => goBack(router, "/");

  if (!progression || !path || !progress || !listed) {
    return (
      <Screen scene="calm" testID="progression-release">
        <NavBar backLabel={w.tabCampaigns} backTestID="progression-release-back" onBack={back} title={w.progReleaseOrder} />
        <BodyText tone="muted" className="mt-6" testID="progression-release-missing">
          {w.progMissing}
        </BodyText>
        <View className="mt-6">
          <PrimaryButton label={w.progToCampaigns} testID="progression-release-campaigns" onPress={back} />
        </View>
      </Screen>
    );
  }

  const pid = progression.id;
  const actions: StepActions = {
    onPlay: (scenarioId) => router.push({ pathname: "/standalone/briefing/[scenarioId]", params: playParams(user, progression, scenarioId) }),
    onNewCards: (row: StepRow) => router.push({ pathname: "/pool", params: { pack: row.step.packs[0] ?? "" } }),
    onSkip: (row: StepRow, skip: boolean) => progressionStore.getState().skip(path, pid, row.step.id, skip),
    placeName: (place) => (place.kind === "campaign" ? (campaignOf(place.campaignId)?.name ?? place.campaignId) : w.tabScenarios),
  };
  const { items, currentAt } = listed;
  // The list opens on the current step, with its group's heading above it.
  const first = currentAt <= 0 ? 0 : items[currentAt - 1]?.kind === "group" ? currentAt - 1 : currentAt;
  const openMenu = menu.open;

  function rename(name: string): void {
    progressionStore.getState().rename(pid, name);
    deckListsStore.getState().rename(progression?.deckList ?? "", name);
  }
  function remove(): void {
    const list = progression?.deckList ?? "";
    progressionStore.getState().remove(pid);
    // The list goes and its decks stay, in no list.
    deckListsStore.getState().remove(list);
    setDeleting(false);
    goBack(router, "/");
  }

  return (
    <Screen scene="calm" testID="progression-release" inset={false}>
      <View className="min-h-0 flex-1" style={cap == null ? undefined : { width: "100%", maxWidth: cap, alignSelf: "center" }}>
        <View className="px-6">
          <NavBar
            backLabel={w.tabCampaigns}
            backTestID="progression-release-back"
            onBack={back}
            title={w.progReleaseOrder}
            subtitle={progression.name}
            right={
              <RunMoreButton
                testID="progression-release-more"
                label={w.progMoreLabel({ name: progression.name })}
                expanded={openMenu != null}
                onOpen={(anchor) =>
                  menu.show({
                    id: pid,
                    anchor,
                    items: [
                      { testID: "progression-release-rename", label: w.progMenuRename, accessibilityLabel: `${w.progMenuRename}, ${progression.name}`, onPress: () => setRenaming(true) },
                      { testID: "progression-release-delete", label: w.progMenuDelete, accessibilityLabel: `${w.progMenuDelete}, ${progression.name}`, onPress: () => setDeleting(true) },
                    ],
                  })
                }
              />
            }
          />
          {/* The rule that makes a quest count stays in view: it is the line a player misses when it scrolls away. */}
          <Label tone="muted" className="pb-2 pt-1" testID="progression-release-line">
            {w.progRoLine}
          </Label>
          {deleting ? (
            <AskInPlace
              testID="progression-delete"
              className="pb-2"
              sentence={w.progDeleteAsk({ name: progression.name })}
              confirm={{ label: w.progDeleteConfirm, testID: "progression-delete-confirm", accessibilityLabel: w.progDeleteConfirmLabel({ name: progression.name }), onPress: remove }}
              keep={{ testID: "progression-delete-keep", accessibilityLabel: w.a11yKeepNamed({ name: progression.name }), onPress: () => setDeleting(false) }}
            />
          ) : null}
        </View>
        <View className="min-h-0 flex-1" accessibilityRole="list" accessibilityLabel={w.progStepsLabel}>
          <FlashList
            data={items}
            keyExtractor={(item) => item.key}
            getItemType={(item) => (item.kind === "group" ? "group" : item.row.current ? "current" : item.row.quests === null ? "bare" : "step")}
            initialScrollIndex={first}
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 8, paddingBottom: 32 }}
            ListFooterComponent={progress.current === null ? <BodyText tone="muted" className="mt-4">{w.progDone}</BodyText> : <View className="pb-safe" />}
            ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
            renderItem={({ item }) => (item.kind === "group" ? <Section title={w.progGroupTitle({ name: item.title, year: item.year })} className="mt-3" /> : <StepCard row={item.row} actions={actions} />)}
          />
        </View>
      </View>
      <RunMenu menu={menu} idPrefix="progression-release" />
      <RenameSheet open={renaming} name={progression.name} onName={rename} onClose={() => setRenaming(false)} />
    </Screen>
  );
}

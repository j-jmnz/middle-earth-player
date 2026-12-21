// The Release order screen (docs/design-system.md, Progression): a progression's steps in the order of their release, a group for each cycle or box, the current step open and scrolled to.
// A quest counts for the progression when it is started from here: Play opens the scenario's briefing with the progression's id (`progression`), which the briefing reads to deal from the progression.
import { FlashList } from "@shopify/flash-list";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { View } from "react-native";

import { type JudgedRun } from "../../../campaign/progression/judge";
import { progressionPath } from "../../../campaign/progression/paths";
import { campaignOf } from "../../data/campaign-data";
import { useDatabases } from "../../data/databases";
import { keepSame } from "../../data/keep-same";
import { listWonRuns } from "../../data/progression-data";
import { progressionStore, useProgressions } from "../../data/progression-store";
import { deckListsStore } from "../../deck/deck-lists-store";
import { RunMenu, RunMoreButton, useRunMenu } from "../../campaign/run-menu";
import { fanMadeOn } from "../../progression/computed";
import { groupName, newCardCount, scenarioName } from "../../progression/names";
import { progressionProgress } from "../../progression/progress";
import { releaseItems, type StepRow } from "../../progression/release-rows";
import { DeleteSheet, RenameSheet } from "../../progression/release-sheets";
import { StepCard, type StepActions } from "../../progression/step-card";
import { poolOf } from "../../pool/cache";
import { BodyText, Label, NavBar, Screen, Section } from "../../kit/chrome";
import { goBack } from "../../nav/go-back";
import { routeCode } from "../../nav/route-code";
import { useWords } from "../../../ui/words";

export default function ReleaseOrder() {
  const router = useRouter();
  const w = useWords();
  const { catalog, user } = useDatabases();
  const id = routeCode(useLocalSearchParams<{ progressionId: string }>().progressionId);
  const progression = useProgressions().find((item) => item.id === id);
  const [wins, setWins] = useState<JudgedRun[]>(() => listWonRuns(user));
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const menu = useRunMenu();
  const closeMenu = menu.close;
  const rows = poolOf(catalog).rows;

  // A game won since this screen was left reads on its return.
  useFocusEffect(
    useCallback(() => {
      setWins((held) => keepSame(held, listWonRuns(user)));
      return closeMenu;
    }, [user, closeMenu]),
  );

  const path = progression ? progressionPath(progression.path) : null;
  const fanMade = fanMadeOn();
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
        <BodyText tone="muted" className="mt-6">
          {w.progMissing}
        </BodyText>
      </Screen>
    );
  }

  const pid = progression.id;
  const actions: StepActions = {
    onPlay: (scenarioId) => router.push({ pathname: "/standalone/briefing/[scenarioId]", params: { scenarioId, progression: pid } }),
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
      </View>
      <View className="min-h-0 flex-1" accessibilityRole="list" accessibilityLabel={w.progStepsLabel}>
        <FlashList
          data={items}
          keyExtractor={(item) => item.key}
          getItemType={(item) => (item.kind === "group" ? "group" : item.row.current ? "current" : item.row.quests === null ? "bare" : "step")}
          initialScrollIndex={first}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 32 }}
          ListHeaderComponent={
            <View className="pb-2 pt-1">
              <Label tone="muted" testID="progression-release-line">
                {w.progRoLine}
              </Label>
            </View>
          }
          ListFooterComponent={progress.current === null ? <BodyText tone="muted" className="mt-4">{w.progDone}</BodyText> : <View className="pb-safe" />}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          renderItem={({ item }) => (item.kind === "group" ? <Section title={w.progGroupTitle({ name: item.title, year: item.year })} className="mt-3" /> : <StepCard row={item.row} actions={actions} />)}
        />
      </View>
      <RunMenu menu={menu} idPrefix="progression-release" />
      <RenameSheet open={renaming} name={progression.name} onName={rename} onClose={() => setRenaming(false)} />
      <DeleteSheet open={deleting} name={progression.name} onDelete={remove} onClose={() => setDeleting(false)} />
    </Screen>
  );
}

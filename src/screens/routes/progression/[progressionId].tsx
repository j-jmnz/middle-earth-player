// The Release order screen (docs/design-system.md, Progression): a progression's steps in the order of their release, a group for each cycle or box, the current step open and scrolled to.
// A quest counts for the progression when it is started from here: Play opens the scenario's briefing with the progression's id (`progression`), which the briefing reads to deal from the progression.
import { FlashList } from "@shopify/flash-list";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";

import { CORE_CAMPAIGN } from "../../../campaign/progression/bonus";
import { findProgressionPath } from "../../../campaign/progression/paths";
import { choicesOf, reachOf } from "../../../campaign/progression/pool";
import { isArchived } from "../../../campaign/progression/row";
import { campaignOf } from "../../data/campaign-data";
import { useDatabases } from "../../data/databases";
import { progressionStore, useProgressions } from "../../data/progression-store";
import { deckListsStore } from "../../deck/deck-lists-store";
import { RunMenu, RunMoreButton, useRunMenu } from "../../campaign/run-menu";
import { useFanMadeOn } from "../../progression/computed";
import { cardsOfPacks, groupName } from "../../progression/names";
import { playParams } from "../../progression/play-link";
import { deleteProgression, putAwayProgression } from "../../progression/put-away";
import { progressionProgress } from "../../progression/progress";
import { releaseItems, type ReleaseItem, type StepRow } from "../../progression/release-rows";
import { RenameSheet } from "../../progression/release-sheets";
import { ProgressionDecksBlock } from "../../progression/decks-block";
import { StepCard, type StepActions } from "../../progression/step-card";
import { questName } from "../../progression/step-words";
import { twoColumns } from "../../progression/wide";
import { useWonRuns } from "../../progression/use-wins";
import { poolOf } from "../../pool/cache";
import { packsParam } from "../../pool/filter";
import { AskInPlace } from "../../kit/ask-in-place";
import { BodyText, Label, NavBar, PrimaryButton, Screen, Section } from "../../kit/chrome";
import { useToast } from "../../kit/toast";
import { ToastView } from "../../kit/toast-view";
import { goBack } from "../../nav/go-back";
import { routeCode } from "../../nav/route-code";
import { useBottomInset } from "../../nav/use-bottom-inset";
import { PAGE_INSET, capWidth } from "../../../ui/size-class";
import { useSizeClass } from "../../../ui/use-size-class";
import { useWords } from "../../../ui/words";

// The Decks block as a row of the one-column list.
const DECKS_ITEM = { kind: "decks", key: "decks" } as const;
type ListItem = ReleaseItem | typeof DECKS_ITEM;

export default function ReleaseOrder() {
  const router = useRouter();
  const w = useWords();
  const { size, s, width, height, short, rail } = useSizeClass();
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
  const toast = useToast();
  const bottom = useBottomInset();
  const pool = poolOf(catalog);
  const fanMade = useFanMadeOn();
  // A window with room (wide.ts) has two panes: the current step and the decks stay in view, the steps scroll beside them.
  const panes = twoColumns({ width, height, s });
  const cap = capWidth(size, panes ? "wide" : "readable", s);

  useFocusEffect(useCallback(() => closeMenu, [closeMenu]));

  const progress = useMemo(() => (progression && path ? progressionProgress(progression, path, wins, fanMade) : null), [progression, path, wins, fanMade]);
  const listed = useMemo(
    () => (progression && path && progress ? releaseItems({ progression, path, progress, wins, scenarioName: (scenarioId, nightmare) => questName(scenarioId, nightmare, w), groupName, fanMade, newCards: (packs) => cardsOfPacks(pool, packs).length, campaignQuests: campaignOf(CORE_CAMPAIGN)?.scenarios ?? [] }) : null),
    [progression, path, progress, wins, fanMade, pool, w],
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
    onPlay: (scenarioId, nightmare, again) => router.push({ pathname: "/standalone/briefing/[scenarioId]", params: playParams(user, progression, scenarioId, { nightmare, again }) }),
    // The campaign's own page, whatever state the campaign is in.
    onBonus: () => router.push({ pathname: "/campaign/[campaignId]", params: { campaignId: CORE_CAMPAIGN } }),
    bonusName: campaignOf(CORE_CAMPAIGN)?.name ?? CORE_CAMPAIGN,
    onNewCards: (row: StepRow) => router.push({ pathname: "/pool", params: { pack: packsParam(row.newPacks) } }),
    onSkip: (row: StepRow, skip: boolean) => progressionStore.getState().skip(path, pid, row.step.id, skip),
    placeName: (place) => (place.kind === "campaign" ? (campaignOf(place.campaignId)?.name ?? place.campaignId) : w.tabScenarios),
  };
  const { items: steps, currentAt } = listed;
  const current = currentAt >= 0 ? steps[currentAt] : undefined;
  const through = reachOf(path, progress.poolStep, choicesOf(progression, fanMade));
  const decksBlock = <ProgressionDecksBlock progression={progression} path={path} poolStep={progress.poolStep} through={through} />;
  // One column: the decks follow the current step in the list (they lead it once every step is won). Two panes: the list holds every other step.
  // In two panes the current step leaves the list, and so does its group's heading when no other step is under it.
  const alone = currentAt > 0 && steps[currentAt - 1]?.kind === "group" && steps[currentAt + 1]?.kind !== "step";
  const items: ListItem[] = panes ? steps.filter((_, at) => at !== currentAt && !(alone && at === currentAt - 1)) : currentAt >= 0 ? [...steps.slice(0, currentAt + 1), DECKS_ITEM, ...steps.slice(currentAt + 1)] : [DECKS_ITEM, ...steps];
  // The list opens on the current step, with its group's heading above it; in two panes, on the step after it.
  const first = currentAt <= 0 ? 0 : Math.min(steps[currentAt - 1]?.kind === "group" ? currentAt - 1 : currentAt, items.length - 1);
  const openMenu = menu.open;

  function rename(name: string): void {
    progressionStore.getState().rename(pid, name);
    deckListsStore.getState().rename(progression?.deckList ?? "", name);
  }
  function remove(): void {
    if (progression) deleteProgression(progression);
    setDeleting(false);
    goBack(router, "/");
  }
  const archived = isArchived(progression);
  const putAwayLabel = archived ? w.histRestore : w.histArchive;

  return (
    <Screen scene="calm" testID="progression-release" inset={false}>
      <View className="min-h-0 flex-1" style={cap == null ? undefined : { width: "100%", maxWidth: cap + 2 * PAGE_INSET * s, alignSelf: rail ? "flex-start" : "center" }}>
        <View className="px-6">
          <NavBar
            backLabel={w.tabCampaigns}
            backTestID="progression-release-back"
            onBack={back}
            title={w.progReleaseOrder}
            subtitle={progression.cards === "cycle" ? `${progression.name} · ${w.progCycle}` : progression.name}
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
                      { testID: archived ? "progression-release-restore" : "progression-release-archive", label: putAwayLabel, accessibilityLabel: `${putAwayLabel}, ${progression.name}`, ...(archived ? {} : { accessibilityHint: w.runArchiveHint }), onPress: () => putAwayProgression(progression, w) },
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
        <View className="min-h-0 flex-1 flex-row" style={{ gap: 24 * s }}>
          {panes ? (
            <ScrollView testID="progression-side" className="min-h-0 flex-1" contentContainerStyle={{ paddingLeft: 24, paddingRight: 2, paddingTop: 8, paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
              {current?.kind === "step" ? <StepCard row={current.row} actions={actions} compact={short} /> : null}
              {decksBlock}
              <View className="pb-safe" />
            </ScrollView>
          ) : null}
          <View className="min-h-0 flex-1" accessibilityRole="list" accessibilityLabel={w.progStepsLabel}>
            <FlashList
              data={items}
              keyExtractor={(item) => item.key}
              getItemType={(item) => (item.kind !== "step" ? item.kind : item.row.current ? "current" : item.row.quests === null ? "bare" : "step")}
              initialScrollIndex={first}
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingLeft: panes ? 0 : 24, paddingRight: 24, paddingTop: 8, paddingBottom: 32 }}
              ListFooterComponent={progress.current === null ? <BodyText tone="muted" className="mt-4">{w.progDone}</BodyText> : <View className="pb-safe" />}
              ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
              renderItem={({ item }) => (item.kind === "group" ? <Section title={w.progGroupTitle({ name: item.title, year: item.year })} className="mt-3" /> : item.kind === "decks" ? decksBlock : <StepCard row={item.row} actions={actions} />)}
            />
          </View>
        </View>
        {/* Archive and Restore stay here with their Undo: the screen Back leads to (a briefing) may draw no toast. The inset is the toast's own, so with none the list runs to the foot. */}
        <View className="px-6" style={{ paddingBottom: toast ? bottom : 0 }}>
          <ToastView />
        </View>
      </View>
      <RunMenu menu={menu} idPrefix="progression-release" />
      <RenameSheet open={renaming} name={progression.name} onName={rename} onClose={() => setRenaming(false)} />
    </Screen>
  );
}

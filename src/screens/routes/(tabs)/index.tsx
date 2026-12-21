import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useRef, useState, type ComponentRef } from "react";
import { ScrollView, View } from "react-native";

import { PillButton, PublisherPanel, SourceControl } from "../../kit/chrome";
import { FeatsCapsule } from "../../feats/capsule";
import { FoldSection, useFolds } from "../../kit/fold-section";
import { heroFace } from "../../art/hero-tile";
import { deckFaces } from "../../deck/store";
import { campaignListQueries, lockedCampaignTiles, scenarioWords, startableRows } from "../../campaign/list";
import { campaignOf, hasFanMadeCampaign, publisherOfCampaign } from "../../data/campaign-data";
import { fanMadeShown } from "../../data/fan-made";
import { campaignsSource } from "../../data/source-view";
import { archiveSave, listSaves, restoreSave, type ListedSave } from "../../data/campaign-store";
import { keepSame } from "../../data/keep-same";
import { useDatabases } from "../../data/databases";
import { usePalette } from "../../kit/palette-hook";
import { describe, nextSummary, partyCodes, partySeats, saveLine, type SaveLine } from "../../history/save-line";
import { NextStop } from "../../campaign/save-panels";
import { CatalogGrid, CatalogTile, LockedTiles, OtherRuns, RunHero, RunRow } from "../../campaign/hub-parts";
import { HubPage } from "../../campaign/hub-page";
import { RunMenu, runMenuItems, useRunMenu } from "../../campaign/run-menu";
import { actWithUndo } from "../../history/put-away";
import { splitRuns } from "../../campaign/hub-runs";
import { progressionPaths } from "../../../campaign/progression/paths";
import { saveWrittenAt } from "../../data/progression-data";
import { useProgressions } from "../../data/progression-store";
import { readJourneys, type Journey } from "../../progression/hub";
import { ProgressionStop } from "../../progression/journey-parts";
import { bothKinds, journeyLine, journeySpoken, mergeJourneys } from "../../progression/journeys";
import { scenarioName } from "../../progression/names";
import { nextStepHref, pathHref } from "../../campaign/scenario-links";
import { useSizeClass } from "../../../ui/use-size-class";
import { useWords } from "../../../ui/words";

// The Campaigns hub (docs/design-system.md, Campaigns (campaign list)): the unfinished playthrough written last as the hero over its
// next scenario's scene, the other unfinished ones as rows, New playthrough (one tile per startable campaign), then Coming later.
export default function CampaignList() {
  const palette = usePalette();
  const w = useWords();
  const { size } = useSizeClass();
  const router = useRouter();
  // `start=1`: a finished campaign's path sends the player here to start another, so the list scrolls to New playthrough.
  const { start: startParam } = useLocalSearchParams<{ start?: string }>();
  const { catalog, user } = useDatabases();
  const [saves, setSaves] = useState<ListedSave[]>([]);
  // The progressions are journeys beside the campaign saves: where each stands, and when each save was written, read on focus with the saves.
  const progressions = useProgressions();
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [writtenAt, setWrittenAt] = useState<Record<string, number>>({});
  const folds = useFolds();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const startAt = useRef(0);
  const scrollPending = useRef(false);
  const menu = useRunMenu();
  const closeMenu = menu.close;
  // The Official / Fan-made control, only while a fan-made campaign exists and the app offers it (fanMadeShown); a cycle (Oaths of the Rohirrim) waits on the Scenarios tab.
  const sourced = fanMadeShown() && hasFanMadeCampaign();
  const picked = campaignsSource.useValue();
  const source = sourced ? picked : "Official";
  const campaigns = campaignListQueries(catalog, source).campaigns.all();
  // A save's progress line names its own campaign, from either side.
  const everyCampaign = sourced ? [...campaigns, ...campaignListQueries(catalog, source === "Official" ? "Fan-made" : "Official").campaigns.all()] : campaigns;
  // A cycle (scenarios that are part of no campaign) waits only on the Scenarios tab.
  const locked = lockedCampaignTiles(campaigns, w);
  const nameOf = (id: string) => everyCampaign.find((campaign) => campaign.id === id)?.name ?? id;
  // Each save's progress line reads its own campaign.
  const lineOf = (save: ListedSave): SaveLine => saveLine(save, nameOf(save.campaignId), w);
  // The journey played last is the hero, the others follow in the order they were played; a progression with every step won is no journey. With no progression this is the saves' own order.
  const entries = mergeJourneys(
    saves.filter((save) => lineOf(save).next.kind !== "finished"),
    (save) => writtenAt[save.id] ?? 0,
    journeys.filter((journey) => journey.standing !== null),
  );
  const { hero: heroEntry, others: otherEntries } = splitRuns(entries, () => true);
  // Each carries its kind over its name only while the player has journeys of both kinds.
  const kinds = bothKinds(entries);
  const faces = deckFaces(catalog, [...saves.flatMap(partyCodes), ...journeys.flatMap((journey) => journey.heroes.flat())]);
  // The fellowship as the hero words show it, seat by seat: each hero's painting, name and sphere.
  const fellowshipOf = (save: ListedSave) => partySeats(save).map((seat) => seat.map((code) => heroFace(faces, code)));
  const journeyHeroes = (journey: Journey) => journey.heroes.map((seat) => seat.map((code) => heroFace(faces, code)));

  // Scrolls New playthrough into view once, then spends the param so coming back to Campaigns does not scroll again.
  const scrollToNew = useCallback(() => {
    scrollPending.current = false;
    scroll.current?.scrollTo({ y: Math.max(0, startAt.current), animated: true });
    router.setParams({ start: undefined });
  }, [router]);

  const refresh = useCallback(() => {
    const listed = listSaves(user);
    setSaves((held) => keepSame(held, listed));
    // Only a player with a progression pays for reading the runs.
    setJourneys((held) => keepSame(held, readJourneys(user, progressions)));
    setWrittenAt((held) => keepSame(held, progressions.length === 0 ? {} : Object.fromEntries(saveWrittenAt(user))));
  }, [user, progressions]);

  useFocusEffect(
    useCallback(() => {
      refresh();
      if (startParam === "1") {
        scrollPending.current = true;
        if (startAt.current > 0) scrollToNew();
      }
      return () => {
        scrollPending.current = false;
        closeMenu();
      };
    }, [refresh, startParam, scrollToNew, closeMenu]),
  );

  function openPath(save: { id: string }): void {
    router.push(pathHref(save.id));
  }

  // Archive acts at once and can be taken back from the toast, as in History; the playthrough waits there, under Archived.
  function archive(save: ListedSave, name: string): void {
    actWithUndo(`Archived ${name}`, () => archiveSave(user, save.id), () => restoreSave(user, save.id), refresh);
  }

  const hero = heroEntry?.kind === "campaign" ? heroEntry.save : null;
  const heroJourney = heroEntry?.kind === "progression" ? heroEntry.journey : null;
  function openReleaseOrder(id: string): void {
    router.push({ pathname: "/progression/[progressionId]", params: { progressionId: id } });
  }

  // Resume opens the progression's open game on its table, else the briefing of the quest it is at, which deals from the progression.
  function resumeProgression(journey: Journey): void {
    const { open } = journey.games;
    if (open) {
      router.push({ pathname: "/standalone/table/[gameId]", params: { gameId: open.id } });
      return;
    }
    const scenarioId = journey.standing?.scenarioId;
    if (scenarioId) router.push({ pathname: "/standalone/briefing/[scenarioId]", params: { scenarioId, progression: journey.progression.id } });
  }

  const heroLine = hero ? lineOf(hero) : null;
  const heroStanding = heroJourney?.standing ?? null;
  const heroQuest = heroStanding ? scenarioName(heroStanding.scenarioId) : null;
  const campaignScene = heroLine && heroLine.next.kind !== "finished" ? heroLine.next.node.id : null;
  const heroScene = heroStanding ? heroStanding.scenarioId : campaignScene;
  const heroBlock = hero && heroLine ? (
    <RunHero title={heroLine.name} {...(kinds ? { overline: w.progKindCampaign } : {})} seats={fellowshipOf(hero)} testID="continue-campaign" />
  ) : heroJourney && heroQuest ? (
    <RunHero title={heroJourney.progression.name} {...(kinds ? { overline: w.progKindProgression } : {})} seats={journeyHeroes(heroJourney)} testID="continue-campaign" />
  ) : null;
  // Under its words the hero holds the screen's one primary, Resume.
  const heroAction =
    hero && heroLine ? (
      <NextStop
        id={hero.id}
        line={heroLine}
        kindNamed={kinds}
        onNext={() => router.push(nextStepHref(hero.id, heroLine.next))}
        onPath={() => openPath(hero)}
        onLog={() => router.push({ pathname: "/log/[saveId]", params: { saveId: hero.id } })}
      />
    ) : heroJourney && heroQuest ? (
      <ProgressionStop
        id={heroJourney.progression.id}
        name={heroJourney.progression.name}
        quest={heroQuest}
        kindNamed={kinds}
        onResume={() => resumeProgression(heroJourney)}
        onReleaseOrder={() => openReleaseOrder(heroJourney.progression.id)}
      />
    ) : null;

  const othersBlock =
    otherEntries.length > 0 ? (
      <OtherRuns testID="other-journeys" title={w.hubOtherJourneys} fold={{ id: "other-journeys", folded: folds.folded("other-journeys", false), onFold: (next) => folds.setFolded("other-journeys", next, false) }}>
        {otherEntries.map((entry) => {
          if (entry.kind === "progression") {
            const { journey } = entry;
            const standing = journey.standing;
            const { progression } = journey;
            if (!standing) return null;
            const spoken = journeySpoken(progression.name, standing, w);
            return (
              <RunRow
                key={progression.id}
                testID={`progression-${progression.id}`}
                title={progression.name}
                {...(kinds ? { overline: w.progKindProgression } : {})}
                line={journeyLine(standing, scenarioName(standing.scenarioId), journey.games.last?.seats ?? null, w)}
                heroes={journeyHeroes(journey)[0] ?? []}
                accessibilityLabel={kinds ? `${w.progKindProgression}, ${spoken}` : spoken}
                accessibilityHint={w.progOpensHint}
                more={{
                  label: w.runMoreFor({ name: spoken }),
                  expanded: menu.open?.id === progression.id,
                  onOpen: (anchor) =>
                    menu.show({
                      id: progression.id,
                      anchor,
                      items: [{ testID: `progression-${progression.id}-open`, label: w.progReleaseOrder, accessibilityLabel: `${w.progReleaseOrder}, ${spoken}`, onPress: () => openReleaseOrder(progression.id) }],
                    }),
                }}
                onPress={() => openReleaseOrder(progression.id)}
              />
            );
          }
          const { save } = entry;
          const line = lineOf(save);
          return (
            <RunRow
              key={save.id}
              testID={`save-${save.id}`}
              title={line.name}
              {...(kinds ? { overline: w.progKindCampaign } : {})}
              line={`${line.seats} · ${nextSummary(line.next, w)}`}
              heroes={fellowshipOf(save)[0] ?? []}
              accessibilityLabel={kinds ? `${w.progKindCampaign}, ${describe(line, w)}` : describe(line, w)}
              accessibilityHint={w.hubOpensCampaign}
              more={{
                label: w.runMoreFor({ name: describe(line, w) }),
                expanded: menu.open?.id === save.id,
                onOpen: (anchor) =>
                  menu.show({
                    id: save.id,
                    anchor,
                    items: runMenuItems(`save-${save.id}`, describe(line, w), { label: w.runOpenCampaign, onPress: () => openPath(save) }, { label: w.runArchiveJourney, onPress: () => archive(save, line.name) }, w),
                  }),
              }}
              onPress={() => openPath(save)}
            />
          );
        })}
      </OtherRuns>
    ) : null;

  // Every campaign the catalog marks playable starts from its tile: the setup screen takes the seats and the carry-over. A cycle
  // (Shadows of Mirkwood) has no Campaign Mode and is played from the Scenarios tab, so it never offers a new playthrough.
  const startable = startableRows(campaigns).flatMap((row) => {
    const data = campaignOf(row.id);
    return data ? [{ id: row.id, name: row.name, data }] : [];
  });
  const posters = size === "compact" ? 0 : 3;
  // The Fan-made side opens with each publisher's panel, then its campaigns' tiles.
  const publishers = source === "Fan-made" ? [...new Set(campaigns.flatMap((row) => publisherOfCampaign(row.id) ?? []))] : [];
  const sourceBlock = sourced ? (
    <View className="mb-4" style={{ gap: 12 }}>
      <SourceControl value={source} onChange={(next) => campaignsSource.set(next)} testIDPrefix="campaigns-source" />
      {publishers.map((publisher) => (
        <PublisherPanel key={publisher} publisher={publisher} testID={`publisher-${publisher}`} />
      ))}
    </View>
  ) : null;
  // The Progression tile leads New playthrough on the Official side: its scene is the first quest's (docs/design-system.md, Progression).
  const progressionScene = progressionPaths()[0]?.steps[0]?.scenarios[0] ?? null;
  const progressionTile =
    source === "Official" && progressionScene ? (
      <CatalogTile
        testID="new-progression"
        sceneId={progressionScene}
        name={w.progTileName}
        line={w.progTileLine}
        tone={palette.muted}
        accessibilityLabel={w.progTileLabel}
        posters={posters}
        onPress={() => router.push("/progression/new")}
      />
    ) : null;
  const newBlock =
    startable.length > 0 || sourceBlock || progressionTile ? (
      <View testID="new-playthrough-tiles">
        {sourceBlock}
        {startable.length > 0 || progressionTile ? (
          <FoldSection id="new-playthrough" title={w.hubNewPlaythrough} count={startable.length} unit={(count) => w.unitCampaign({ count })} folded={folds.folded("new-playthrough", false)} onFold={(next) => folds.setFolded("new-playthrough", next, false)}>
            <CatalogGrid posters={posters}>
              {progressionTile}
              {startable.map(({ id, name, data }) => {
                const words = scenarioWords(data.scenarios.length, w);
                return (
                  <CatalogTile
                    key={id}
                    testID={`new-${id}`}
                    sceneId={data.scenarios[0]}
                    name={name}
                    line={words}
                    tone={palette.muted}
                    accessibilityLabel={w.hubNewPlaythroughOf({ name, scenarios: words })}
                    posters={posters}
                    onPress={() => router.push({ pathname: "/campaign/[campaignId]", params: { campaignId: id } })}
                  />
                );
              })}
            </CatalogGrid>
          </FoldSection>
        ) : null}
      </View>
    ) : null;

  const coming =
    locked.length > 0 ? (
      <FoldSection id="coming" title={w.hubComingLater} count={locked.length} unit={(count) => w.unitCampaign({ count })} folded={folds.folded("coming", false)} onFold={(next) => folds.setFolded("coming", next, false)}>
        <LockedTiles tiles={locked} testID="locked-campaigns" />
      </FoldSection>
    ) : null;

  return (
    <HubPage
      testID="campaign-list"
      title={w.tabCampaigns}
      actions={
        <>
          <PillButton label={w.hubHistory} testID="history-open" accessibilityLabel={w.hubHistoryCampaigns} onPress={() => router.push({ pathname: "/history", params: { kind: "campaign" } })} />
          <FeatsCapsule />
        </>
      }
      hero={heroBlock}
      heroAction={heroAction}
      heroTestID="current-playthrough"
      sceneId={heroScene}
      others={othersBlock}
      catalog={newBlock}
      coming={coming}
      scrollRef={scroll}
      overlay={<RunMenu menu={menu} idPrefix="other-journeys" />}
      onCatalogLayout={(y) => {
        startAt.current = y;
        if (scrollPending.current) scrollToNew();
      }}
    />
  );
}

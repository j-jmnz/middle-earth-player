import { useFocusEffect, useRouter } from "expo-router";
import type { FlashListRef } from "@shopify/flash-list";
import { useCallback, useDeferredValue, useEffect, useEffectEvent, useRef, useState } from "react";
import { View } from "react-native";

import { CAMPAIGN_GROUPS, type CampaignGroup } from "../../../catalog/campaign-groups";
import { isPlayable } from "../../../campaign/playable";
import { isOpenStatus, standaloneStatus, type ListedStandalone } from "../../../campaign/standalone";
import { boxOf, hasFanMadeBox, listedBoxes, publisherOfCampaign, scenarioName, scenarioOf } from "../../data/campaign-data";
import { fanMadeShown, publisherName, publisherShortName, sourceLine } from "../../data/fan-made";
import { scenariosSource } from "../../data/source-view";
import { campaignListQueries } from "../../campaign/list";
import { BodyText, Eyebrow, PillButton, PrimaryButton, SearchField, SourceControl, TextButton } from "../../kit/chrome";
import { onlinePlayLive } from "../../online/gate";
import { PlayOnlineCard } from "../../online/front/card";
import { FeatsCapsule } from "../../feats/capsule";
import { deckFaces } from "../../deck/store";
import { useDatabases } from "../../data/databases";
import { keepSame } from "../../data/keep-same";
import { FoldHeader, useFolds } from "../../kit/fold-section";
import { foldAllOffer } from "../../kit/fold-state";
import { heroFace } from "../../art/hero-tile";
import { FanMadePictures } from "../../campaign/fan-made-pictures";
import { CatalogTile, LockedTiles, OtherRuns, PrimaryPlate, RunHero, RunRow } from "../../campaign/hub-parts";
import { boxFoldId, hubItems, searchHub, type HubEntry, type HubItem } from "../../campaign/hub-items";
import { HubListPage } from "../../campaign/hub-page";
import { ScenarioPane } from "../../campaign/scenario-pane";
import { SCENARIO_TILE, useGridWidth } from "../../campaign/use-grid-width";
import { useSplitColumns } from "../../nav/use-split-columns";
import { RunMenu, runMenuItems, useRunMenu } from "../../campaign/run-menu";
import { actWithUndo } from "../../history/put-away";
import { comingLater, splitRuns } from "../../campaign/hub-runs";
import { usePalette } from "../../kit/palette-hook";
import { seatLabel } from "../../data/seats";
import { gameCaption, statusWord } from "../../history/standalone-words";
import { difficultyParts } from "../../data/difficulty-words";
import { archiveStandalone, listStandalone, restoreStandalone } from "../../data/standalone-store";
import { announce } from "../../../ui/announce";
import { columnsFor } from "../../../ui/size-class";
import { useUiScale } from "../../../ui/ui-scale";
import { useSizeClass } from "../../../ui/use-size-class";
import { useWords, type Words } from "../../../ui/words";
import { headingOf } from "../../progression/heading";
import { useProgressions } from "../../data/progression-store";

// Standalone play (mec109.campaign-mode: "players can still play the scenarios as standalone adventures"). The Scenarios hub
// (docs/design-system.md, Scenarios): the game in progress dealt last as the hero over its scenario's scene, the
// other games in progress as rows, the search of the catalog, a heading per group, one fold per box holding the scenarios it can deal, then Coming later; the boxes and Coming later
// are the items of one FlashList under the head (HubListPage). The Fan-made side is one fold for each source, with that source's line, pictures, boxes and Coming later inside it. Finished and archived games
// are in History. In a large window with room, a pane beside the list shows the scenario a first press selects; a second press opens its
// briefing. Reads the scenario files, user.db and the campaigns and heroes the catalog names.
// The supporting pane (docs/design-system.md, Scenarios).
const PANE_RANGE = { min: 360, max: 440 };

export default function Scenarios() {
  const palette = usePalette();
  const w = useWords();
  const s = useUiScale();
  const { size, rail, large } = useSizeClass();
  const router = useRouter();
  const { catalog, user } = useDatabases();
  const [games, setGames] = useState<ListedStandalone[]>([]);
  // The tile the pane shows. It stays through a resize; the pane itself shows only in a large window with room.
  const [selected, setSelected] = useState<string | null>(null);
  const split = useSplitColumns(PANE_RANGE);
  const paneSplit = large ? split.side : null;
  const content = useGridWidth();
  const progressions = useProgressions();
  const folds = useFolds();
  const menu = useRunMenu();
  const closeMenu = menu.close;
  const fold = (id: string, defaultFolded = false) => ({ folded: folds.folded(id, defaultFolded), onFold: (next: boolean) => folds.setFolded(id, next, defaultFolded) });
  // The field shows each keystroke at once; the list catches up when React has time.
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search);
  // The Official / Fan-made control, where the build has a fan-made box and the app offers it (fanMadeShown); else only the official side.
  const sourced = fanMadeShown() && hasFanMadeBox();
  const picked = scenariosSource.useValue();
  const source = sourced ? picked : "Official";

  const refresh = useCallback(() => {
    const listed = listStandalone(user);
    setGames((held) => keepSame(held, listed));
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      refresh();
      return closeMenu;
    }, [refresh, closeMenu]),
  );

  // Archive acts at once and can be taken back from the toast, as in History; the game waits there, under Archived.
  function archive(game: ListedStandalone): void {
    actWithUndo(`Archived ${scenarioName(game.scenarioId)}`, () => archiveStandalone(user, game.id), () => restoreStandalone(user, game.id), refresh);
  }

  function brief(scenarioId: string): void {
    router.push({ pathname: "/standalone/briefing/[scenarioId]", params: { scenarioId } });
  }

  function resume(game: ListedStandalone): void {
    router.push({ pathname: "/standalone/table/[gameId]", params: { gameId: game.id } });
  }

  const { hero, others } = splitRuns(games, (game) => isOpenStatus(standaloneStatus(game)));
  const seatsOf = (game: ListedStandalone) => game.loadout?.seats.map((seat) => seat.heroes) ?? [];
  const faces = deckFaces(catalog, [hero, ...others].flatMap((game) => (game ? seatsOf(game).flat() : [])));
  // A game dealt for a progression the device holds names it (progression, then step) over its title; Back from its table goes to that Release order.
  const progressionOf = (game: ListedStandalone) => {
    const tag = game.loadout?.progression;
    const progression = tag ? progressions.find((item) => item.id === tag.id) : undefined;
    return progression ? { name: progression.name, heading: headingOf(progression, game.scenarioId, w) } : null;
  };
  const spoken = (game: ListedStandalone) => {
    const base = w.scnSpoken({ name: scenarioName(game.scenarioId), caption: gameCaption(game, w) });
    const tagged = progressionOf(game);
    return tagged ? `${w.progHistorySpoken({ name: tagged.name })}, ${base}` : base;
  };

  const heroBlock = hero ? (
    <RunHero
      title={scenarioName(hero.scenarioId)}
      detail={detailOf(hero, w)}
      overline={progressionOf(hero)?.heading}
      seats={seatsOf(hero).map((seat) => seat.map((code) => heroFace(faces, code)))}
      testID="continue-game"
    />
  ) : null;
  // Under its words the hero holds the screen's one primary, Resume.
  const heroAction = hero ? (
    <PrimaryPlate>
      <PrimaryButton label={w.actionResume} testID={`resume-${hero.id}`} accessibilityLabel={w.scnResumeLabel({ spoken: spoken(hero) })} onPress={() => resume(hero)} />
    </PrimaryPlate>
  ) : null;

  const othersBlock =
    others.length > 0 ? (
      <OtherRuns testID="other-games" title={w.hubOtherGames} fold={{ id: "other-games", ...fold("other-games") }}>
        {others.map((game) => (
          <RunRow
            key={game.id}
            testID={`other-game-${game.id}`}
            title={scenarioName(game.scenarioId)}
            overline={progressionOf(game)?.heading}
            line={[seatLabel(game.seatCount, w), ...(game.loadout ? difficultyParts(game.loadout.difficulty, game.loadout.startingResources, w) : []), standaloneStatus(game) === "needsChoice" ? w.needsChoice : w.nextWordOnTable].join(" · ")}
            heroes={(seatsOf(game)[0] ?? []).map((code) => heroFace(faces, code))}
            accessibilityLabel={w.scnResumeLabel({ spoken: spoken(game) })}
            more={{
              label: w.runMoreFor({ name: spoken(game) }),
              expanded: menu.open?.id === game.id,
              onOpen: (anchor) =>
                menu.show({
                  id: game.id,
                  anchor,
                  items: runMenuItems(`other-game-${game.id}`, spoken(game), { label: w.runResume, onPress: () => resume(game) }, { label: w.runArchiveGame, onPress: () => archive(game) }, w),
                }),
            }}
            onPress={() => resume(game)}
          />
        ))}
      </OtherRuns>
    ) : null;

  // How a scenario stands, from its latest game: won with its score, in progress, or its quest stages.
  const standing = (id: string): { line: string; tone: string } => {
    const game = games.find((entry) => entry.scenarioId === id);
    const state = game ? standaloneStatus(game) : null;
    if (game && state === "won") return { line: statusWord(game, w), tone: palette.ok };
    if (state === "playing") return { line: w.statusPlaying, tone: palette.accentHigh };
    if (state === "needsChoice") return { line: w.needsChoice, tone: palette.accentHigh };
    const stages = scenarioOf(id)?.stages.length ?? 0;
    return { line: stages > 0 ? w.scnQuestStages({ stages }) : "", tone: palette.faint };
  };
  // A tablet shows each box as poster tiles, as many across as the list's width holds. A phone lists them as 64 pt rows.
  const posters = size === "compact" ? 0 : columnsFor(content.width, SCENARIO_TILE, 12, s);
  const listed = listedBoxes(source);
  // The fan-made side groups its boxes by publisher, each inside its source's fold; a box with nothing playable is left out of the list but its publisher keeps its fold.
  // A publisher is listed for a box or for a campaign row with no box yet, which then waits under its Coming later.
  const rows = campaignListQueries(catalog, source).campaigns.all();
  const publishers: readonly string[] | undefined = source === "Fan-made" ? [...new Set([...listed.map((box) => box.campaignId), ...rows.map((row) => row.id)].flatMap((id) => publisherOfCampaign(id) ?? []))] : undefined;
  const sourceWords = (publisher: string | undefined) => (publisher ? `${publisherShortName(publisher)} ${publisherName(publisher)}` : undefined);
  const boxes = listed.flatMap((box) => {
    const playable = box.scenarios.flatMap((id, index) => (isPlayable(id) ? [{ id, number: index + 1 }] : []));
    const publisher = publisherOfCampaign(box.campaignId) ?? undefined;
    // A search also finds a fan-made box by its source's names.
    return playable.length > 0 ? [{ box: { ...box, publisher, find: sourceWords(publisher) }, playable }] : [];
  });
  // Coming later: the scenarios no box can deal yet and the locked campaigns and cycles, in the campaigns table's order (no card is read for them). A fan-made source has its own, of its boxes and campaigns.
  const waitingOf = (publisher: string | undefined) => {
    const mine = (campaignId: string) => publisher === undefined || publisherOfCampaign(campaignId) === publisher;
    const tiles = comingLater(listed.filter((box) => mine(box.campaignId)), rows.filter((row) => mine(row.id)), isPlayable, scenarioName, w);
    return tiles.map((tile) => ({ ...tile, publisher, find: [tile.find, sourceWords(publisher)].filter((words) => words != null).join(" ") }));
  };
  const waiting = publishers ? publishers.flatMap(waitingOf) : waitingOf(undefined);
  // What the search keeps of them. While it narrows the list every fold is open, and a tap on a fold header changes no stored fold.
  const found = searchHub(boxes, waiting, query, scenarioName);
  // Such a header is a plain heading with its count of matches (FoldHeader with no `onFold`).
  const listFold = (id: string, defaultFolded = false) => (found.searching ? { folded: false } : fold(id, defaultFolded));
  // A screen reader hears what each search kept, once the list has caught up with the field.
  const sayFound = useEffectEvent(() => {
    if (!found.searching) return;
    const kept = found.boxes.reduce((sum, { playable }) => sum + playable.length, 0);
    const parts = [kept > 0 ? w.scnFoundScenarios({ count: kept }) : null, found.waiting.length > 0 ? w.scnFoundComing({ count: found.waiting.length }) : null].filter((part) => part != null);
    announce(parts.length > 0 ? parts.join(", ") : w.scnFoundNone);
  });
  useEffect(() => sayFound(), [query]);
  // On focus the field goes to the top of the list, over what it finds: under a game in progress it sits low on the first screen.
  const list = useRef<FlashListRef<HubItem>>(null);
  const live = onlinePlayLive();
  const toSearch = () => void list.current?.scrollToIndex({ index: live ? 1 : 0, animated: true, viewOffset: -8 * s });
  // The catalog is the list's items (hub-items.ts): a folded box mounts its header alone.
  const items = hubItems({
    boxes: found.boxes,
    groups: CAMPAIGN_GROUPS.map((id) => ({ id, title: groupTitle(id, w) })),
    waiting: found.waiting.length,
    posters,
    folded: (id, defaultFolded = false) => folds.folded(id, defaultFolded),
    searching: found.searching,
    source: sourced,
    online: live,
    search: !rail,
    publishers: publishers?.map((id) => ({ id, waiting: found.waiting.filter((tile) => tile.publisher === id).length })),
  });
  // The scenarios list's folds, each box and Coming later: Collapse all folds every one while any is open, else Expand all opens them.
  const listFolds = [...boxes.map(({ box }) => ({ id: boxFoldId(box.id), defaultFolded: false })), ...(waiting.length > 0 ? [{ id: "scenarios-coming", defaultFolded: false }] : [])];
  const offer = foldAllOffer(
    listFolds.map(({ id, defaultFolded }) => folds.folded(id, defaultFolded)),
    w,
  );

  // The selected scenario while the list holds it: a change of source leaves the pane empty.
  const chosen = boxes.some(({ playable }) => playable.some(({ id }) => id === selected)) ? selected : null;
  const tile = ({ id, number }: HubEntry) => {
    const { line, tone } = standing(id);
    // With the pane, a first press selects and a second (or Enter on the selected tile) opens the briefing.
    const selects = paneSplit != null && chosen !== id;
    return (
      <CatalogTile key={id} testID={`standalone-${id}`} sceneId={id} number={number} name={scenarioName(id)} line={line} tone={tone} accessibilityLabel={[w.scnNumber({ number }), scenarioName(id), line].filter(Boolean).join(", ")} accessibilityHint={selects ? w.scnShowsBeside : w.hubOpensBriefing} posters={posters} listed {...(paneSplit ? { selected: chosen === id } : {})} onPress={() => (selects ? setSelected(id) : brief(id))} />
    );
  };
  const searchField = (
    <SearchField testID="scenarios-search" value={search} onChangeText={setSearch} {...(rail ? {} : { onFocus: toSearch })} placeholder={publishers ? w.scnSearchFans : w.scnSearch} accessibilityLabel={w.scnSearchLabel} accessibilityHint={publishers ? w.scnSearchHintFans : w.scnSearchHint} />
  );
  // Each item's space above it: 18 between sections, 8 between a phone's rows and 12 between posters. The search is the list's first
  // item (`lead`), which HubListPage sets under the hero or the other runs.
  const renderItem = (item: HubItem, lead: boolean) => {
    // The first item already sits under the head.
    const section = lead ? undefined : { paddingTop: 18 * s };
    switch (item.type) {
      case "online":
        return <PlayOnlineCard boxes={boxes} />;
      case "search":
        return (
          // On a tablet the field keeps the hero's measure.
          <View className="flex-row" style={section}>
            {searchField}
          </View>
        );
      case "source":
        return (
          <View style={section}>
            <SourceControl value={source} onChange={(next) => scenariosSource.set(next)} testIDPrefix="scenarios-source" />
          </View>
        );
      case "publisher":
        return (
          // A source's fold, in the title size over the box titles inside it.
          <View testID={item.id} style={section}>
            <FoldHeader id={item.id} title={publisherShortName(item.publisher)} count={item.count} unit={(count) => w.unitScenario({ count })} major spokenTitle={publisherName(item.publisher)} {...listFold(item.id, item.defaultFolded)} />
          </View>
        );
      case "notice":
        return (
          // Indented to the title's edge, past the header's chevron.
          <BodyText testID={item.id} tone="muted" className="pl-6">
            {sourceLine(item.publisher, w)}
          </BodyText>
        );
      case "pictures":
        return <FanMadePictures publisher={item.publisher} place={item.place} />;
      case "empty":
        return (
          <BodyText testID="scenarios-empty" tone="muted" className="mt-6">
            {w.scnEmpty}
          </BodyText>
        );
      case "fold-all":
        return (
          <View className="-mx-3 flex-row justify-end" style={section}>
            <TextButton
              label={offer.label}
              tone="accent"
              small
              testID="scenarios-fold-all"
              accessibilityHint={offer.folds ? w.scnFoldAllHintFold : w.scnFoldAllHintOpen}
              onPress={() => folds.setAll(listFolds, offer.folds)}
            />
          </View>
        );
      case "group":
        // The group's heading over its boxes (Cycles, Sagas, Standalone), a little more space above it than a box has.
        return (
          <View testID={item.id} style={{ paddingTop: 28 * s }}>
            <Eyebrow rule header>
              {item.title}
            </Eyebrow>
          </View>
        );
      case "box":
        return (
          <View testID={item.id} style={section}>
            <FoldHeader id={item.id} title={item.name} count={item.count} unit={(count) => w.unitScenario({ count })} {...(item.plain ? { folded: false } : listFold(item.id))} />
          </View>
        );
      case "tiles": {
        const gap = item.first ? undefined : { paddingTop: (posters ? 12 : 8) * s };
        return posters ? (
          <View className="flex-row" style={{ ...gap, marginHorizontal: -6 * s }}>
            {item.entries.map(tile)}
          </View>
        ) : (
          <View style={gap}>{item.entries.map(tile)}</View>
        );
      }
      case "coming":
        return (
          <View style={section}>
            <FoldHeader id={item.id} title={w.hubComingLater} count={item.count} {...listFold(item.id, item.defaultFolded)} />
          </View>
        );
      case "locked":
        return <LockedTiles tiles={found.waiting.filter((tile) => tile.publisher === item.publisher)} testID={item.id} />;
    }
  };

  return (
    <HubListPage
      testID="scenarios"
      listTestID="standalone-scenarios"
      listRef={list}
      fill={found.searching}
      overlay={<RunMenu menu={menu} idPrefix="other-games" />}
      title={w.tabScenarios}
      actions={
        <>
          {rail ? (
            <View className="flex-row" style={{ width: 360 * s, maxWidth: "100%" }}>
              {searchField}
            </View>
          ) : null}
          {/* In a large window the sidebar holds History and Feats. */}
          {large ? null : <PillButton label={w.hubHistory} testID="history-open" accessibilityLabel={w.hubHistoryGames} onPress={() => router.push({ pathname: "/history", params: { kind: "standalone" } })} />}
          <FeatsCapsule />
        </>
      }
      hero={heroBlock}
      heroAction={heroAction}
      heroTestID="current-game"
      sceneId={hero?.scenarioId}
      others={othersBlock}
      items={items}
      renderItem={renderItem}
      headOnly={rail && found.searching}
      onPageLayout={split.measure}
      onContentLayout={content.measure}
      pane={
        paneSplit
          ? {
              width: paneSplit.side,
              gap: paneSplit.gap,
              node: <ScenarioPane scenarioId={chosen} width={paneSplit.side} status={chosen && games.some((game) => game.scenarioId === chosen) ? standing(chosen) : null} onSetUp={brief} />,
            }
          : null
      }
    />
  );
}

// "Revised Core Set · Scenario 2 · Normal": the hero's box, the scenario's place in its book and the difficulty it was dealt on.
function detailOf(game: ListedStandalone, w: Words): string {
  const box = boxOf(game.scenarioId);
  const parts = [standaloneStatus(game) === "needsChoice" ? w.needsChoice : undefined, box?.name, box ? w.scnNumber({ number: box.scenarios.indexOf(game.scenarioId) + 1 }) : undefined, ...(game.loadout ? difficultyParts(game.loadout.difficulty, game.loadout.startingResources, w) : [])];
  return parts.filter((part): part is string => part != null).join(" · ");
}

// A group's heading over its boxes (CAMPAIGN_GROUPS: the core set and the cycles, the sagas, the standalone packs).
function groupTitle(id: CampaignGroup, w: Words): string {
  switch (id) {
    case "cycle":
      return w.scnGroupCycles;
    case "saga":
      return w.scnGroupSagas;
    default:
      return w.scnGroupStandalone;
  }
}

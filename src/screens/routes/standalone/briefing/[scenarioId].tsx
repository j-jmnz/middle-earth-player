// The briefing of a standalone game (src/campaign/standalone.ts): the scenario, the seats, the difficulty, one saved deck
// per seat and the Ring-bearer slot. No log, no checklist, no penalty, no boon or burden. Deal writes a new game and
// opens its table. `from` names a finished game whose seats, decks and difficulty are picked again (Play again). `progression` names a progression the quest is played for (the Release order screen
// and the outcome pass it): the briefing then lists only the progression's deck list, refuses a deck with a card outside the pool of its step, offers Nightmare only on a quest already won, and writes the progression's tag
// into the game. `deck` is the deck the first seat starts with (Begin on the setup screen). `nightmare=1` opens the quest of a Nightmare step, which is dealt at Nightmare alone. With no `progression` the briefing is as it always was and writes no tag.
import { useShownName } from "../../../../play/cards/spanish/card-names";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { View } from "react-native";

import { dealtCodes } from "../../../groups/scenario-sets";
import { loadoutOf, scenarioFacts, storedSeat, type BriefingSeat } from "../../../../campaign/briefing";
import { dealStandalone, standaloneBriefing, type StandaloneInput, type StandaloneLoadout } from "../../../../campaign/standalone";
import { MASTER_BURGLAR, masterBurglarHeroes } from "../../../../campaign/loadout";
import { MIRROR_SCENARIO, playAgainSeats, prefillMirrorLogs, type MirrorLogs } from "../../../../campaign/alep-standalone/mirror-log";
import { isNightmarePlayable } from "../../../../campaign/playable";
import { laterCards } from "../../../progression/briefing";
import { takeDeck } from "../../../progression/deck-handoff";
import { playParams } from "../../../progression/play-link";
import { questName } from "../../../progression/step-words";
import { leaveToTab } from "../../../nav/to-tab";
import { QuestNote } from "../../../progression/quest-note";
import { useProgressionBriefing } from "../../../progression/use-briefing";
import { loadWorld } from "../../../../campaign/world";
import type { Difficulty } from "../../../../catalog/scenario-data";
import { EFFECTS } from "../../../../effects";
import { ChoiceLine } from "../../../briefing/choice-line";
import { DealLayout } from "../../../briefing/deal-layout";
import { BriefingScreen, DealBar, DifficultyPicker, EncounterDetails, expand, ScenarioBanner } from "../../../briefing/parts";
import { useBriefingDecks, withLaterCards } from "../../../briefing/briefing-decks";
import { SeatPicker } from "../../../briefing/seat-picker";
import { seatMinimum, useCasualDecks } from "../../../deck/minimum";
import { useStartingResources } from "../../../briefing/starting-resources";
import { bookletOf, campaignOfScenario, scenarioOf } from "../../../data/campaign-data";
import type { SavedDeck } from "../../../deck/store";
import { wordsNow, useWords, type Words } from "../../../../ui/words";
import { useSizeClass } from "../../../../ui/use-size-class";
import { BodyText, Chip, PrimaryButton, Section, Segmented, TextButton } from "../../../kit/chrome";
import { useDatabases } from "../../../data/databases";
import { fanMadeShown } from "../../../data/fan-made";
import { briefingBurglarOn, briefingMirrorOn, burglarChoice } from "../../../briefing/seat-state";
import { dealSeed } from "../../../nav/e2e";
import { goBack } from "../../../nav/go-back";
import { routeCode } from "../../../nav/route-code";
import { SEAT_WORDS, seatCountOf, seatLabel, seatWord } from "../../../data/seats";
import { onlinePlayLive } from "../../../online/gate";
import { OnlineBar, OnlineReturn, TableOptionsSection, type TableOptions } from "../../../online/open-table";
import type { BriefingChoices } from "../../../online/choices";
import { useOpenedAfterPaint } from "../../../nav/after-paint";
import { listMirrorResults } from "../../../data/mirror-results";
import { newStandaloneId, readStandalone, writeStandaloneDealt } from "../../../data/standalone-store";

// What the seat switch says for each stored seat word.
function seatWords(w: Words): Record<string, string> {
  return { [seatWord(1)]: seatLabel(1, w), [seatWord(2)]: seatLabel(2, w) };
}

const NO_LOGS: readonly MirrorLogs[] = [];

// The decks the other seats hold, each with its seat's number: a progression's seat does not offer them.
function takenBy(seats: readonly BriefingSeat[], seat: number): ReadonlyMap<string, number> {
  return new Map(seats.flatMap((item, index) => (index !== seat && item.deckId ? [[item.deckId, index + 1] as const] : [])));
}

export default function StandaloneBriefing() {
  const router = useRouter();
  const w = useWords();
  const shownName = useShownName();
  const { size, small } = useSizeClass();
  const wide = size !== "compact";
  const params = useLocalSearchParams<{ scenarioId: string; from?: string; table?: string; progression?: string; deck?: string; nightmare?: string }>();
  const scenarioId = routeCode(params.scenarioId);
  const fromId = routeCode(params.from);
  const progressionId = routeCode(params.progression) ?? "";
  const startDeck = routeCode(params.deck) ?? "";
  const askedNightmare = routeCode(params.nightmare) === "1";
  const { catalog, user } = useDatabases();

  // Play again: the finished game's choices, read once. A deck deleted since is simply not picked.
  const previous = useMemo(() => (fromId ? (readStandalone(user, fromId)?.game ?? null) : null), [user, fromId]);
  const from = previous?.loadout ?? null;
  const [chosenSeats, setSeatCount] = useState<1 | 2>(previous?.seatCount ?? 1);
  // Online (docs/brief.md, Screens): one local seat, the other is at another device. Offered only where online play is live.
  // A progression's game is played on this device: it has no online table.
  const live = onlinePlayLive() && progressionId === "";
  // The public tables' Open a table links here with `table=public`: the Online choice with a public table. The Play online card's Open a table links with `table=private`: the Online choice with a private one.
  const wantsPublic = params.table === "public";
  const [online, setOnline] = useState(live && (wantsPublic || params.table === "private"));
  const [tableOptions, setTableOptions] = useState<TableOptions>({ openHands: false, spectators: false, isPublic: wantsPublic, announce: false });
  const seatCount = online ? 1 : chosenSeats;
  const [chosenDifficulty, setDifficulty] = useState<Difficulty>(from?.difficulty ?? "Normal");
  const [picked, setPicked] = useState<readonly (string | null)[]>(() => [from?.seats[0]?.deckId ?? (startDeck || null), from?.seats[1]?.deckId ?? null]);
  const [ringBearer, setRingBearer] = useState<string | null>(from?.ringBearer ?? null);
  // The hero each seat attaches Master Burglar to when the player states the win it needs (503071:A:2); null for none. Play again keeps it.
  const [burglar, setBurglar] = useState<readonly (string | null)[]>(() => [from?.seats[0]?.masterBurglar ?? null, from?.seats[1]?.masterBurglar ?? null]);
  // The Mirror log of each seat (The Mirror of Galadriel): Play again takes them as the finished game left them, else it starts from the newest finished game of the scenario, offline or online (src/campaign/alep-standalone/mirror-log.ts, prefillMirrorLogs).
  // The newest finished game's logs are read after the first paint (the read writes the queued runs first), so a render reads no database: until it answers, the logs are empty.
  const earlier = useOpenedAfterPaint(scenarioId === MIRROR_SCENARIO ? scenarioId : null, () => null, () => prefillMirrorLogs(listMirrorResults(user), 2)) ?? NO_LOGS;
  // What the player changed in each seat's log; a seat they left alone shows the finished game's (Play again) or the earlier game's.
  const [typedLogs, setTypedLogs] = useState<readonly (MirrorLogs | null)[]>([null, null]);
  const left = playAgainSeats(previous);
  const mirrorLogs: readonly MirrorLogs[] = [0, 1].map((at) => typedLogs[at] ?? left?.[at]?.mirrorLog ?? (from ? {} : (earlier[at] ?? {})));
  const [dealError, setDealError] = useState<string | null>(null);
  // A deck built from a seat's Build a new deck comes back to that seat when the briefing shows again (src/screens/progression/deck-handoff.ts).
  useFocusEffect(
    useCallback(() => {
      const built = progressionId === "" ? null : takeDeck(progressionId);
      if (built) setPicked((current) => current.map((item, index) => (index === built.seat ? built.deckId : item)));
    }, [progressionId]),
  );

  const scenario = scenarioId ? scenarioOf(scenarioId) : null;
  // The box the scenario is printed in decides the campaign flags (saga, booklet) a standalone game follows.
  const campaign = scenarioId ? campaignOfScenario(scenarioId) : null;
  // A cycle's scenario has no booklet to open.
  const booklet = campaign ? bookletOf(campaign.id, scenarioId) : null;
  // The progression the quest is played for: its deal (tag and pool), the difficulties it offers and its step. Null for a briefing opened from the Scenarios tab, and for a progression the device does not hold.
  const read = useProgressionBriefing(progressionId, scenarioId ?? "", askedNightmare);
  const held = read?.kind === "found" ? read.briefing : null;
  const deal = held?.deal ?? null;
  // A difficulty the progression does not offer (Nightmare on a quest not won, Easy at a Nightmare step) is Normal when it offers that, else Nightmare.
  const offered = held ? held.difficulties.filter((option) => option !== "Nightmare" || isNightmarePlayable(scenarioId ?? "")) : null;
  // Nightmare is offered without Normal only alone, which has no switch.
  const nightmareOnly = offered !== null && offered.includes("Nightmare") && !offered.includes("Normal");
  const fallback: Difficulty = nightmareOnly ? "Nightmare" : "Normal";
  const difficulty: Difficulty = offered && !offered.includes(chosenDifficulty) ? fallback : chosenDifficulty;
  // The overline names the step the game is of: the Nightmare step at Nightmare.
  const stepName = held ? ((difficulty === "Nightmare" ? held.nightmareStepName : null) ?? held.stepName) : "";
  // The house rule's number (starting-resources.ts): Play again picks the earlier game's again, and a change of difficulty puts it back to the printed one. Online, the table opens with the number and both seats deal it.
  // A progression's game has no house rule (docs/brief.md, Progression): it deals the number the difficulty prints, and the choice is not shown.
  const resources = useStartingResources(difficulty, from?.startingResources ?? null);
  const startingResources = deal ? undefined : resources.dealt;
  function changeDifficulty(next: Difficulty): void {
    setDifficulty(next);
    resources.reset();
  }
  const briefingDecks = useBriefingDecks(campaign?.saga ?? false, undefined, held && deal ? { id: held.progression.id, list: held.progression.deckList, through: held.through } : undefined);
  const { savedDecks, candidates } = briefingDecks;

  const casual = useCasualDecks();
  // Online, the waiting room offers Master Burglar once both apps read it: the briefing sends none.
  const burglarOn = briefingBurglarOn(fanMadeShown(), online);
  const mirrorOn = briefingMirrorOn(fanMadeShown(), online, scenarioId ?? "");
  const seats: BriefingSeat[] = useMemo(
    () =>
      Array.from({ length: seatCount }, (_, index) => {
        const deck = savedDecks.find((item) => item.id === picked[index]);
        // The side deck goes with every new deal, empty or not (BriefingSeat).
        return { deckId: deck?.id ?? null, heroes: deck?.heroes ?? [], deck: expand(deck?.cards), side: expand(deck?.side), ...seatMinimum(deck, casual), ...(burglarOn && burglar[index] ? { masterBurglar: burglar[index] } : {}), ...(mirrorOn && mirrorLogs[index] ? { mirrorLog: mirrorLogs[index] } : {}) };
      }),
    [seatCount, savedDecks, picked, casual, burglar, burglarOn, mirrorOn, mirrorLogs],
  );

  // The world is built from the scenario and these codes (the Ring-bearers, every saved deck's heroes, the picked decks' cards), as one
  // string: a deck list read again on focus, or a pick of the same cards, keeps the world instead of loading it again.
  // A progression's briefing also loads the cards of every deck of its list, so each row says what the gate would refuse (loot and the cards set aside included).
  const listed = deal ? briefingDecks.inList : [];
  const codeKey = [...new Set([...candidates.map((card) => card.code), ...savedDecks.flatMap((deck) => deck.heroes), ...listed.flatMap((deck) => [...deck.cards, ...deck.side].map((card) => card.code)), ...seats.flatMap((seat) => [...seat.deck, ...(seat.side ?? []), ...(seat.masterBurglar ? [MASTER_BURGLAR] : [])])])].sort().join("\0");
  const world = useMemo(() => {
    if (!campaign || !scenario) return null;
    return loadWorld(catalog, campaign, scenario, EFFECTS, codeKey === "" ? [] : codeKey.split("\0"));
  }, [catalog, campaign, scenario, codeKey]);

  // The decks the deal's gate refuses, read with the gate's own helpers: the seat a deck would deal (heroes, deck, set aside, loot) against the pool of the step.
  const later = useMemo(() => {
    if (!world || !deal) return null;
    const packsOf = (code: string) => world.packs?.get(code);
    const seatOf = (deck: SavedDeck) => loadoutOf({ world, seatCount: 1, seats: [{ deckId: deck.id, heroes: deck.heroes, deck: expand(deck.cards), side: expand(deck.side), ...seatMinimum(deck, casual) }], ringBearer })[0] ?? { heroes: deck.heroes, deck: [] };
    return laterCards(briefingDecks.inList, seatOf, deal.pool, packsOf);
  }, [world, deal, briefingDecks.inList, casual, ringBearer]);
  const decks = later ? withLaterCards(briefingDecks, later, (count) => w.progDeckRefused({ count })) : briefingDecks;

  const input: StandaloneInput | null = useMemo(() => (world ? { world, seatCount, seats, ringBearer, difficulty, startingResources, pool: deal?.pool } : null), [world, seatCount, seats, ringBearer, difficulty, startingResources, deal]);
  const result = useMemo(() => (input ? standaloneBriefing(input) : null), [input]);
  const facts = useMemo(() => (world ? scenarioFacts(world, difficulty, "standalone") : null), [world, difficulty]);
  const codes = useMemo(() => (world ? dealtCodes(world.scenario) : new Set<string>()), [world]);

  // The choices a sign-in's return gives back: the deck is picked again by its id, as Play again picks one.
  function restoreOnline(choices: BriefingChoices): void {
    setOnline(true);
    changeDifficulty(choices.difficulty);
    resources.pick(choices.startingResources ?? null);
    setPicked([choices.deckId, null]);
    setRingBearer(choices.ringBearer);
    setTableOptions({ openHands: choices.openHands, spectators: choices.spectators, isPublic: choices.isPublic, announce: choices.announce });
  }

  // A progression the device does not hold has no Release order to go back to: Back goes to Campaigns.
  const toRelease = progressionId !== "" && read?.kind !== "missing";
  const frame = {
    testID: "standalone-briefing",
    scenarioId,
    backLabel: toRelease ? w.progReleaseOrder : progressionId ? w.tabCampaigns : w.tabScenarios,
    onBack: () => goBack(router, toRelease ? { pathname: "/progression/[progressionId]", params: { progressionId } } : progressionId ? "/" : "/scenarios"),
    ...(booklet ? { onBooklet: () => router.push({ pathname: "/booklet/[id]", params: booklet }) } : {}),
  } as const;
  if (!campaign || !scenario || !world || !input || !result || !facts) {
    return (
      <BriefingScreen {...frame} banner={null}>
        <BodyText tone="danger" className="mt-4">
          {w.briefingNotHere}
        </BodyText>
      </BriefingScreen>
    );
  }
  // A progression the device does not hold, or a quest it does not offer now (locked, or coming later): no deal. The quest and the way on are named.
  if (progressionId && (!held || !deal)) {
    const quest = questName(world.scenario.id, held?.nightmare === true, w);
    const earlier = held?.opensAfter ?? null;
    const earlierName = earlier ? questName(earlier.scenarioId, earlier.nightmare, w) : "";
    const primary = earlier ? (
      <PrimaryButton testID="briefing-progression-play" label={w.progPlay({ quest: earlierName })} onPress={() => held && router.replace({ pathname: "/standalone/briefing/[scenarioId]", params: playParams(user, held.progression, earlier.scenarioId, { nightmare: earlier.nightmare }) })} />
    ) : held ? null : (
      <PrimaryButton testID="briefing-progression-campaigns" label={w.progToCampaigns} onPress={() => leaveToTab(router, "/")} />
    );
    const release = held ? <TextButton testID="briefing-progression-release" label={w.progReleaseOrder} tone="accent" onPress={() => router.replace({ pathname: "/progression/[progressionId]", params: { progressionId } })} /> : null;
    return (
      <BriefingScreen {...frame} banner={<ScenarioBanner facts={facts} eyebrow={held ? w.progBriefingEyebrow({ name: held.progression.name, step: stepName }) : w.briefingEyebrowStandalone({ number: facts.number })} scenarioId={world.scenario.id} />}
        bar={
          // In the expanded right pane the button starts the bar, as Deal's does (DealLayout).
          size === "expanded" && primary ? (
            <DealLayout notes={<View className="items-start">{release}</View>} action={primary} />
          ) : (
            <View className={size === "compact" ? "gap-1" : "items-start gap-1"}>
              {primary}
              {release}
            </View>
          )
        }
      >
        <BodyText tone={held ? "muted" : "danger"} className="mt-4" testID="briefing-progression-closed">
          {held ? (earlier ? w.progQuestOpensAfter({ quest, earlier: earlierName }) : w.progQuestNotOpen) : w.progMissing}
        </BodyText>
      </BriefingScreen>
    );
  }

  const ready = world;
  const nameOf = (code: string) => shownName(code, ready.cards.get(code)?.name ?? code);

  function pick(seat: number, deckId: string): void {
    setPicked((current) => current.map((item, index) => (index === seat ? deckId : item)));
    // Another deck has other heroes: the player states the win and picks the hero again.
    setBurglar((current) => current.map((item, index) => (index === seat ? null : item)));
  }

  function onDeal(): void {
    if (!result?.dealable || !scenario) return;
    const loadout: StandaloneLoadout = {
      scenarioId: scenario.id,
      difficulty,
      ...(startingResources !== undefined ? { startingResources } : {}),
      seats: seats.map(storedSeat),
      ringBearer,
      ...(deal ? { progression: deal.tag } : {}),
    };
    const pool = deal?.pool;
    try {
      const dealt = dealStandalone(newStandaloneId(), ready, seatCount, loadout, dealSeed(), Date.now(), pool);
      if (!dealt.ok) {
        setDealError(dealt.briefing.problems.map((problem) => problem.message).join(" "));
        return;
      }
      writeStandaloneDealt(user, dealt.game);
      router.replace({ pathname: "/standalone/table/[gameId]", params: { gameId: dealt.game.id } });
    } catch (error: unknown) {
      setDealError(error instanceof Error ? error.message : wordsNow().briefingDealFailed);
    }
  }

  const beta = live ? <Chip testID="online-beta" label={w.onBetaOnline} tone="accent" /> : undefined;
  const players = live ? (
    <Segmented
      options={[...SEAT_WORDS, w.onOnlineWord]}
      value={online ? w.onOnlineWord : seatWord(chosenSeats)}
      onChange={(next) => {
        setOnline(next === w.onOnlineWord);
        if (next !== w.onOnlineWord) setSeatCount(seatCountOf(next as (typeof SEAT_WORDS)[number]));
      }}
      testIDPrefix="seats"
      stretch={!wide}
      words={seatWords(w)}
      accessibilityLabel={w.briefingHowYouPlay}
    />
  ) : (
    <Segmented options={SEAT_WORDS} value={seatWord(seatCount)} onChange={(next) => setSeatCount(seatCountOf(next))} testIDPrefix="seats" stretch={!wide} words={seatWords(w)} accessibilityLabel={w.briefingPlayersLabel} />
  );

  return (
    <BriefingScreen
      {...frame}
      campaignCard={world.scenario.campaignCard}
      stages={world.scenario.stages}
      banner={<ScenarioBanner facts={facts} eyebrow={held ? w.progBriefingEyebrow({ name: held.progression.name, step: stepName }) : w.briefingEyebrowStandalone({ number: facts.number })} scenarioId={world.scenario.id} />}
      bar={
        online && seats[0] ? (
          <OnlineBar scenarioId={world.scenario.id} world={ready} difficulty={difficulty} startingResources={startingResources} seat={seats[0]} ringBearer={ringBearer} options={tableOptions} problems={result.problems} dealable={result.dealable} />
        ) : (
          <DealBar problems={result.problems} dealError={dealError} dealable={result.dealable} onDeal={onDeal} />
        )
      }
      aside={<EncounterDetails facts={facts} codes={codes} />}
    >
      {progressionId === "" ? <QuestNote scenarioId={world.scenario.id} /> : null}
      {wide ? (
        <ChoiceLine title={<Section title={w.briefingPlayers} />} control={players} aside={beta} />
      ) : (
        <>
          {/* On a small phone the switch says what it is by its choices. */}
          {small ? <View className="mt-3" /> : <Section title={w.briefingPlayers} className="mt-4" right={beta} />}
          {players}
          {small && online && beta ? <View className="mt-2 flex-row">{beta}</View> : null}
        </>
      )}
      {live ? <OnlineReturn scenarioId={world.scenario.id} restore={restoreOnline} /> : null}
      <DifficultyPicker facts={facts} difficulty={difficulty} onDifficulty={changeDifficulty} nightmare={isNightmarePlayable(world.scenario.id) && (offered ? offered.includes("Nightmare") : true)} fixed={nightmareOnly} startingResources={deal ? undefined : resources.shown} onStartingResources={resources.pick} />
      {seats.map((seat, index) => (
        <SeatPicker
          key={index}
          index={index}
          seatCount={seatCount}
          decks={decks}
          picked={seat.deckId}
          heroes={seat.heroes}
          fallen={[]}
          needsRingBearer={result.needsRingBearer}
          saga={campaign.saga}
          ringBearer={ringBearer}
          onPick={(deckId) => pick(index, deckId)}
          onRingBearer={setRingBearer}
          nameOf={nameOf}
          taken={deal ? takenBy(seats, index) : undefined}
          mirror={mirrorOn ? { logs: mirrorLogs[index] ?? {}, prefilled: from == null && typedLogs[index] == null && Object.keys(earlier[index] ?? {}).length > 0, onChange: (logs) => setTypedLogs((current) => current.map((item, at) => (at === index ? logs : item))) } : undefined}
          burglar={burglarChoice(burglarOn, masterBurglarHeroes(seat.heroes, ready.cards), seat.masterBurglar, (hero) => setBurglar((current) => current.map((item, at) => (at === index ? hero : item))))}
        />
      ))}
      {online ? <TableOptionsSection options={tableOptions} onChange={setTableOptions} /> : null}
    </BriefingScreen>
  );
}

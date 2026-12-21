// The briefing of a standalone game (src/campaign/standalone.ts): the scenario, the seats, the difficulty, one saved deck
// per seat and the Ring-bearer slot. No log, no checklist, no penalty, no boon or burden. Deal writes a new game and
// opens its table. `from` names a finished game whose seats, decks and difficulty are picked again (Play again).
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";

import { dealtCodes } from "../../../groups/scenario-sets";
import { scenarioFacts, storedSeat, type BriefingSeat } from "../../../../campaign/briefing";
import { dealStandalone, standaloneBriefing, type StandaloneInput, type StandaloneLoadout } from "../../../../campaign/standalone";
import { MASTER_BURGLAR, masterBurglarHeroes } from "../../../../campaign/loadout";
import { MIRROR_SCENARIO, prefillMirrorLogs, type MirrorLogs } from "../../../../campaign/alep-standalone/mirror-log";
import { isNightmarePlayable } from "../../../../campaign/playable";
import { loadWorld } from "../../../../campaign/world";
import type { Difficulty } from "../../../../catalog/scenario-data";
import { EFFECTS } from "../../../../effects";
import { ChoiceLine } from "../../../briefing/choice-line";
import { BriefingScreen, DealBar, DifficultyPicker, EncounterDetails, expand, ScenarioBanner } from "../../../briefing/parts";
import { useBriefingDecks } from "../../../briefing/briefing-decks";
import { SeatPicker } from "../../../briefing/seat-picker";
import { seatMinimum, useCasualDecks } from "../../../deck/minimum";
import { useStartingResources } from "../../../briefing/starting-resources";
import { bookletOf, campaignOfScenario, scenarioOf } from "../../../data/campaign-data";
import { wordsNow, useWords, type Words } from "../../../../ui/words";
import { useSizeClass } from "../../../../ui/use-size-class";
import { BodyText, Chip, Section, Segmented } from "../../../kit/chrome";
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

export default function StandaloneBriefing() {
  const router = useRouter();
  const w = useWords();
  const wide = useSizeClass().size !== "compact";
  const params = useLocalSearchParams<{ scenarioId: string; from?: string; table?: string }>();
  const scenarioId = routeCode(params.scenarioId);
  const fromId = routeCode(params.from);
  const { catalog, user } = useDatabases();

  // Play again: the finished game's choices, read once. A deck deleted since is simply not picked.
  const previous = useMemo(() => (fromId ? (readStandalone(user, fromId)?.game ?? null) : null), [user, fromId]);
  const from = previous?.loadout ?? null;
  const [chosenSeats, setSeatCount] = useState<1 | 2>(previous?.seatCount ?? 1);
  // Online (docs/brief.md, Screens): one local seat, the other is at another device. Offered only where online play is live.
  const live = onlinePlayLive();
  // The public tables' Open a table links here with `table=public`: the Online choice with a public table. The Play online card's Open a table links with `table=private`: the Online choice with a private one.
  const wantsPublic = params.table === "public";
  const [online, setOnline] = useState(live && (wantsPublic || params.table === "private"));
  const [tableOptions, setTableOptions] = useState<TableOptions>({ openHands: false, spectators: false, isPublic: wantsPublic, announce: false });
  const seatCount = online ? 1 : chosenSeats;
  const [difficulty, setDifficulty] = useState<Difficulty>(from?.difficulty ?? "Normal");
  // The house rule's number (starting-resources.ts): Play again picks the earlier game's again, and a change of difficulty puts it back to the printed one. Online, the table opens with the number and both seats deal it.
  const resources = useStartingResources(difficulty, from?.startingResources ?? null);
  const startingResources = resources.dealt;
  function changeDifficulty(next: Difficulty): void {
    setDifficulty(next);
    resources.reset();
  }
  const [picked, setPicked] = useState<readonly (string | null)[]>(() => [from?.seats[0]?.deckId ?? null, from?.seats[1]?.deckId ?? null]);
  const [ringBearer, setRingBearer] = useState<string | null>(from?.ringBearer ?? null);
  // The hero each seat attaches Master Burglar to when the player states the win it needs (503071:A:2); null for none. Play again keeps it.
  const [burglar, setBurglar] = useState<readonly (string | null)[]>(() => [from?.seats[0]?.masterBurglar ?? null, from?.seats[1]?.masterBurglar ?? null]);
  // The Mirror log of each seat (The Mirror of Galadriel): Play again keeps the finished game's, else it starts from the newest finished game of the scenario, offline or online (src/campaign/alep-standalone/mirror-log.ts, prefillMirrorLogs).
  // The newest finished game's logs are read after the first paint (the read writes the queued runs first), so a render reads no database: until it answers, the logs are empty.
  const earlier = useOpenedAfterPaint(scenarioId === MIRROR_SCENARIO ? scenarioId : null, () => null, () => prefillMirrorLogs(listMirrorResults(user), 2)) ?? NO_LOGS;
  // What the player changed in each seat's log; a seat they left alone shows the finished game's (Play again) or the earlier game's.
  const [typedLogs, setTypedLogs] = useState<readonly (MirrorLogs | null)[]>([null, null]);
  const mirrorLogs: readonly MirrorLogs[] = [0, 1].map((at) => typedLogs[at] ?? from?.seats[at]?.mirrorLog ?? (from ? {} : (earlier[at] ?? {})));
  const [dealError, setDealError] = useState<string | null>(null);

  const scenario = scenarioId ? scenarioOf(scenarioId) : null;
  // The box the scenario is printed in decides the campaign flags (saga, booklet) a standalone game follows.
  const campaign = scenarioId ? campaignOfScenario(scenarioId) : null;
  // A cycle's scenario has no booklet to open.
  const booklet = campaign ? bookletOf(campaign.id, scenarioId) : null;
  const briefingDecks = useBriefingDecks(campaign?.saga ?? false);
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
  const codeKey = [...new Set([...candidates.map((card) => card.code), ...savedDecks.flatMap((deck) => deck.heroes), ...seats.flatMap((seat) => [...seat.deck, ...(seat.side ?? []), ...(seat.masterBurglar ? [MASTER_BURGLAR] : [])])])].sort().join("\0");
  const world = useMemo(() => {
    if (!campaign || !scenario) return null;
    return loadWorld(catalog, campaign, scenario, EFFECTS, codeKey === "" ? [] : codeKey.split("\0"));
  }, [catalog, campaign, scenario, codeKey]);

  const input: StandaloneInput | null = useMemo(() => (world ? { world, seatCount, seats, ringBearer, difficulty, startingResources } : null), [world, seatCount, seats, ringBearer, difficulty, startingResources]);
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

  const frame = {
    testID: "standalone-briefing",
    scenarioId,
    backLabel: w.tabScenarios,
    onBack: () => goBack(router, "/scenarios"),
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

  const ready = world;
  const nameOf = (code: string) => ready.cards.get(code)?.name ?? code;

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
    };
    try {
      const dealt = dealStandalone(newStandaloneId(), ready, seatCount, loadout, dealSeed(), Date.now());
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
      banner={<ScenarioBanner facts={facts} eyebrow={w.briefingEyebrowStandalone({ number: facts.number })} scenarioId={world.scenario.id} />}
      bar={
        online && seats[0] ? (
          <OnlineBar scenarioId={world.scenario.id} world={ready} difficulty={difficulty} startingResources={startingResources} seat={seats[0]} ringBearer={ringBearer} options={tableOptions} problems={result.problems} dealable={result.dealable} />
        ) : (
          <DealBar problems={result.problems} dealError={dealError} dealable={result.dealable} onDeal={onDeal} />
        )
      }
      aside={<EncounterDetails facts={facts} codes={codes} />}
    >
      {wide ? (
        <ChoiceLine title={<Section title={w.briefingPlayers} />} control={players} aside={beta} />
      ) : (
        <>
          <Section title={w.briefingPlayers} className="mt-4" right={beta} />
          {players}
        </>
      )}
      {live ? <OnlineReturn scenarioId={world.scenario.id} restore={restoreOnline} /> : null}
      <DifficultyPicker facts={facts} difficulty={difficulty} onDifficulty={changeDifficulty} nightmare={isNightmarePlayable(world.scenario.id)} startingResources={resources.shown} onStartingResources={resources.pick} />
      {seats.map((seat, index) => (
        <SeatPicker
          key={index}
          index={index}
          seatCount={seatCount}
          decks={briefingDecks}
          picked={seat.deckId}
          heroes={seat.heroes}
          fallen={[]}
          needsRingBearer={result.needsRingBearer}
          saga={campaign.saga}
          ringBearer={ringBearer}
          onPick={(deckId) => pick(index, deckId)}
          onRingBearer={setRingBearer}
          nameOf={nameOf}
          mirror={mirrorOn ? { logs: mirrorLogs[index] ?? {}, prefilled: from == null && typedLogs[index] == null && Object.keys(earlier[index] ?? {}).length > 0, onChange: (logs) => setTypedLogs((current) => current.map((item, at) => (at === index ? logs : item))) } : undefined}
          burglar={burglarChoice(burglarOn, masterBurglarHeroes(seat.heroes, ready.cards), seat.masterBurglar, (hero) => setBurglar((current) => current.map((item, at) => (at === index ? hero : item))))}
        />
      ))}
      {online ? <TableOptionsSection options={tableOptions} onChange={setTableOptions} /> : null}
    </BriefingScreen>
  );
}

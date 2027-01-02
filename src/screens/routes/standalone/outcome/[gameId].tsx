// The end of a standalone game. Won: Victory and the score (ltp.scoring); there is no campaign card, so nothing to choose.
// Lost: Defeat and the reason. Under either, the game's details (game-report.tsx): the stage reached, the heroes, the score's parts. The result asks for nothing, but it is final only when the player leaves it:
// leaving the screen any way (Done, Play again, Back, the phone's back gesture) writes it (the game's result and its run, settleStandalone), so a relaunch before that opens the same result again. Undo takes back
// the move that ended the game and returns to the table, with nothing written. Done returns to the scenarios, and Play again opens a new briefing with the same
// seats, decks and difficulty. A game already finished (opened from History) shows its stored result and the same details, written with it (history/kept-report.ts),
// with when it was played, its Share button and the feats its run earned. A game dealt for a progression (its loadout's tag) says whether the win counts and what comes next
// (progression/outcome-panel.tsx): its Done is the next quest of the progression, or the Release order screen, and Play again keeps the progression.
import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useEffectEvent, useMemo, useRef, useState, type ComponentRef } from "react";
import { View } from "react-native";

import { gameReport } from "../../../../campaign/report";
import { factsJobOf } from "../../../../campaign/run-facts/play-facts-job";
import { contextOf } from "../../../../campaign/session";
import { finishStandalone, startOfStandalone } from "../../../../campaign/standalone";
import { standaloneRunId } from "../../../../campaign/runs";
import { gameIsOn } from "../../../../campaign/resolution-view";
import { ActionBar, BodyText, Label, NavBar, OutcomeTitle, PrimaryButton, Screen, ScreenScroll, StatTile, TextButton, TwoPane } from "../../../kit/chrome";
import { useSizeClass } from "../../../../ui/use-size-class";
import { useMovedFocus } from "../../../../ui/use-open-focus";
import { useTurning } from "../../../../ui/orientation/use-turning";
import { useOutcomeSting } from "../../../kit/outcome-sting";
import { GameReportView } from "../../../campaign/game-report";
import { FeatsEarned } from "../../../feats/earned-group";
import { GameShare } from "../../../feats/share/game-share";
import { scenarioName } from "../../../data/campaign-data";
import { judgedRun } from "../../../../campaign/progression/judge";
import { useGameProgression } from "../../../progression/heading";
import { ProgressionOutcomePanel } from "../../../progression/outcome-panel";
import { playParams } from "../../../progression/play-link";
import { questName } from "../../../progression/step-words";
import { packsParam } from "../../../pool/filter";
import { useProgressionOutcome, type GameOfProgression } from "../../../progression/use-outcome";
import { useDatabases } from "../../../data/databases";
import { featsOfRun, heroOfWorld } from "../../../data/feat-store";
import { readRun } from "../../../data/run-store";
import { editSavedDeck } from "../../../deck/draft";
import { deckFaces, readDeck, type SavedDeck } from "../../../deck/store";
import { keptReport, playedLine } from "../../../history/kept-report";
import { goBack } from "../../../nav/go-back";
import { routeCode } from "../../../nav/route-code";
import { comparisonLossNote } from "../../../../play/readouts/against-the-shadow/amon-din";
import { massingLoss } from "../../../../play/readouts/eorl/massing";
import { settleStandalone, unsettledRunOf } from "../../../session/standalone-open";
import { usePlayFacts } from "../../../session/use-play-facts";
import { standaloneStore, useStandaloneSession } from "../../../session/standalone-session";
import { ResultUndo } from "../../../table/result-undo";
import { outcomeLines } from "../../../history/standalone-words";
import { useWords } from "../../../../ui/words";
import { leaveToTab } from "../../../nav/to-tab";

export default function StandaloneOutcome() {
  const router = useRouter();
  const w = useWords();
  const { size, short } = useSizeClass();
  const params = useLocalSearchParams<{ gameId: string }>();
  const gameId = routeCode(params.gameId);
  const { catalog, user } = useDatabases();
  const session = useStandaloneSession(gameId);
  const finished = useMemo(() => (session?.ok ? finishStandalone(session.stored, session.world, session.game) : (session?.stored ?? null)), [session]);
  const ended = session?.ok === true && finished?.result != null;
  // Out of the table's landscape a phone is still turning: the page is drawn alone until it stands, and the sting comes with the title.
  const turning = useTurning();
  const titleRef = useRef<ComponentRef<typeof View>>(null);
  useMovedFocus(titleRef, String(turning));
  useOutcomeSting(turning ? null : (finished?.result?.outcome ?? null));
  const pendingRun = () => {
    const run = session?.ok ? unsettledRunOf(user, session) : null;
    return run ? { run, log: null } : null;
  };
  // What happened in the game, for the feats: replayed after this screen's first paint, a few milliseconds a frame (docs/architecture.md, Persistence).
  usePlayFacts(user, ended, () => {
    const active = session?.ok ? session.stored.active : null;
    // The game is written when the player leaves: the feats it earns are told from the run this screen will write (feat-store.ts, previewFeats).
    return session?.ok && active ? { runId: standaloneRunId(session.stored.id), job: () => factsJobOf(active, startOfStandalone(session.stored, session.world), contextOf(session.world)), hero: heroOfWorld(session.world), preview: pendingRun } : null;
  });
  // A game reopened from History (its result written, its open game gone): its run and the feats the run earned, read once.
  const kept = useMemo(() => {
    if (ended || !finished?.result) return null;
    const run = readRun(user, standaloneRunId(finished.id));
    const faces = deckFaces(catalog, run?.heroes.flat() ?? []);
    return { run, feats: run ? featsOfRun(user, run.id) : [], report: keptReport(finished.result, run, (code) => faces.get(code)?.name ?? code, w) };
  }, [ended, finished, user, catalog, w]);
  // A game dealt for a progression: its tag, and its own run (not written until the screen is left), which the judge reads as one more win.
  const tag = finished?.loadout?.progression ?? null;
  const progressionGame: GameOfProgression | null = useMemo(() => (tag && finished?.result && finished.loadout ? { tag, scenarioId: finished.scenarioId, result: finished.result.outcome, difficulty: finished.loadout.difficulty } : null), [tag, finished]);
  const pendingJudged = useMemo(() => {
    const run = ended && session?.ok ? unsettledRunOf(user, session) : null;
    return run ? judgedRun(run) : null;
  }, [ended, session, user]);
  const live = useProgressionOutcome(progressionGame, pendingJudged);
  // Add new cards leaves for the deck editor, which writes the run: the outcome read before that stays on screen for the way back.
  const [latched, setLatched] = useState<typeof live>(null);
  const progressed = latched ?? live;
  // The decks the game was played with that the device still holds: each can take the next step's new cards.
  const seatDecks = useMemo(() => {
    const ids = [...new Set((finished?.loadout?.seats ?? []).flatMap((seat) => (seat.deckId ? [seat.deckId] : [])))];
    return tag ? ids.flatMap((id) => readDeck(user, id) ?? []) : [];
  }, [finished, tag, user]);
  // The progression the game was dealt for, while the device holds it: a deleted one leaves an ordinary standalone game (no Release order to go to, no tag to keep).
  const tagId = tag ? tag.id : null;
  const scenarioOfGame = finished ? finished.scenarioId : "";
  const gameProgression = useGameProgression(tagId, scenarioOfGame, finished?.loadout?.difficulty ?? "Normal", w);
  const held = gameProgression ? gameProgression.progression : null;
  const progressionHref = held ? ({ pathname: "/progression/[progressionId]", params: { progressionId: held.id } } as const) : null;
  // The details of the game: read from its final state while it is at hand, else the ones kept with its result.
  const report = useMemo(() => (session?.ok && finished?.result ? gameReport(session.game, session.world.cards, session.destroyedHeroes) : (kept?.report ?? null)), [session, finished, kept]);
  const played = kept?.run ? playedLine(kept.run, w) : null;
  const runId = session?.ok ? standaloneRunId(session.stored.id) : (kept?.run?.id ?? null);
  // The store of the game that just ended, for Undo only: it takes the last move back and writes the shorter game, as the table's Undo does.
  const opened = useMemo(() => (session?.ok ? standaloneStore(session, user) : null), [session, user]);
  // Leaving the result makes it final: the game's result and its one run (History) are written, the run dated to the move that ended the game. A reopened outcome writes nothing more (its run exists, and a second write changes nothing).
  const settle = () => {
    if (ended && session?.ok) settleStandalone(user, session);
  };
  // Any leave that is not Undo's own settles: Done, Play again and Back call it at once, and the screen losing focus (the phone's back gesture, a swipe) calls it once more, which writes nothing new.
  const undoing = useRef(false);
  const settleOnLeave = useEffectEvent(() => {
    if (!undoing.current) settle();
  });
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    undoing.current = false;
    return () => settleOnLeave();
  }, [focused]);
  // Undo went back over the move that ended the game, or a move after it: back to the table once the game is on again, with the route param that tells it (`landing=undo`).
  const undone = () => {
    if (!opened || !session?.ok || !gameId || !gameIsOn(opened.store.getState().game, session.world)) return;
    undoing.current = true;
    router.replace({ pathname: "/standalone/table/[gameId]", params: { gameId, landing: "undo" } });
  };
  // Encounter at Amon Dîn's comparison loss says the two counts, and Mustering of the Rohirrim's loss the empty Massing deck, as the Defeat sheet did (null for any other loss).
  const counts = session?.ok ? (comparisonLossNote(session.game) ?? massingLoss(session.game)) : null;
  const back = <NavBar onBack={() => { settle(); goBack(router, progressionHref ?? "/scenarios"); }} backTestID="outcome-back" backLabel={progressionHref ? w.progReleaseOrder : w.tabScenarios} />;

  if (turning) {
    const outcome = finished?.result?.outcome;
    return (
      <Screen testID="standalone-outcome" scene={outcome === "won" ? "victory" : outcome === "lost" ? "ember" : "calm"}>
        {null}
      </Screen>
    );
  }

  if (!gameId || !finished || (!session?.ok && !finished.result)) {
    return (
      <Screen testID="standalone-outcome" scene="calm">
        {back}
        <BodyText tone="muted" testID="outcome-closed">
          {w.outcomeNotOpen}
        </BodyText>
      </Screen>
    );
  }

  const result = finished.result;
  if (!result) {
    return (
      <Screen testID="standalone-outcome" scene="calm">
        <NavBar onBack={() => goBack(router, { pathname: "/standalone/table/[gameId]", params: { gameId } })} backTestID="outcome-table" backLabel={w.navTable} />
        <BodyText tone="muted">{w.outcomeNotOver}</BodyText>
      </Screen>
    );
  }

  const won = result.outcome === "won";
  const done = () => {
    settle();
    if (progressionHref) router.replace(progressionHref);
    else leaveToTab(router, "/scenarios");
  };
  const playAgain = () => {
    settle();
    router.replace({ pathname: "/standalone/briefing/[scenarioId]", params: held ? { scenarioId: finished.scenarioId, from: finished.id, progression: held.id } : { scenarioId: finished.scenarioId, from: finished.id } });
  };
  // A win that counts offers the next quest of the progression as the one primary; the Release order screen is the text button under it.
  const next = progressed?.outcome.next ?? null;
  const playNext = () => {
    if (!next || !held) return;
    settle();
    // The briefing opens with the seats, decks and difficulty of the game just played.
    router.replace({ pathname: "/standalone/briefing/[scenarioId]", params: playParams(user, held, next.scenarioId, { from: finished.id, nightmare: next.nightmare }) });
  };

  // A win that finished a step: the next step's new cards go into a deck of the game. The editor opens on Add cards, on the packs that step opens, and comes back here.
  const newPacks = held && progressed?.outcome.stepDone?.following && progressed.outcome.stepDone.following.cards.names.length > 0 ? packsParam(progressed.outcome.stepDone.following.packs) : null;
  const addCards = (deck: SavedDeck) => {
    if (!newPacks) return;
    setLatched(progressed);
    settle();
    editSavedDeck(deck);
    router.push({ pathname: "/deck/[id]", params: { id: deck.id, add: newPacks } });
  };

  const titleBlock = (
    <>
      <OutcomeTitle won={won} scenario={scenarioName(finished.scenarioId)} testID="outcome-title" headerRef={titleRef} />
      {played ? (
        <Label className="mt-1 text-center" testID="outcome-played">
          {played}
        </Label>
      ) : null}
    </>
  );
  const panel = progressed ? <ProgressionOutcomePanel outcome={progressed.outcome} name={progressed.progression.name} nextName={next ? questName(next.scenarioId, next.nightmare, w) : null} campaignName={progressed.campaignName} /> : null;
  const linesBlock =
    result.outcome === "won" ? (
      // The score as the numbers the player watches: score, completed rounds, victory points (ltp.scoring).
      <View className="mt-4" testID="outcome-lines">
        <View className="flex-row gap-2">
          <StatTile label={w.resScore} value={String(result.score.score)} />
          <StatTile label={w.resRounds} value={String(result.score.rounds)} />
          <StatTile label={w.resVictoryPoints} value={String(result.score.victoryPoints)} />
        </View>
        <Label className="mt-2 text-center">{w.resLowerBetter}</Label>
      </View>
    ) : (
      <View className={short ? "mt-2 gap-1" : "mt-6 gap-1"} testID="outcome-lines">
        {outcomeLines(result, counts ?? report?.lossReason, w, report != null).map((line) => (
          <BodyText key={line} tone="muted" className="text-center">
            {line}
          </BodyText>
        ))}
      </View>
    );

  const twoPane = size === "expanded" && report != null;
  // Under a sheet's button the words are centred; in the report's pane they start where it does.
  const rows = twoPane ? "justify-start" : "justify-center";
  const column = twoPane ? "items-start" : "items-center";
  const undo = opened ? <ResultUndo store={opened.store} testID="outcome-undo" onUndone={undone} /> : null;
  const again = <TextButton label={w.outcomePlayAgain} testID="outcome-again" tone="accent" onPress={playAgain} />;
  // A short window (a phone on its side) puts Play again and Undo side by side under Done: stacked, the three buttons fill half the screen.
  const actions = (
    <>
      {next ? <PrimaryButton label={w.progPlay({ quest: questName(next.scenarioId, next.nightmare, w) })} testID="outcome-next" onPress={playNext} /> : <PrimaryButton label={w.doneButton} testID="outcome-done" onPress={done} />}
      {next ? (
        <View className={short ? `mt-1 flex-row flex-wrap items-center ${rows} gap-x-4` : `mt-1 ${column}`}>
          {newPacks ? seatDecks.map((deck) => <TextButton key={deck.id} label={w.progOutcomeAddCards({ deck: deck.name })} testID={`outcome-add-cards-${deck.id}`} tone="accent" onPress={() => addCards(deck)} />) : null}
          <TextButton label={w.progReleaseOrder} testID="outcome-release" tone={newPacks && seatDecks.length > 0 ? "muted" : "accent"} onPress={done} />
        </View>
      ) : null}
      {short ? (
        <View className={`mt-1 flex-row items-center ${rows} gap-4`}>
          {again}
          {undo}
        </View>
      ) : (
        <View className={`mt-1 ${column}`}>
          {again}
          {undo}
        </View>
      )}
    </>
  );
  const feats =
    ended || kept?.run ? (
      <>
        <GameShare runId={runId} pending={pendingRun} />
        <FeatsEarned runId={runId} pending={pendingRun} kept={kept?.feats ?? null} onOpenHistory={(history) => router.push({ pathname: "/history", params: { kind: history.kind, game: history.refId } })} />
      </>
    ) : null;

  return (
    <Screen testID="standalone-outcome" scene={won ? "victory" : "ember"}>
      {back}
      {/* Expanded, with the game's details at hand: the title and the numbers at the left, the report in a pane at the right.
          Otherwise (a reopened game keeps only its result; or a phone, or a medium window) one readable column. */}
      {twoPane ? (
        <TwoPane
          kind="supporting"
          side="end"
          start={
            <ScreenScroll top={16} bottom={24} keepPosition>
              {titleBlock}
              {linesBlock}
              {panel}
              {feats}
            </ScreenScroll>
          }
          // The bar stands in the report's pane, so the title and the lines at the left keep the whole height: under a full-width bar a phone on its side cut them off.
          end={
            <>
              <ScreenScroll top={16} bottom={24}>
                <GameReportView report={report} tiles={won} />
              </ScreenScroll>
              <ActionBar align="fill">{actions}</ActionBar>
            </>
          }
        />
      ) : (
        <ScreenScroll top={16} bottom={24} max="readable" align="center" keepPosition>
          {titleBlock}
          {linesBlock}
          {panel}
          {feats}
          {report ? (
            <View className="mt-8">
              <GameReportView report={report} tiles={won} />
            </View>
          ) : null}
        </ScreenScroll>
      )}
      {twoPane ? null : <ActionBar align="sheet">{actions}</ActionBar>}
    </Screen>
  );
}

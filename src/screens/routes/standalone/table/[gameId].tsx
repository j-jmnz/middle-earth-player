// The table of a standalone game: opens the game and keeps each accepted intent in user.db. Back goes to the scenarios.
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert } from "react-native";

import { useWords } from "../../../../ui/words";
import { BodyText, NavBar, Screen } from "../../../kit/chrome";
import { bookletOf, scenarioName } from "../../../data/campaign-data";
import { useDatabases } from "../../../data/databases";
import { goBack } from "../../../nav/go-back";
import { routeCode } from "../../../nav/route-code";
import { landsOnUndo } from "../../../session/choice";
import { startPlayFacts } from "../../../session/play-facts";
import { restartOpenStandalone } from "../../../session/restart-game";
import { continueStandaloneGame, restartStandaloneGame, standaloneStore, useStandaloneSessionAfterPaint } from "../../../session/standalone-session";
import { droppedGame, missingGame, staleClosed } from "../../../session/stale-words";
import { useStaleChoice } from "../../../session/use-stale-choice";
import { StaleSheet } from "../../../table/stale-sheet";
import { TableLoading } from "../../../table/loading";
import { TableView } from "../../../table/view";
import type { TableNav } from "../../../table/table-nav";
import { TableMusic } from "../../../../play/chrome/table-music";
import { useGameProgression } from "../../../progression/heading";

// What a choice answers when the route has no game id: nothing to continue.
const missing = () => ({ ok: false, message: missingGame() }) as const;

export default function StandaloneTableScreen() {
  const router = useRouter();
  const w = useWords();
  const params = useLocalSearchParams<{ gameId: string; landing?: string }>();
  const gameId = routeCode(params.gameId);
  const { catalog, user } = useDatabases();
  // Each choice of the stale sheet runs once after a paint and opens the game again; a refusal stays on the sheet with its sentence (use-stale-choice.ts).
  const choice = useStaleChoice({ continue: () => (gameId ? continueStandaloneGame(catalog, user, gameId) : missing()), restart: () => (gameId ? restartStandaloneGame(catalog, user, gameId) : missing()) });
  // Opened once per game, after the first paint (null until then): the store holds the game from here on, and each accepted intent is
  // written to user.db.
  const session = useStandaloneSessionAfterPaint(gameId, choice.attempt);
  // An Undo made on the outcome opens the table with `landing=undo`: read once into state, then cleared (see the campaign table route). Safe to run again.
  const [landed] = useState(params.landing === "undo");
  useEffect(() => {
    if (params.landing != null) router.setParams({ landing: undefined });
  }, [params.landing, router]);
  // A game dealt for a progression: the menu's first line names the progression and the step (the saved game's tag; the progression may be gone).
  const progressed = useGameProgression(session?.ok ? (session.stored.loadout?.progression?.id ?? null) : null, session?.ok ? session.stored.scenarioId : "", (session?.ok ? session.stored.loadout?.difficulty : undefined) ?? "Normal", w);
  // A game opened again by a choice is not the one an Undo landed on.
  const landing = landsOnUndo(landed, choice.attempt);
  const table = useMemo(() => (session?.ok ? standaloneStore({ ...session, landed: landing }, user) : null), [session, user, landing]);

  if (gameId && (!session || choice.running)) {
    // The replay has not run yet (a miss in the session cache): the table's own frame, so the table replaces it without a jump.
    return <TableLoading onBack={() => goBack(router, "/scenarios")} backLabel={w.tabScenarios} />;
  }
  if (!gameId || !session || !session.ok || !table) {
    const stale = session?.ok === false && session.reason === "stale";
    const sentence = stale ? staleClosed(w) : session?.ok === false && session.reason === "dropped" ? droppedGame(w) : w.tableNoGame;
    const leave = () => goBack(router, "/scenarios");
    return (
      <Screen testID="table" scene="calm">
        <NavBar onBack={leave} backTestID="table-back" backLabel={w.tabScenarios} />
        <BodyText tone="muted" testID="table-closed">
          {sentence}
        </BodyText>
        {stale && gameId ? (
          <StaleSheet
            title={scenarioName(session.stored?.scenarioId ?? "")}
            error={choice.refused}
            moves={session.stored?.active?.intents.length ?? 0}
            standalone
            takenBack={session.takenBack}
            fromCheckpoint={session.fromCheckpoint}
            changes={session.changes}
            onContinue={choice.onContinue}
            onRestart={choice.onRestart}
            onLeave={leave}
          />
        ) : null}
      </Screen>
    );
  }
  // A game of a progression the device holds goes back to its Release order, also on a cold start (goBack falls to this place); any other goes to the Scenarios tab.
  const nav: TableNav = {
    backLabel: progressed ? w.progReleaseOrder : w.tabScenarios,
    backAccessibilityLabel: progressed ? w.progBackToRelease : w.a11yBackToScenarios,
    back: progressed ? { pathname: "/progression/[progressionId]", params: { progressionId: progressed.progression.id } } : "/scenarios",
    outcome: { pathname: "/standalone/outcome/[gameId]", params: { gameId } },
    booklet: bookletOf(session.stored.campaignId, session.stored.scenarioId),
    ...(progressed ? { heading: progressed.heading } : {}),
    // The menu's Restart: the game is resigned and its loadout dealt on a new row, whose table replaces this one (restart-game.ts).
    restart: () =>
      choice.run(() => {
        const restarted = restartOpenStandalone(user, session, table);
        if (!restarted.ok) {
          Alert.alert(restarted.message);
          return restarted;
        }
        const { runId, job, hero } = restarted.facts;
        startPlayFacts(user, runId, job, hero);
        router.replace({ pathname: "/standalone/table/[gameId]", params: { gameId: restarted.id } });
        return null;
      }, (message) => Alert.alert(message)),
  };
  return (
    <>
      <TableMusic store={table.store} />
      <TableView session={session} difficulty={session.stored.loadout?.difficulty ?? null} store={table.store} clock={table.clock} nav={nav} intents={() => table.game().active?.intents ?? null} />
    </>
  );
}

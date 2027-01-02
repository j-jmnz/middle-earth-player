// The table for the open scenario of a campaign save: opens the session and keeps each accepted intent in user.db.
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert } from "react-native";

import { useWords } from "../../../ui/words";
import { BodyText, NavBar, Screen } from "../../kit/chrome";
import { bookletParams, scenarioName } from "../../data/campaign-data";
import { useDatabases } from "../../data/databases";
import { goBack } from "../../nav/go-back";
import { landsOnUndo } from "../../session/choice";
import { startPlayFacts } from "../../session/play-facts";
import { restartOpenSave } from "../../session/restart-game";
import { routeCode } from "../../nav/route-code";
import { TableLoading } from "../../table/loading";
import { TableView } from "../../table/view";
import type { TableNav } from "../../table/table-nav";
import { TableMusic } from "../../../play/chrome/table-music";
import { continueTable, restartTable, sessionStore, useTableSessionAfterPaint } from "../../session/table-session";
import { droppedSave, missingGame, staleClosed } from "../../session/stale-words";
import { useStaleChoice } from "../../session/use-stale-choice";
import { StaleSheet } from "../../table/stale-sheet";

// What a choice answers when the route has no save id: nothing to continue.
const missing = () => ({ ok: false, message: missingGame() }) as const;

export default function TableScreen() {
  const router = useRouter();
  const w = useWords();
  const params = useLocalSearchParams<{ saveId: string; landing?: string }>();
  const saveId = routeCode(params.saveId);
  const { catalog, user } = useDatabases();
  // Each choice of the stale sheet runs once after a paint and opens the save again; a refusal stays on the sheet with its sentence (use-stale-choice.ts).
  const choice = useStaleChoice({ continue: () => (saveId ? continueTable(catalog, user, saveId) : missing()), restart: () => (saveId ? restartTable(catalog, user, saveId) : missing()) });
  // Opened once per save, after the first paint (null until then): the store holds the game from here on, and each accepted intent is
  // written to user.db.
  const session = useTableSessionAfterPaint(saveId, choice.attempt);
  // An Undo made on the Resolution opens the table with `landing=undo`: read once into state (the store must not be built again when the param is cleared), then cleared, so a later show does not land again. The effect is safe to run again.
  const [landed] = useState(params.landing === "undo");
  useEffect(() => {
    if (params.landing != null) router.setParams({ landing: undefined });
  }, [params.landing, router]);
  // A game opened again by a choice is not the one an Undo landed on.
  const landing = landsOnUndo(landed, choice.attempt);
  const table = useMemo(() => (session?.ok ? sessionStore(session, user, landing) : null), [session, user, landing]);

  if (saveId && (!session || choice.running)) {
    // The replay has not run yet (a miss in the session cache): the table's own frame, so the table replaces it without a jump.
    return <TableLoading onBack={() => goBack(router, { pathname: "/path/[saveId]", params: { saveId } })} backLabel={w.navPath} />;
  }
  if (!saveId || !session || !session.ok || !table) {
    const stale = session?.ok === false && session.reason === "stale";
    const sentence = stale ? staleClosed(w) : session?.ok === false && session.reason === "dropped" ? droppedSave(w) : w.tableNoScenario;
    const leave = () => goBack(router, saveId ? { pathname: "/path/[saveId]", params: { saveId } } : "/");
    return (
      <Screen testID="table" scene="calm">
        <NavBar onBack={leave} backTestID="table-back" backLabel={w.navPath} />
        <BodyText tone="muted" testID="table-closed">
          {sentence}
        </BodyText>
        {stale && saveId ? (
          <StaleSheet
            title={scenarioName(session.save?.loadout?.scenarioId ?? "")}
            error={choice.refused}
            moves={session.save?.active?.intents.length ?? 0}
            standalone={false}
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
  const nav: TableNav = {
    backLabel: w.navPath,
    backAccessibilityLabel: w.a11yBackToPath,
    back: { pathname: "/path/[saveId]", params: { saveId } },
    outcome: { pathname: "/resolution/[saveId]", params: { saveId } },
    booklet: bookletParams(session.save.campaignId, session.save.loadout?.scenarioId),
    // The menu's Restart: the game is resigned and dealt again on this save, and the save opens anew (restart-game.ts).
    restart: () =>
      choice.run(() => {
        const restarted = restartOpenSave(user, session, table);
        if (!restarted.ok) {
          Alert.alert(restarted.message);
          return restarted;
        }
        const { runId, job, hero } = restarted.facts;
        startPlayFacts(user, runId, job, hero);
        return { ok: true };
      }, (message) => Alert.alert(message)),
  };
  return (
    <>
      <TableMusic store={table.store} />
      <TableView session={session} difficulty={session.save.loadout?.difficulty ?? null} store={table.store} clock={table.clock} nav={nav} intents={() => table.save().active?.intents ?? null} />
    </>
  );
}

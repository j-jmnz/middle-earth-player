// The result of an online game, for both players (docs/architecture.md, Online session, The screens; docs/brief.md, Screens): Victory with the score or Defeat with the reason, the game's details, the feats the game earned, and
// Done and Play again, and, in a room that reads it, the Thank row. The result asks for nothing and is final when the player leaves it: the run, with the seat that was this device's, is written then (`recordOnlineRun`) and the table's
// copy is deleted. Play again opens a sheet of choices (the next scenario, the same one, the same one harder; Keep the same decks), opens a new waiting room with the choice and tells the room its code and the choice; the other
// player's result then names the choice and offers Join. A room that does not read the choice gets today's Play again: the same scenario, difficulty and deck. Undo is not offered: the room holds the log.
import { useRouter } from "expo-router";
import { useEffect, useEffectEvent, useMemo, useRef, useState, type ComponentRef } from "react";
import { Platform, View } from "react-native";

import { carriedResources, faceOf, onlineConfig, openSpecOf, parseOnlineDeck, type OnlineStore } from "../../campaign/online";
import { foldRounds } from "../../play/store/log/rounds";
import { gameReport } from "../../campaign/report";
import { factsJobOf } from "../../campaign/run-facts/play-facts-job";
import { contextOf } from "../../campaign/session";
import { standaloneResultOf, standaloneStart } from "../../campaign/standalone";
import { ActionBar, BodyText, Label, NavBar, OutcomeTitle, PrimaryButton, Screen, ScreenScroll, StatTile, TextButton } from "../kit/chrome";
import { GameReportView } from "../campaign/game-report";
import { FeatsEarned } from "../feats/earned-group";
import { GameShare } from "../feats/share/game-share";
import { scenarioName } from "../data/campaign-data";
import { useOutcomeSting } from "../kit/outcome-sting";
import { useDatabases } from "../data/databases";
import { heroOfWorld } from "../data/feat-store";
import { onlineRunId, onlineRunOf, recordOnlineRun, type OnlineRunInput } from "../data/online-run";
import { goBack } from "../nav/go-back";
import { outcomeLines } from "../history/standalone-words";
import { usePlayFacts } from "../session/use-play-facts";
import { againChoicesOf } from "./after/choices";
import { PlayAgainSheet, type AgainPick } from "./after/play-again-sheet";
import { ThanksRow } from "./after/thanks-row";
import { useBlocked } from "./after/use-blocked";
import { againChosen } from "./after/words";
import { carryDeck, chosenDeck } from "./chosen";
import { startHosting } from "./host-run";
import { PlayerName } from "./player-name";
import { nonceOf } from "./open-table";
import { dealtOf, onlineTableStore, openedOf } from "./table-store";
import { finishTable } from "./table";
import { useOnlineAccount } from "./use-account";
import { roomOf, seatOfSnapshot, shownOf, useStoreValue } from "./use-store-value";
import { againOffered, notOpenedWords } from "./words";
import { worldForCatalog } from "./world-for";
import { useWords } from "../../ui/words";
import { useMovedFocus } from "../../ui/use-open-focus";
import { useTurning } from "../../ui/orientation/use-turning";
import { leaveToTab } from "../nav/to-tab";

export function OnlineResult({ store, code }: { store: OnlineStore; code: string }) {
  const w = useWords();
  const router = useRouter();
  const { user, catalog } = useDatabases();
  const { io } = useOnlineAccount();
  const shown = useStoreValue(store, shownOf);
  const room = useStoreValue(store, roomOf);
  const seat = useStoreValue(store, seatOfSnapshot);
  const [said, setSaid] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const [sheet, setSheet] = useState(false);
  const dealt = shown ? dealtOf(store) : null;
  const result = useMemo(() => (shown && dealt ? standaloneResultOf(dealt.world, shown) : null), [shown, dealt]);
  const opened = openedOf(store, catalog, shown);
  const table = opened ? onlineTableStore(store, opened.ctx, user, code) : null;
  const report = useMemo(() => (shown && dealt && result ? gameReport(shown, dealt.world.cards, table?.getState().destroyedHeroes) : null), [shown, dealt, result, table]);
  const over = shown !== null && dealt !== null && result !== null;
  const other = room?.seats.find((one) => one.seat !== seat);
  const offered = room?.next ?? null;
  // A room that sent `after` reads the choice of Play again and the thanks; an older room is given Play again as it was.
  const reads = room?.after !== undefined;
  const blocked = useBlocked(io, other?.publicId);
  const choices = useMemo(() => (dealt ? againChoicesOf(room?.scenarioId ?? dealt.world.scenario.id, dealt.difficulty) : []), [dealt, room?.scenarioId]);
  const settled = useRef(false);
  // Out of the table's landscape a phone is still turning: the page is drawn alone until it stands, and the sting comes with the title.
  const turning = useTurning();
  const titleRef = useRef<ComponentRef<typeof View>>(null);
  useMovedFocus(titleRef, String(turning));
  useOutcomeSting(turning ? null : (result?.outcome ?? null));

  // The run of this game as this device writes it, built when asked (never in a render).
  const runInput = (): OnlineRunInput | null => {
    const active = store.session.active;
    if (!shown || !dealt || seat === null) return null;
    return { code, seat, world: dealt.world, loadout: dealt.loadout, state: shown, active, endedAt: Date.now() };
  };
  const pendingRun = () => {
    const input = runInput();
    const run = input ? onlineRunOf(input) : null;
    return run ? { run, log: null } : null;
  };
  usePlayFacts(user, over, () => {
    const input = runInput();
    if (!input || !input.active || !dealt) return null;
    const { loadout, world } = dealt;
    return { runId: onlineRunId(code), job: () => factsJobOf(input.active!, (seed) => standaloneStart(world, 2, loadout, seed), contextOf(world)), hero: heroOfWorld(world), preview: pendingRun };
  });
  // Leaving makes the result final: the run is written and the table's copy goes. A second call writes nothing more.
  const settle = (): void => {
    if (settled.current || !over) return;
    const input = runInput();
    if (!input) return;
    settled.current = true;
    recordOnlineRun(user, input);
    finishTable(user, code);
  };
  const settleOnUnmount = useEffectEvent(settle);
  useEffect(() => () => settleOnUnmount(), []);

  const leave = (): void => {
    settle();
    leaveToTab(router, "/scenarios");
  };
  const join = (): void => {
    if (offered === null) return;
    // The deck this device picked for this table goes to the new one when the player who opened it chose Keep the same decks.
    if (room?.after?.pick?.keep === true) carryDeck(code, offered);
    settle();
    router.replace({ pathname: "/online/[code]", params: { code: offered } });
  };
  // Opens the new waiting room with the same options as this table (private or public, Open hands, Spectators; a public table is not announced on Discord again: it is for these two players). With Keep the same decks the deck this
  // device picked goes with it and the waiting room sends it once the scenario's check passed; with it off, or when the device does not know the deck, the room starts with none (the same game keeps the dealt deck, as before).
  async function again(pick: AgainPick): Promise<void> {
    if (opening || !dealt || seat === null || !room) return;
    const deck = parseOnlineDeck(store.session.deal?.decks[seat]);
    if (!deck) return setSaid(w.onAgainFailed);
    setSaid(null);
    setSheet(false);
    setOpening(true);
    const held = pick.keep ? chosenDeck(code) : null;
    const same = pick.scenarioId === room.scenarioId && pick.difficulty === dealt.difficulty;
    // The house rule number goes with the difficulty it was set for: the same difficulty keeps it, another difficulty is dealt as printed (the number is chosen again in the briefing).
    const carried = carriedResources(dealt, pick.difficulty);
    const config = onlineConfig({ foldRounds, worldFor: worldForCatalog(catalog), nonce: nonceOf(io.random(9)), difficulty: pick.difficulty, openSpec: openSpecOf(pick.scenarioId, pick.difficulty, room.options, room.isPublic, false, carried) });
    const sendNow = !reads || (pick.keep && held?.deckId == null && same);
    const hosting = startHosting({ user, io, config, deck, face: faceOf(dealt.world, 0, deck, room.options.openHands), deckId: held?.deckId ?? null, send: sendNow, kept: held?.deckId != null });
    const done = hosting ? await hosting.done : null;
    setOpening(false);
    if (done?.kind !== "opened") return setSaid(done === null ? w.onAgainFailed : notOpenedWords(done, Platform.OS === "web"));
    store.dispatch({ type: "again", code: done.code, pick });
    settle();
    router.replace({ pathname: "/online/[code]", params: { code: done.code } });
  }

  const back = <NavBar onBack={() => { settle(); goBack(router, "/scenarios"); }} backTestID="online-result-back" backLabel={w.onResultBack} />;
  if (turning) {
    return (
      <Screen testID="online-result" scene={result?.outcome === "won" ? "victory" : result ? "ember" : "calm"}>
        {null}
      </Screen>
    );
  }
  if (!shown || !dealt) {
    return (
      <Screen testID="online-result" scene="calm">
        {back}
        <BodyText tone="muted" testID="online-result-closed">
          {w.onResultClosed}
        </BodyText>
      </Screen>
    );
  }
  if (!result) {
    return (
      <Screen testID="online-result" scene="calm">
        <NavBar onBack={() => goBack(router, { pathname: "/online/table/[code]", params: { code } })} backTestID="online-result-table" backLabel="Table" />
        <BodyText tone="muted" testID="online-result-not-over">
          {w.onResultNotOver}
        </BodyText>
      </Screen>
    );
  }
  const won = result.outcome === "won";
  const runId = onlineRunId(code);
  const lines =
    result.outcome === "won" ? (
      <View className="mt-4" testID="online-result-lines">
        <View className="flex-row gap-2">
          <StatTile label={w.resScore} value={String(result.score.score)} />
          <StatTile label={w.resRounds} value={String(result.score.rounds)} />
          <StatTile label={w.resVictoryPoints} value={String(result.score.victoryPoints)} />
        </View>
        <Label className="mt-2 text-center">{w.onLowerScoreBetter}</Label>
      </View>
    ) : (
      <View className="mt-6 gap-1" testID="online-result-lines">
        {outcomeLines(result, report?.lossReason, w, report != null).map((line) => (
          <BodyText key={line} tone="muted" className="text-center">
            {line}
          </BodyText>
        ))}
      </View>
    );
  return (
    <Screen testID="online-result" scene={won ? "victory" : "ember"}>
      {back}
      <ScreenScroll top={16} bottom={24} max="readable" align="center" keepPosition>
        <OutcomeTitle won={won} scenario={scenarioName(room?.scenarioId ?? dealt.world.scenario.id)} testID="online-result-title" headerRef={titleRef} />
        {lines}
        <GameShare runId={runId} pending={pendingRun} />
        <FeatsEarned runId={runId} pending={pendingRun} onOpenHistory={() => router.push("/history")} />
        {reads && seat !== null && other && !blocked ? <ThanksRow name={other.displayName} sent={room?.after?.thanks[seat] ?? null} received={room?.after?.thanks[seat === 0 ? 1 : 0] ?? null} onThank={(say) => void store.thank(say)} /> : null}
        {report ? (
          <View className="mt-8">
            <GameReportView report={report} tiles={won} />
          </View>
        ) : null}
      </ScreenScroll>
      <ActionBar align="sheet">
        {offered !== null && other ? (
          <View className="gap-1" testID="online-again-offer">
            <View className="flex-row flex-wrap items-center justify-center">
              <PlayerName name={other.displayName} publicId={other.publicId} testID="online-again-name" className="text-label text-muted" />
              <Label>{againOffered(other.displayName, w).slice(other.displayName.length)}</Label>
            </View>
            {room?.after?.pick ? (
              <Label className="text-center" testID="online-again-chosen">
                {againChosen(scenarioName(room.after.pick.scenarioId), room.after.pick.difficulty ?? "Normal", room.after.pick.keep, w)}
              </Label>
            ) : null}
            <PrimaryButton label={w.onJoinAgain} testID="online-again-join" onPress={join} />
            <View className="items-center">
              <TextButton label={w.onResultDone} testID="online-result-done" tone="bone" onPress={leave} />
            </View>
          </View>
        ) : (
          <>
            <PrimaryButton label={w.onResultDone} testID="online-result-done" onPress={leave} />
            <View className="mt-1 items-center">
              <TextButton label={w.onPlayAgain} testID="online-result-again" tone="accent" disabled={opening} onPress={() => (reads ? setSheet(true) : void again({ scenarioId: room?.scenarioId ?? dealt.world.scenario.id, difficulty: dealt.difficulty, keep: true }))} />
            </View>
          </>
        )}
        {opening ? <Label className="mt-1 text-center">{w.onAgainOpening}</Label> : null}
        {said ? (
          <Label tone="danger" className="mt-1 text-center" testID="online-result-said">
            {said}
          </Label>
        ) : null}
      </ActionBar>
      {other ? <PlayAgainSheet open={sheet} name={other.displayName} choices={choices} busy={opening} lost={!won} onClose={() => setSheet(false)} onPlay={(pick) => void again(pick)} /> : null}
    </Screen>
  );
}

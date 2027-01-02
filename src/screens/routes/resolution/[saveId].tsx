// The end of a scenario. Won: the choices the campaign card's Resolution records open, one group (and, when the card says
// each player chooses, one seat, starting with the first player) at a time; each choice is sent to the reducer, and Confirm
// writes the log. A choice the card lets a seat pass has a visible decline ("No boon") under Confirm, a radio in the same
// group as the tiles. Lost: Defeat and nothing written, with Restart beside Undo (docs/design-system.md, Resolution). Under either, the scenario's details
// (game-report.tsx).
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { Alert, View } from "react-native";
import { useStore } from "zustand";

import { gameReport } from "../../../campaign/report";
import { consequenceSentence, gameIsOn, replayedSentence, resolutionView, settledCodes, settledSentence, type ResolutionTile } from "../../../campaign/resolution-view";
import { finish, isWon } from "../../../campaign/session";
import { scoreParts, scoreTotal } from "../../../campaign/score";
import { ActionBar, BodyText, Label, StatTile, NavBar, OutcomeTitle, PrimaryButton, Screen, ScreenScroll, Section, TextButton, TwoPane } from "../../kit/chrome";
import { campaignEnd } from "../../campaign/campaign-end";
import { campaignOf, scenarioName, scenarioOf } from "../../data/campaign-data";
import { writeSave } from "../../data/campaign-store";
import { openRunId, pendingCampaignRun, recordCampaignRun } from "../../data/run-writers";
import { useDatabases } from "../../data/databases";
import { goBack } from "../../nav/go-back";
import { resolutionSting, useOutcomeSting } from "../../kit/outcome-sting";
import { useMovedFocus } from "../../../ui/use-open-focus";
import { useTurning } from "../../../ui/orientation/use-turning";
import { GameReportView } from "../../campaign/game-report";
import { FeatsEarned } from "../../feats/earned-group";
import { GameShare } from "../../feats/share/game-share";
import { CardLines } from "../../campaign/card-lines";
import { linkedSentence, tileSides } from "../../campaign/resolution-cards";
import { ResolutionChoiceTile } from "../../campaign/resolution-tile";
import { useListPreview } from "../../pool/list-preview";
import { routeCode } from "../../nav/route-code";
import { ResultUndo } from "../../table/result-undo";
import { useBottomInset } from "../../nav/use-bottom-inset";
import { usePalette } from "../../kit/palette-hook";
import { campaignFactsPlan } from "../../session/facts-plan";
import { usePlayFacts } from "../../session/use-play-facts";
import { carriedOut, dealGuard } from "../../session/choice";
import { restartOpenSave } from "../../session/restart-game";
import { sessionStore, useTableSession, type SessionStore, type TableSession } from "../../session/table-session";
import { useUiScale } from "../../../ui/ui-scale";
import { useSizeClass } from "../../../ui/use-size-class";
import { Text } from "../../../ui/text";
import { useWords } from "../../../ui/words";
import "../../../ui/page-alert";
import { localRestart } from "../../table/use-menu-row";

function Resolution({ session, opened, saveId, turning }: { session: Extract<TableSession, { ok: true }>; opened: SessionStore; saveId: string; turning: boolean }) {
  const router = useRouter();
  const w = useWords();
  const { size, short } = useSizeClass();
  const palette = usePalette();
  const bottom = useBottomInset();
  const scale = useUiScale();
  const { user } = useDatabases();
  const game = useStore(opened.store, (state) => state.game);
  const refusal = useStore(opened.store, (state) => state.refusal);
  const [chosen, setChosen] = useState<string | null>(null);
  // The card preview a tile's View card button or long press opens, and a card name in the settled sentence (issue #358).
  const preview = useListPreview();
  const view = useMemo(() => resolutionView(game, session.world, opened.save().log.beldisUses, session.destroyedHeroes), [game, session, opened]);
  // The scenario's details under Victory or Defeat: when it ended, the stage reached, the heroes, the score's parts.
  const report = useMemo(() => (view.kind === "playing" ? null : gameReport(game, session.world.cards, session.destroyedHeroes)), [view.kind, game, session]);
  // A loss is a run the moment it is reached (the table wrote it already; a game lost before this build is written here). The
  // run id is fixed, so a second write changes nothing, and leaving by Path loses nothing.
  const lost = view.kind === "lost";
  useEffect(() => {
    if (lost) recordCampaignRun(user, opened.save(), opened.save(), session.world, game);
  }, [lost, user, opened, session, game]);
  // The scenario ended (The Black Gate Opens) or the ring was kept, which loses the campaign (Mount Doom): neither a win nor a defeat, so the scene is calm and the title muted, with no glow, no red and no sting.
  const keptRing = view.kind === "settled" && view.campaignEnd === "lost";
  const sting = resolutionSting(view);
  const calm = sting === "silent";
  useOutcomeSting(turning ? null : sting);
  const titleRef = useRef<ComponentRef<typeof View>>(null);
  useMovedFocus(titleRef, String(turning));
  // The run of this game, and the run the screen will write when it is a win: the Feats earned group tells what they earn.
  const runId = useMemo(() => openRunId(session.save, game.scenarioId), [session, game.scenarioId]);
  const pendingRun = () => pendingCampaignRun(opened.save(), session.world, game);
  // What happened in the game, for the feats: replayed after this screen's first paint, a few milliseconds a frame, once the game is over (docs/architecture.md, Persistence).
  usePlayFacts(user, lost || isWon(game), () => {
    const planned = campaignFactsPlan(opened.save(), session.world, game.scenarioId);
    // A win is written when the player confirms: the feats it earns are told from the run this screen will write (feat-store.ts, previewFeats).
    return planned ? { ...planned, preview: () => pendingRun() } : null;
  });
  const feats = (
    <>
      <GameShare runId={runId} pending={pendingRun} />
      <FeatsEarned runId={runId} pending={pendingRun} onOpenHistory={(history) => router.push({ pathname: "/history", params: { kind: history.kind, game: history.refId } })} />
    </>
  );
  // The path the game was opened from is usually below the outcome: pop back to it. A replace would stack a second path on it, and
  // Back from there would open the same path again. With no path below (a cold start, Continue from the campaign list), it replaces.
  const toPath = () => router.dismissTo({ pathname: "/path/[saveId]", params: { saveId } });
  // Back is a labelled control, never a gesture alone. Each choice is already saved, so leaving loses nothing; the
  // resolution waits on the path (Resume).
  const back = <NavBar onBack={() => goBack(router, { pathname: "/path/[saveId]", params: { saveId } })} backTestID="resolution-path" backLabel={w.navPath} />;

  // Undo puts back an unconfirmed pick first, then takes back the move that ended the game, or a choice made since, and returns to the table once the game is on again, with the route param that tells it (`landing=undo`).
  // A pick never carries over a store Undo: the decline's id is the same in every group.
  // Once Restart has dealt, Back to path and Undo write nothing (choice.ts).
  const [guard] = useState(dealGuard);
  const undone = () => {
    setChosen(null);
    const now = opened.store.getState();
    if (!gameIsOn(now.game, session.world, opened.save().log.beldisUses, session.destroyedHeroes)) return;
    router.replace({ pathname: "/table/[saveId]", params: { saveId, landing: "undo" } });
  };
  const undo = <ResultUndo store={opened.store} testID="resolution-undo" onUndone={undone} picking={chosen != null} onPutBack={() => setChosen(null)} guard={guard} />;
  // A loss writes nothing to the log: the open scenario is dropped and the scenario stays current.
  // The loss is a run all the same (History), written beside the log, not in it.
  const close = () =>
    guard.write(() => {
      const before = opened.save();
      const after = finish(before, session.world, game);
      recordCampaignRun(user, before, after, session.world, game);
      writeSave(user, after);
      toPath();
    });
  // A lost scenario dealt again, with the same decks (restart-game.ts). While a move can still be taken back it asks, as the menu does: the new deal ends that. The play
  // facts of the game are under way here (usePlayFacts). A second press while the table opens deals nothing more, and a write that throws says so.
  const asks = useStore(opened.store, (state) => state.history.length > 0);
  const deal = () =>
    carriedOut(
      () => {
        if (guard.isDealt()) return null;
        const dealt = restartOpenSave(user, session, opened);
        if (!dealt.ok) {
          Alert.alert(dealt.message);
          return dealt;
        }
        guard.dealt();
        router.replace({ pathname: "/table/[saveId]", params: { saveId: dealt.id } });
        return dealt;
      },
      (message) => Alert.alert(message),
    );
  const restart = () => {
    if (guard.isDealt()) return;
    if (!asks) {
      deal();
      return;
    }
    const words = localRestart(w);
    Alert.alert(words.title, words.body, [
      { text: words.keep, style: "cancel" },
      { text: words.confirm, style: "destructive", onPress: deal },
    ]);
  };

  // Out of the table's landscape a phone is still turning: the page is drawn alone until it stands.
  if (turning) {
    return (
      <Screen testID="resolution" scene={sting === "lost" ? "ember" : sting === "won" ? "victory" : "calm"}>
        {null}
      </Screen>
    );
  }

  if (view.kind === "lost") {
    const again = <TextButton label={w.menuRestart} accessibilityLabel={w.a11yRestart} accessibilityHint={asks ? w.a11yRestartHint : undefined} testID="resolution-restart" tone="accent" onPress={restart} />;
    return (
      <Screen testID="resolution" scene="ember">
        {back}
        <ScreenScroll top={16} bottom={24} max="readable" align="center" keepPosition>
          <OutcomeTitle won={false} scenario={scenarioName(game.scenarioId)} testID="resolution-outcome" headerRef={titleRef} />
          {view.reason ? (
            <BodyText className="mt-6 text-center" testID="resolution-reason">
              {/[.!?]$/.test(view.reason) ? view.reason : `${view.reason}.`}
            </BodyText>
          ) : null}
          <BodyText tone="muted" className={view.reason ? "mt-2 text-center" : "mt-6 text-center"} testID="resolution-consequence">
            {w.resLostConsequence}
          </BodyText>
          {feats}
          {report ? (
            <View className="mt-8">
              <GameReportView report={report} />
            </View>
          ) : null}
        </ScreenScroll>
        <ActionBar align="sheet">
          <PrimaryButton label={w.resBackToPath} testID="resolution-back" onPress={close} />
          {/* A short window (a phone on its side) puts Restart and Undo side by side, as the standalone outcome does. */}
          {short ? (
            <View className="mt-1 flex-row items-center justify-center gap-4">
              {again}
              {undo}
            </View>
          ) : (
            <View className="mt-1 items-center">
              {again}
              {undo}
            </View>
          )}
        </ActionBar>
      </Screen>
    );
  }

  if (view.kind === "playing") {
    return (
      <Screen testID="resolution" scene="calm">
        <NavBar onBack={() => goBack(router, { pathname: "/table/[saveId]", params: { saveId } })} backTestID="resolution-table" backLabel={w.navTable} />
        <BodyText tone="muted">{w.resNotOver}</BodyText>
      </Screen>
    );
  }

  const campaign = campaignOf(opened.save().campaignId);
  const done = opened.save().log.completed.includes(game.scenarioId);
  const at = campaign?.scenarios.indexOf(game.scenarioId) ?? -1;
  const nextId = at >= 0 ? campaign?.scenarios[at + 1] : undefined;
  const nextName = !done && nextId ? scenarioName(nextId) : null;
  // The last scenario of the campaign: the win completes it.
  const completes = !done && at >= 0 && nextId == null ? (campaign?.name ?? null) : null;
  // The words of the campaign's end: the campaign card's printed line, and where the campaign stands.
  const end = completes && campaign ? campaignEnd(campaign, scenarioOf(game.scenarioId)?.campaignCard ?? null, view.kind === "settled" ? (view.campaignEnd ?? null) : null, w) : null;
  const picked = view.kind === "choosing" ? (view.tiles.find((tile) => tile.optionId === chosen) ?? null) : null;
  const declined = view.kind === "choosing" && view.decline != null && chosen === view.decline.optionId;
  const answer = picked?.optionId ?? (declined && view.kind === "choosing" ? (view.decline?.optionId ?? null) : null);

  const nameOf = (code: string) => session.world.cards.get(code)?.name ?? code;
  // The sentence over the settled Confirm, its card names links to the preview; a replay grants nothing, so it names none.
  const settledLine = (settled: Extract<typeof view, { kind: "settled" }>) =>
    done ? [{ text: replayedSentence(settled) }] : linkedSentence(settledSentence(settled, session.world, nextName, completes), settledCodes(settled), nameOf);
  const opensOf = (tile: ResolutionTile) => {
    const sides = tileSides(tile);
    return sides ? () => preview.openSides(sides) : null;
  };
  // The numbers the player watches: the score, the rounds and the final threat, in red. Lower is better.
  const parts = scoreParts(game, session.world.cards);
  const titleBlock = (
    <View className={view.kind === "choosing" ? "mt-2" : "mt-8"}>
      <OutcomeTitle won ended={calm} scenario={scenarioName(game.scenarioId)} testID="resolution-outcome" headerRef={titleRef} />
      {view.kind === "settled" && view.ended ? (
        <BodyText className="mt-3 text-center" testID="resolution-ended">
          {w.resEndedAll}
        </BodyText>
      ) : null}
      {end && view.kind === "settled" && !keptRing ? (
        <View className="mt-3 items-center" testID="resolution-campaign-end">
          {end.line ? (
            <Text className={`text-center font-display text-heading ${end.tone === "danger" ? "text-danger" : "text-bone"}`} testID="resolution-campaign-line">
              {end.line}
            </Text>
          ) : null}
          {end.summary ? (
            <BodyText className="mt-1 text-center" testID="resolution-campaign-summary">
              {end.summary}
            </BodyText>
          ) : null}
        </View>
      ) : null}
      <View className="mt-4 flex-row gap-2" testID="resolution-tiles">
        <StatTile label={w.resScore} value={String(scoreTotal(parts))} />
        <StatTile label={w.resRounds} value={String(parts.rounds)} />
        {/* Two-handed, the score counts both seats' threat: the tile says so, rather than show a threat past 50. */}
        <StatTile label={game.seatCount > 1 ? w.resThreatBoth : w.resFinalThreat} value={String(parts.threat)} tone="danger" />
      </View>
      <Label className="mt-2 text-center">{w.resLowerBetter}</Label>
    </View>
  );
  const choiceBlock =
    view.kind === "choosing" ? (
      <View className="mt-8">
        <View testID="resolution-group">
          <Section title={view.eyebrow} />
        </View>
        {view.seatLabel ? (
          <BodyText tone="muted" className="mt-1 text-center" testID="resolution-seat">
            {view.seatLabel}
          </BodyText>
        ) : null}
        {/* Two-handed, the choices the seats before this one confirmed. */}
        {view.answered.map((answer) => (
          <BodyText key={answer.seat} tone="muted" className="text-center" testID={`resolution-answered-${answer.seat}`}>
            {w.resAnswered({ seat: answer.seat + 1, words: answer.words })}
          </BodyText>
        ))}
        <View className="mt-4 flex-row flex-wrap gap-3">
          {view.tiles.map((tile) => (
            <ResolutionChoiceTile
              key={tile.optionId}
              tile={tile}
              selected={tile.optionId === chosen}
              imagesrc={tile.code ? (session.facts.get(tile.code)?.imagesrc ?? null) : null}
              onPress={() => setChosen(tile.optionId)}
              onPreview={opensOf(tile)}
            />
          ))}
        </View>
      </View>
    ) : null;
  // Expanded and choosing: the title and the tiles at the left, the report in a pane at the right. Once settled, a readable column.
  const split = size === "expanded" && view.kind === "choosing";

  return (
    <Screen testID="resolution" scene={calm ? "calm" : "victory"}>
      {back}
      {/* While choosing, the tiles and the decline under Confirm are one radio group. */}
      <View className="min-h-0 flex-1" {...(view.kind === "choosing" ? { accessibilityRole: "radiogroup" as const } : {})}>
        {split ? (
          <TwoPane
            kind="supporting"
            side="end"
            start={
              <ScreenScroll top={16} bottom={24} keepPosition>
                {titleBlock}
                {choiceBlock}
                {feats}
              </ScreenScroll>
            }
            end={
              <ScreenScroll top={16} bottom={24}>
                {report ? (
                  <View className="mt-4">
                    <GameReportView report={report} />
                  </View>
                ) : null}
              </ScreenScroll>
            }
          />
        ) : (
          <ScreenScroll top={16} bottom={24} max="readable" align="center" keepPosition>
            {titleBlock}
            {choiceBlock}
            {feats}
            {report ? (
              <View className="mt-8">
                <GameReportView report={report} />
              </View>
            ) : null}
          </ScreenScroll>
        )}
        <ActionBar align="sheet" safe={view.kind !== "choosing"}>
          {refusal ? (
            <BodyText tone="danger" className="mb-2">
              {refusal}
            </BodyText>
          ) : null}
          {view.kind === "choosing" ? (
            <>
              <Label tone={picked?.loses === true ? "danger" : "muted"} className="mb-3 text-center" testID="resolution-consequence">
                {consequenceSentence(view, picked, declined)}
              </Label>
              <PrimaryButton
                label={w.resConfirm}
                testID="resolution-confirm"
                disabled={answer == null}
                onPress={() => {
                  if (answer == null) return;
                  if (opened.store.getState().dispatch({ type: "ChooseResolution", optionId: answer })) setChosen(null);
                }}
              />
              {/* The decline sits under Confirm in thumb reach, a radio in the same group as the tiles. */}
              {view.decline ? (
                <View className="mt-1 items-center">
                  <TextButton
                    label={view.decline.label}
                    testID="resolution-decline"
                    selected={declined}
                    onPress={() => setChosen(view.decline?.optionId ?? null)}
                  />
                  {declined ? <Text className="text-label font-semibold text-accentHigh">{w.selectedMark}</Text> : null}
                </View>
              ) : null}
            </>
          ) : (
            <>
              <CardLines
                lines={[settledLine(view)]}
                empty=""
                onCard={preview.openCode}
                testID="resolution-consequence"
                className="mb-3 text-center text-label text-muted"
              />
              <PrimaryButton
                label={end ? w.resFinishCampaign : w.resConfirm}
                testID="resolution-confirm"
                onPress={() => close()}
              />
              <View className="mt-1 items-center">{undo}</View>
            </>
          )}
        </ActionBar>
      </View>
      {/* Choosing: Undo stands outside the radio group (a button is no radio), under the bar, which then leaves the inset to this row. */}
      {view.kind === "choosing" ? (
        <View className="items-center" style={{ backgroundColor: palette.night, paddingBottom: Math.max(bottom, 12 * scale) }}>
          {undo}
        </View>
      ) : null}
      {preview.overlay}
    </Screen>
  );
}

export default function ResolutionScreen() {
  const router = useRouter();
  const w = useWords();
  const params = useLocalSearchParams<{ saveId: string }>();
  const saveId = routeCode(params.saveId);
  const { user } = useDatabases();
  const session = useTableSession(saveId);
  const opened = useMemo(() => (session?.ok ? sessionStore(session, user) : null), [session, user]);
  const turning = useTurning();
  if (!saveId || !session?.ok || !opened) {
    if (turning) {
      return (
        <Screen testID="resolution" scene="calm">
          {null}
        </Screen>
      );
    }
    return (
      <Screen testID="resolution" scene="calm">
        <NavBar onBack={() => goBack(router, saveId ? { pathname: "/path/[saveId]", params: { saveId } } : "/")} backTestID="resolution-path" backLabel={w.navPath} />
        <BodyText tone="muted" testID="resolution-closed">
          {w.resNoScenario}
        </BodyText>
      </Screen>
    );
  }
  return <Resolution session={session} opened={opened} saveId={saveId} turning={turning} />;
}

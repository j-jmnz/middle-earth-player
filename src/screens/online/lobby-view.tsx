// The waiting room while the room is in its lobby (docs/design-system.md, Online play; docs/brief.md, Screens): the scenario's banner, the two seats, the deck picker of this player's own seat, the invite link and the bar that
// holds Ready (and the host's Deal). The room decides everything the table shows: this view sends the player's deck, Ready, Deal, Leave, Remove and Close as intents and draws the room's answer (`lobbyOf`). No rule runs here.
import { useRouter } from "expo-router";
import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { View } from "react-native";

import { scenarioFacts, type BriefingSeat } from "../../campaign/briefing";
import { codesOfFace, difficultyOfRoom, faceOf, jsonOf, lobbyOf, onlineDeckOf, type OnlineStore } from "../../campaign/online";
import type { RoomView, Seat } from "../../campaign/online/protocol";
import type { Difficulty } from "../../catalog/scenario-data";
import { standaloneBriefing } from "../../campaign/standalone";
import { loadWorld } from "../../campaign/world";
import { EFFECTS } from "../../effects";
import { heroFace } from "../art/hero-tile";
import { useBriefingDecks } from "../briefing/briefing-decks";
import { BriefingScreen, expand, ScenarioBanner } from "../briefing/parts";
import { SeatPicker } from "../briefing/seat-picker";
import { bookletOf, campaignOfScenario, scenarioName, scenarioOf } from "../data/campaign-data";
import { useDatabases } from "../data/databases";
import { seatMinimum, useCasualDecks } from "../deck/minimum";
import { deckFaces } from "../deck/store";
import { Label, Section } from "../kit/chrome";
import { goBack } from "../nav/go-back";
import { LobbyChatRow } from "./chat/lobby-row";
import { InvitePanel, type InviteFacts } from "./invite-panel";
import { INVITE_HOST_FALLBACK } from "./invite/words";
import { setLookingAt } from "./sat-down/looking";
import { clearSeatNoticeFor } from "./sat-down/notice";
import { SatDownSwitch } from "./sat-down/switch";
import { LobbyBar, TableControls } from "./lobby-bar";
import { chosenDeck, rememberDeck } from "./chosen";
import { DeckSheet } from "./deck-sheet";
import { deckRows } from "./deck-view";
import { SeatTile } from "./seat-tile";
import { DECK_TITLE, DROPPED_LINE, OPEN_HANDS_LOBBY_LINE, READY_NOTE, SPECTATE_POST_LOBBY_LINE } from "./words";
import { WATCH_LOBBY_LINE } from "./watch/words";

const NO_FACES = new Map();

type Props = { store: OnlineStore; code: string; room: RoomView; seat: Seat | null; dropped: boolean };

export function LobbyView({ store, code, room, seat, dropped }: Props) {
  const router = useRouter();
  const { catalog } = useDatabases();
  const scenario = scenarioOf(room.scenarioId);
  const campaign = campaignOfScenario(room.scenarioId);
  const booklet = campaign ? bookletOf(campaign.id, room.scenarioId) : null;
  const decks = useBriefingDecks(campaign?.saga ?? false);
  const casual = useCasualDecks();
  const remembered = chosenDeck(code);
  const [deckId, setDeckId] = useState<string | null>(remembered?.deckId ?? null);
  const [ringBearer, setRingBearer] = useState<string | null>(remembered?.ringBearer ?? null);
  const [reading, setReading] = useState(false);
  const openHands = room.options.openHands;
  const posted = room.isPublic && room.announce === true && room.options.spectators;
  const host = seat === 0;
  const difficulty: Difficulty = difficultyOfRoom(room.difficulty);

  const saved = decks.savedDecks.find((deck) => deck.id === deckId);
  const mine: BriefingSeat = useMemo(() => ({ deckId: saved?.id ?? null, heroes: saved?.heroes ?? [], deck: expand(saved?.cards), side: expand(saved?.side), ...seatMinimum(saved, casual) }), [saved, casual]);
  const other = room.seats.find((item) => item.seat !== seat)?.face ?? null;
  const own = room.seats.find((item) => item.seat === seat)?.face ?? null;

  // The world holds every card a name or a check can need: the Ring-bearers, this player's decks, and the heroes and one-player cards of the faces at the table.
  const codeKey = [...new Set([...decks.candidates.map((card) => card.code), ...decks.savedDecks.flatMap((deck) => deck.heroes), ...mine.deck, ...(mine.side ?? []), ...(other ? codesOfFace(other) : []), ...(own ? codesOfFace(own) : [])])].sort().join("\0");
  const world = useMemo(() => (campaign && scenario ? loadWorld(catalog, campaign, scenario, EFFECTS, codeKey === "" ? [] : codeKey.split("\0")) : null), [catalog, campaign, scenario, codeKey]);

  const check = useMemo(() => {
    if (!world || !saved) return null;
    // The saga's Ring-bearer slot belongs to the host's seat; the other seat has none.
    return standaloneBriefing({ world, seatCount: 1, seats: [mine], ringBearer: host ? ringBearer : null, difficulty: difficulty });
  }, [world, saved, mine, host, ringBearer, difficulty]);
  const problems = (check?.problems ?? []).filter((problem) => host || problem.rule !== "A Ring-bearer is required");
  const deck = world && saved && seat !== null && problems.length === 0 ? onlineDeckOf(mine, host ? ringBearer : null) : null;
  const sendKey = deck ? JSON.stringify(deck) : null;

  // The deck goes to the room when it is picked or changed. The room keeps what it holds when the same deck comes again, so showing the screen again sends nothing new.
  // The sat-down watcher does not tell about the waiting room that is on screen (sat-down/decide.ts); a notice that led here goes.
  useEffect(() => {
    setLookingAt(code);
    clearSeatNoticeFor(code);
    return () => setLookingAt(null);
  }, [code]);
  const send = useEffectEvent(() => {
    if (!deck || !world || seat === null) return;
    rememberDeck(code, deckId, host ? ringBearer : null);
    store.dispatch({ type: "deck", deck: jsonOf(deck), face: faceOf(world, seat, deck, openHands) });
  });
  useEffect(() => {
    if (sendKey !== null) send();
  }, [sendKey]);

  const nameOf = (item: string): string => world?.cards.get(item)?.name ?? item;
  const lobby = useMemo(() => lobbyOf(room, seat, (item) => world?.cards.get(item)?.name ?? item), [room, seat, world]);
  const heroCodes = useMemo(() => [...new Set(room.seats.flatMap((item) => item.face?.heroes ?? []))], [room.seats]);
  const faces = useMemo(() => (heroCodes.length === 0 ? NO_FACES : deckFaces(catalog, heroCodes)), [catalog, heroCodes]);
  const heroesOf = (index: 0 | 1) => (lobby.seats[index]?.face?.heroes ?? []).map((item) => heroFace(faces, item, nameOf(item)));

  const frame = {
    testID: "online-table",
    scenarioId: room.scenarioId,
    backLabel: "Scenarios",
    backTestID: "online-table-back",
    barTestID: "online-table-bar",
    onBack: () => goBack(router, "/scenarios"),
    ...(booklet ? { onBooklet: () => router.push({ pathname: "/booklet/[id]", params: booklet }) } : {}),
  } as const;
  const facts = world ? scenarioFacts(world, difficulty, "standalone") : null;
  const invite: InviteFacts = { hostName: lobby.seats[0]?.name ?? INVITE_HOST_FALLBACK, scenario: scenarioName(room.scenarioId), difficulty };
  const mineLine = seat === null ? null : lobby.seats[seat];
  // The other player's deck, readable while the table has Open hands on and their face lists it.
  const theirs = openHands && seat !== null ? (lobby.seats[seat === 0 ? 1 : 0] ?? null) : null;
  const theirDeck = theirs?.face?.cards && world ? deckRows(theirs.face, (code) => world.cards.get(code)) : null;

  return (
    <BriefingScreen
      {...frame}
      banner={facts && world ? <ScenarioBanner facts={facts} eyebrow={`Waiting room · Scenario ${facts.number}`} scenarioId={world.scenario.id} /> : null}
      bar={<LobbyBar store={store} lobby={lobby} ready={mineLine?.ready ?? false} dropped={dropped} />}
    >
      {dropped ? (
        <Label tone="danger" testID="online-dropped" className="mt-4">
          {DROPPED_LINE}
        </Label>
      ) : null}
      <Section title="Table" className="mt-4" />
      <View className="gap-2" testID="online-seats">
        <SeatTile line={lobby.seats[0]} index={0} heroes={heroesOf(0)} {...(theirs && theirDeck && theirs.seat === 0 ? { onShowDeck: () => setReading(true) } : {})} />
        <SeatTile line={lobby.seats[1]} index={1} heroes={heroesOf(1)} {...(theirs && theirDeck && theirs.seat === 1 ? { onShowDeck: () => setReading(true) } : {})} />
      </View>
      <LobbyChatRow ready={seat !== null && lobby.seats[1] !== null} />
      {openHands ? (
        <Label tone="muted" testID="online-open-hands-line" className="mt-2">
          {OPEN_HANDS_LOBBY_LINE}
        </Label>
      ) : null}
      {posted ? (
        <Label tone="muted" testID="online-spectate-post-line" className="mt-2">
          {SPECTATE_POST_LOBBY_LINE}
        </Label>
      ) : null}
      {host && lobby.seats[1] === null ? <InvitePanel code={code} facts={invite} /> : null}
      {seat === null ? (
        <Label tone="muted" testID="online-watch-line" className="mt-2">
          {WATCH_LOBBY_LINE}
        </Label>
      ) : null}
      {seat !== null ? (
        <Label tone="muted" testID="online-ready-note" className="mt-2">
          {READY_NOTE}
        </Label>
      ) : null}
      {lobby.problem ? (
        <Label tone="danger" testID="online-lobby-problem" className="mt-2">
          {lobby.problem}
        </Label>
      ) : null}
      {seat !== null && world && campaign ? (
        <>
          <Section title={DECK_TITLE} className="mt-5" />
          <SeatPicker
            index={0}
            seatCount={1}
            decks={decks}
            picked={deckId}
            heroes={mine.heroes}
            fallen={[]}
            needsRingBearer={host && (check?.needsRingBearer ?? false)}
            saga={campaign.saga}
            ringBearer={ringBearer}
            onPick={setDeckId}
            onRingBearer={setRingBearer}
            nameOf={nameOf}
          />
          {problems.map((problem, index) => (
            <Label key={`${index}-${problem.message}`} tone="danger" testID={`online-deck-problem-${index}`} className="mt-2">
              {problem.message}
            </Label>
          ))}
        </>
      ) : null}
      {host && lobby.seats[1] !== null ? <InvitePanel code={code} facts={invite} /> : null}
      {host && lobby.seats[1] === null ? <SatDownSwitch /> : null}
      {reading && theirs && theirDeck ? <DeckSheet name={theirs.name} heroes={theirDeck.heroes} deck={theirDeck.deck} count={theirDeck.count} onClose={() => setReading(false)} /> : null}
      <TableControls store={store} host={host} guestName={lobby.seats[1]?.name ?? null} hasGuest={lobby.seats[1] !== null} seated={seat !== null} />
    </BriefingScreen>
  );
}

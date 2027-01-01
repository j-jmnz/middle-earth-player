// The waiting room while the room is in its lobby (docs/design-system.md, Online play; docs/brief.md, Screens): the scenario's banner, the two seats side by side, the fellowship panel, this player's deck as one row with its picker, the invite
// and the bar that holds Ready. The room decides everything the table shows, the deal included (it counts three seconds once both seats are ready): this view sends the player's deck, Ready, Leave, Remove and Close as intents and draws the room's answer (`lobbyOf`). No rule runs here.
import { shownNameOf, useSpanishNames } from "../../play/cards/spanish/card-names";
import { useRouter } from "expo-router";
import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { useWindowDimensions, View } from "react-native";

import { scenarioFacts, type BriefingSeat } from "../../campaign/briefing";
import { MASTER_BURGLAR, masterBurglarHeroes } from "../../campaign/loadout";
import { MIRROR_SCENARIO, prefillMirrorLogs, type MirrorLogs } from "../../campaign/alep-standalone/mirror-log";
import { codesOfFace, difficultyOfRoom, faceOf, fellowshipOf, jsonOf, lobbyOf, onlineDeckOf, resourcesOfRoom, type OnlineStore } from "../../campaign/online";
import type { RoomView, Seat } from "../../campaign/online/protocol";
import type { Difficulty } from "../../catalog/scenario-data";
import { standaloneBriefing } from "../../campaign/standalone";
import { loadWorld } from "../../campaign/world";
import { EFFECTS } from "../../effects";
import { heroFace } from "../art/hero-tile";
import { useBriefingDecks } from "../briefing/briefing-decks";
import { BriefingScreen, expand, ScenarioBanner } from "../briefing/parts";
import { MasterBurglar } from "../briefing/master-burglar";
import { MirrorLog } from "../briefing/mirror-log";
import { SeatPicker } from "../briefing/seat-picker";
import { burglarOffered, keptBurglar, mirrorOffered } from "../briefing/seat-state";
import { bookletOf, campaignOfScenario, scenarioName, scenarioOf } from "../data/campaign-data";
import { difficultyParts } from "../data/difficulty-words";
import { useDatabases } from "../data/databases";
import { fanMadeShown } from "../data/fan-made";
import { seatMinimum, useCasualDecks } from "../deck/minimum";
import { deckFaces } from "../deck/store";
import { useOpenedAfterPaint } from "../nav/after-paint";
import { listMirrorResults } from "../data/mirror-results";
import { Label, Section } from "../kit/chrome";
import { notAppliedWords } from "../../play/cards/not-applied";
import { notAppliedCards } from "../deck/status";
import { useUiScale } from "../../ui/ui-scale";
import { goBack } from "../nav/go-back";
import { LobbyChatRow } from "./chat/lobby-row";
import { InvitePanel, type InviteFacts } from "./invite-panel";
import { setLookingAt } from "./sat-down/looking";
import { clearSeatNoticeFor } from "./sat-down/notice";
import { SatDownSwitch } from "./sat-down/switch";
import { LobbyBar, TableControls } from "./lobby-bar";
import { chosenDeck, rememberDeck } from "./chosen";
import { DeckSheet } from "./deck-sheet";
import { deckRows } from "./deck-view";
import { SeatTile } from "./seat-tile";
import { useDealSeconds } from "./waiting/count";
import { DeckRow } from "./waiting/deck-row";
import { FellowshipPanel } from "./waiting/fellowship-panel";
import { stackSeats } from "./waiting/layout";
import { deckLine } from "./waiting/words";
import { useWords } from "../../ui/words";

const NO_FACES = new Map();
const NO_LOG: MirrorLogs = {};

type Props = { store: OnlineStore; code: string; room: RoomView; seat: Seat | null; dropped: boolean };

export function LobbyView({ store, code, room, seat, dropped }: Props) {
  const w = useWords();
  const names = useSpanishNames();
  const router = useRouter();
  const { catalog, user } = useDatabases();
  const scenario = scenarioOf(room.scenarioId);
  const campaign = campaignOfScenario(room.scenarioId);
  const booklet = campaign ? bookletOf(campaign.id, room.scenarioId) : null;
  const decks = useBriefingDecks(campaign?.saga ?? false);
  const casual = useCasualDecks();
  const remembered = chosenDeck(code);
  const [deckId, setDeckId] = useState<string | null>(remembered?.deckId ?? null);
  const [ringBearer, setRingBearer] = useState<string | null>(remembered?.ringBearer ?? null);
  // A deck kept from the last table (Play again, Keep the same decks) stands until the player picks another; one that the new scenario or difficulty refuses is not shown or sent, and the picker shows as usual.
  const [kept, setKept] = useState(remembered?.kept === true);
  const [reading, setReading] = useState(false);
  const [changing, setChanging] = useState(false);
  const { width, fontScale } = useWindowDimensions();
  const uiScale = useUiScale();
  const openHands = room.options.openHands;
  const posted = room.isPublic && room.announce === true && room.options.spectators;
  const host = seat === 0;
  const difficulty: Difficulty = difficultyOfRoom(room.difficulty);
  // The host's number of starting resources, when the table deals one the difficulty does not print: it is shown before Ready, so no one sits down at such a table without knowing.
  const startingResources = resourcesOfRoom(difficulty, room.startingResources);

  const savedRaw = decks.savedDecks.find((deck) => deck.id === deckId);
  // The hero this player attaches Master Burglar to (503071:A:2); the deck message carries it to the room.
  const [burglar, setBurglar] = useState<string | null>(null);
  // Both seats' apps must read the deck field (`RoomView.burglar`); else the control is hidden and the deck carries none.
  const burglarOn = fanMadeShown() && burglarOffered(room.burglar, room.seats.length);
  const burglarHero = burglarOn ? keptBurglar(burglar, savedRaw?.heroes ?? []) : null;
  // This player's Mirror log (The Mirror of Galadriel), started from the newest finished game of the app; both apps must read the deck field (`RoomView.mirror`), else the control is hidden and the deck carries none.
  // Read after the first paint (the read writes the queued runs first), so a render reads no database.
  const earlier = useOpenedAfterPaint(room.scenarioId === MIRROR_SCENARIO ? room.scenarioId : null, () => null, () => prefillMirrorLogs(listMirrorResults(user), 1)[0] ?? {}) ?? NO_LOG;
  const [mirrorLog, setMirrorLog] = useState<MirrorLogs | null>(null);
  const mirrorOn = fanMadeShown() && room.scenarioId === MIRROR_SCENARIO && mirrorOffered(room.mirror, room.seats.length);
  const mirrorLogs = mirrorOn ? (mirrorLog ?? earlier) : null;
  const mine: BriefingSeat = useMemo(() => ({ deckId: savedRaw?.id ?? null, heroes: savedRaw?.heroes ?? [], deck: expand(savedRaw?.cards), side: expand(savedRaw?.side), ...seatMinimum(savedRaw, casual), ...(burglarHero ? { masterBurglar: burglarHero } : {}), ...(mirrorLogs ? { mirrorLog: mirrorLogs } : {}) }), [savedRaw, casual, burglarHero, mirrorLogs]);

  // The world holds every card a name, a check or the fellowship panel can need: the Ring-bearers, this player's decks, and the heroes, one-player cards and (with Open hands on) listed cards of the faces at the table.
  const codeKey = [...new Set([...decks.candidates.map((card) => card.code), ...decks.savedDecks.flatMap((deck) => deck.heroes), ...mine.deck, ...(mine.side ?? []), ...(burglarHero ? [MASTER_BURGLAR] : []), ...room.seats.flatMap((item) => (item.face ? codesOfFace(item.face) : []))])].sort().join("\0");
  const world = useMemo(() => (campaign && scenario ? loadWorld(catalog, campaign, scenario, EFFECTS, codeKey === "" ? [] : codeKey.split("\0")) : null), [catalog, campaign, scenario, codeKey]);

  const check = useMemo(() => {
    if (!world || !savedRaw) return null;
    // The saga's Ring-bearer slot belongs to the host's seat; the other seat has none.
    return standaloneBriefing({ world, seatCount: 1, seats: [mine], ringBearer: host ? ringBearer : null, difficulty, startingResources });
  }, [world, savedRaw, mine, host, ringBearer, difficulty, startingResources]);
  const problems = (check?.problems ?? []).filter((problem) => host || problem.rule !== "A Ring-bearer is required");
  const refused = kept && check !== null && problems.length > 0;
  const saved = refused ? undefined : savedRaw;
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

  const nameOf = (item: string): string => shownNameOf(names)(item, world?.cards.get(item)?.name ?? item);
  const lobby = useMemo(() => lobbyOf(room, seat, (item) => world?.cards.get(item)?.name ?? item), [room, seat, world]);
  const heroCodes = useMemo(() => [...new Set(room.seats.flatMap((item) => item.face?.heroes ?? []))], [room.seats]);
  const faces = useMemo(() => (heroCodes.length === 0 ? NO_FACES : deckFaces(catalog, heroCodes)), [catalog, heroCodes]);
  const heroesOf = (index: 0 | 1) => (lobby.seats[index]?.face?.heroes ?? []).map((item) => heroFace(faces, item, world?.cards.get(item)?.name ?? item));

  // A room built before the count waits for the host's deal: the host's client sends it once both seats are Ready and the room's picture holds no count.
  const deal = useEffectEvent(() => store.dispatch({ type: "deal" }));
  const hostDeals = lobby.hostDeals;
  useEffect(() => {
    if (hostDeals) deal();
  }, [hostDeals]);
  const seconds = useDealSeconds(lobby.dealAt);
  const bothFaces = lobby.seats[0]?.face && lobby.seats[1]?.face ? ([lobby.seats[0].face, lobby.seats[1].face] as const) : null;
  const fellowship = bothFaces && world ? fellowshipOf(bothFaces, (item) => world.cards.get(item)) : null;
  // The picker shows while no deck is picked, while the saga's Ring-bearer is not chosen (the host's seat) and while the player changes the deck.
  const needsSlot = host && (check?.needsRingBearer ?? false) && ringBearer === null;
  const rowShown = saved !== undefined && !changing && !needsSlot && world !== null;
  const spheres = world && saved ? [...new Set(mine.heroes.flatMap((item) => world.cards.get(item)?.sphere ?? []))] : [];
  const stacked = stackSeats(width, fontScale, uiScale);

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
  const invite: InviteFacts = { hostName: lobby.seats[0]?.name ?? w.onInInviteHostFallback, scenario: scenarioName(room.scenarioId), difficulty };
  const mineLine = seat === null ? null : lobby.seats[seat];
  // The other player's deck, readable while the table has Open hands on and their face lists it.
  const theirs = openHands && seat !== null ? (lobby.seats[seat === 0 ? 1 : 0] ?? null) : null;
  const theirDeck = theirs?.face?.cards && world ? deckRows(theirs.face, (code) => world.cards.get(code), names) : null;

  return (
    <BriefingScreen
      {...frame}
      banner={facts && world ? <ScenarioBanner facts={facts} eyebrow={`Waiting room · Scenario ${facts.number}`} scenarioId={world.scenario.id} /> : null}
      bar={<LobbyBar store={store} lobby={lobby} ready={mineLine?.ready ?? false} dropped={dropped} seconds={seconds} />}
    >
      {dropped ? (
        <Label tone="danger" testID="online-dropped" className="mt-4">
          {w.onDroppedLine}
        </Label>
      ) : null}
      <Section title={w.onTableTitle} className="mt-4" />
      {startingResources !== undefined ? (
        <Label tone="bone" testID="online-house-rule-line" className="mb-2">
          {difficultyParts(difficulty, startingResources, w).join(" \u00B7 ")}
        </Label>
      ) : null}
      <View className={stacked ? "gap-2" : "flex-row gap-2"} testID="online-seats">
        <SeatTile line={lobby.seats[0]} index={0} heroes={heroesOf(0)} {...(theirs && theirDeck && theirs.seat === 0 ? { onShowDeck: () => setReading(true) } : {})} />
        <SeatTile line={lobby.seats[1]} index={1} heroes={heroesOf(1)} {...(theirs && theirDeck && theirs.seat === 1 ? { onShowDeck: () => setReading(true) } : {})} />
      </View>
      <LobbyChatRow ready={seat !== null && lobby.seats[1] !== null} />
      {openHands ? (
        <Label tone="muted" testID="online-open-hands-line" className="mt-2">
          {w.onOpenHandsLobbyLine}
        </Label>
      ) : null}
      {posted ? (
        <Label tone="muted" testID="online-spectate-post-line" className="mt-2">
          {w.onSpectatePostLobbyLine}
        </Label>
      ) : null}
      {host && lobby.seats[1] === null ? <InvitePanel code={code} facts={invite} taken={false} primary={mineLine?.ready === true} /> : null}
      {fellowship ? <FellowshipPanel facts={fellowship} /> : null}
      {seat === null ? (
        <Label tone="muted" testID="online-watch-line" className="mt-2">
          {w.onWtWatchLobbyLine}
        </Label>
      ) : null}
      {lobby.problem ? (
        <Label tone="danger" testID="online-lobby-problem" className="mt-2">
          {lobby.problem}
        </Label>
      ) : null}
      {seat !== null && world && campaign ? (
        <>
          <Section title={w.onDeckTitle} className="mt-5" />
          {rowShown && saved ? (
            <>
              <DeckRow name={saved.name} line={deckLine(spheres, mine.deck.length)} onChange={() => setChanging(true)} />
              {burglarOn ? <MasterBurglar index={0} choice={{ heroes: masterBurglarHeroes(mine.heroes, world.cards), value: burglarHero, onChange: setBurglar }} nameOf={nameOf} /> : null}
              {mirrorLogs ? <MirrorLog index={0} choice={{ logs: mirrorLogs, prefilled: mirrorLog == null && Object.keys(earlier).length > 0, onChange: setMirrorLog }} nameOf={nameOf} /> : null}
              <Label tone="muted" testID="online-ready-note" className="mt-2">
                {w.onReadyNote}
              </Label>
              {notAppliedCards(saved, decks.inactive).length > 0 ? (
                <Label tone="muted" testID="online-not-applied" className="mt-2">
                  {`${w.seatNotApplied} ${notAppliedCards(saved, decks.inactive)
                    .map((card) => `${nameOf(card.code)}: ${notAppliedWords(card.code, decks.typeOf(card.code), undefined, w).toLowerCase()}`)
                    .join(" \u00B7 ")}`}
                </Label>
              ) : null}
            </>
          ) : (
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
              onPick={(id) => {
                setKept(false);
                setBurglar(null);
                setDeckId(id);
              }}
              onRingBearer={(id) => {
                setKept(false);
                setRingBearer(id);
              }}
              nameOf={nameOf}
              startChanging={changing}
              onClose={() => setChanging(false)}
            />
          )}
          {problems.map((problem, index) => (
            <Label key={`${index}-${problem.message}`} tone="danger" testID={`online-deck-problem-${index}`} className="mt-2">
              {problem.message}
            </Label>
          ))}
        </>
      ) : null}
      {host && lobby.seats[1] !== null ? <InvitePanel code={code} facts={invite} taken primary={false} /> : null}
      {host && lobby.seats[1] === null ? <SatDownSwitch isPublic={room.isPublic} /> : null}
      {reading && theirs && theirDeck ? <DeckSheet name={theirs.name} heroes={theirDeck.heroes} deck={theirDeck.deck} count={theirDeck.count} onClose={() => setReading(false)} /> : null}
      <TableControls store={store} host={host} guestName={lobby.seats[1]?.name ?? null} hasGuest={lobby.seats[1] !== null} seated={seat !== null} />
    </BriefingScreen>
  );
}

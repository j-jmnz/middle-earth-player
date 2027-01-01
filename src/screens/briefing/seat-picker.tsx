// One seat's fellowship on a briefing (docs/design-system.md, Briefing): the saved decks to choose from, then the picked deck as its
// name and Change over its heroes, on the ground, with the Ring-bearer's rows when it needs one. Shared by the campaign briefing and the standalone briefing.
import { useShownName } from "../../play/cards/spanish/card-names";
import { useRouter } from "expo-router";
import { useContext, useRef, useState, type ComponentProps } from "react";
import { View, type LayoutChangeEvent } from "react-native";

import { swappedHeroes } from "../../campaign/heroes/hero-swaps";
import { notAppliedWords } from "../../play/cards/not-applied";
import type { BriefingDecks } from "./briefing-decks";
import { OpenCardContext, RevealContext, type ViewHandle } from "./parts";
import { BodyText, Label, Section, TextButton } from "../kit/chrome";
import { editSavedDeck, startNewDeck } from "../deck/draft";
import { emptyDeckListFilter, useDeckListView } from "../deck/list";
import { FoldHeader, FoldSection, useFolds } from "../kit/fold-section";
import { DeckListBar } from "../deck/list-bar";
import { DeckListChips } from "../deck/list-chips";
import { deckListsStore } from "../deck/deck-lists-store";
import { CasualHint } from "../deck/casual-hint";
import { casualWouldHelp, deckMinimum, useCasualDecks } from "../deck/minimum";
import { deckCountLine, deckNote, deckReadiness, deckShortLine, deckSizeLine, newDeckName, notAppliedCards, startingThreat } from "../deck/status";
import { DeckOffers } from "../progression/deck-offers";
import { askForDeck } from "../progression/deck-handoff";
import type { SavedDeck } from "../deck/store";
import { DeckCover, DeckRow, heroFace, type HeroFace } from "../art/hero-tile";
import { HeroRow } from "./hero-row";
import { MasterBurglar, type MasterBurglarChoice } from "./master-burglar";
import { MirrorLog, type MirrorLogChoice } from "./mirror-log";
import { PartyHeroes, type SeatSwaps } from "./party-heroes";
import { SeatRow } from "./seat-row";
import { fallenWords, seatFolded, seatRowFold, seatState } from "./seat-state";
import { COVER_GAP, coverColumns, coverWidth } from "./layout";
import { useUiScale } from "../../ui/ui-scale";
import { useSizeClass } from "../../ui/use-size-class";
import { Text } from "../../ui/text";
import { RingLoader } from "../kit/ring-loader";
import { useWords } from "../../ui/words";

// The deck list's own fold; on a small phone the seat's row folds it, so the list stands alone (`plain`).
function DecksFold({ plain, children, ...fold }: ComponentProps<typeof FoldSection> & { plain: boolean }) {
  return plain ? <View className="pt-1">{children}</View> : <FoldSection {...fold}>{children}</FoldSection>;
}

const COVER_HEIGHT = 112;
// A progression's list up to this many decks shows no search, filter or view switch.
const SIMPLE_LIST = 6;
// The Core Set decks go two across in a list at least this wide.
const TWO_OFFERS_MIN = 440;

/**
 * One seat's fellowship. Until a deck is picked, and while it is being changed, the seat lists the saved decks with the Decks
 * tab's search and chips under a Decks fold of their own, each a radio (one not ready to play is shown and cannot be picked; one with a fallen hero
 * is picked and then asks for a hero in its place; the seat's picked deck stays listed whatever the filter). Picked, it folds to the deck's name with
 * Change, its heroes as pictures under them (party-heroes.tsx) and, once picked, the Ring-bearer as one more. For the first seat the Ring-bearer's
 * rows show when the deck brings none. In a campaign the seat's hero swaps (src/campaign/heroes/hero-swaps.ts) are applied to every deck it lists.
 */
export function SeatPicker({
  index,
  seatCount,
  decks: briefingDecks,
  picked,
  heroes,
  fallen,
  campaign = null,
  needsRingBearer,
  saga,
  ringBearer,
  onPick,
  onRingBearer,
  nameOf,
  burglar,
  mirror,
  startChanging = false,
  onClose,
  taken,
}: {
  index: number;
  seatCount: number;
  decks: BriefingDecks;
  picked: string | null;
  heroes: readonly string[];
  // Heroes the campaign log lists as fallen; none in a standalone game.
  fallen: readonly string[];
  // The campaign's hero swaps and what changes them; null in a standalone game.
  campaign?: SeatSwaps | null;
  needsRingBearer: boolean;
  // The campaign is a saga: its party is "your fellowship". Outside one there is no Ring-bearer slot (needsRingBearer is false).
  saga: boolean;
  ringBearer: string | null;
  onPick: (deckId: string) => void;
  onRingBearer: (code: string | null) => void;
  nameOf: (code: string) => string;
  // Master Burglar's switch and hero (master-burglar.tsx); the online waiting room shows it under its deck row.
  burglar?: MasterBurglarChoice;
  // The Mirror log of The Mirror of Galadriel (mirror-log.tsx); the online waiting room shows it under its deck row.
  mirror?: MirrorLogChoice;
  // The online waiting room opens the list at once (`startChanging`) and takes it away again when a deck is picked or kept (`onClose`).
  startChanging?: boolean;
  onClose?: () => void;
  // A progression's briefing: the decks another seat holds, each with that seat's number. Such a deck says so and cannot be picked here.
  taken?: ReadonlyMap<string, number>;
}) {
  const s = useUiScale();
  const w = useWords();
  const router = useRouter();
  const openCard = useContext(OpenCardContext);
  const { size, large, small } = useSizeClass();
  // A large window has the room for rows, so they show until the player picks a view.
  const fallbackView = large ? "List" : "Cards";
  const view = useDeckListView(fallbackView);
  const [changing, setChanging] = useState(startChanging);
  // A small phone's empty seat shows its list once its row is tapped (seat-row.tsx).
  const [listOpen, setListOpen] = useState(startChanging);
  // Expanded, the deck list is in the briefing's right pane: from 600 pt wide the covers go two to a row (briefing/layout.ts).
  const [listWidth, setListWidth] = useState(0);
  const { savedDecks, seeded, seedReason, candidates, faces, readiness, inList, openList, savedIds, filter, setFilter, spheres, threats, traits, shown, fanMade, inactive, typeOf, progression } = briefingDecks;
  const kept = savedDecks.find((deck) => deck.id === picked);
  const pickedDeck = kept ?? null;
  const listed = kept && !shown.includes(kept) ? [kept, ...shown] : shown;
  const wide = size === "expanded" && view !== "List" && listed.length > 0 && listWidth > 0 && coverColumns(listWidth, s) === 2;
  const shownName = useShownName();
  const faceOf = (code: string): HeroFace => heroFace(faces, code, nameOf(code));
  const slot = index === 0 && needsRingBearer;
  const choosing = !pickedDeck || changing;
  const casual = useCasualDecks();
  const pickedMinimum = pickedDeck ? deckMinimum(pickedDeck, casual) : null;
  // The folded header says the short line only: a ready deck under 50 cards reads Ready there (seat-state.ts).
  const short = pickedDeck && pickedMinimum != null ? deckShortLine(pickedDeck, faces, pickedMinimum, w) : null;
  // One word or a short "Seat 2": the folded header keeps the whole title and shrinks the deck name instead (FoldHeader's `lead`).
  const title = seatCount === 1 ? (saga ? w.seatTitleFellowship : w.seatTitleHeroes) : w.seatTitleSeat({ seat: index + 1 });
  // The seat folds to its header line; the body is hidden, not unmounted, so the list's `changing` state and scroll stay. The fold is
  // stored per seat index in `sections`, like every FoldSection (fold-section.tsx); a seat that needs the player opens anyway (seat-state.ts).
  const folds = useFolds();
  const foldId = `briefing-seat-${index}`;
  // The heroes the seat would play from a deck, and that deck's readiness with them: a swap can change what its rules allow (a contract's spheres).
  const heroesOf = (deck: SavedDeck): readonly string[] => (campaign ? swappedHeroes(deck.heroes, campaign.swaps, index) : deck.heroes);
  const readyOf = (deck: SavedDeck): { ready: boolean; text: string } => {
    const played = heroesOf(deck);
    if (played.every((code, at) => code === deck.heroes[at])) return readiness.get(deck.id) ?? { ready: false, text: w.seatNotReadYet };
    // The minimum is the saved deck's: a hero swap does not make a printed list another deck.
    return deckReadiness({ ...deck, heroes: [...played] }, faces, saga, deckMinimum(deck, casual), w, shownName);
  };
  const state = seatState({
    seeded,
    deck: pickedDeck ? { id: pickedDeck.id, heroes } : null,
    fallen,
    nameOf,
    readiness: pickedDeck ? new Map([[pickedDeck.id, readyOf(pickedDeck)]]) : readiness,
    short,
    missingRingBearer: slot && !ringBearer,
  }, w);
  const missing = pickedDeck ? notAppliedCards(pickedDeck, inactive) : [];
  // On a small phone the seat is one row (seat-row.tsx) and a picked deck starts folded, unless its body has something to say or to ask before the deal.
  const startsFolded = small && missing.length === 0 && !burglar && !mirror;
  const row = seatRowFold({ picked: pickedDeck != null, changing, listOpen, hasDecks: seeded !== "pending" && savedDecks.length > 0, stored: folds.folded(foldId, startsFolded), state });
  const folded = small ? row.folded : seatFolded(folds.folded(foldId), state);
  // The opened seat goes to the top of the page once its list or party is laid out, so what the tap opened is what the player sees.
  const reveal = useContext(RevealContext);
  const seat = useRef<ViewHandle>(null);
  const opened = useRef(false);
  const showOpened = () => {
    if (!opened.current) return;
    opened.current = false;
    reveal(seat.current, "top");
  };
  const openSeat = (open: boolean) => {
    opened.current = open;
    if (pickedDeck) folds.setFolded(foldId, !open, startsFolded);
    else setListOpen(open);
  };
  // The body stays open as the Ring-bearer is picked, so the pick shows as the party's last tile.
  const pickRingBearer = (code: string | null) => {
    if (small) folds.setFolded(foldId, false, startsFolded);
    onRingBearer(code);
  };
  // The deck list's own fold, stored per seat index like the seat's.
  const decksFoldId = `briefing-decks-${index}`;
  const decksFolded = folds.folded(decksFoldId);
  // A Ring-bearer the deck brings itself is one of the candidates (a Fellowship hero with the Ring-bearer trait).
  const carries = (code: string) => candidates.some((candidate) => candidate.code === code);

  // The list goes away: the page is much shorter then, so the seat is brought back into view.
  function closeList(): void {
    opened.current = true;
    setChanging(false);
    setListOpen(false);
    onClose?.();
  }

  function choose(deckId: string): void {
    onPick(deckId);
    closeList();
  }

  return (
    <View ref={seat} className={small ? "mt-2" : "mt-5"} onLayout={small ? showOpened : undefined}>
      {small ? (
        <SeatRow index={index} title={title} deck={pickedDeck?.name ?? null} spoken={pickedDeck ? deckCountLine(pickedDeck, faces, pickedMinimum ?? undefined, w) : null} face={pickedDeck && heroes[0] ? faceOf(heroes[0]) : null} state={state} open={!folded} onOpen={row.toggles ? openSeat : null} />
      ) : (
        <FoldHeader
          id={foldId}
          title={title}
          folded={folded}
          onFold={(next) => folds.setFolded(foldId, next)}
          lead={pickedDeck?.name}
          summary={state.text}
          verbatim
          attention={state.attention}
          testID={`seat-fold-${index}`}
        />
      )}
      <View testID={`seat-body-${index}`} style={folded ? { display: "none" } : undefined} accessibilityElementsHidden={folded} importantForAccessibility={folded ? "no-hide-descendants" : "auto"}>
        {pickedDeck && changing ? (
          <View className="items-end">
            <TextButton label={w.doneButton} testID={`deck-choose-done-${index}`} tone="muted" accessibilityLabel={w.a11yKeepNamed({ name: pickedDeck.name })} onPress={closeList} />
          </View>
        ) : null}
        {seeded === "pending" ? (
          <RingLoader size={40} label={w.briefingLoading} />
        ) : savedDecks.length === 0 && !progression ? (
          <View className="gap-2">
            <BodyText tone={seeded === "missing" ? "danger" : "muted"} testID="briefing-no-deck">
              {seeded === "missing" ? w.seatStartersMissing : w.seatNoDeck}
            </BodyText>
            {seeded === "missing" && seedReason ? (
              <BodyText tone="danger" testID="briefing-starter-reason">
                {seedReason}
              </BodyText>
            ) : null}
          </View>
        ) : choosing ? (
          // The list folds on its own, so a long one never keeps the player from what is under it: the seat itself stays open while it needs a deck.
          <DecksFold plain={small} id={decksFoldId} title={w.tabDecks} folded={decksFolded} onFold={(next) => folds.setFolded(decksFoldId, next)} count={listed.length} unit={(count) => w.unitDeck({ count })}>
            {pickedDeck ? <Label>{w.seatPickAnother}</Label> : null}

            {/* A progression's briefing lists its own deck list and no other: no chips, and a line that says up to which step its cards go. */}
            {progression ? (
              <Label tone="muted" className="mt-2" testID={`briefing-only-up-to-${index}`}>
                {progression.note}
              </Label>
            ) : (
              <DeckListChips saved={savedIds} testIDPrefix={`briefing-decks-${index}`} wrap={size !== "compact"} />
            )}
            {/* A progression's few decks need no search or filter: the bar shows once the list is long. */}
            {progression && inList.length <= SIMPLE_LIST ? (
              inList.length > 0 && progression.offers.length > 0 ? (
                <Label tone="muted" className="mt-2">
                  {w.progYourDecks}
                </Label>
              ) : null
            ) : (
              <DeckListBar filter={filter} onFilter={setFilter} spheres={spheres} threats={threats} traits={traits} shown={shown.length} total={inList.length} fanMade={fanMade} testIDPrefix={`briefing-decks-${index}`} wrap={size !== "compact"} defaultView={fallbackView} />
            )}
            <View
              className={wide ? "mt-3 flex-row flex-wrap" : "mt-3"}
              style={wide ? { columnGap: COVER_GAP * s } : undefined}
              onLayout={size === "expanded" ? (event: LayoutChangeEvent) => setListWidth(event.nativeEvent.layout.width) : undefined}
            >
              {listed.map((deck) => {
                const played = heroesOf(deck);
                const fell = played.filter((code) => fallen.includes(code));
                const ready = readyOf(deck);
                const minimum = deckMinimum(deck, casual);
                // A large window's rows also say the heroes' starting threat.
                const threat = large ? startingThreat(played, faces) : null;
                const threatText = threat == null ? null : w.dkThreat({ threat });
                const counts = deckCountLine(deck, faces, minimum, w);
                const elsewhere = taken?.get(deck.id);
                // A fallen hero does not keep the deck from being picked: the party then asks for a hero in its place.
                const summary = {
                  testID: `deck-pick-${index}-${deck.id}`,
                  name: deck.name,
                  heroes: played.map(faceOf),
                  detail: threatText == null ? counts : `${counts} · ${threatText}`,
                  threat: threatText,
                  short: deckSizeLine(deck, faces, minimum, w),
                  status: elsewhere !== undefined ? { ready: false, text: w.progInSeat({ seat: elsewhere }) } : fell.length > 0 && ready.ready ? { ready: false, text: fallenWords(fell.map(nameOf), w) } : ready,
                  note: deckNote(deck, faces, inactive, w),
                  onPress: () => choose(deck.id),
                  selected: picked === deck.id,
                  disabled: !ready.ready || elsewhere !== undefined,
                };
                // A deck that is not ready to play cannot be picked; this opens it to be finished.
                const refused = progression?.later.has(deck.id) === true;
                const open =
                  !ready.ready && elsewhere === undefined ? (
                    <View className="items-start px-1">
                      <TextButton
                        label={refused ? w.progEditDeck : w.seatOpenInDecks}
                        testID={`deck-open-${index}-${deck.id}`}
                        tone="accent"
                        accessibilityLabel={refused ? w.progEditDeckLabel({ name: deck.name }) : w.a11yOpenInDecks({ name: deck.name })}
                        onPress={() => {
                          editSavedDeck(deck);
                          router.push({ pathname: "/deck/[id]", params: { id: deck.id } });
                        }}
                      />
                      {/* Not ready only for the 50 card minimum: the setting that makes this deck ready, under its row. */}
                      {casualWouldHelp({ ...deck, heroes: played }, faces, casual, minimum, saga) ? <CasualHint testID={`deck-casual-hint-${index}-${deck.id}`} /> : null}
                    </View>
                  ) : null;
                return view === "List" ? (
                  <DeckRow key={deck.id} {...summary}>
                    {open}
                  </DeckRow>
                ) : (
                  <View key={deck.id} className="pb-3" style={wide ? { width: coverWidth(listWidth, 2, s) } : undefined}>
                    <DeckCover {...summary} height={COVER_HEIGHT * s}>
                      {open}
                    </DeckCover>
                  </View>
                );
              })}
              {progression != null && inList.length === 0 ? null : listed.length === 0 && openList != null && inList.length === 0 ? (
                // An open deck list with no deck: no filter hides anything, so the way out is every deck.
                <View className="items-start">
                  <BodyText tone="muted" testID={`briefing-list-empty-${index}`}>
                    {w.dlsNoDecksHere}
                  </BodyText>
                  <View className="-mx-3">
                    <TextButton testID={`briefing-all-decks-${index}`} label={w.dlsShowAllDecks} tone="accent" onPress={() => deckListsStore.getState().setOpen(null)} />
                  </View>
                </View>
              ) : listed.length === 0 ? (
                <View className="items-start">
                  <BodyText tone="muted" testID={`briefing-no-match-${index}`}>
                    {w.seatNoMatch}
                  </BodyText>
                  <View className="-mx-3">
                    <TextButton testID={`briefing-clear-filter-${index}`} label={w.seatClearFilter} tone="accent" onPress={() => setFilter(emptyDeckListFilter)} />
                  </View>
                </View>
              ) : null}
            </View>
            {progression ? (
              <DeckOffers
                offers={progression.offers}
                faces={faces}
                testIDPrefix={`briefing-decks-${index}`}
                picker
                two={size === "expanded" && listWidth >= TWO_OFFERS_MIN * s}
                onAdd={(deck) => choose(progression.add(deck))}
                onBuild={() => {
                  // The new deck goes into the progression's list, and its first Save brings it back to this seat (src/screens/progression/deck-handoff.ts).
                  deckListsStore.getState().setOpen(progression.list);
                  askForDeck(progression.id, index);
                  startNewDeck({ name: newDeckName(savedDecks.map((deck) => deck.name), w) });
                  router.push({ pathname: "/deck/[id]", params: { id: "new" } });
                }}
              />
            ) : null}
          </DecksFold>
        ) : (
          <View testID={`briefing-party-${index}`}>
            {/* The name gets the row's width less Change (a long one never breaks inside a word). The hero tiles show the heroes, so the count
                shows only when the deck is short; a screen reader hears the full count with the name. */}
            <View className={`flex-row items-center gap-3 ${small ? "justify-end" : "justify-between"}`}>
              {/* On a small phone the row over it says the name. */}
              {small ? null : (
                <Text accessibilityLabel={`${pickedDeck.name}, ${deckCountLine(pickedDeck, faces, pickedMinimum ?? undefined, w)}`} className="min-w-0 flex-1 font-display text-title text-bone">
                  {pickedDeck.name}
                </Text>
              )}
              <TextButton label={w.briefingChange} testID={`deck-change-${index}`} tone="accent" accessibilityLabel={w.a11yChangeDeck({ title, name: pickedDeck.name })} onPress={() => setChanging(true)} />
            </View>
            {short ? <Label>{short}</Label> : null}
            <PartyHeroes
              index={index}
              heroes={heroes}
              deckHeroes={pickedDeck.heroes}
              fallen={fallen}
              campaign={campaign}
              slot={slot}
              ringBearer={ringBearer}
              carries={carries}
              faceOf={faceOf}
              nameOf={nameOf}
              openCard={openCard}
              onRingBearer={pickRingBearer}
            />
            {burglar ? <MasterBurglar index={index} choice={burglar} nameOf={nameOf} /> : null}
            {mirror ? <MirrorLog index={index} choice={mirror} nameOf={nameOf} /> : null}
            {/* The picked deck names each card whose text the app does not apply, and what that costs: say it before the deal. */}
            {missing.length > 0 ? (
              <View testID={`briefing-not-applied-${index}`} className="mt-3">
                <Label tone="muted">{w.seatNotApplied}</Label>
                <Label tone="muted" className="mt-0.5">
                  {missing
                    .map((card) => `${nameOf(card.code)}: ${notAppliedWords(card.code, typeOf(card.code), undefined, w).toLowerCase()}`)
                    .join(" · ")}
                </Label>
              </View>
            ) : null}
          </View>
        )}
        {pickedDeck && !choosing && slot && !ringBearer ? (
          <View testID="ringbearer-slot" className="mt-3">
            <Section title={w.seatRingBearer} />
            <View className="gap-2">
              {candidates.map((candidate) => (
                <HeroRow
                  key={candidate.code}
                  face={faceOf(candidate.code)}
                  testID={`ringbearer-${candidate.code}`}
                  detail={candidate.packName}
                  reason={null}
                  spoken={w.a11yChooseHero({ name: shownName(candidate.code, candidate.name), pack: candidate.packName ? candidate.packName : null })}
                  onPress={() => pickRingBearer(candidate.code)}
                  onShow={() => openCard(candidate.code)}
                />
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

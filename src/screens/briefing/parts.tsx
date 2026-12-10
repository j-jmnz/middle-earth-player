// What the campaign briefing and the standalone briefing share: the screen's frame (the scenario's scene under a floating Back and
// Booklet), the saved decks and the Ring-bearer candidates, the scenario's details (stages, difficulty, sets, special rules) and the
// pinned Deal bar. One seat's fellowship is seat-picker.tsx.
import { and, eq, like } from "drizzle-orm";
import { useFocusEffect, useRouter } from "expo-router";
import { createContext, useCallback, useDeferredValue, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { ScrollView, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { Problem, ScenarioFacts } from "../../campaign/briefing";
import { MODE_CARDS, MODE_CARD_NAME, modeXp, type ModeCard } from "../../campaign/xp";
import { EFFECTS } from "../../effects";
import { cards, packs } from "../../catalog/schema";
import { DIFFICULTIES, type Difficulty } from "../../catalog/scenario-data";
import { GroundedScene } from "../art/art";
import { dealSentence, problemWords } from "./words";
import { CampaignSetupCards, type CampaignSetupCardsProps } from "./campaign-cards";
import { ScenarioCards } from "./scenario-cards";
import { groupDataOf } from "../groups/cache";
import { cardsWord } from "../groups/card-group";
import { setKeyFor } from "../groups/scenario-sets";
import { useListPreview } from "../pool/list-preview";
import { fanMadeShown } from "../data/fan-made";
import { FanMadeNote } from "./fan-made-note";
import { ActionBar, Chevron, Chip, Column, FloatingBarShade, IconButton, Label, ListRow, NavBar, PrimaryButton, Screen, Section, Segmented, TwoPane, useTitleShadow } from "../kit/chrome";
import { BRIEFING_SCENE_RANGE } from "./layout";
import { deckListHasFanMade, deckListSpheres, deckListThreats, deckListTraits, emptyDeckListFilter, filterDecks, type DeckListFilter } from "../deck/list";
import { deckMinimum, useCasualDecks } from "../deck/minimum";
import { deckReadiness, type DeckFace, type DeckReadiness } from "../deck/status";
import { deckFaces, listDecks, notAppliedIn, type SavedDeck } from "../deck/store";
import { useDatabases } from "../data/databases";
import { usePalette } from "../kit/palette-hook";
import { starterSeedReason, starterSeedStatus, subscribeStarterSeed, type StarterSeed } from "../deck/starter-decks";
import { capWidth } from "../../ui/size-class";
import { useTheme } from "../../ui/theme";
import { useSizeClass } from "../../ui/use-size-class";
import { Text } from "../../ui/text";
import { useTopInset } from "../nav/use-top-inset";

export type { SavedDeck };

// What each difficulty changes (ltp.easy-mode, easy-mode.easy-mode, and the Nightmare setup card), in the briefing under the switch.
const DIFFICULTY_NOTES: Readonly<Record<Difficulty, string>> = {
  Easy: "Each hero starts with 1 resource, and encounter cards with the gold difficulty border are left out. Good for a first game.",
  Normal: "Full encounter deck, no starting resources.",
  Nightmare: "The setup card swaps some encounter cards for its Nightmare deck, then stays by the quest deck with its rules active all game. For seasoned players.",
};

// The Eye of Sauron marks Nightmare on the switch (the Scenarios list's game line and the table's top bar carry it too).
const DIFFICULTY_ICONS: Partial<Record<Difficulty, "nightmare">> = { Nightmare: "nightmare" };

const BANNER_HEIGHT = 330;

/** A saved deck's cards, or its side deck (which the loadout takes a loot deck from, src/catalog/loot.ts), one code per copy. */
export function expand(cards: readonly { code: string; count: number }[] | undefined): string[] {
  return (cards ?? []).flatMap((card) => Array.from({ length: card.count }, () => card.code));
}

export type BriefingDecks = {
  savedDecks: SavedDeck[];
  seeded: StarterSeed;
  seedReason: string | null;
  // Fellowship-sphere heroes with the Ring-bearer trait, for the slot. Every saga box prints its own Frodo Baggins, so
  // each is named with the pack it came in.
  candidates: { code: string; name: string; packName: string | null }[];
  faces: ReadonlyMap<string, DeckFace>;
  // Whether each deck is ready to play (rr.deckbuilding): a deck saves before it is, and is not offered until it is.
  readiness: ReadonlyMap<string, DeckReadiness>;
  // The one filter over every seat's list, and the decks it keeps.
  filter: DeckListFilter;
  setFilter: (next: DeckListFilter) => void;
  spheres: { code: string; name: string }[];
  threats: number[];
  traits: string[];
  shown: SavedDeck[];
  // A saved deck holds a fan-made card: the list's bar then offers Official only and With fan-made.
  fanMade: boolean;
  // The codes whose printed text the app does not apply (src/play/cards/not-applied.ts), and each card's type for its loss words.
  inactive: ReadonlySet<string>;
  typeOf: (code: string) => string | null;
};

/**
 * The saved decks in the Decks tab's order (read again on focus, so a deck finished through Open in Decks comes back
 * ready, and once the starter decks are inserted), the Ring-bearer candidates, the hero faces, readiness and the filter.
 */
// `extraHeroes`: heroes outside every saved deck whose faces the seats show (a campaign's hero swaps, src/campaign/heroes/hero-swaps.ts).
export function useBriefingDecks(saga: boolean, extraHeroes?: readonly string[]): BriefingDecks {
  const { catalog, user } = useDatabases();
  // The starter decks are inserted just after launch; read the list again when that finishes.
  const seeded = useSyncExternalStore(subscribeStarterSeed, starterSeedStatus, () => "pending" as const);
  const seedReason = useSyncExternalStore(subscribeStarterSeed, starterSeedReason, () => null);
  const [savedDecks, setSavedDecks] = useState<SavedDeck[]>([]);
  useFocusEffect(
    useCallback(() => {
      setSavedDecks(seeded === "pending" ? [] : listDecks(user));
    }, [seeded, user]),
  );
  // The Ring-bearer candidates belong to a saga campaign; outside one the briefing has no such slot.
  const candidates = useMemo(
    () =>
      !saga
        ? []
        : catalog
        .select({ code: cards.code, name: cards.name, packName: packs.name })
        .from(cards)
        .leftJoin(packs, eq(packs.code, cards.packCode))
        .where(and(eq(cards.typeCode, "hero"), eq(cards.sphereCode, "fellowship"), like(cards.traits, "%Ring-bearer%")))
        .orderBy(cards.code)
        .all(),
    [catalog, saga],
  );
  // One string, so a new array of the same heroes keeps the faces.
  const extraKey = (extraHeroes ?? []).join(",");
  const faces = useMemo(
    () =>
      deckFaces(catalog, [
        ...candidates.map((card) => card.code),
        ...(extraKey === "" ? [] : extraKey.split(",")),
        ...savedDecks.flatMap((deck) => [...deck.heroes, ...deck.cards.map((card) => card.code), ...deck.side.map((card) => card.code)]),
      ]),
    [catalog, candidates, savedDecks, extraKey],
  );
  const casual = useCasualDecks();
  const readiness = useMemo(() => new Map(savedDecks.map((deck) => [deck.id, deckReadiness(deck, faces, saga, deckMinimum(deck, casual))])), [savedDecks, faces, saga, casual]);
  const [filter, setFilter] = useState<DeckListFilter>(emptyDeckListFilter);
  const spheres = useMemo(() => deckListSpheres(savedDecks, faces), [savedDecks, faces]);
  const inactive = useMemo(() => notAppliedIn(faces), [faces]);
  const threats = useMemo(() => deckListThreats(savedDecks, faces), [savedDecks, faces]);
  const traits = useMemo(() => deckListTraits(savedDecks, faces), [savedDecks, faces]);
  const fanMade = useMemo(() => deckListHasFanMade(savedDecks, faces), [savedDecks, faces]);
  const shown = useMemo(() => filterDecks(savedDecks, filter, faces, (deck) => readiness.get(deck.id)?.ready ?? false, inactive), [savedDecks, filter, faces, readiness, inactive]);
  const typeOf = useCallback((code: string) => faces.get(code)?.typeCode ?? null, [faces]);
  return { savedDecks, seeded, seedReason, candidates, faces, readiness, filter, setFilter, spheres, threats, traits, shown, fanMade, inactive, typeOf };
}

/** Opens a card large over the briefing (a hero, a Ring-bearer candidate): the briefing screen owns the preview, a seat picker inside it asks by code. */
export const OpenCardContext = createContext<(code: string) => void>(() => {});

/**
 * The briefing's frame. The scenario's scene runs to the screen's top edge (useTopInset clears a notch), with Back and Booklet floating over it so
 * they stay in reach as the page scrolls; the content scrolls under them; the Deal bar is pinned at the foot in thumb reach.
 */
export function BriefingScreen({
  testID,
  scenarioId,
  onBack,
  backLabel,
  onBooklet,
  banner,
  children,
  aside,
  bar,
  backTestID = "briefing-back",
  barTestID = "briefing-deal-bar",
  campaignCard,
  stages,
  campaignSetup,
}: {
  testID: string;
  scenarioId: string | null;
  onBack: () => void;
  backLabel?: string;
  // The Back button's and the bar's test ids: the briefings' own unless a screen on this frame names them.
  backTestID?: string;
  barTestID?: string;
  // Left out when there is no book to open (no playthrough or campaign yet): the button is not shown.
  onBooklet?: () => void;
  // The words over the scene (ScenarioBanner); null while the scenario is loading or missing.
  banner: ReactNode;
  children: ReactNode;
  // The reference matter (the scenario's cards, Before the deal, the encounter sets): after the content in compact and medium, under the scene when expanded
  // (the campaign setup's cards stay after the content there too).
  aside?: ReactNode;
  bar?: ReactNode;
  // The scenario's campaign card and quest cards: rows at the head of the aside open them large (ScenarioCards).
  campaignCard?: string;
  stages?: readonly string[];
  // The campaign setup's cards: its first scenario's, the later scenarios' and the campaign's own (CampaignSetupCards).
  campaignSetup?: CampaignSetupCardsProps;
}) {
  const insets = useSafeAreaInsets();
  const top = useTopInset();
  const preview = useListPreview();
  const setupCards = campaignSetup ? <CampaignSetupCards campaign={campaignSetup} onOpen={preview.openSides} /> : null;
  const reference = (
    <>
      {campaignCard || stages ? <ScenarioCards stages={stages ?? []} onOpen={preview.openSides} {...(campaignCard ? { campaignCard } : {})} /> : null}
      {setupCards}
      {aside}
    </>
  );
  // Expanded, the campaign setup's cards follow the choices in the right pane, under the players (docs/design-system.md, Campaign setup).
  const sceneReference = (
    <>
      {campaignCard || stages ? <ScenarioCards stages={stages ?? []} onOpen={preview.openSides} {...(campaignCard ? { campaignCard } : {})} /> : null}
      {aside}
    </>
  );
  const { size, s } = useSizeClass();
  // Two panes: the scene is as tall as the window at most, so a short landscape window shows the name and stages at its foot.
  const { height: windowHeight } = useWindowDimensions();
  const side = { paddingLeft: 24 * s + insets.left, paddingRight: 24 * s + insets.right };
  // Past the scene, a night bar shows behind Back and Booklet so they never sit on the words that scroll under them. The shade
  // belongs to the layout whose scroll set it: a window crossing 840 pt remounts the scroll, so the other layout starts clear.
  const expanded = size === "expanded";
  const [shade, setShade] = useState({ expanded, past: false });
  const past = shade.expanded === expanded && shade.past;
  const threshold = (BANNER_HEIGHT - 80) * s;
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = event.nativeEvent.contentOffset.y > threshold;
    if (next !== past) setShade({ expanded, past: next });
  };
  // Medium keeps the phone's order in a reading column under the full-width scene.
  const cap = capWidth(size, "readable", s);
  const column = cap == null || expanded ? undefined : ({ width: "100%", maxWidth: cap, alignSelf: "center" } as const);
  const scene = (
    // Faded out at its foot, and in two panes at its right edge too, so it ends in the fog with no line (GroundedScene).
    <GroundedScene scenarioId={scenarioId} height={expanded ? Math.min(560 * s + top, windowHeight) : BANNER_HEIGHT * s + top} shade={0.4} fade={0.25} edge={expanded}>
      <View className="absolute bottom-0 left-0 right-0 pb-2" style={expanded ? { ...side, paddingRight: 24 * s } : side}>
        {column ? <View style={column}>{banner}</View> : banner}
      </View>
    </GroundedScene>
  );
  const navBar = (
    <View pointerEvents="box-none" className="absolute left-0 right-0" style={{ top, paddingLeft: 16 * s + insets.left, paddingRight: expanded ? 16 * s : 16 * s + insets.right }}>
      <NavBar onBack={onBack} backTestID={backTestID} backLabel={backLabel} right={onBooklet ? <IconButton icon="lore" label="Open the booklet" testID="booklet-open" onPress={onBooklet} /> : undefined} />
    </View>
  );

  // Expanded: the scene, Back, Booklet and the aside are the pane at the left (the shade and the buttons scoped to it); the choices
  // and the Deal bar are the pane at the right, the bar pinned at its foot.
  if (expanded) {
    const trailing = 24 * s + insets.right;
    return (
      <OpenCardContext.Provider value={preview.openCode}>
      <Screen testID={testID} scene="moon" bleed>
        <TwoPane
          kind="supporting"
          range={BRIEFING_SCENE_RANGE}
          start={
            <>
              <ScrollView className="min-h-0 flex-1" contentContainerStyle={{ paddingBottom: 24 * s }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} scrollEventThrottle={64} onScroll={onScroll}>
                {scene}
                {aside || campaignCard || stages ? <View style={{ paddingLeft: side.paddingLeft, paddingRight: 24 * s }}>{sceneReference}</View> : null}
              </ScrollView>
              <FloatingBarShade shown={past} top={top} />
              {navBar}
            </>
          }
          end={
            <>
              <ScrollView className="min-h-0 flex-1" contentContainerStyle={{ paddingTop: top + 8 * s, paddingBottom: 24 * s, paddingRight: trailing }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <Column>
                  {children}
                  {setupCards}
                </Column>
              </ScrollView>
              {bar ? (
                <View style={{ paddingRight: trailing }}>
                  <ActionBar testID={barTestID} align="fill">
                    {bar}
                  </ActionBar>
                </View>
              ) : null}
            </>
          }
        />
        {preview.overlay}
      </Screen>
      </OpenCardContext.Provider>
    );
  }

  return (
    <OpenCardContext.Provider value={preview.openCode}>
    <Screen testID={testID} scene="moon" bleed>
      <ScrollView className="min-h-0 flex-1" contentContainerStyle={{ paddingBottom: 24 * s }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} scrollEventThrottle={64} onScroll={onScroll}>
        {scene}
        <View style={side}>
          {column ? (
            <View style={column}>
              {children}
              {reference}
            </View>
          ) : (
            <>
              {children}
              {reference}
            </>
          )}
        </View>
      </ScrollView>
      {bar ? (
        <View style={side}>
          <ActionBar testID={barTestID}>{bar}</ActionBar>
        </View>
      ) : null}
      <FloatingBarShade shown={past} top={top} />
      {navBar}
      {preview.overlay}
    </Screen>
    </OpenCardContext.Provider>
  );
}

// The overline and the name over the scene, shared by the scenario and campaign banners.
function BannerWords({ eyebrow, name, titleTestID }: { eyebrow: string; name: string; titleTestID: string }) {
  const titleShadow = useTitleShadow();
  const light = useTheme() === "light";
  const { size, s } = useSizeClass();
  const big = size === "compact" ? 36 : 56;
  return (
    <>
      {/* Every word over the scene carries the title's shadow: a long name pushes the overline up into the bright sky. */}
      {/* Light's moon is too faint over a picture: the overline there is ink. */}
      <Text className={`font-bold text-eyebrow uppercase ${light ? "text-bone" : "text-moon"}`} style={titleShadow}>
        {eyebrow}
      </Text>
      <Text accessibilityRole="header" testID={titleTestID} className="mt-1 font-display text-bone" style={{ fontSize: big * s, lineHeight: big * 1.12 * s, ...titleShadow }}>
        {name}
      </Text>
    </>
  );
}

/** Over the scene: an overline with the scenario's number and its campaign, its name large, and its stages in order as chips. */
export function ScenarioBanner({ facts, eyebrow, scenarioId }: { facts: ScenarioFacts; eyebrow: string; scenarioId?: string }) {
  const palette = usePalette();
  return (
    <>
      <BannerWords eyebrow={eyebrow} name={facts.name} titleTestID="briefing-title" />
      <View testID="briefing-stages" accessible accessibilityLabel={`Stages: ${facts.stages.join(", ")}`} className="mt-3 flex-row flex-wrap items-center gap-x-1.5 gap-y-1.5">
        {facts.stages.map((stage, index) => (
          <View key={`${stage}:${index}`} className="flex-row items-center gap-1.5">
            {/* The chevron trails its chip, so a wrapped line never opens on one. */}
            <Chip label={`${index + 1} ${stage}`} onArt />
            {index < facts.stages.length - 1 ? <Chevron direction="right" color={palette.faint} size={6} /> : null}
          </View>
        ))}
      </View>
      {scenarioId && fanMadeShown() ? <FanMadeNote scenarioId={scenarioId} /> : null}
    </>
  );
}

/** Over the campaign setup's scene: the ScenarioBanner's overline and name, without stages. */
export function CampaignBanner({ eyebrow, name }: { eyebrow: string; name: string }) {
  return <BannerWords eyebrow={eyebrow} name={name} titleTestID="campaign-setup-title" />;
}

/**
 * The difficulty, with what it changes and the encounter deck's size beside its heading. Nightmare, with the Eye of Sauron, is offered
 * only for a scenario whose Nightmare deck the app plays (`nightmare`, src/campaign/playable.ts).
 */
export function DifficultyPicker({
  facts,
  difficulty,
  onDifficulty,
  nightmare = false,
}: {
  facts: ScenarioFacts;
  difficulty: Difficulty;
  onDifficulty: (next: Difficulty) => void;
  nightmare?: boolean;
}) {
  const options = nightmare ? DIFFICULTIES : DIFFICULTIES.filter((option) => option !== "Nightmare");
  return (
    <>
      <Section title="Difficulty" className="mt-4" right={<Chip label={`${facts.deckSize} encounter cards`} />} />
      <Segmented options={options} value={difficulty} onChange={onDifficulty} testIDPrefix="difficulty" stretch icons={DIFFICULTY_ICONS} accessibilityLabel="Difficulty" />
      {/* What the difficulty changes, for a first game (ltp.easy-mode, easy-mode.easy-mode). */}
      <Label testID="briefing-difficulty-note" tone="muted" className="mt-2">
        {DIFFICULTY_NOTES[difficulty]}
      </Label>
    </>
  );
}

// The Hard/Expert Mode card's options (dcce.hard-expert), as the switch words: None leaves the card out. The note says what the app applies, the
// XP the side's Resolution gains; the card's printed text is in the card inspect screen.
const NONE = "None";
const MODE_OPTIONS: readonly string[] = [NONE, ...MODE_CARDS.map((mode) => MODE_CARD_NAME[mode])];

function optionOf(mode: ModeCard | null): string {
  return mode == null ? NONE : MODE_CARD_NAME[mode];
}

function modeOfOption(option: string): ModeCard | null {
  return MODE_CARDS.find((mode) => MODE_CARD_NAME[mode] === option) ?? null;
}

function modeNote(mode: ModeCard | null, setup: boolean): string {
  const change = setup ? " Each scenario's briefing can change it." : "";
  if (mode == null) return `No Hard/Expert Mode card.${change}`;
  return `The ${MODE_CARD_NAME[mode]} side goes next to the quest deck at the end of setup. A win earns ${modeXp(EFFECTS, mode)} XP to spend on Campaign Log cards between scenarios. The card's other lines aren't applied.${change}`;
}

/**
 * The Hard/Expert Mode card for a campaign with XP: the campaign setup offers it for every briefing (`setup`), each briefing may change it
 * (dcce.hard-expert).
 */
export function ModePicker({ mode, onMode, testIDPrefix, campaignName, setup }: { mode: ModeCard | null; onMode: (next: ModeCard | null) => void; testIDPrefix: string; campaignName: string; setup?: boolean }) {
  const option = optionOf(mode);
  return (
    <>
      <Section title="Hard/Expert Mode card" className="mt-4" />
      <Segmented options={MODE_OPTIONS} value={option} onChange={(next) => onMode(modeOfOption(next))} testIDPrefix={testIDPrefix} stretch accessibilityLabel={`Hard or Expert Mode card for ${campaignName}`} />
      <Label testID={`${testIDPrefix}-note`} tone="muted" className="mt-2">
        {modeNote(mode, setup === true)}
      </Label>
    </>
  );
}

/**
 * Encounter cards: each set the scenario deals with its card count at the difficulty, as a row that opens the set on the card-group route (which asks its
 * own spoiler question), and the scenario's special rules as tags (words to read, not controls). `codes` are the cards the scenario deals, which pick the
 * set of a name several packs hold (groups/scenario-sets.ts). The tree that names each row's set is read after the first paint; a set no pack lists gets no row.
 */
export function EncounterDetails({ facts, codes }: { facts: ScenarioFacts; codes: ReadonlySet<string> }) {
  const router = useRouter();
  const { catalog } = useDatabases();
  // The first render has the rows as listed; the deferred render, after the first paint, reads the tree and drops a set no pack lists.
  const ready = useDeferredValue(true, false);
  const names = facts.sets;
  const current = useMemo(() => {
    if (!ready) return null;
    const tree = groupDataOf(catalog).scenario();
    return new Map(names.map((set) => [set.name, setKeyFor(tree, set.name, codes)]));
  }, [ready, catalog, names, codes]);
  const openSet = (name: string) => {
    const key = current?.get(name) ?? setKeyFor(groupDataOf(catalog).scenario(), name, codes);
    if (key) router.push({ pathname: "/card-group/[kind]/[id]", params: { kind: "set", id: key, from: "briefing" } });
  };
  return (
    <>
      <Section title="Encounter cards" className="mt-5" />
      <View testID="briefing-sets">
        {facts.sets.map((set) =>
          current?.get(set.name) === null ? null : <ListRow key={set.name} testID={`briefing-set-${set.name}`} label={set.name} detail={cardsWord(set.count)} onPress={() => openSet(set.name)} />,
        )}
      </View>
      {facts.rules.length > 0 ? (
        <View testID="briefing-rules" className="mt-3 flex-row flex-wrap gap-2">
          {facts.rules.map((rule) => (
            <Chip key={rule} label={rule} />
          ))}
        </View>
      ) : null}
    </>
  );
}

/**
 * The briefing's Deal bar: the validator's sentences in danger (without collector codes), any extra control (the campaign's
 * Accept +1 threat), what Deal waits for or the warning that it drops an open scenario, and DEAL, disabled until the loadout is legal.
 */
export function DealBar({
  problems,
  dealError,
  dropsOpen = false,
  dealable,
  waiting = null,
  onDeal,
  children,
}: {
  problems: readonly Problem[];
  dealError: string | null;
  dropsOpen?: boolean;
  dealable: boolean;
  // What the disabled Deal waits for (a choice the campaign card asks above), in a sentence of its own.
  waiting?: string | null;
  onDeal: () => void;
  children?: ReactNode;
}) {
  const note = waiting ?? dealSentence(dropsOpen);
  return (
    <View className="gap-2">
      {problems.map((problem, index) => (
        <Label key={`${index}-${problem.message}`} tone="danger" testID={`briefing-error-${index}`}>
          {problemWords(problem)}
        </Label>
      ))}
      {dealError ? (
        <Label tone="danger" testID="briefing-deal-error">
          {dealError}
        </Label>
      ) : null}
      {children}
      {note ? (
        <Label tone="muted" testID="briefing-deal-note" className="text-center">
          {note}
        </Label>
      ) : null}
      <PrimaryButton label="Deal" testID="deal" disabled={!dealable} onPress={onDeal} />
    </View>
  );
}

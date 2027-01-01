// What the campaign briefing and the standalone briefing share: the screen's frame (the scenario's scene under a floating Back and
// Booklet), the saved decks and the Ring-bearer candidates (briefing-decks.ts), the scenario's details (stages, difficulty, sets, special rules) and the
// pinned Deal bar. One seat's fellowship is seat-picker.tsx.
import { printedName, useShownName } from "../../play/cards/spanish/card-names";
import { useRouter } from "expo-router";
import { createContext, useDeferredValue, useMemo, useRef, useState, type ComponentProps, type ReactNode, type Ref } from "react";
import { ScrollView, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { Problem, ScenarioFacts } from "../../campaign/briefing";
import { difficultyWords } from "../data/difficulty-words";
import { DIFFICULTIES, isHouseRule, startingResourceChoices, type Difficulty, type StartingResources } from "../../catalog/scenario-data";
import { GroundedScene } from "../art/art";
import { dealLines, dealSentence } from "./words";
import { StartingResourcesSwitch } from "./starting-resources-switch";
import { CampaignSetupCards, type CampaignSetupCardsProps } from "./campaign-cards";
import { ChoiceLine } from "./choice-line";
import { DealLayout } from "./deal-layout";
import { ScenarioCards } from "./scenario-cards";
import { groupDataOf } from "../groups/cache";
import { setKeyFor } from "../groups/scenario-sets";
import { useListPreview } from "../pool/list-preview";
import { fanMadeShown } from "../data/fan-made";
import { FanMadeNote } from "./fan-made-note";
import { ActionBar, Chevron, Chip, Column, FloatingBarShade, IconButton, Label, ListRow, NavBar, PrimaryButton, Screen, Section, Segmented, TwoPane, useTitleShadow } from "../kit/chrome";
import { BRIEFING_SCENE_RANGE, lowScene, sceneHeight } from "./layout";
import { useDatabases } from "../data/databases";
import { usePalette } from "../kit/palette-hook";
import { PAGE_INSET, capWidth } from "../../ui/size-class";
import { useTheme } from "../../ui/theme";
import { useSizeClass } from "../../ui/use-size-class";
import { Text } from "../../ui/text";
import { useWords, type Words } from "../../ui/words";
import { useTopInset } from "../nav/use-top-inset";

export type { SavedDeck } from "../deck/store";
export { ModePicker } from "./mode-picker";

// What each difficulty changes (ltp.easy-mode, easy-mode.easy-mode, and the Nightmare setup card), in the briefing under the switch.
// With the Starting resources house rule on and a number that is not the printed one, the note names it and says "House rule".
function difficultyNote(difficulty: Difficulty, w: Words, startingResources?: StartingResources): string {
  if (startingResources !== undefined && isHouseRule(difficulty, startingResources)) {
    if (difficulty === "Easy") return w.difficultyNoteEasyHouse({ count: startingResources });
    if (difficulty === "Normal") return w.difficultyNoteNormalHouse({ count: startingResources });
  }
  return difficulty === "Easy" ? w.difficultyNoteEasy : difficulty === "Normal" ? w.difficultyNoteNormal : w.difficultyNoteNightmare;
}

// The Eye of Sauron marks Nightmare on the switch (the Scenarios list's game line and the table's top bar carry it too).
const DIFFICULTY_ICONS: Partial<Record<Difficulty, "nightmare">> = { Nightmare: "nightmare" };


/** A saved deck's cards, or its side deck (which the loadout takes a loot deck from, src/catalog/loot.ts), one code per copy. */
export function expand(cards: readonly { code: string; count: number }[] | undefined): string[] {
  return (cards ?? []).flatMap((card) => Array.from({ length: card.count }, () => card.code));
}


/** Opens a card large over the briefing (a hero, a Ring-bearer candidate): the briefing screen owns the preview, a seat picker inside it asks by code. */
export const OpenCardContext = createContext<(code: string) => void>(() => {});

type InstanceOf<R> = NonNullable<R> extends Ref<infer T> ? NonNullable<T> : never;
type ScrollHandle = InstanceOf<ComponentProps<typeof ScrollView>["ref"]>;
/** What a ref to a `View` holds. */
export type ViewHandle = InstanceOf<ComponentProps<typeof View>["ref"]>;

/** Scrolls the briefing's content so that a view of it shows whole at its foot (a panel that opens under a button): a screen's section asks, the frame holds the scroll. Nothing happens for a view that already shows. With "top" the view goes to the top of the page, under Back (a small phone's seat, as it opens). */
export const RevealContext = createContext<(node: ViewHandle | null, to?: "top") => void>(() => {});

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
  const w = useWords();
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
  const { size, s, small, short, height: windowHeight } = useSizeClass();
  const low = lowScene({ size, small, short });
  const bannerHeight = sceneHeight({ size, small, short, tall: windowHeight / s });
  const side = { paddingLeft: 24 * s + insets.left, paddingRight: 24 * s + insets.right };
  // Past the scene, a night bar shows behind Back and Booklet so they never sit on the words that scroll under them. The shade
  // belongs to the layout whose scroll set it: a window crossing 840 pt remounts the scroll, so the other layout starts clear.
  const expanded = size === "expanded";
  const [shade, setShade] = useState({ expanded, past: false });
  const past = shade.expanded === expanded && shade.past;
  // A low scene's name reaches Back sooner.
  const threshold = (low ? 60 : bannerHeight - 80) * s;
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = event.nativeEvent.contentOffset.y > threshold;
    if (next !== past) setShade({ expanded, past: next });
  };
  // The content's scroll (the right pane when expanded): where it stands and how much of it shows, so a section can ask to be brought into view (`RevealContext`).
  const scroller = useRef<ScrollHandle>(null);
  const seen = useRef({ y: 0, height: 0 });
  const noted = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    seen.current.y = event.nativeEvent.contentOffset.y;
  };
  const measured = (event: LayoutChangeEvent) => {
    seen.current.height = event.nativeEvent.layout.height;
  };
  const reveal = (node: ViewHandle | null, to?: "top") => {
    const scroll = scroller.current;
    const inner = scroll?.getInnerViewRef();
    if (!node || !scroll || !inner) return;
    node.measureLayout(
      inner,
      (_x: number, y: number, _width: number, height: number) => {
        if (to === "top") {
          scroll.scrollTo({ y: Math.max(0, y - top - 72 * s), animated: true });
          return;
        }
        const bottom = y + height + 16 * s;
        if (bottom > seen.current.y + seen.current.height) scroll.scrollTo({ y: Math.max(0, bottom - seen.current.height), animated: true });
      },
      () => undefined,
    );
  };
  // Medium keeps the phone's order in a reading column under the full-width scene.
  const cap = capWidth(size, "readable", s);
  const column = cap == null || expanded ? undefined : ({ width: "100%", maxWidth: cap, alignSelf: "center" } as const);
  // In two panes the scene is as tall as the window at most, so a short landscape window shows the name and stages at its foot.
  const scene = (
    // Faded out at its foot, and in two panes at its right edge too, so it ends in the fog with no line (GroundedScene).
    <GroundedScene scenarioId={scenarioId} height={expanded ? Math.min(560 * s + top, windowHeight) : bannerHeight * s + top} shade={0.4} fade={0.25} edge={expanded}>
      <View className="absolute bottom-0 left-0 right-0 pb-2" style={expanded ? { ...side, paddingRight: 24 * s } : side}>
        {column ? <View style={column}>{banner}</View> : banner}
      </View>
    </GroundedScene>
  );
  const navBar = (
    <View pointerEvents="box-none" className="absolute left-0 right-0" style={{ top, paddingLeft: (size === "compact" ? 16 : PAGE_INSET) * s + insets.left, paddingRight: expanded ? 16 * s : 16 * s + insets.right }}>
      <NavBar onBack={onBack} backTestID={backTestID} backLabel={backLabel} right={onBooklet ? <IconButton icon="lore" label={w.a11yOpenBooklet} testID="booklet-open" onPress={onBooklet} /> : undefined} />
    </View>
  );

  // Outside compact the choices stand on the bare backdrop, so the fog is dimmed under the page (READING_SCRIM, as Settings).
  // Expanded: the scene, Back, Booklet and the aside are the pane at the left (the shade and the buttons scoped to it); the choices
  // and the Deal bar are the pane at the right, the bar pinned at its foot.
  if (expanded) {
    const trailing = 24 * s + insets.right;
    return (
      <RevealContext.Provider value={reveal}>
    <OpenCardContext.Provider value={preview.openCode}>
      <Screen testID={testID} scene="moon" scrim bleed>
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
              <ScrollView ref={scroller} onLayout={measured} onScroll={noted} scrollEventThrottle={64} className="min-h-0 flex-1" contentContainerStyle={{ paddingTop: top + 8 * s, paddingBottom: 24 * s, paddingRight: trailing }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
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
    </RevealContext.Provider>
    );
  }

  return (
    <RevealContext.Provider value={reveal}>
    <OpenCardContext.Provider value={preview.openCode}>
    <Screen testID={testID} scene="moon" scrim={size !== "compact"} bleed>
      <ScrollView
        ref={scroller}
        onLayout={measured}
        className="min-h-0 flex-1"
        contentContainerStyle={{ paddingBottom: 24 * s }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={64}
        onScroll={(event) => {
          onScroll(event);
          noted(event);
        }}
      >
        {scene}
        <View style={side}>
          {low && banner && scenarioId && fanMadeShown() ? <FanMadeNote scenarioId={scenarioId} /> : null}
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
    </RevealContext.Provider>
  );
}

// The overline and the name over the scene, shared by the scenario and campaign banners.
function BannerWords({ eyebrow, name, titleTestID }: { eyebrow: string; name: string; titleTestID: string }) {
  const titleShadow = useTitleShadow();
  const light = useTheme() === "light";
  const { size, s, small, short } = useSizeClass();
  const big = lowScene({ size, small, short }) ? 28 : size === "compact" ? 36 : 56;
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

function StageChips({ stages, english }: { stages: readonly string[]; english: readonly string[] }) {
  const palette = usePalette();
  const w = useWords();
  return (
    <View testID="briefing-stages" accessible accessibilityLabel={w.briefingStages({ stages: stages.join(", ") })} className="mt-3 flex-row flex-wrap items-center gap-x-1.5 gap-y-1.5">
      {stages.map((stage, index) => (
        <View key={`${stage}:${index}`} className="flex-row items-center gap-1.5">
          {/* The chevron trails its chip, so a wrapped line never opens on one. */}
          <Chip label={`${index + 1} ${stage}`} onArt labelProps={printedName(stage, english[index] ?? stage)} />
          {index < stages.length - 1 ? <Chevron direction="right" color={palette.faint} size={6} /> : null}
        </View>
      ))}
    </View>
  );
}

/** Over the scene: an overline with the scenario's number and its campaign, its name large, and its stages in order as chips. */
export function ScenarioBanner({ facts, eyebrow, scenarioId }: { facts: ScenarioFacts; eyebrow: string; scenarioId?: string }) {
  const low = lowScene(useSizeClass());
  const shown = useShownName();
  const stages = facts.stages.map((stage, index) => shown(facts.stageCodes[index] ?? "", stage));
  return (
    <>
      <BannerWords eyebrow={eyebrow} name={facts.name} titleTestID="briefing-title" />
      {/* A low scene has no room for them; a briefing's Quest cards rows open each stage. */}
      {low ? null : <StageChips stages={stages} english={facts.stages} />}
      {/* The frame puts it under a low scene, which has no room for it. */}
      {scenarioId && fanMadeShown() && !low ? <FanMadeNote scenarioId={scenarioId} /> : null}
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
  startingResources,
  onStartingResources,
}: {
  facts: ScenarioFacts;
  difficulty: Difficulty;
  onDifficulty: (next: Difficulty) => void;
  nightmare?: boolean;
  // The Starting resources house rule (starting-resources.ts): the number shown, with the switch of the numbers under the difficulty switch. Absent while the setting is off and at Nightmare.
  startingResources?: StartingResources | undefined;
  onStartingResources?: (next: StartingResources) => void;
}) {
  const w = useWords();
  const { size, small } = useSizeClass();
  const wide = size !== "compact";
  const options = nightmare ? DIFFICULTIES : DIFFICULTIES.filter((option) => option !== "Nightmare");
  const count = <Chip label={w.difficultyEncounterCards({ count: facts.deckSize })} />;
  const picker = <Segmented options={options} value={difficulty} onChange={onDifficulty} testIDPrefix="difficulty" stretch={!wide} icons={DIFFICULTY_ICONS} words={difficultyWords(w)} accessibilityLabel={w.difficultyTitle} />;
  const resources = startingResources !== undefined && onStartingResources ? <StartingResourcesSwitch difficulty={difficulty} choices={startingResourceChoices(difficulty)} value={startingResources} onChange={onStartingResources} /> : null;
  // What the difficulty changes, for a first game (ltp.easy-mode, easy-mode.easy-mode).
  const note = (
    <Label testID="briefing-difficulty-note" tone="muted" className={wide ? "" : "mt-2"}>
      {difficultyNote(difficulty, w, startingResources)}
    </Label>
  );
  // Outside compact the title, the switch and the note are one line, and the starting resources a line under it.
  if (wide) {
    return (
      <>
        <ChoiceLine title={<Section title={w.difficultyTitle} />} control={picker} help={note} aside={count} />
        {resources}
      </>
    );
  }
  // On a small phone the switch says what it is by its choices, and the count stands beside the note.
  if (small) {
    return (
      <View className="mt-3">
        {picker}
        {resources}
        <View className="flex-row items-center gap-3">
          <View className="min-w-0 flex-1">{note}</View>
          {count}
        </View>
      </View>
    );
  }
  return (
    <>
      <Section title={w.difficultyTitle} className="mt-4" right={count} />
      {picker}
      {resources}
      {note}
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
  const w = useWords();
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
      <Section title={w.briefingEncounterCards} className="mt-5" />
      <View testID="briefing-sets">
        {facts.sets.map((set) =>
          current?.get(set.name) === null ? null : <ListRow key={set.name} testID={`briefing-set-${set.name}`} label={set.name} detail={w.briefingCardCount({ count: set.count })} onPress={() => openSet(set.name)} />,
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
  const w = useWords();
  const note = waiting ?? dealSentence(dropsOpen, w);
  const { size, small, short } = useSizeClass();
  // The bar on a small phone, and on a phone on its side, gives one reason at a time, the first to put right, so the choices keep the window.
  const brief = lowScene({ size, small, short });
  const lines = dealLines(problems, w);
  const said = brief ? lines.slice(0, 1) : lines;
  // Stacked over a phone's full-width button the lines are centred; elsewhere they start where the button does.
  const noteClass = size === "compact" ? "text-center" : "";
  const notes = (
    <>
      {said.map((line, index) => (
        <Label key={`${index}-${line.text}`} tone={line.tone} className={small ? "text-center" : ""} testID={`briefing-error-${index}`}>
          {line.text}
        </Label>
      ))}
      {dealError && (problems.length === 0 || !brief) ? (
        <Label tone="danger" testID="briefing-deal-error" className={small ? "text-center" : ""}>
          {dealError}
        </Label>
      ) : null}
      {children}
      {note && (problems.length === 0 || !brief) ? (
        <Label tone="muted" testID="briefing-deal-note" className={noteClass}>
          {note}
        </Label>
      ) : null}
    </>
  );
  return <DealLayout notes={notes} action={<PrimaryButton label={w.dealButton} testID="deal" disabled={!dealable} onPress={onDeal} />} />;
}

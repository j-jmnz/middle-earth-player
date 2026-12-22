// The rows of History's library list (docs/design-system.md, History): one card per playthrough or game, its runs listed inside it,
// and, while History manages, its actions in a band at the card's foot (Archive or Restore, and Delete, asked in place). Each card is
// one FlashList item on a solid fill: no light and no shadow.
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { causeWords, runEnded, type RunRecord } from "../../campaign/runs";
import { longPressA11y } from "../../ui/long-press-action";
import { rowSurface } from "../../ui/surfaces";
import { withAlphaHex } from "../../ui/tokens";
import { Text } from "../../ui/text";
import { useTableTokens } from "../../ui/use-table-tokens";
import { scenarioName } from "../data/campaign-data";
import { AskInPlace } from "../kit/ask-in-place";
import { Chevron, Chip, FanMadeMark, Label, RingMark, TextButton } from "../kit/chrome";
import { HeroTile, heroFace, PARTY_TILE_HEIGHT, type HeroFace } from "../art/hero-tile";
import { Columns } from "./columns";
import { linesOnce, runCells, type CardChip, type CardLine, type CardState } from "./entries";
import { HeroTrio } from "../art/hero-trio";
import { runDate, runDetail } from "./words";
import { usePalette } from "../kit/palette-hook";
import { useSizeClass } from "../../ui/use-size-class";
import { useTheme } from "../../ui/theme";
import { useWords } from "../../ui/words";

// A party tile's width on a wide card, in logical points.
const WIDE_TILE = 112;
// A party face on a phone's card, in logical points: small enough that five stand side by side at 320 pt wide.
const FACE = 52;

const LINE_CLASS: Record<CardLine["tone"], string> = { muted: "text-muted", accent: "text-accentHigh", danger: "text-danger" };

/**
 * One playthrough or game: the first seat's three heroes, the title, its lines, a status chip, and its runs under them. The head and
 * the runs open while `onPress` is given (with a chevron) and are one sentence to a screen reader; a long press starts managing. A
 * game's one run is the game, so its card words the run in its lines and lists no runs. `footer` is the managing band, inside the
 * card's corners so it reads as the card's own.
 */
export function HistoryCard({
  testID,
  state,
  title,
  lines,
  chip,
  fanMade,
  progression,
  lead,
  seats,
  runs,
  nameOf,
  faces,
  party,
  gameRun,
  onShare,
  accessibilityLabel,
  accessibilityHint,
  onPress,
  onLongPress,
  footer,
  wide = false,
  columns = null,
}: {
  testID: string;
  state: CardState;
  title: string;
  lines: readonly CardLine[];
  chip: CardChip | null;
  fanMade: boolean;
  // The name of the progression a game was dealt for: its mark and name beside the status.
  progression?: string | undefined;
  // The first seat's heroes, shown as three small cards before the title.
  lead: readonly HeroFace[];
  // Every seat's heroes, whose names one of the lines says.
  seats: readonly (readonly string[])[];
  runs: readonly RunRecord[];
  nameOf: (code: string) => string;
  // The heroes' faces, for the party tiles under each run.
  faces: ReadonlyMap<string, HeroFace>;
  // A game's party, each seat's heroes, shown as tiles under its lines (its one run is worded in the lines, not listed).
  party?: readonly (readonly string[])[] | null;
  // A game's one run, which its Share button shares (a playthrough's runs each carry their own).
  gameRun?: RunRecord | null;
  // The Share button of a run: the card of that game. Null while History manages, so a card's controls are only the managing ones.
  onShare?: ((run: RunRecord) => void) | null;
  accessibilityLabel: string;
  accessibilityHint?: string;
  onPress: (() => void) | null;
  onLongPress: (() => void) | null;
  footer?: ReactNode;
  // Beside a rail or sidebar: each run on one line in columns, and the heroes' seats side by side.
  wide?: boolean;
  // A game's date, mode and score for that line, on a wide card.
  columns?: { date: string; mode: string; score: string } | null;
}) {
  const palette = usePalette();
  const t = useTableTokens();
  const { small } = useSizeClass();
  const w = useWords();
  // The runs a Share button is for: a game's one run, or each run of a playthrough.
  const shares = gameRun ? [gameRun] : runs;
  const status = chip ? <Chip label={chip.label} tone={chip.tone} /> : null;
  // On a small phone the head leaves out the heroes that a run or the party under it names.
  const shownLines = small ? linesOnce(lines, seats, [party ?? [], ...runs.map((run) => run.heroes)], nameOf, (code) => faces.get(code)?.sphereCode === "fellowship") : lines;
  const heading = (
    <>
      <Text className={`shrink font-display text-heading text-bone`} numberOfLines={2}>
        {title}
      </Text>
      {fanMade ? <FanMadeMark /> : null}
      {progression ? <Chip testID={`${testID}-progression`} label={progression} leading={<RingMark size={10} state="current" />} /> : null}
      {state === "archived" ? <Chip label={w.histArchived} tone="faint" /> : null}
    </>
  );
  return (
    <View className="overflow-hidden rounded-item">
      <Pressable
        testID={testID}
        collapsable={false}
        accessibilityRole={onPress ? "button" : "text"}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={onPress ? accessibilityHint : undefined}
        disabled={onPress == null && onLongPress == null}
        onPress={onPress ?? undefined}
        {...(onLongPress ? longPressA11y(w.a11yStartManaging, onLongPress, w) : null)}
        onLongPress={onLongPress ?? undefined}
        delayLongPress={350}
      >
        {/* The surface is on a view inside: NativeWind drops a style function on a Pressable that also has a className. */}
        {({ pressed }) => (
          <View className="px-4 py-3.5" style={rowSurface(pressed && onPress != null, t)}>
            <View className="flex-row items-center gap-3">
              <HeroTrio heroes={lead} />
              <View className="min-w-0 flex-1">
                {columns ? (
                  <Columns date={columns.date} title={heading} mode={columns.mode} result={status} score={columns.score} />
                ) : (
                  <View className="flex-row flex-wrap items-center gap-2">
                    {heading}
                    {status}
                  </View>
                )}
                {shownLines.map((line, at) => (
                  <Text key={at} className={`text-label ${LINE_CLASS[line.tone]}`}>
                    {line.text}
                  </Text>
                ))}
              </View>
              {onPress ? (
                <View className="w-6 items-center">
                  <Chevron direction="right" color={palette.faint} size={8} />
                </View>
              ) : null}
            </View>
            {party ? <RunParty heroes={party} faces={faces} nameOf={nameOf} testID={`${testID}-party`} wide={wide} /> : null}
            {runs.map((run) => (
              <RunLine key={run.id} run={run} nameOf={nameOf} faces={faces} wide={wide} />
            ))}
          </View>
        )}
      </Pressable>
      {/* The Share buttons are outside the card's press, as the managing band is: a screen reader reaches each one on its own, and a press on one never opens the card. */}
      {shares.length > 0 && onShare ? (
        <View style={rowSurface(false, t)}>
          <View className="flex-row flex-wrap px-1 pb-1" testID={`${testID}-shares`}>
            {shares.map((run) => (
              <RunShare key={run.id} run={run} named={shares.length > 1} onShare={onShare} />
            ))}
          </View>
        </View>
      ) : null}
      {/* The band darkens the card's fill, as a deck cover's managing row does. */}
      {footer ? (
        <View style={rowSurface(false, t)}>
          <View className="px-4" style={{ backgroundColor: withAlphaHex(palette.night, 0.3) }}>
            {footer}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/**
 * One run inside a playthrough's card, told apart by the space above it: the scenario with Won or Lost, the date at the end, a
 * loss's cause in danger, and the rounds, threat and, on a win, the score and what it earned (`runDetail`).
 */
function RunLine({ run, nameOf, faces, wide }: { run: RunRecord; nameOf: (code: string) => string; faces: ReadonlyMap<string, HeroFace>; wide: boolean }) {
  const w = useWords();
  const date = runDate(run, w);
  const cells = wide ? runCells(run, nameOf, w) : null;
  const detail = cells ? cells.detail : runDetail(run, nameOf, w);
  const won = run.result === "won";
  // A won run with a cause is a scenario that ended when its last player fell and went on to its Resolution (campaign/runs.ts): it reads as an end, not a win.
  const ended = runEnded(run);
  const name = (
    <Text className="shrink text-body font-semibold text-bone" numberOfLines={1}>
      {scenarioName(run.scenarioId)}
    </Text>
  );
  const result = <Chip label={ended ? w.histEnded : won ? w.statusWon : w.statusLost} tone={won ? "accent" : "danger"} />;
  return (
    <View className="mt-3" testID={`run-${run.id}`}>
      {cells ? (
        <Columns date={cells.date} title={name} mode={cells.mode} result={result} score={cells.score} />
      ) : (
        <View className="flex-row items-center gap-2">
          {name}
          {result}
          <View className="flex-1" />
          {date ? <Label tone="faint">{date}</Label> : null}
        </View>
      )}
      {run.lossCause ? (
        <Text className={ended ? "mt-0.5 text-label text-muted" : "mt-0.5 text-label text-danger"} testID={`run-${run.id}-cause`}>
          {causeWords(run.lossCause)}
        </Text>
      ) : null}
      {detail ? <Text className="mt-0.5 text-label text-muted">{detail}</Text> : null}
      <RunParty heroes={run.heroes} faces={faces} nameOf={nameOf} testID={`run-${run.id}-party`} wide={wide} />
    </View>
  );
}

/**
 * The Share button of a run, in the band under the card: it shares that game's card (docs/design-system-feats.md, The share sheet). A playthrough lists several, so each one names its scenario in its words; a
 * game's one button is plain Share.
 */
function RunShare({ run, named, onShare }: { run: RunRecord; named: boolean; onShare: (run: RunRecord) => void }) {
  const night = useTheme() !== "light";
  const w = useWords();
  const scenario = scenarioName(run.scenarioId);
  return (
    <TextButton
      testID={`run-share-${run.id}`}
      label={named ? w.ftShareNamed({ name: scenario }) : w.ftShare}
      accessibilityLabel={w.a11yShareRun({ scenario, won: run.result === "won" })}
      tone={night ? "accent" : "ink"}
      onPress={() => onShare(run)}
    />
  );
}

/**
 * A run's heroes as the briefing shows the picked fellowship (user request, 2026-11-02): their pictures as dense hero tiles,
 * and on a phone small faces with the names as text under them, so no name breaks. Each seat is a row of its own under
 * "Player 1" in two-handed play. Seen, not tapped: the card's press goes through them.
 */
function RunParty({ heroes, faces, nameOf, testID, wide }: { heroes: readonly (readonly string[])[]; faces: ReadonlyMap<string, HeroFace>; nameOf: (code: string) => string; testID: string; wide: boolean }) {
  const { size, s } = useSizeClass();
  const w = useWords();
  const seats = heroes.filter((seat) => seat.length > 0);
  if (seats.length === 0) return null;
  const player = (at: number) => (seats.length > 1 ? <Label tone="faint">{w.histPlayer({ seat: at + 1 })}</Label> : null);
  if (size === "compact") {
    // Four or five tiles to a phone's row are too narrow for a name on each, so the faces stand alone and the names run under them.
    return (
      <View testID={testID} pointerEvents="none" className="mt-2.5 gap-2.5">
        {seats.map((seat, at) => (
          <View key={at}>
            {player(at)}
            <View className="mt-1 flex-row gap-1.5">
              {seat.map((code) => (
                <View key={code} className="flex-1 flex-row" style={{ maxWidth: FACE * s }}>
                  <HeroTile hero={heroFace(faces, code, nameOf(code))} height={FACE * s} bare />
                </View>
              ))}
            </View>
            <Text className="mt-1 text-label text-muted">{seat.map(nameOf).join(", ")}</Text>
          </View>
        ))}
      </View>
    );
  }
  return (
    <View testID={testID} pointerEvents="none" className={wide ? "mt-2.5 flex-row flex-wrap gap-x-4 gap-y-2" : "mt-2.5 gap-2"}>
      {seats.map((seat, at) => (
        // On a wide card a tile keeps its own width, and the seats stand side by side where they fit.
        <View key={at} style={wide ? { width: seat.length * (WIDE_TILE + 8) * s, maxWidth: "100%" } : undefined}>
          {player(at)}
          <View className="mt-1 flex-row gap-2">
            {seat.map((code) => (
              <HeroTile key={code} hero={heroFace(faces, code, nameOf(code))} height={PARTY_TILE_HEIGHT * s} dense />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * What managing adds at a card's foot: Archive (or Restore) and Delete. Delete asks in place: a danger sentence naming what is lost, then
 * Delete for good beside Keep. `described` names the playthrough or game to a screen reader, since two can differ only in that line.
 */
export function CardActions({
  id,
  described,
  archived,
  asking,
  sentence,
  onArchive,
  onAsk,
  onDelete,
  onKeep,
}: {
  id: string;
  described: string;
  archived: boolean;
  asking: boolean;
  sentence: string;
  onArchive: () => void;
  onAsk: () => void;
  onDelete: () => void;
  onKeep: () => void;
}) {
  const w = useWords();
  if (asking) {
    return (
      <AskInPlace
        testID={`delete-confirm-${id}`}
        className="pt-2.5"
        sentence={sentence}
        confirm={{ label: w.histDeleteForGood, testID: `delete-yes-${id}`, accessibilityLabel: w.a11yDeleteForGoodNamed({ name: described }), onPress: onDelete }}
        keep={{ testID: `delete-no-${id}`, accessibilityLabel: w.a11yKeepNamed({ name: described }), onPress: onKeep }}
      />
    );
  }
  const keep = archived ? "Restore" : "Archive";
  return (
    <View className="-mx-3 flex-row">
      <TextButton label={archived ? w.histRestore : w.histArchive} testID={`${keep.toLowerCase()}-${id}`} tone="accent" accessibilityLabel={archived ? w.a11yRestoreNamed({ name: described }) : w.a11yArchiveNamed({ name: described })} onPress={onArchive} />
      <TextButton label={w.histDelete} testID={`delete-${id}`} tone="danger" accessibilityLabel={w.a11yDeleteNamed({ name: described })} onPress={onAsk} />
    </View>
  );
}

// The Play online card at the head of the Scenarios tab (docs/design-system.md, Online play, The front door): the table that waits for the player with Go to the table, All tables with the count, and Open a table,
// Join with a code and Public tables. Shown only where online play is live. A signed-out player sees the same actions: each asks for the sign-in where it needs one, as the briefing and the invite do.
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { scenarioName } from "../../data/campaign-data";
import { Chevron, Chip, Label, Panel, PrimaryButton, SecondaryButton, TextButton } from "../../kit/chrome";
import { announce } from "../../../ui/announce";
import { useFolds } from "../../kit/fold-section";
import { usePalette } from "../../kit/palette-hook";
import { withSound } from "../../../ui/sound/sound";
import { Text } from "../../../ui/text";
import { useSizeClass } from "../../../ui/use-size-class";
import { JoinSheet } from "./join-sheet";
import { ScenarioSheet, type PickBox } from "./scenario-sheet";
import { useTables } from "./use-tables";
import { doorOf } from "./waiting";
import { allTablesLabel, allTablesSpoken, decisionLine, goHint } from "./words";
import { useWords } from "../../../ui/words";

const FOLD = "play-online";

/**
 * `boxes` are the scenarios the tab lists (the Official or Fan-made side in force), which the picker groups the same way. `secondary`:
 * the screen already holds a primary (the pane's Set up beside the list), so Open a table takes the quieter button.
 */
export function PlayOnlineCard({ boxes, secondary = false }: { boxes: readonly PickBox[]; secondary?: boolean }) {
  const w = useWords();
  const router = useRouter();
  const { s, rail, small } = useSizeClass();
  const palette = usePalette();
  const folds = useFolds();
  const { rows } = useTables();
  const [sheet, setSheet] = useState<"pick" | "join" | null>(null);
  const door = doorOf(rows);
  // On a small phone the card is one row that a tap opens, so the scenarios start high; a table that waits for the player opens it.
  // Folding that table's card lasts while the screen does and for that table alone, so the next one opens it again.
  const [shut, setShut] = useState<string | null>(null);
  const folded = small && (door ? shut === door.code : folds.folded(FOLD, true));
  const toggleFold = () => {
    if (door) setShut(folded ? null : door.code);
    else folds.setFolded(FOLD, !folded, true);
    announce(w.foldToggled({ title: w.onFrFrontTitle, nowFolded: !folded }));
  };
  const doorName = door ? scenarioName(door.scenarioId) : null;
  const first = rows.length === 0;
  const OpenButton = secondary ? SecondaryButton : PrimaryButton;
  const open = (
    <TextButton testID="play-online-open" label={w.onFrOpenTable} tone="bone" accessibilityHint={w.onFrOpenTableHint} onPress={() => setSheet("pick")} />
  );
  // On a small phone the heading is the row and the button stands inside it, as in every fold (FoldHeader).
  const heading = (
    <>
      <Text accessibilityRole={small ? undefined : "header"} className="shrink font-display text-title text-bone">
        {w.onFrFrontTitle}
      </Text>
      <Chip testID="play-online-beta" label={w.onPubPublicBeta} tone="accent" />
    </>
  );
  const line =
    door && doorName ? (
      <>
        <View testID="play-online-turn" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" className="size-2.5 rounded-full bg-accent" />
        <Text testID="play-online-line" className="flex-1 text-body text-bone">
          {decisionLine(doorName, door.other, w)}
        </Text>
      </>
    ) : null;
  const quiet = first ? w.onFrFrontEmpty : w.onFrFrontNoneWaits;
  const buttons = (
    <>
      {door && doorName ? (
        <PrimaryButton testID="play-online-go" label={w.onFrGoToTable} compact accessibilityHint={goHint(doorName, w)} onPress={() => router.push({ pathname: "/online/[code]", params: { code: door.code } })} />
      ) : first ? (
        <OpenButton testID="play-online-open" label={w.onFrOpenTable} compact accessibilityHint={w.onFrOpenTableHint} onPress={() => setSheet("pick")} />
      ) : null}
      {first ? null : <SecondaryButton testID="online-tables" label={allTablesLabel(rows.length, w)} accessibilityLabel={allTablesSpoken(rows.length, w)} accessibilityHint={w.onFrAllTablesHint} onPress={() => router.push("/online/tables")} />}
    </>
  );
  const links = (
    <>
      {first ? null : open}
      <TextButton testID="play-online-join" label={w.onInJoinTitle} tone="bone" accessibilityHint={w.onFrJoinHint} onPress={() => setSheet("join")} />
      <TextButton testID="online-public-tables" label={w.onPubPublicTitle} tone="bone" accessibilityHint={w.onPubPublicHint} onPress={() => router.push("/online/public")} />
    </>
  );
  return (
    <View style={{ paddingBottom: 6 * s }}>
      <Panel testID="play-online">
        {rail ? (
          // Beside a rail or sidebar the card is one row, its title over its line at the start and its actions at the end; it wraps
          // only where the window cannot hold both.
          <View className="flex-row flex-wrap items-center gap-x-4 gap-y-2">
            <View className="flex-1 gap-1" style={{ minWidth: 220 * s }}>
              <View className="flex-row items-center gap-3">{heading}</View>
              {line ? <View className="flex-row items-center gap-3">{line}</View> : <Label testID="play-online-line">{quiet}</Label>}
            </View>
            <View className="flex-row flex-wrap items-center gap-3">
              {buttons}
              <View className="flex-row flex-wrap items-center">{links}</View>
            </View>
          </View>
        ) : (
          <>
            {small ? (
              <View accessibilityRole="header">
                <Pressable
                  testID="play-online-fold"
                  collapsable={false}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: !folded }}
                  accessibilityLabel={[w.onFrFrontTitle, w.onPubPublicBeta, folded && !first ? allTablesSpoken(rows.length, w) : null].filter((part) => part != null).join(", ")}
                  onPress={withSound(toggleFold, folded ? "ui.unfold" : "ui.fold")}
                  className="-my-4 min-h-touch flex-row items-center gap-3"
                >
                  {heading}
                  <View className="flex-1" />
                  {folded && door ? <View className="size-2.5 rounded-full bg-accent" /> : null}
                  {folded && !first ? <Label testID="play-online-count">{allTablesLabel(rows.length, w)}</Label> : null}
                  <Chevron direction={folded ? "right" : "down"} color={palette.faint} size={8} />
                </Pressable>
              </View>
            ) : (
              <View className="flex-row items-center justify-between gap-3">{heading}</View>
            )}
            {folded ? null : line ? (
              <View className="mt-3 flex-row items-center gap-3">{line}</View>
            ) : (
              <Label testID="play-online-line" className="mt-3">
                {quiet}
              </Label>
            )}
            {folded ? null : (
              <>
                <View className="mt-4 flex-row flex-wrap items-center gap-3">{buttons}</View>
                <View className="-mx-3 mt-2 flex-row flex-wrap items-center">{links}</View>
              </>
            )}
          </>
        )}
      </Panel>
      <ScenarioSheet visible={sheet === "pick"} boxes={boxes} onClose={() => setSheet(null)} />
      <JoinSheet visible={sheet === "join"} onClose={() => setSheet(null)} />
    </View>
  );
}

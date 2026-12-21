// One table of the public list (docs/design-system.md, Online play): the scenario in the display face, its number and difficulty, the host's heroes as a trio, the host's name (a PlayerName control), the spheres of the
// heroes, how long the table has waited, and at the right the one action the table offers: Join, Update to join, Watch, or a mark (Just filled, No longer open). A table that filled or left the list is dimmed. The row's body is
// one button that selects the table where a detail pane shows (the wide layout); there the row has no action, since the pane holds Join, Update to join and Watch.
import { Pressable, View } from "react-native";

import { HeroTrio } from "../../art/hero-trio";
import type { HeroFace } from "../../art/hero-tile";
import { heroFace } from "../../art/hero-tile";
import { Chip, PrimaryButton, SecondaryButton } from "../../kit/chrome";
import { rowSurface, selectedRingOf } from "../../../ui/surfaces";
import { Text } from "../../../ui/text";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { PlayerName } from "../player-name";
import { needsUpdate, waitLabel, type ShownRow } from "./list";
import { joinHint, tableLine, updateHint, withGuest } from "./words";
import { useWords, wordsNow } from "../../../ui/words";

export type RowFacts = { scenarioTitle: string; scenarioNumber: number | null; faces: ReadonlyMap<string, HeroFace> };

/** The mark a table that cannot be joined wears, or null for one that can. */
export function markOf(row: ShownRow): string | null {
  if (row.goneAt !== null) return row.table.state === "full" ? wordsNow().onPubJustFilled : wordsNow().onPubNoLongerOpen;
  return row.table.state === "full" ? wordsNow().onPubJustFilled : null;
}

/** The heroes of a table as the art shows them. */
export const heroesOfTable = (heroes: readonly string[], faces: ReadonlyMap<string, HeroFace>): HeroFace[] => heroes.map((code) => heroFace(faces, code));

/** The sphere words of a table's heroes, each once, in the order the heroes come. */
export const spheresOf = (heroes: readonly HeroFace[]): string[] => [...new Set(heroes.flatMap((hero) => (hero.sphereName ? [hero.sphereName] : [])))];

export function PublicRow({ row, facts, now, engine, selected, onSelect, onJoin }: { row: ShownRow; facts: RowFacts; now: number; engine: number; selected: boolean; onSelect: (() => void) | null; onJoin: () => void }) {
  const w = useWords();
  const t = useTableTokens();
  const { table } = row;
  const mark = markOf(row);
  const heroes = heroesOfTable(table.heroes, facts.faces);
  const code = table.code;
  const idle = mark !== null;
  const body = (
    <View className="min-w-0 flex-1 gap-1">
      <Text numberOfLines={2} className="font-display text-heading text-bone">
        {facts.scenarioTitle}
      </Text>
      <Text className="text-label text-muted">{tableLine(facts.scenarioNumber, table.difficulty, table.startingResources)}</Text>
    </View>
  );
  return (
    <View testID={`public-row-${code}`} className="gap-2 rounded-item p-3" style={{ ...rowSurface(false, t), ...(selected ? { boxShadow: selectedRingOf(t) } : {}), opacity: idle ? 0.6 : 1 }}>
      <View className="flex-row items-start gap-3">
        {onSelect ? (
          <Pressable testID={`public-row-select-${code}`} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={facts.scenarioTitle} onPress={onSelect} className="min-w-0 flex-1 flex-row">
            {body}
          </Pressable>
        ) : (
          body
        )}
        {mark ? (
          <Chip label={mark} testID={`public-row-mark-${code}`} />
        ) : onSelect !== null ? null : table.state === "playing" ? (
          table.options.spectators ? <SecondaryButton testID={`public-row-watch-${code}`} label={w.onPubWatch} onPress={onJoin} accessibilityHint={joinHint(facts.scenarioTitle, table.host.displayName, w)} /> : null
        ) : needsUpdate(table, engine) ? (
          <SecondaryButton testID={`public-row-update-${code}`} label={w.onPubUpdateToJoin} onPress={onJoin} accessibilityHint={updateHint(facts.scenarioTitle, w)} />
        ) : (
          <PrimaryButton testID={`public-row-join-${code}`} label={w.onPubJoinRow} compact onPress={onJoin} accessibilityHint={joinHint(facts.scenarioTitle, table.host.displayName, w)} />
        )}
      </View>
      <View className="flex-row items-center gap-3">
        <HeroTrio heroes={heroes} placeholder dim={idle} />
        <View className="min-w-0 flex-1 gap-1">
          <PlayerName name={table.host.displayName} publicId={table.host.publicId} testID={`public-row-host-${code}`} className="font-display text-body text-bone" />
          <View className="flex-row flex-wrap items-center gap-1.5">
            {spheresOf(heroes).map((sphere) => (
              <Chip key={sphere} label={sphere} />
            ))}
            {table.state === "open" ? <Text className="text-label text-muted">{waitLabel(table.createdAt, now)}</Text> : table.guest ? <Text className="text-label text-muted">{withGuest(table.guest, w)}</Text> : null}
          </View>
        </View>
      </View>
    </View>
  );
}

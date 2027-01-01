// The detail pane of the public tables list on an expanded window (docs/design-system.md, Online play): the selected table's scenario, host, heroes large with their spheres, the options, whether the table plays this app's
// version, what Fits my deck means for it, and Join this table (Watch for a table in play). Drawn in a panel on the row surface, the pane's full height.
import { printedName, useShownName } from "../../../play/cards/spanish/card-names";
import { View } from "react-native";

import type { PublicTable } from "../../account/answers-lobby";
import { CardThumb } from "../../images/picture";
import { Chip, Eyebrow, PrimaryButton, SecondaryButton } from "../../kit/chrome";
import { cardCorner } from "../../../ui/card-corner";
import { rowSurface } from "../../../ui/surfaces";
import { Text } from "../../../ui/text";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { PlayerName } from "../player-name";
import { fitsDeck, needsUpdate, waitLabel } from "./list";
import { heroesOfTable, markOf, type RowFacts } from "./row";
import { fitsNote, handsMark, spectatorsMark, startingThreat, tableLine } from "./words";
import { useSizeClass } from "../../../ui/use-size-class";
import { useWords } from "../../../ui/words";

const HERO = { width: 96, height: 132 };

export function PublicDetail({ table, facts, now, engine, myHeroes, onJoin, onWatch }: { table: PublicTable; facts: RowFacts; now: number; engine: number; myHeroes: readonly string[] | null; onJoin: () => void; onWatch: () => void }) {
  const w = useWords();
  const t = useTableTokens();
  const shown = useShownName();
  const heroes = heroesOfTable(table.heroes, facts.faces);
  const stale = needsUpdate(table, engine);
  const playing = table.state === "playing";
  const filled = markOf({ table, goneAt: null }) !== null;
  const share = useSizeClass().size === "compact";
  return (
    <View testID="public-detail" className="min-h-0 flex-1 justify-between rounded-container p-6" style={rowSurface(false, t)}>
      <View className="gap-3">
        <Eyebrow>{[tableLine(facts.scenarioNumber, table.difficulty, table.startingResources), table.state === "open" ? waitLabel(table.createdAt, now) : null].filter((part) => part !== null).join(" · ").toUpperCase()}</Eyebrow>
        <Text accessibilityRole="header" className="font-display text-display text-bone">
          {facts.scenarioTitle}
        </Text>
        <View className="flex-row flex-wrap items-center gap-2">
          <PlayerName name={table.host.displayName} publicId={table.host.publicId} testID="public-detail-host" className="font-display text-title text-bone" />
          <Chip label={w.onHostMark} />
          {table.threat !== null ? <Chip label={startingThreat(table.threat, w)} /> : null}
        </View>
        <View className="flex-row flex-wrap gap-4">
          {heroes.map((hero) => (
            <View key={hero.code} testID={`public-detail-hero-${hero.code}`} className="gap-1" style={{ width: HERO.width }}>
              <View style={{ borderRadius: cardCorner(HERO.width, HERO.height), overflow: "hidden" }}>
                <CardThumb code={hero.code} imagesrc={hero.imagesrc} width={HERO.width} height={HERO.height} />
              </View>
              <Text {...printedName(shown(hero.code, hero.name), hero.name)} numberOfLines={2} className="font-display text-body text-bone">
                {shown(hero.code, hero.name)}
              </Text>
              {hero.sphereName ? <Text className="text-label text-muted">{hero.sphereName}</Text> : null}
            </View>
          ))}
        </View>
        <View className="flex-row flex-wrap gap-2">
          <Chip label={handsMark(table.options.openHands, w)} />
          <Chip label={spectatorsMark(table.options.spectators, w)} />
          <Chip label={stale ? w.onPubNewerVersion : w.onPubSameVersion} tone={stale ? "danger" : "ok"} testID="public-detail-version" />
        </View>
        {stale ? <Text className="text-body text-muted">{w.onPubNeedsUpdateNote}</Text> : !playing && myHeroes !== null && table.heroes.length > 0 && !fitsDeck(table, myHeroes) ? <Text className="text-body text-muted">{fitsNote(table.heroes.length)}</Text> : null}
      </View>
      <View className="flex-row items-center gap-3">
        <View className={share ? "flex-1" : undefined}>
          {playing ? null : filled ? <PrimaryButton testID="public-detail-join" label={w.onPubJoinThis} disabled onPress={onJoin} /> : stale ? <PrimaryButton testID="public-detail-join" label={w.onPubUpdateToJoin} onPress={onJoin} /> : <PrimaryButton testID="public-detail-join" label={w.onPubJoinThis} onPress={onJoin} />}
        </View>
        {table.options.spectators && !stale && (playing || !filled) ? <SecondaryButton testID="public-detail-watch" label={w.onPubWatch} onPress={onWatch} /> : null}
      </View>
    </View>
  );
}

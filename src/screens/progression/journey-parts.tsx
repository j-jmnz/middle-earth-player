// A progression on the Campaigns hub (docs/design-system.md, Campaigns (campaign list)): the hero's words (the quest it is at, Resume, and Release order), its row among the other journeys with its menu,
// the tile that starts one, and the two ways in (Resume and Release order). The hero is the same shape as a campaign's next stop (src/screens/campaign/save-panels.tsx), with no Campaign log, since a
// progression writes none.
import { useRouter } from "expo-router";
import { View } from "react-native";

import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import type { HeroFace } from "../art/hero-tile";
import { CatalogTile, PrimaryPlate, RunRow } from "../campaign/hub-parts";
import { runMenuItems, type RunMenuState } from "../campaign/run-menu";
import { useDatabases } from "../data/databases";
import { PrimaryButton, TextButton } from "../kit/chrome";
import type { Journey } from "./hub";
import { journeyLine, journeySpoken } from "./journeys";
import { playParams } from "./play-link";
import { putAwayProgression } from "./put-away";
import { questName } from "./step-words";
import { TILE_PICTURE } from "./tile-picture";

export function ProgressionStop({ id, name, quest, kindNamed, onResume, onReleaseOrder }: { id: string; name: string; quest: string; kindNamed: boolean; onResume: () => void; onReleaseOrder: () => void }) {
  const s = useUiScale();
  const w = useWords();
  return (
    <View testID={`progression-${id}`} style={{ gap: 14 * s }}>
      <View testID="continue-next" accessible accessibilityRole="header" accessibilityLabel={w.nextSummaryLine({ word: w.nextWordNext, name: quest })}>
        <Text className="font-display text-bone" style={{ fontSize: 24 * s, lineHeight: 28 * s }}>
          {quest}
        </Text>
      </View>
      <PrimaryPlate>
        <PrimaryButton label={w.actionResume} testID="continue" accessibilityLabel={w.progResumeLabel({ quest, name, kind: kindNamed })} onPress={onResume} />
      </PrimaryPlate>
      <View className="flex-row flex-wrap" style={{ gap: 8 * s }}>
        <TextButton label={w.progReleaseOrder} icon="oneRing" tone="accent" testID="continue-release-order" accessibilityLabel={w.progReleaseOrderLabel({ name })} onPress={onReleaseOrder} />
      </View>
    </View>
  );
}

/** The two ways into a progression from the hub: its Release order, and Resume (its open game's table, else the briefing of the quest it is at, opened with the seats and deck of its last game). */
export function useProgressionWays(): { openReleaseOrder: (id: string) => void; resume: (journey: Journey) => void } {
  const router = useRouter();
  const { user } = useDatabases();
  return {
    openReleaseOrder: (id) => router.push({ pathname: "/progression/[progressionId]", params: { progressionId: id } }),
    resume: (journey) => {
      const { open } = journey.games;
      if (open) {
        router.push({ pathname: "/standalone/table/[gameId]", params: { gameId: open.id } });
        return;
      }
      const { standing } = journey;
      if (standing) router.push({ pathname: "/standalone/briefing/[scenarioId]", params: playParams(user, journey.progression, standing.scenarioId, { nightmare: standing.nightmare }) });
    },
  };
}

/** A progression's row among Other journeys, with its menu (Release order and Archive journey). `kinds` is set while the player has journeys of both kinds. A journey with every step won has no row. */
export function ProgressionRunRow({ journey, kinds, heroes, menu, onReleaseOrder }: { journey: Journey; kinds: boolean; heroes: readonly HeroFace[]; menu: RunMenuState; onReleaseOrder: (id: string) => void }) {
  const w = useWords();
  const { progression, standing } = journey;
  if (!standing) return null;
  const spoken = journeySpoken(progression.name, standing, w);
  return (
    <RunRow
      testID={`progression-${progression.id}`}
      title={progression.name}
      {...(kinds ? { overline: w.progKindProgression } : {})}
      line={journeyLine(standing, questName(standing.scenarioId, standing.nightmare, w), journey.games.last?.seats ?? null, w)}
      heroes={heroes}
      accessibilityLabel={kinds ? `${w.progKindProgression}, ${spoken}` : spoken}
      accessibilityHint={w.progOpensHint}
      more={{
        label: w.runMoreFor({ name: spoken }),
        expanded: menu.open?.id === progression.id,
        onOpen: (anchor) =>
          menu.show({
            id: progression.id,
            anchor,
            items: runMenuItems(`progression-${progression.id}`, spoken, { label: w.progReleaseOrder, onPress: () => onReleaseOrder(progression.id) }, { label: w.runArchiveJourney, onPress: () => putAwayProgression(progression, w) }, w),
          }),
      }}
      onPress={() => onReleaseOrder(progression.id)}
    />
  );
}

/** The tile that leads New playthrough: its picture is its own (tile-scene.ts), so no campaign's tile shows it too. Once the player has a progression it reads "New progression", so it is not taken for the one in play. */
export function ProgressionTile({ has, posters, posterHeight, tone, onPress }: { has: boolean; posters: number; posterHeight?: number; tone: string; onPress: () => void }) {
  const w = useWords();
  return <CatalogTile testID="new-progression" sceneId={null} picture={TILE_PICTURE} name={has ? w.progTileNameNew : w.progTileName} line={w.progTileLine} tone={tone} accessibilityLabel={w.progTileLabel} posters={posters} {...(posterHeight == null ? {} : { posterHeight })} onPress={onPress} />;
}

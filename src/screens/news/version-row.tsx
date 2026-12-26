// One version on the News screen (docs/design-system.md, News): a row on the row wash with the version, a chip on the one the player runs, its day and its first line,
// that unfolds what is new in it on the ground under it. The lines are the release notes' own, in English.
import { Pressable, View } from "react-native";

import { useFocusRing } from "../../ui/focus-ring";
import { playSound } from "../../ui/sound/sound";
import { rowSurface } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useWords } from "../../ui/words";
import { BodyText, Chevron, Chip, Label, TextButton } from "../kit/chrome";
import { usePalette } from "../kit/palette-hook";
import { openReleasePage } from "../settings/links";
import { newsDay, type ReleaseNews } from "./news";

function Line({ children }: { children: string }) {
  return (
    <View className="flex-row gap-3">
      <Text className="text-body text-muted" importantForAccessibility="no">
        ·
      </Text>
      <BodyText className="shrink">{children}</BodyText>
    </View>
  );
}

export function VersionRow({ release, yours, expanded, onToggle }: { release: ReleaseNews; yours: boolean; expanded: boolean; onToggle: () => void }) {
  const { version, before, lines } = release;
  const w = useWords();
  const t = useTableTokens();
  const palette = usePalette();
  const ring = useFocusRing();
  const date = newsDay(release.date, w);
  const label = w.newsVersionLabel({ version, date });
  const [first] = lines;
  return (
    <View>
      <Pressable
        {...ring.props}
        testID={`news-version-${version}`}
        collapsable={false}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={yours ? `${label}, ${w.newsYours}` : label}
        onPress={() => {
          playSound(expanded ? "ui.fold" : "ui.unfold");
          onToggle();
        }}
      >
        {({ pressed }) => (
          <View className="min-h-touch flex-row items-center gap-3 rounded-item px-3.5 py-2" style={{ ...rowSurface(pressed, t), ...ring.style }}>
            <View className="min-w-0 flex-1">
              <View className="flex-row items-center gap-2">
                <Text className="font-display text-title text-bone">{version}</Text>
                {yours ? <Chip label={w.newsYours} /> : null}
              </View>
              <Text className="text-label text-muted" numberOfLines={1}>
                {expanded || !first ? date : `${date} · ${first}`}
              </Text>
            </View>
            <Chevron direction={expanded ? "down" : "right"} color={palette.faint} />
          </View>
        )}
      </Pressable>
      {expanded ? (
        <View testID={`news-version-${version}-body`} className="gap-2 px-3.5 pb-2 pt-3">
          {before.length > 0 ? <Label>{w.newsBefore}</Label> : null}
          {before.map((line) => (
            <Line key={line}>{line}</Line>
          ))}
          {lines.map((line) => (
            <Line key={line}>{line}</Line>
          ))}
          <View className="-ml-3 items-start">
            <TextButton label={w.newsAllChanges} tone="accent" testID={`news-changes-${version}`} accessibilityLabel={`${w.newsAllChanges}, ${version}`} accessibilityHint={w.newsLinkHint} onPress={() => openReleasePage(version)} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

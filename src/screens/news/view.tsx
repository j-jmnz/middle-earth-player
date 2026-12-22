// The News screen (docs/design-system.md, News): the announcements and the app's versions, both in the build (announcements.ts, releases.ts), so it asks the network for
// nothing. One column has the announcements first; a wide window has the versions at the left and the announcements beside them. Showing it marks everything as read.
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";

import { NewDot } from "../../ui/popover-frame";
import { Text } from "../../ui/text";
import { useWords } from "../../ui/words";
import { INVITE_URL } from "../feats/share/discord-words";
import { BodyText, NavBar, Screen, ScreenScroll, Section, TextButton } from "../kit/chrome";
import { goBack } from "../nav/go-back";
import { useSplitColumns } from "../nav/use-split-columns";
import { open, openReleases } from "../settings/links";
import { APP_VERSION } from "../update/offer";
import { ANNOUNCEMENTS } from "./announcements";
import { newsDay, unseenAnnouncements, type Announcement } from "./news";
import { RELEASES } from "./releases";
import { markNewsSeen, newsStore } from "./store";
import { VersionRow } from "./version-row";

// The announcements' column beside the versions, in points.
const SIDE = { min: 280, max: 360 };

const openDiscord = open(INVITE_URL);

function AnnouncementItem({ item, unread }: { item: Announcement; unread: boolean }) {
  const w = useWords();
  const title = item.title(w);
  return (
    <View testID={`news-announcement-${item.id}`} className="gap-1">
      <View className="flex-row items-center gap-2">
        {unread ? <NewDot /> : null}
        <Text accessibilityRole="header" accessibilityLabel={unread ? `${w.newsUnread}, ${title}` : title} className="shrink font-display text-title text-bone">
          {title}
        </Text>
      </View>
      <BodyText>{item.body(w)}</BodyText>
      <Text className="text-label text-muted">{newsDay(item.date, w)}</Text>
      {item.link === "discord" ? (
        <View className="-ml-3 items-start">
          <TextButton label={w.newsDiscord} tone="accent" testID="news-discord" accessibilityHint={w.newsDiscordHint} onPress={openDiscord} />
        </View>
      ) : null}
    </View>
  );
}

export function NewsView() {
  const w = useWords();
  const router = useRouter();
  const { side, measure } = useSplitColumns(SIDE);
  // What was unread when the screen opened keeps its dot while the screen stands, though showing it marks it read.
  const [unread] = useState(() => new Set(unseenAnnouncements(ANNOUNCEMENTS, newsStore.getState().seen).map(({ id }) => id)));
  // The newest version starts open.
  const [shown, setShown] = useState<ReadonlySet<string>>(() => new Set(RELEASES.slice(0, 1).map(({ version }) => version)));
  useFocusEffect(useCallback(() => markNewsSeen(), []));

  const toggle = (version: string) => {
    const next = new Set(shown);
    if (!next.delete(version)) next.add(version);
    setShown(next);
  };

  const announcements =
    ANNOUNCEMENTS.length > 0 ? (
      <View testID="news-announcements">
        <Section title={w.newsAnnouncements} />
        <View className="gap-6">
          {ANNOUNCEMENTS.map((item) => (
            <AnnouncementItem key={item.id} item={item} unread={unread.has(item.id)} />
          ))}
        </View>
      </View>
    ) : null;
  const versions = (
    <View testID="news-versions">
      <Section title={w.newsVersions} />
      <View className="gap-2">
        {RELEASES.map((release) => (
          <VersionRow key={release.version} release={release} yours={release.version === APP_VERSION} expanded={shown.has(release.version)} onToggle={() => toggle(release.version)} />
        ))}
      </View>
      <View className="-ml-3 mt-2 items-start">
        <TextButton label={w.newsOlder} tone="accent" testID="news-older" accessibilityHint={w.newsLinkHint} onPress={openReleases} />
      </View>
    </View>
  );
  return (
    <Screen testID="news" scene="calm">
      <NavBar onBack={() => goBack(router, "/")} backTestID="news-back" title={w.newsTitle} />
      <ScreenScroll max="wide" testID="news-scroll">
        <View onLayout={measure} />
        {side && announcements ? (
          <View className="flex-row items-start" style={{ gap: side.gap }}>
            <View className="min-w-0 flex-1">{versions}</View>
            <View style={{ width: side.side }}>{announcements}</View>
          </View>
        ) : (
          <>
            {announcements}
            {versions}
          </>
        )}
      </ScreenScroll>
    </Screen>
  );
}

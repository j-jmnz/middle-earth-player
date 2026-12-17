// The update ribbon on the web and the desktop (docs/design-system.md, Update ribbon; ribbon.tsx is the phone's, unchanged: metro.config.js serves this file in its place on the web platform
// only). It is that ribbon, and in the web app's build it also offers a newer service worker (worker-offer.ts, null in every other build): the same strip, room and motion, "A new version is
// ready" over "Your saves are kept.", and Reload in place of Download, which makes the waiting worker take over; the page reloads when it has (src/ui/web/worker-updates.ts). The web app's frame also holds its install steps and the first-launch question about pictures. The web app asks GitHub
// for no release, so only the worker's offer shows there; the desktop and the browser dev build show the release offer as the phone does. Held to the phone's file by
// scripts/checks/web-copies.test.ts: change the two together.
import { usePathname, useRootNavigationState } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { useWindowDimensions, View, type LayoutChangeEvent } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";
import { useStore } from "zustand";

import { announce } from "../../ui/announce";
import { CrossMark, GlassIconButton, TextButton } from "../../ui/buttons";
import { GameIcon } from "../../ui/game-icon";
import { RibbonRoom } from "../../ui/update/ribbon-room";
import { OfficialAsk } from "../images/official/ask-sheet";
import { StatsAsk } from "../stats/sheet-host";
import { floatingSurface } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import { offerDetail, offerLinkHint, offerLinkLabel, offerTitle, ribbonShows, updateStore } from "../../ui/update/offer";
import { applyWorkerUpdate, closeWorkerOffer, WORKER_OFFER } from "../../ui/web/worker-updates";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useWords, wordsNow } from "../../ui/words";
import { webAppBuild } from "../nav/webapp";
import { AndroidSheet } from "../browser/android-sheet";
import { InstallSheet } from "../browser/install-sheet";
import { PicturesAsk } from "../images/web/ask-sheet";
import { topInsetOf } from "../nav/top-inset";
import { openReleasePage } from "../settings/links";
import { dismissUpdate } from "./check";
import { APP_VERSION, useUpdateOffer } from "./offer";
import { draftIsDirty, useDeckDraft } from "../deck/draft";
import { ribbonFits } from "./ribbon-place";
import { tableInStack } from "./table-stack";
import { useWorkerOffer } from "./worker-offer";

// The version a screen reader last heard announced, for the whole app run: the ribbon mounts again whenever the player leaves the table or turns the
// phone back, and it is said once per version, not on each return.
let announced: string | null = null;

function announceOnce(version: string): void {
  if (announced === version) return;
  announced = version;
  announce(version === WORKER_OFFER ? wordsNow().updateWorkerTitle : offerTitle(version));
}

function UpdateRibbon({ version, top, left, right, onLayout }: { version: string; top: number; left: number; right: number; onLayout: (event: LayoutChangeEvent) => void }) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  // A screen reader hears the offer when the ribbon first appears; the ribbon is then the first thing it reaches on every screen.
  useEffect(() => {
    announceOnce(version);
  }, [version]);
  return (
    <View testID="update-ribbon" onLayout={onLayout} style={{ zIndex: 1, paddingTop: top, paddingLeft: left + 12 * s, paddingRight: right + 12 * s }}>
      <View
        style={{
          alignSelf: "center",
          width: "100%",
          maxWidth: 640 * s,
          minHeight: 60 * s,
          borderRadius: 20 * s,
          flexDirection: "row",
          alignItems: "center",
          gap: 10 * s,
          paddingLeft: 14 * s,
          paddingRight: 6 * s,
          paddingVertical: 8 * s,
          ...floatingSurface(t),
        }}
      >
        <GameIcon name="oneRing" size={22 * s} tint="accent" />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text testID="update-ribbon-title" className="font-display text-body text-bone">
            {version === WORKER_OFFER ? w.updateWorkerTitle : offerTitle(version, w)}
          </Text>
          <Text className="text-label text-muted">{version === WORKER_OFFER ? w.updateWorkerDetail : offerDetail(APP_VERSION, w)}</Text>
        </View>
        {version === WORKER_OFFER ? (
          <TextButton label={w.updateWorkerAction} tone="accent" testID="update-ribbon-reload" accessibilityHint={w.updateWorkerHint} onPress={applyWorkerUpdate} />
        ) : (
          <TextButton label={w.actionDownload} tone="accent" testID="update-ribbon-get" accessibilityLabel={offerLinkLabel(version, w)} accessibilityHint={offerLinkHint(w)} onPress={() => openReleasePage(version)} />
        )}
        <GlassIconButton
          label={version === WORKER_OFFER ? w.updateCloseNow : w.updateCloseNext}
          testID="update-ribbon-close"
          mark={(color) => <CrossMark color={color} />}
          onPress={() => (version === WORKER_OFFER ? closeWorkerOffer() : dismissUpdate(version))}
        />
      </View>
    </View>
  );
}

/**
 * The root stack's frame: the ribbon, when it shows, above the stack, taking the top safe-area inset, and the stack under it told its top inset is 0.
 * The tree keeps its shape either way (the ribbon's slot is empty, the providers always there), so the stack never remounts when the ribbon comes or goes.
 * The ribbon's measured height goes to RibbonRoom, for a piece that sizes itself from the window.
 */
export function UpdateFrame({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const s = useUiScale();
  const path = usePathname();
  const { width, height } = useWindowDimensions();
  const released = useUpdateOffer();
  // The web app's waiting service worker comes first; in every other build it is null and the release offer stands.
  // A reload drops the whole stack, so the offer waits while a game is anywhere in it (Rules or a card opened from the table) and while the deck editor holds changes it has not saved.
  const gameInStack = tableInStack(useRootNavigationState()?.routes);
  const unsavedDeck = useDeckDraft(draftIsDirty);
  const offer = useWorkerOffer(gameInStack || unsavedDeck) ?? released;
  const dismissed = useStore(updateStore, (state) => state.stored.dismissed);
  const [ribbonHeight, setRibbonHeight] = useState(0);
  const shown = offer != null && ribbonShows(offer, dismissed) && ribbonFits(path, width, height) ? offer : null;
  const below = shown ? { ...insets, top: 0 } : insets;
  const room = shown ? ribbonHeight : 0;
  return (
    <View style={{ flex: 1 }}>
      {/* The web app's sheets, never two at once: the install steps for Safari on iOS in a tab (browser/install-sheet.tsx) or the Android app notice (browser/android-sheet.tsx), then the one question about pictures, once, at its first launch (images/web/ask-sheet.tsx, which waits for either); nothing in any other build. */}
      {webAppBuild() ? <InstallSheet /> : null}
      {webAppBuild() ? <AndroidSheet /> : null}
      {webAppBuild() ? <PicturesAsk /> : null}
      {shown ? <UpdateRibbon version={shown} top={topInsetOf(insets.top, s)} left={insets.left} right={insets.right} onLayout={(event) => setRibbonHeight(event.nativeEvent.layout.height)} /> : null}
      {/* The one question of a build that downloads its official pictures (images/official/ask-sheet.tsx); nothing in a build that bundles them, and never in the web app, which has no such queue. */}
      <OfficialAsk />
      {/* The statistics sheet, for a signed-out player at the first open (stats/sheet-host.tsx): after the question above, never over it or the table; nothing while the stats server is not live. */}
      <StatsAsk />
      <SafeAreaInsetsContext.Provider value={below}>
        <RibbonRoom.Provider value={room}>
          <View style={{ flex: 1 }}>{children}</View>
        </RibbonRoom.Provider>
      </SafeAreaInsetsContext.Provider>
    </View>
  );
}

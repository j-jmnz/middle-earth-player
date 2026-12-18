// The sheet a table opens when it needs a newer version of the app than this one (docs/design-system.md, Updates for installed apps; docs/brief.md, Screens). It reads the update
// state (src/ui/update/state.ts) and draws one of two things: Update and join, with a bar while the update downloads, or, for a build that cannot update itself, the release page and the table's
// link. Update and join is the player's tap: it downloads when needed, writes the saves, and restarts the app at the table (`resume`). The words are words.ts's.
import { Platform, View } from "react-native";

import { inviteLink } from "../../campaign/online";
import type { Minimum } from "../../ui/update/state";
import { PrimaryButton, SecondaryButton, TextButton } from "../kit/chrome";
import { showToast } from "../kit/toast";
import { Text } from "../../ui/text";
import { copyText } from "../table/clipboard";
import { openLatestRelease } from "../settings/links";
import { inviteOrigin } from "../online/invite-origin";
import { Sheet, useNight } from "../online/sheets";
import { neededView } from "./needed-view";
import { updateNow } from "./run";
import { useInstallPhase, useInstallProgress, useUpdateState } from "./use-update";
import { UpdateBar } from "./update-bar";
import { useWords } from "../../ui/words";

const WEB = Platform.OS === "web";

/**
 * `minimum` is what the table plays (`{ engine }`); `code` is its room code: the invite link Copy writes holds it, and the app opens at `/online/<code>` after the restart.
 * Nothing draws while the state asks nothing of the player.
 */
export function UpdateNeededSheet({ open, onClose, minimum, code }: { open: boolean; onClose: () => void; minimum: Minimum; code: string }) {
  const w = useWords();
  const link = inviteLink(inviteOrigin(), code);
  const resume = `/online/${code}`;
  const night = useNight();
  const state = useUpdateState(minimum);
  const phase = useInstallPhase();
  const progress = useInstallProgress();
  const view = neededView(state, { phase, progress }, WEB);
  if (!open || view === null) return null;
  const copy = async (): Promise<void> => {
    showToast((await copyText(link)) ? w.updInstallCopied : w.onLinkNotCopied);
  };
  const primary = view.kind === "update" ? () => void updateNow(resume) : openLatestRelease;
  return (
    <Sheet
      visible
      onClose={onClose}
      closeLabel={view.later.label}
      testID={view.kind === "update" ? "update-needed-sheet" : "update-install-sheet"}
      title={view.title}
      footer={
        <View className="mt-3">
          <PrimaryButton testID={view.primary.testID} label={view.primary.label} surface={night ? "night" : "paper"} disabled={view.primary.disabled} onPress={primary} />
          {view.secondary !== null ? (
            <View className="mt-2">
              <SecondaryButton testID={view.secondary.testID} label={view.secondary.label} paper={!night} onPress={() => void copy()} />
            </View>
          ) : null}
          <View className="mt-1 items-center">
            <TextButton testID={view.later.testID} label={view.later.label} tone={night ? "accent" : "ink"} onPress={onClose} />
          </View>
        </View>
      }
    >
      <Text className={`text-body ${night ? "text-bone" : "text-ink"}`}>{view.body}</Text>
      {view.bar !== null ? (
        <View className="mt-4">
          <UpdateBar fraction={view.bar.fraction} night={night} />
        </View>
      ) : null}
      {view.note !== null ? (
        <Text testID="update-needed-note" accessibilityLiveRegion="polite" className={`mt-3 text-label ${phase === "failed" ? "text-danger" : night ? "text-muted" : "text-inkMuted"}`}>
          {view.note}
        </Text>
      ) : null}
    </Sheet>
  );
}

// The Compare with all players control under the Profile's lists (docs/design-system.md, Profile). A secondary button and what it does, until the player taps it; then the line that explains the marks and Hide, or
// the one muted line and Try again when the totals could not load, or a line while they come. It asks for nothing itself: the Profile passes the tap.
import { View } from "react-native";

import { Text } from "../../ui/text";
import { SecondaryButton, TextButton } from "../kit/chrome";
import { COMPARE_BUTTON, COMPARE_FAILED, COMPARE_HIDE, COMPARE_LOADING, COMPARE_NOTE, COMPARE_RETRY, compareNote } from "./words";

export type CompareProps = {
  /** The player tapped Compare and has not hidden it. */
  open: boolean;
  status: "idle" | "loading" | "failed";
  /** When the totals were made and how many shared games they hold; null while the Profile has none. */
  made: { at: number; games: number } | null;
  onCompare: () => void;
  onHide: () => void;
};

export function CompareSection({ open, status, made, onCompare, onHide }: CompareProps) {
  if (!open) {
    return (
      <View testID="profile-compare-block" className="mt-3 items-start gap-2">
        <SecondaryButton testID="profile-compare" label={COMPARE_BUTTON} expanded={false} onPress={onCompare} />
        <Text className="text-label text-muted">{COMPARE_NOTE}</Text>
      </View>
    );
  }
  const failed = made === null && status === "failed";
  const line = made ? compareNote(made.at, made.games) : failed ? COMPARE_FAILED : COMPARE_LOADING;
  return (
    <View testID="profile-compare-block" className="mt-3 items-start gap-1">
      <Text testID="profile-compare-note" accessibilityLiveRegion="polite" className="text-label text-muted">
        {line}
      </Text>
      {/* The text buttons carry their own padding: pulled out by it, their words line up with the note. */}
      <View className="-mx-3 items-start">
        {failed ? <TextButton testID="profile-compare-retry" label={COMPARE_RETRY} onPress={onCompare} /> : null}
        <TextButton testID="profile-compare-hide" label={COMPARE_HIDE} expanded onPress={onHide} />
      </View>
    </View>
  );
}

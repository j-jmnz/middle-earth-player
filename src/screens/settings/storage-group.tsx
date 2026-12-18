// A group of the Storage page's campaign rows (docs/design-system.md, Pictures on this device): the heading says what the group holds on this device, and its Remove button (Remove official, Remove fan-made) asks in place and
// deletes only the files no other kept group uses. The page shows groups only while the build lists a fan-made campaign.
import type { ReactNode } from "react";
import { View } from "react-native";

import { useUiScale } from "../../ui/ui-scale";
import { groupRemove, groupSizeLine, removeLabels, type Freed, type Removed } from "../images/storage/words";
import { useWords } from "../../ui/words";
import { Label, Section, TextButton } from "../kit/chrome";
import { RemoveAsk } from "./storage-row";

export function StorageGroup({
  id,
  title,
  what,
  bytes,
  removable,
  stops,
  asking,
  onAsk,
  onConfirm,
  onKeep,
  children,
}: {
  // `official`, `fan-made` or `language`: the test ids' ending.
  id: "official" | "fan-made" | "language";
  title: string;
  what: Removed;
  // What the group holds on the device, and whether a Remove all has anything to take away.
  bytes: number;
  removable: boolean;
  // Download everything is on: the Remove all turns it off, and the question says so.
  stops: boolean;
  // What the open Remove all question says it frees, or null while it is not asking.
  asking: Freed | null;
  onAsk: () => void;
  onConfirm: () => void;
  onKeep: () => void;
  children: ReactNode;
}) {
  const s = useUiScale();
  const w = useWords();
  // The Italian section's row carries its own Remove, so it has no group button.
  const removeLabel = id === "language" ? null : groupRemove(w, id);
  return (
    <View testID={`pictures-group-${id}`} style={{ gap: 4 * s }}>
      <Section
        title={title}
        className="mt-4"
        right={
          // The size and the group's Remove at the heading's right, as a row's size and Remove sit at its right: the button is named for the group, so it is no Remove all downloads.
          <View className="flex-row flex-wrap items-center justify-end" style={{ columnGap: 12 * s }}>
            <Label testID={`pictures-group-size-${id}`}>{groupSizeLine(bytes, w)}</Label>
            {removable && removeLabel ? (
              <View className="-mr-3">
                <TextButton label={removeLabel} tone="muted" testID={`pictures-remove-${id}`} accessibilityLabel={removeLabels(what, w).confirm} onPress={onAsk} />
              </View>
            ) : null}
          </View>
        }
      />
      {asking === null ? null : <RemoveAsk id={id} what={what} freed={asking} stops={stops} onConfirm={onConfirm} onKeep={onKeep} />}
      {children}
    </View>
  );
}

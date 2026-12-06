// A group of the Storage page's campaign rows (docs/design-system.md, Pictures on this device): the heading says what the group holds on this device, and its Remove all asks in place and
// deletes only the files no other kept group uses. The page shows groups only while the build lists a fan-made campaign.
import type { ReactNode } from "react";
import { View } from "react-native";

import { useUiScale } from "../../../ui/ui-scale";
import { groupSizeLine, removeLabels, type Removed } from "../../images/web/words";
import { Label, Section, TextButton } from "../../kit/chrome";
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
  // `official` or `fan-made`: the test ids' ending.
  id: "official" | "fan-made";
  title: string;
  what: Removed;
  // What the group holds on the device, and whether a Remove all has anything to take away.
  bytes: number;
  removable: boolean;
  // Download everything is on: the Remove all turns it off, and the question says so.
  stops: boolean;
  // The bytes the open Remove all question says it frees, or null while it is not asking.
  asking: number | null;
  onAsk: () => void;
  onConfirm: () => void;
  onKeep: () => void;
  children: ReactNode;
}) {
  const s = useUiScale();
  return (
    <View testID={`pictures-group-${id}`} style={{ gap: 4 * s }}>
      <Section title={title} className="mt-4" right={<Label testID={`pictures-group-size-${id}`}>{groupSizeLine(bytes)}</Label>} />
      {removable ? (
        <View className="-mx-3 items-start">
          <TextButton label="Remove all" tone="muted" testID={`pictures-remove-${id}`} accessibilityLabel={removeLabels(what).confirm} onPress={onAsk} />
        </View>
      ) : null}
      {asking === null ? null : <RemoveAsk id={id} what={what} bytes={asking} stops={stops} onConfirm={onConfirm} onKeep={onKeep} />}
      {children}
    </View>
  );
}

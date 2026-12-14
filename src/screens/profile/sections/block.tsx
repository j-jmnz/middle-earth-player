// One section of the Profile under the first three blocks (docs/design-system.md, Profile): a heading over rows, or over two columns of them on a
// wide screen. Views only.
import type { ReactNode } from "react";
import { View } from "react-native";

import { Text } from "../../../ui/text";
import { Section } from "../../kit/chrome";

/** `id` makes the testID `profile-<id>`. `note` is a muted line under the heading (where the figures come from). */
export function Block({ id, title, note, children }: { id: string; title: string; note?: string | null; children: ReactNode }) {
  return (
    <View testID={`profile-${id}`} className="mt-2">
      <Section title={title} />
      {note ? (
        <Text testID={`profile-${id}-note`} className="mb-2 text-label text-muted">
          {note}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

/** Rows in one column, or in two equal columns on a wide screen (the first half, then the second). */
export function Columns({ wide, children }: { wide: boolean; children: ReactNode[] }) {
  if (!wide || children.length < 2) return <View>{children}</View>;
  const half = Math.ceil(children.length / 2);
  return (
    <View className="flex-row items-start gap-6">
      <View className="flex-1">{children.slice(0, half)}</View>
      <View className="flex-1">{children.slice(half)}</View>
    </View>
  );
}

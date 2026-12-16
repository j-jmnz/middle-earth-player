// The table code the host reads out (docs/design-system.md, Online play, The table code): the short code large, in two groups of three, with the line that says the other player types it in Join with a code. It asks the account
// server for the code when it shows (use-short-code.ts) and says so while it has none.
import { View } from "react-native";

import { formatShortCode } from "../../../campaign/online/protocol";
import { BodyText, Label, Panel } from "../../kit/chrome";
import { Text } from "../../../ui/text";
import { useOnlineAccount } from "../use-account";
import { CODE_NOTE, CODE_TITLE, CODE_WAITING } from "./words";
import { useShortCode } from "./use-short-code";

export function ShortCodePanel({ code }: { code: string }) {
  const { io } = useOnlineAccount();
  const short = useShortCode(io, code);
  return (
    <Panel className="mt-3" unfilled testID="online-short-code-panel">
      <Label>{CODE_TITLE}</Label>
      <View className="mt-2 items-center">
        {short.kind === "ready" ? (
          <Text selectable accessibilityLabel={[...short.code].join(" ")} testID="online-short-code" className="font-display text-display text-bone" style={{ letterSpacing: 4 }}>
            {formatShortCode(short.code)}
          </Text>
        ) : (
          <Text testID="online-short-code-wait" className="text-body text-muted">
            {CODE_WAITING}
          </Text>
        )}
      </View>
      <BodyText tone="muted" className="mt-3" testID="online-short-code-note">
        {CODE_NOTE}
      </BodyText>
    </Panel>
  );
}

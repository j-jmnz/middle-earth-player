// Report on a player's name sheet (docs/design-system.md, Online play; docs/online-chat-duties.md): the button and one muted line. It shows only for the other player at the table in scope, since the room builds a report from its own
// lines; the sheet closes and the Report sheet opens (chat/host.tsx). Where no table is in scope (the public list), there is no Report.
import { View } from "react-native";

import { SecondaryButton } from "../../kit/chrome";
import { Text } from "../../../ui/text";
import { useChatKit } from "./host";
import { nameSheetReport } from "./words";
import { useWords } from "../../../ui/words";

export function ReportControl({ name, publicId, night, testID, onOpen }: { name: string; publicId: string; night: boolean; testID: string; onOpen: () => void }) {
  const w = useWords();
  const kit = useChatKit();
  if (!kit || kit.other?.publicId !== publicId) return null;
  return (
    <View className="gap-2">
      <SecondaryButton
        testID={`${testID}-report`}
        label={nameSheetReport(name, w)}
        paper={!night}
        onPress={() => {
          onOpen();
          kit.report([]);
        }}
      />
      <Text className={`px-1 text-label ${night ? "text-muted" : "text-inkMuted"}`}>{w.onChNameSheetReportNote}</Text>
    </View>
  );
}

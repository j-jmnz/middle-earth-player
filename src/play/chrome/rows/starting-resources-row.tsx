// The Starting resources row (Settings, Gameplay; docs/design-system.md, Settings): a switch for a house rule. Turning it on does not change the setting: the
// notice opens under the row, the same ask as Reset all settings (src/screens/kit/ask-in-place.tsx, which src/play cannot import), and Turn on changes it while
// Keep off closes the notice. Turning it off asks nothing.
import { useState } from "react";
import { View } from "react-native";

import { TextButton } from "../../../ui/buttons.tsx";
import { SettingSwitch } from "../../../ui/setting-switch.tsx";
import { Text } from "../../../ui/text.tsx";
import { useWords } from "../../../ui/words/index.ts";

export function StartingResourcesRow({ title, detail, on, onChange, testID }: { title: string; detail?: string | undefined; on: boolean; onChange: (on: boolean) => void; testID: string }) {
  const w = useWords();
  const [asking, setAsking] = useState(false);
  const change = (next: boolean): void => {
    if (next) {
      setAsking(true);
      return;
    }
    setAsking(false);
    onChange(false);
  };
  return (
    <View>
      <SettingSwitch roomy label={title} detail={detail} hint={w.setLineStartingResources} value={on} onChange={change} testID={testID} />
      {asking && !on ? (
        <View className="gap-1 pb-2" testID={`${testID}-ask`}>
          <Text className="text-body text-danger">{w.setStartingResourcesAsk}</Text>
          <View className="-mx-3 flex-row">
            <TextButton
              label={w.setStartingResourcesOn}
              tone="danger"
              testID={`${testID}-confirm`}
              onPress={() => {
                setAsking(false);
                onChange(true);
              }}
            />
            <TextButton label={w.setStartingResourcesKeepOff} testID={`${testID}-keep`} onPress={() => setAsking(false)} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

// The Starting resources row (Settings, Gameplay; docs/design-system.md, Settings): a switch for a house rule. Turning it on does not change the setting: the
// notice opens under the row, the same ask as Reset all settings (src/screens/kit/ask-in-place.tsx, which src/play cannot import), and Turn on changes it while
// Keep off closes the notice. Turning it off asks nothing. A tap that only asks plays the neutral select sound, and Turn on plays the on sound; the notice is
// announced to a screen reader and brought into view where the page's scroll provides it (src/play/chrome/scroll-reveal.ts).
import { useContext, useEffect, useEffectEvent, useRef, useState, type ComponentRef } from "react";
import { AccessibilityInfo, View } from "react-native";

import { TextButton } from "../../../ui/buttons.tsx";
import { ScrollRevealContext } from "../scroll-reveal.ts";
import { SettingSwitch } from "../../../ui/setting-switch.tsx";
import { playSound } from "../../../ui/sound/sound.ts";
import { Text } from "../../../ui/text.tsx";
import { useWords } from "../../../ui/words/index.ts";

export function StartingResourcesRow({ title, detail, on, onChange, testID }: { title: string; detail?: string | undefined; on: boolean; onChange: (on: boolean) => void; testID: string }) {
  const w = useWords();
  const [asking, setAsking] = useState(false);
  const reveal = useContext(ScrollRevealContext);
  const ask = useRef<ComponentRef<typeof View>>(null);
  const opened = useEffectEvent(() => {
    reveal(ask.current);
    AccessibilityInfo.announceForAccessibility(w.setStartingResourcesAsk);
  });
  const showing = asking && !on;
  useEffect(() => {
    if (showing) opened();
  }, [showing]);
  const change = (next: boolean): void => {
    if (next) {
      // The row only asks: the switch stays off and no on sound plays.
      playSound("ui.select");
      setAsking(true);
      return;
    }
    setAsking(false);
    onChange(false);
  };
  return (
    <View>
      <SettingSwitch roomy label={title} detail={detail} hint={w.setLineStartingResources} silent={!on} value={on} onChange={change} testID={testID} />
      {showing ? (
        <View ref={ask} accessibilityLiveRegion="polite" className="gap-1 pb-2" testID={`${testID}-ask`}>
          <Text className="text-body text-danger">{w.setStartingResourcesAsk}</Text>
          <View className="-mx-3 flex-row">
            <TextButton
              label={w.setStartingResourcesOn}
              tone="danger"
              accessibilityLabel={w.a11yStartingResourcesOn}
              testID={`${testID}-confirm`}
              onPress={() => {
                playSound("ui.toggle-on");
                setAsking(false);
                onChange(true);
              }}
            />
            <TextButton label={w.setStartingResourcesKeepOff} accessibilityLabel={w.a11yStartingResourcesKeepOff} testID={`${testID}-keep`} onPress={() => setAsking(false)} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

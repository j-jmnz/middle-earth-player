// The spectators of an online table, for a seat (docs/design-system.md, Online play; docs/plans/online-multiplayer.md, 13): a paper sheet that lists who watches, each with Remove, and the Spectators switch that asks the other
// player to change the option. The list is the room's (`watchers`), names only. Remove is the room's decision: the removed spectator is closed out and cannot watch this table again. The switch shows the option as it is:
// a tap asks the other player (a dock request), and the sheet closes so the dock's question is in view.
import { useState } from "react";
import { View } from "react-native";

import type { Watcher } from "../../../campaign/online/protocol";
import { SecondaryButton, SettingSwitch, TextButton } from "../../kit/chrome";
import { rowSurface } from "../../../ui/surfaces";
import { Text } from "../../../ui/text";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { Sheet, useNight } from "../sheets";
import { removeSpectatorArmed, removeSpectatorHint, removeSpectatorNote, spectatorsHelp } from "./words";
import { useWords } from "../../../ui/words";

export function SpectatorsSheet({ open, watchers, on, onRemove, onToggle, onClose }: { open: boolean; watchers: readonly Watcher[]; on: boolean; onRemove: (publicId: string) => void; onToggle: (value: boolean) => void; onClose: () => void }) {
  const w = useWords();
  const night = useNight();
  const t = useTableTokens();
  const muted = night ? "text-muted" : "text-inkMuted";
  // The player whose Remove was tapped once: the next tap removes (docs/design-system.md, Online play, Confirming).
  const [armed, setArmed] = useState<string | null>(null);
  const press = (publicId: string) => {
    if (armed !== publicId) return setArmed(publicId);
    setArmed(null);
    onRemove(publicId);
  };
  return (
    <Sheet
      visible={open}
      onClose={onClose}
      closeLabel={w.onWtSpectatorsClose}
      testID="online-spectators-sheet"
      title={w.onWtSpectatorsSheetTitle}
      footer={
        <View className="mt-3 items-center">
          <TextButton testID="online-spectators-close" label={w.onWtSpectatorsClose} tone={night ? "accent" : "ink"} onPress={onClose} />
        </View>
      }
    >
      <Text className={`text-body ${muted}`}>{w.onWtSpectatorsSheetBody}</Text>
      <View className="mt-3 gap-2" testID="online-spectators-list">
        {watchers.length === 0 ? (
          <Text testID="online-spectators-none" className={`text-body ${muted}`}>
            {w.onWtNoSpectatorsYet}
          </Text>
        ) : (
          watchers.map((watcher) => (
            <View key={watcher.publicId} testID={`online-spectator-${watcher.publicId}`} className="min-h-[56px] gap-1 rounded-item px-3 py-2" style={rowSurface(false, t)}>
              <View className="flex-row items-center justify-between gap-3">
                <Text numberOfLines={1} className={`min-w-0 flex-1 font-display text-heading ${night ? "text-bone" : "text-ink"}`}>
                  {watcher.displayName}
                </Text>
                <SecondaryButton
                  testID={`online-spectator-remove-${watcher.publicId}`}
                  label={armed === watcher.publicId ? removeSpectatorArmed(watcher.displayName, w) : w.onWtRemoveSpectator}
                  tone={armed === watcher.publicId ? "danger" : night ? "accent" : "danger"}
                  paper={!night}
                  accessibilityHint={removeSpectatorHint(watcher.displayName, w)}
                  onPress={() => press(watcher.publicId)}
                />
              </View>
              {armed === watcher.publicId ? <Text className={`text-label ${muted}`}>{removeSpectatorNote(watcher.displayName, w)}</Text> : null}
            </View>
          ))
        )}
      </View>
      <View className="mt-4">
        <SettingSwitch testID="online-spectators-switch" surface={night ? "night" : "paper"} label={w.onSpectatorsLabel} detail={spectatorsHelp(on, w)} value={on} onChange={(value) => onToggle(value)} />
      </View>
    </Sheet>
  );
}

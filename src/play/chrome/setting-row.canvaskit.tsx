// The settings rows on the web and the desktop: the phone's setting-row.tsx (metro.config.js serves this file in its place on the web platform only, and it imports the
// phone's by its own name), with a Keyboard shortcuts button at the end of the table's settings panel's rows (testPrefix `settings`; reading-panels.tsx, SettingsPanel). It
// opens the list of the table's keys over the panel, as the ? key does (play/chrome/web/shortcut-sheet.tsx; docs/design-system-table.md, Pointer and keys). The
// Settings pages keep their own rows as they are: their Keyboard section has the list (src/screens/settings/page.canvaskit.tsx). The phone has no keys to list.
import type { ComponentProps } from "react";
import { View } from "react-native";

import { SettingRows as PhoneSettingRows } from "./setting-row";
import { TextButton } from "../../ui/buttons.tsx";
import { shortcutSheet } from "../../ui/web/shortcut-sheet-store.ts";

export { ChoiceRow, SettingChoice, SettingRow } from "./setting-row";

// The table's settings panel draws its rows with this prefix; the Settings pages use `app-settings`.
const PANEL_PREFIX = "settings";

const openList = () => shortcutSheet.getState().set(true);

export function SettingRows(props: ComponentProps<typeof PhoneSettingRows>) {
  return (
    <>
      <PhoneSettingRows {...props} />
      {props.testPrefix === PANEL_PREFIX ? (
        <View className="-ml-3 items-start">
          <TextButton tone="accent" label="Keyboard shortcuts" accessibilityHint="Shows the list of the table's keys" testID="settings-keyboard-shortcuts" onPress={openList} />
        </View>
      ) : null}
    </>
  );
}

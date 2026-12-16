// The waiting room's Tell me when a player sits down switch (docs/design-system.md, Online play, The invite). A device setting (`satDownNotice`), shown to the host while the second seat is free. On, the app tells the host
// when a player sits down while they are on another screen (host.tsx, frame.tsx). The switch reads on for a public table until the player chooses (`satNoticeOn`); a choice holds for every table. One muted line under it
// says that Back leaves the table open and whether the app tells the host.
import { useStore } from "zustand";

import { SettingSwitch } from "../../../ui/setting-switch";
import { Text } from "../../../ui/text";
import { tableSettings } from "../../../ui/table-settings";
import { SAT_BACK_OFF, SAT_BACK_ON, SAT_SWITCH, SAT_SWITCH_NOTE } from "../invite/words";
import { satNoticeOn } from "./decide";

export function SatDownSwitch({ isPublic }: { isPublic: boolean }) {
  const choice = useStore(tableSettings, (store) => store.settings.satDownNotice);
  const on = satNoticeOn(choice, isPublic);
  return (
    <>
      <SettingSwitch roomy label={SAT_SWITCH} detail={SAT_SWITCH_NOTE} hint={SAT_SWITCH_NOTE} value={on} onChange={(satDownNotice) => tableSettings.getState().update({ satDownNotice })} testID="online-sat-switch" />
      <Text testID="online-sat-back-line" className="mt-1 text-label text-muted">
        {on ? SAT_BACK_ON : SAT_BACK_OFF}
      </Text>
    </>
  );
}

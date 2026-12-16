// The waiting room's Tell me when a player sits down switch (docs/design-system.md, Online play, The invite). A device setting (`satDownNotice`), shown to the host while the second seat is free. On, the app tells the host
// when a player sits down while they are on another screen (host.tsx).
import { useStore } from "zustand";

import { SettingSwitch } from "../../../ui/setting-switch";
import { tableSettings } from "../../../ui/table-settings";
import { SAT_SWITCH, SAT_SWITCH_NOTE } from "../invite/words";

export function SatDownSwitch() {
  const on = useStore(tableSettings, (store) => store.settings.satDownNotice);
  return <SettingSwitch roomy label={SAT_SWITCH} detail={SAT_SWITCH_NOTE} hint={SAT_SWITCH_NOTE} value={on} onChange={(satDownNotice) => tableSettings.getState().update({ satDownNotice })} testID="online-sat-switch" />;
}

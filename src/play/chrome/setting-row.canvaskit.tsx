// The settings rows on the web and the desktop: the phone's setting-row.tsx (metro.config.js serves this file in its place on the web platform only, and it imports the
// phone's by its own name), except for the one row the Settings pages draw by id outside a list: Settings, About (src/screens/settings/about.tsx) asks for Check for new versions
// directly. The web app asks GitHub for no release, so it draws no such row (src/ui/update/offer.canvaskit.ts); the lists skip it and Keep screen awake in a browser without the
// Screen Wake Lock through rowsFor (settings-catalog.canvaskit.ts). Every other export is the phone's own.
import type { ComponentProps } from "react";

import { SettingRow as PhoneSettingRow } from "./setting-row";
import { releaseChecksOffered } from "../../ui/web/release-checks.ts";
import { SettingSwitch } from "../../ui/setting-switch.tsx";
import { SETTING_TITLES } from "./settings-catalog.ts";
import { WEB_STOPS_LINE } from "./web/stops-words.ts";

export { ChoiceRow, SettingChoice, SettingRows } from "./setting-row";

export function SettingRow(props: ComponentProps<typeof PhoneSettingRow>) {
  if (props.id === "checkUpdates" && !releaseChecksOffered()) return null;
  // The web has no rail to choose stops on: the row says where the Stops panel is.
  if (props.id === "stops") return <SettingSwitch roomy label={SETTING_TITLES.stops} detail={WEB_STOPS_LINE} value={props.settings.stopsOn} onChange={(stopsOn) => props.onChange({ stopsOn })} testID={`${props.testPrefix}-stops`} />;
  return <PhoneSettingRow {...props} />;
}

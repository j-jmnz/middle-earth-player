// The settings rows on the web and the desktop: the phone's setting-row.tsx (metro.config.js serves this file in its place on the web platform only, and it imports the
// phone's by its own name), except for the one row the Settings pages draw by id outside a list: Settings, About (src/screens/settings/about.tsx) asks for Check for updates
// directly. The web app asks GitHub for no release, so it draws no such row (src/ui/update/offer.canvaskit.ts); the lists skip it and Keep screen on in a browser without the
// Screen Wake Lock through rowsFor (settings-catalog.canvaskit.ts). SettingRows maps this file's SettingRow, so a list draws the same rows a search result does. Every other export is the phone's own.
import type { ComponentProps } from "react";

import { SettingRow as PhoneSettingRow } from "./setting-row";
import { releaseChecksOffered } from "../../ui/web/release-checks.ts";
import { SettingSwitch } from "../../ui/setting-switch.tsx";
import { settingTitles } from "./settings-catalog.ts";
import { useWords } from "../../ui/words/index.ts";

export { ChoiceRow, MenuLanguageList, SettingChoice } from "./setting-row";
export type { MusicPage } from "./setting-row";

type RowProps = ComponentProps<typeof PhoneSettingRow>;

/** The rows `rows` names, each as this file draws it, so a page and the table's panel say the web's own lines too. */
export function SettingRows({ rows, bare, ...props }: Omit<RowProps, "id" | "bare"> & { rows: readonly RowProps["id"][]; bare?: readonly RowProps["id"][] }) {
  return (
    <>
      {rows.map((id) => (
        <SettingRow key={id} id={id} bare={bare?.includes(id) === true} {...props} />
      ))}
    </>
  );
}

export function SettingRow(props: RowProps) {
  const w = useWords();
  if (props.id === "checkUpdates" && !releaseChecksOffered()) return null;
  // The web has no rail to choose stops on: the row says where the Pauses panel is.
  if (props.id === "stops") return <SettingSwitch roomy label={settingTitles(w).stops} detail={w.setLineStopsWeb} value={props.settings.stopsOn} onChange={(stopsOn) => props.onChange({ stopsOn })} testID={`${props.testPrefix}-stops`} />;
  return <PhoneSettingRow {...props} />;
}

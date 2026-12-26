// The Settings screens on the web and the desktop (view.tsx is the phone's, unchanged; metro.config.js serves this file in its place on the web platform only): the same screens with a Saves page, Back up and Restore (web/backup-group.tsx),
// and in the web app's build the Android app and install parts above them (browser/install-group.tsx). The web app's Storage page is the category page's own (page.canvaskit.tsx).
import { SettingsView as PhoneSettingsView } from "./view";
import type { CategoryId } from "../../play/chrome/settings-catalog";
import type { MusicPage } from "../../play/chrome/setting-row";
import { webAppBuild } from "../nav/webapp";
import { AndroidGroup } from "../browser/android-group";
import { InstallGroup } from "../browser/install-group";
import { BackupGroup } from "./web/backup-group";

export function SettingsView(props: { fromTable?: boolean; category?: CategoryId; music?: MusicPage }) {
  return (
    <PhoneSettingsView
      {...props}
      saves={
        webAppBuild() ? (
          <>
            <AndroidGroup />
            <InstallGroup />
            <BackupGroup />
          </>
        ) : (
          <BackupGroup />
        )
      }
    />
  );
}

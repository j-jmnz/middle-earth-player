// E2E ONLY. Shows the update screens in a state of the shot script's choosing (docs/development.md, The update server on Cloudflare): `/e2e/update?state=needed|downloading|failed|install|settings|settings-ready`
// fills the install store and opens the sheet over a bare screen, or Settings, Updates. Outside the e2e-test build (EXPO_PUBLIC_E2E_SEED) it draws nothing and writes nothing.
import { useLocalSearchParams } from "expo-router";
import { useEffect } from "react";

import { setInstall, START_INSTALL, type InstallState } from "../../../ui/update/install";
import { BodyText, NavBar, Screen } from "../../kit/chrome";
import { e2eBuild } from "../../nav/e2e";
import { routeCode } from "../../nav/route-code";
import { SettingsView } from "../../settings/view";
import { UpdateNeededSheet } from "../../update/needed-sheet";
import { RUNNING_BUILD } from "../../update/use-update";

const MORE = { engine: RUNNING_BUILD.engine + 1, protocol: null, ready: false } as const;

/** The store for each state the script can ask for. */
function stateOf(name: string | undefined): Partial<InstallState> | null {
  const now = Date.now();
  switch (name) {
    case "needed":
      return { inApp: true, asked: true, phase: "idle", update: MORE, answeredAt: now };
    case "downloading":
      return { inApp: true, asked: true, phase: "downloading", update: MORE, answeredAt: now };
    case "failed":
      return { inApp: true, asked: true, phase: "failed", update: MORE, answeredAt: now };
    case "install":
      return { inApp: false, asked: false, phase: "idle", update: null };
    case "settings":
      return { inApp: true, asked: true, phase: "none", update: null, answeredAt: now };
    case "settings-ready":
      return { inApp: true, asked: true, phase: "ready", update: { ...MORE, ready: true }, answeredAt: now };
    default:
      return null;
  }
}

export default function E2eUpdate() {
  const params = useLocalSearchParams<{ state?: string }>();
  const name = routeCode(params.state);
  const change = e2eBuild() ? stateOf(name ?? undefined) : null;
  const settings = name === "settings" || name === "settings-ready";
  useEffect(() => {
    if (change === null) return;
    // The root layout starts the installer after this route may have mounted: set the state again once it has.
    const apply = (): void => setInstall({ ...START_INSTALL, ...change });
    apply();
    const later = setTimeout(apply, 800);
    return () => clearTimeout(later);
  }, [change]);
  if (change === null) return null;
  if (settings) return <SettingsView category="updates" />;
  return (
    <Screen>
      <NavBar title="Update" onBack={() => undefined} backTestID="e2e-update-back" />
      <BodyText>An update screen for a screenshot.</BodyText>
      {settings ? null : <UpdateNeededSheet open onClose={() => undefined} minimum={{ engine: RUNNING_BUILD.engine + 1 }} code="ABCDEFGHJKLMNPQRSTUVWX" />}
    </Screen>
  );
}

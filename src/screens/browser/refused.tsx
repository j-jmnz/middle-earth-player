// The two screens that replace the web app in a browser it does not open in (docs/design-system.md, Browser screens): a browser inside another app
// ("Open in Safari", or "Open in Chrome" on Android, with the steps) and a browser that lacks what the app needs ("This browser cannot run the app"). Both are shown before the databases
// open, so nothing is saved, and both are made of the plain screens' pieces (database-error.canvaskit.tsx, data/web/other-tab.tsx). Neither is an error: no red, no reason a player must read.
import { useState, type ReactElement } from "react";
import { View } from "react-native";

import { BodyText, Label, Screen, ScreenTitle, TextButton } from "../kit/chrome";
import type { Verdict } from "../../ui/web/browser-check";
import { refusalOf } from "./refusal";
import { useWords } from "../../ui/words";
import { cannotRunSentence, inAppSentence, inAppSteps, inAppTitle } from "./words";

// The page's own address: what the player opens in the real browser.
function address(): string {
  return `${window.location.origin}/`;
}

// Copies text to the clipboard; false where the browser has none or refuses it (an app's browser often does).
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function hasClipboard(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.clipboard?.writeText === "function";
}

function Address() {
  // Not tried, copied, or tried and refused (an app's browser often refuses).
  const w = useWords();
  const [copied, setCopied] = useState<boolean | null>(null);
  const here = address();
  return (
    <View className="mt-4">
      <BodyText testID="browser-address">{here}</BodyText>
      {hasClipboard() ? (
        <View className="-mx-3 items-start">
          <TextButton label={copied === true ? w.copyDone : w.copyAddress} tone="accent" testID="browser-copy" onPress={() => void copyText(here).then(setCopied)} />
        </View>
      ) : null}
      {copied === false ? (
        <Label testID="browser-copy-failed" tone="muted" className="mt-1">
          {w.copyFailed}
        </Label>
      ) : null}
    </View>
  );
}

function InAppBrowser({ app, system }: { app: string; system: "ios" | "android" | "other" }) {
  const w = useWords();
  return (
    <Screen testID="browser-in-app">
      <View className="pt-6">
        <ScreenTitle>{inAppTitle(system, w)}</ScreenTitle>
      </View>
      <BodyText className="mt-6">{inAppSentence(app, w)}</BodyText>
      <View className="mt-4 gap-2">
        {inAppSteps(system, w).map((step, index) => (
          <BodyText key={step}>{`${index + 1}. ${step}`}</BodyText>
        ))}
      </View>
      <Address />
    </Screen>
  );
}

function CannotRun({ lacks, system }: { lacks: readonly string[]; system: "ios" | "android" | "other" }) {
  const w = useWords();
  return (
    <Screen testID="browser-cannot-run">
      <View className="pt-6">
        <ScreenTitle>{w.cannotRunTitle}</ScreenTitle>
      </View>
      <BodyText className="mt-6">{cannotRunSentence(lacks, system, w)}</BodyText>
      <Address />
      <Label testID="browser-lacks" tone="muted" className="mt-6">{w.cannotRunMissing({ list: lacks.join(", ") })}</Label>
    </Screen>
  );
}

/** The screen for a failure message that names a refused browser, or null for any other failure. */
export function refusedScreen(message: string): ReactElement | null {
  const verdict: Extract<Verdict, { kind: "in-app" | "cannot-run" }> | null = refusalOf(message);
  if (verdict === null) return null;
  return verdict.kind === "in-app" ? <InAppBrowser app={verdict.app} system={verdict.system} /> : <CannotRun lacks={verdict.lacks} system={verdict.system} />;
}

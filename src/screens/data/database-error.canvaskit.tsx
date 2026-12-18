// The database failure screen on the web and the desktop (database-error.tsx is the phone's, unchanged; metro.config.js serves this file in its place on the web platform only).
// A second tab or window of the web app opens the other-tab screen instead (web/other-tab.tsx), and a browser it does not open in the browser screens (browser/refused.tsx). A saves database that does not open there (the sync worker timing out under load, a file the browser would not hand over) says what failed in a player's words and offers
// Retry, which reloads the page and so opens the databases again; the reason the browser gave stays below as a muted line for a bug report. The boundary is the phone's text.
import { Component, type ReactNode } from "react";
import { View } from "react-native";

import { BodyText, Screen, ScreenTitle } from "../kit/chrome";
import { PrimaryButton } from "../../ui/buttons";
import { useWords } from "../../ui/words";
import { refusedScreen } from "../browser/refused";
import { OtherTab } from "./web/other-tab";
import { OTHER_TAB } from "./web/snapshot-store";

export function DatabaseError({ message }: { message: string }) {
  const w = useWords();
  // A second tab or window of the web app is no fault of the saves: it gets its own screen.
  if (message === OTHER_TAB) return <OtherTab />;
  // A browser the web app does not open in (inside another app, or without what it needs) has its own screen, and it is no fault of the saves (browser/refused.tsx).
  const refused = refusedScreen(message);
  if (refused) return refused;
  return (
    <Screen>
      <View className="pt-6">
        <ScreenTitle>{w.databaseTitle}</ScreenTitle>
      </View>
      <BodyText testID="database-error" tone="danger" className="mt-6">
        {w.databaseCouldNot}
      </BodyText>
      <BodyText tone="muted" className="mt-2">
        {w.databaseNothingChanged}
      </BodyText>
      <View className="mt-6 flex-row">
        <PrimaryButton label={w.databaseRetry} testID="database-retry" onPress={() => window.location.reload()} />
      </View>
      <BodyText testID="database-error-reason" tone="muted" className="mt-6">
        {message}
      </BodyText>
    </Screen>
  );
}

export class DatabaseBoundary extends Component<
  { children: ReactNode },
  { message: string | null }
> {
  state: { message: string | null } = { message: null };

  static getDerivedStateFromError(error: unknown): { message: string } {
    const failure = error instanceof Error ? error : new Error("Database query failed");
    return { message: failure.message };
  }

  render() {
    if (this.state.message) return <DatabaseError message={this.state.message} />;
    return this.props.children;
  }
}

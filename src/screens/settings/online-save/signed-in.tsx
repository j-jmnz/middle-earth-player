// The Online save section when signed in, and the page's sections around it (docs/architecture.md, Accounts; docs/design-system.md, Settings): two side tiles, the device's and the online save's, the later one
// marked Latest in text over the lighter wash, the state's line, its one button or two choices (offer.tsx), then the Upload automatically switch; the Backup file section (`children`) and the Account
// section (account-panel.tsx) follow. Whatever replaces saves asks in place first, as a file restore does; the question names which side is replaced, and the answer carries the online save the question showed.
import { useState, type ReactNode } from "react";
import { View } from "react-native";

import type { Provider } from "../../account/facts";
import type { SessionState } from "../../account/session";
import type { Answered } from "../../account/sync-run";
import { autoHelp, type Place, type Say } from "../../account/words";
import { BodyText, Label, SecondaryButton, SettingSwitch, SideTile, SideTiles, TitledSection } from "../../kit/chrome";
import { useUiScale } from "../../../ui/ui-scale";
import { useWords } from "../../../ui/words";
import { AccountPanel } from "./account-panel";
import { Offer, type Asking } from "./offer";
import { planOf, type OnlineView } from "./plan";
import { Said } from "./said";

type Props = {
  state: Extract<SessionState, { kind: "signed-in" }>;
  view: OnlineView;
  said: Say | null;
  place: Place;
  /** True in the web app, whose automatic upload runs when the app or the page opens, not when the app is left. */
  webApp: boolean;
  busy: boolean;
  onUpload: (replace?: Answered) => void;
  onGet: (answered: Answered) => void;
  onAuto: (on: boolean) => void;
  onAdd: (provider: Provider) => void;
  onSignOut: () => void;
  onDelete: () => void;
  onCheck: () => void;
  children: ReactNode;
};

/** The section whose control ran last: the sentence it left is drawn there. */
type Where = "online" | "account";

/** `run`, with `note` called first. */
const noting =
  <Args extends unknown[]>(note: () => void, run: (...args: Args) => void) =>
  (...args: Args): void => {
    note();
    run(...args);
  };

export function SignedIn({ state, view, said, place, webApp, busy, onUpload, onGet, onAuto, onAdd, onSignOut, onDelete, onCheck, children }: Props) {
  const s = useUiScale();
  const w = useWords();
  const [asking, setAsking] = useState<Asking>(null);
  const [where, setWhere] = useState<Where>("online");
  const plan = planOf(view, state.provider, state.providers, place, w);
  const shown = view.read.kind === "ready" ? (view.read.online?.revision ?? null) : null;
  const tiles = plan.tiles;
  // A control notes the section it ran in, so the sentence it leaves is drawn there.
  const online = () => setWhere("online");
  const account = () => setWhere("account");
  const deleteNow = () => {
    setAsking(null);
    onDelete();
  };
  return (
    <>
      <View testID="app-settings-online">
        <View testID="app-settings-online-group">
          <TitledSection title={w.acctTitle} testID="app-settings-online-row">
            {tiles ? (
              <SideTiles>
                <SideTile {...tiles.device} mark={tiles.device.latest ? w.acctLatest : null} testID="app-settings-online-device" />
                {tiles.online ? <SideTile {...tiles.online} mark={tiles.online.latest ? w.acctLatest : null} testID="app-settings-online-online" /> : null}
              </SideTiles>
            ) : null}
            {plan.line ? (
              <BodyText testID="app-settings-online-state" tone={plan.line.failed ? "danger" : "bone"}>
                {plan.line.text}
              </BodyText>
            ) : null}
            {plan.uploaded ? <Label testID="app-settings-online-uploaded">{plan.uploaded}</Label> : null}
            {plan.retry ? <SecondaryButton label={w.acctCheckAgain} tone="bone" testID="app-settings-online-check" accessibilityHint="Asks the account server again" disabled={busy} onPress={noting(online, onCheck)} /> : null}
            {/* The other provider's line stands above the upload: it is what a player with two accounts reads before they upload to the wrong one. */}
            {plan.words?.extra ? <Label testID="app-settings-online-extra">{plan.words.extra}</Label> : null}
            <Offer
              words={plan.words}
              asking={asking}
              later={plan.later}
              place={place}
              busy={busy}
              gap={8 * s}
              ask={(what) => setAsking({ what, seen: shown })}
              stop={() => setAsking(null)}
              onUpload={noting(online, onUpload)}
              onGet={noting(online, onGet)}
            />
            <Said said={where === "online" ? said : null} />
            <SettingSwitch roomy label={w.acctAutoLabel} detail={autoHelp(place, webApp, w)} hint={autoHelp(place, webApp, w)} value={view.auto} onChange={noting(online, onAuto)} testID="app-settings-online-auto" />
          </TitledSection>
        </View>
      </View>
      {children}
      <AccountPanel
        provider={state.provider}
        label={state.label}
        place={place}
        add={plan.add}
        busy={busy}
        deleting={asking?.what === "delete"}
        said={where === "account" ? said : null}
        onAdd={noting(account, onAdd)}
        onSignOut={noting(account, onSignOut)}
        onAskDelete={() => setAsking({ what: "delete", seen: shown })}
        onKeepDelete={() => setAsking(null)}
        onDelete={noting(account, deleteNow)}
      />
    </>
  );
}

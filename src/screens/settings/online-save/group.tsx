// The Saves page's sections on both pages (docs/architecture.md, Accounts; docs/design-system.md, Settings): the Online save section first, the page's own Backup file section (`children`) under it and, signed in, the
// Account section last; the Backup file section stands alone while the account server is off. The Online save section and the Account section are shown only while the account server is live (account/host.ts, ACCOUNT_SERVER_LIVE). The page opening reads the device's own record and
// makes no request signed out; signed in it asks the account server for the online save once, and again after each control. The browser comes back with a claim in the address
// (`/settings/saves?claim=` on the web, `middleearthplayer://settings/saves?claim=` on the phone): it is taken once and removed from the address, so a reload or Back never claims twice.
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useEffectEvent, type ReactNode } from "react";
import { Platform, View } from "react-native";

import { deviceIo } from "../../account/device-io";
import { accountLive } from "../../account/host";
import { useSession } from "../../account/session";
import { useDatabases } from "../../data/databases";
import { webAppBuild } from "../../nav/webapp";
import { claimParam, removeClaim, takeOnce } from "../../account/address-claim";
import { JoinRow } from "./join";
import * as run from "./run";
import { enqueue, onlineStore, pressed, useShown } from "./store";
import { SignedIn } from "./signed-in";
import { SignedOutRow } from "./signed-out";

// This client's io, made once when the group is first loaded, so a render reads no module state (docs/architecture.md, Accounts). Making it sends nothing and reads no token.
const io = deviceIo();

/** The page's sections: the Backup file section alone while the account server is not live. `live` is a seam for the tests; the app passes nothing. */
export function SavesPanels({ live, children }: { live?: boolean; children: ReactNode }) {
  return (
    <View testID="app-settings-saves" className="gap-6">
      {accountLive(live) ? <OnlineSaveGroup>{children}</OnlineSaveGroup> : children}
    </View>
  );
}

function OnlineSaveGroup({ children }: { children: ReactNode }) {
  const { user } = useDatabases();
  const state = useSession((current) => current);
  const view = useShown((shown) => shown.view);
  const said = useShown((shown) => shown.said);
  const busy = useShown((shown) => shown.busy);
  const params = useLocalSearchParams<{ claim?: string | string[] }>();
  const router = useRouter();
  const claim = claimParam(params.claim);
  const dropClaim = useEffectEvent(() => removeClaim({ web: Platform.OS === "web", replacePage: () => router.replace({ pathname: "/settings/[category]", params: { category: "saves" } }), setParams: () => router.setParams({ claim: undefined }) }));

  useEffect(() => {
    void enqueue(() => run.enterPage(user, io, onlineStore.getState().view), { keepSaid: true });
  }, [user]);

  useEffect(() => {
    const taken = takeOnce(claim);
    if (taken === null) return;
    pressed();
    dropClaim();
    void enqueue(() => run.takeClaim(user, io, taken));
  }, [claim, user]);

  const act = (action: () => Promise<run.Outcome>) => {
    pressed();
    void enqueue(action);
  };

  if (state.kind === "joining") {
    return (
      <>
        <View testID="app-settings-online">
          <JoinRow state={state} now={view.now} said={said} busy={busy} onChoose={(side) => act(() => run.answerJoin(user, io, state.ticket, side))} onCancel={() => act(() => run.cancel(user, io))} />
        </View>
        {children}
      </>
    );
  }
  if (state.kind === "signed-in") {
    return (
      <SignedIn
        state={state}
        view={view}
        said={said}
        place={io.place}
        webApp={webAppBuild()}
        busy={busy}
        onUpload={(replace) => act(() => run.uploadSaves(user, io, replace))}
        onGet={(answered) => act(() => run.getSaves(user, io, answered))}
        onAuto={(on) => act(() => run.setAuto(user, io, on))}
        onAdd={(provider) => act(() => run.startAdd(user, io, provider))}
        onSignOut={() => act(() => run.leave(user, io))}
        onDelete={() => act(() => run.erase(user, io))}
        onCheck={() => act(() => run.checkAgain(user, io))}
      >
        {children}
      </SignedIn>
    );
  }
  return (
    <>
      <View testID="app-settings-online">
        <SignedOutRow state={state} said={said} busy={busy} onSignIn={(provider) => act(() => run.startSignIn(user, io, provider))} onCancel={() => act(() => run.cancel(user, io))} onCode={(text) => act(() => run.typedCode(user, io, text))} />
      </View>
      {children}
    </>
  );
}

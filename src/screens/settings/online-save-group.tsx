// The Online save group, under Back up and Restore on both Saves pages (docs/plans/accounts.md, section 5; docs/architecture.md, Accounts). The page opening reads the device's own record and
// makes no request signed out; signed in it asks the account server for the online save once, and again after each control. The browser comes back with a claim in the address
// (`/settings/saves?claim=` on the web, `middleearthplayer://settings/saves?claim=` on the phone): it is taken once and removed from the address, so a reload or Back never claims twice.
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useEffectEvent } from "react";
import { Platform, View } from "react-native";

import { deviceIo } from "../account/device-io";
import { useSession } from "../account/session";
import type { Say } from "../account/words";
import { useDatabases } from "../data/databases";
import { Label } from "../kit/chrome";
import { claimParam, removeClaim, takeOnce } from "./online-save-claim";
import { JoinRow } from "./online-save-join";
import * as run from "./online-save-run";
import { enqueue, onlineStore, pressed, useShown } from "./online-save-store";
import { SignedInRow } from "./online-save-signed-in";
import { SignedOutRow } from "./online-save-signed-out";

export function OnlineSave() {
  const { user } = useDatabases();
  const io = deviceIo();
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
  }, [user, io]);

  useEffect(() => {
    const taken = takeOnce(claim);
    if (taken === null) return;
    pressed();
    dropClaim();
    void enqueue(() => run.takeClaim(user, io, taken));
  }, [claim, user, io]);

  const act = (action: () => Promise<run.Outcome>) => {
    pressed();
    void enqueue(action);
  };

  if (state.kind === "joining") {
    return (
      <View testID="app-settings-online">
        <JoinRow state={state} now={view.now} busy={busy} onChoose={(side) => act(() => run.answerJoin(user, io, state.ticket, side))} onCancel={() => act(() => run.cancel(user, io))} />
        <Said said={said} />
      </View>
    );
  }
  return (
    <View testID="app-settings-online">
      {state.kind === "signed-in" ? (
        <SignedInRow
          state={state}
          view={view}
          busy={busy}
          onUpload={(replace) => act(() => run.uploadSaves(user, io, replace))}
          onGet={(answered) => act(() => run.getSaves(user, io, answered))}
          onAuto={(on) => act(() => run.setAuto(user, io, on))}
          onAdd={(provider) => act(() => run.startAdd(user, io, provider))}
          onSignOut={() => act(() => run.leave(user, io))}
          onDelete={() => act(() => run.erase(user, io))}
          onCheck={() => act(() => run.checkAgain(user, io))}
        />
      ) : (
        <SignedOutRow state={state} busy={busy} onSignIn={(provider) => act(() => run.startSignIn(user, io, provider))} onCancel={() => act(() => run.cancel(user, io))} onCode={(text) => act(() => run.typedCode(user, io, text))} />
      )}
      <Said said={said} />
    </View>
  );
}

function Said({ said }: { said: Say | null }) {
  if (!said) return null;
  return (
    <Label testID="app-settings-online-said" tone={said.failed ? "danger" : "muted"}>
      {said.text}
    </Label>
  );
}

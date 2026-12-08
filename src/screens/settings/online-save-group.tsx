// The Online save group, under Back up and Restore on both Saves pages (docs/plans/accounts.md, section 5; docs/architecture.md, Accounts). The page opening reads the device's own record and
// makes no request signed out; signed in it asks the account server for the online save once, and again after each control. The browser comes back with a claim in the address
// (`/settings/saves?claim=` on the web, `middleearthplayer://settings/saves?claim=` on the phone): it is taken once and removed from the address, so a reload or Back never claims twice.
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { View } from "react-native";

import type { Provider } from "../account/facts";
import { deviceIo } from "../account/device-io";
import { useSession } from "../account/session";
import { Label } from "../kit/chrome";
import { useDatabases } from "../data/databases";
import type { Say } from "../account/words";
import { EMPTY_VIEW, type OnlineView } from "./online-save-plan";
import { JoinRow } from "./online-save-join";
import { SignedInRow } from "./online-save-signed-in";
import { SignedOutRow } from "./online-save-signed-out";
import * as run from "./online-save-run";
import type { Answered } from "../account/sync-run";

export function OnlineSave() {
  const { user } = useDatabases();
  const io = deviceIo();
  const state = useSession((current) => current);
  const params = useLocalSearchParams<{ claim?: string | string[] }>();
  const router = useRouter();
  const claim = run.claimParam(params.claim);
  const [view, setView] = useState<OnlineView>(EMPTY_VIEW);
  const [said, setSaid] = useState<Say | null>(null);
  const [busy, setBusy] = useState(false);
  // `alive`: the group is shown (a hidden screen's effects are torn down and run again, so a late answer never reaches a screen that is not there). `opening`: the page's own read, which a claim waits for.
  const alive = useRef(false);
  const opening = useRef<Promise<void>>(Promise.resolve());
  const handled = useRef<string | null>(null);

  const apply = (outcome: run.Outcome) => {
    if (!alive.current) return;
    setView(outcome.view);
    setSaid(outcome.say);
    setBusy(false);
  };
  const applyFromEffect = useEffectEvent(apply);
  const dropClaim = useEffectEvent(() => router.setParams({ claim: undefined }));

  useEffect(() => {
    alive.current = true;
    opening.current = run.enterPage(user, io).then(applyFromEffect);
    return () => {
      alive.current = false;
    };
  }, [user, io]);

  useEffect(() => {
    if (claim === null || handled.current === claim) return;
    handled.current = claim;
    dropClaim();
    opening.current = opening.current.then(() => run.takeClaim(user, io, claim)).then(applyFromEffect);
  }, [claim, user, io]);

  const act = (action: () => Promise<run.Outcome>) => {
    setBusy(true);
    setSaid(null);
    void action().then(apply);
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
          onUpload={(replace?: Answered) => act(() => run.uploadSaves(user, io, replace))}
          onGet={(answered) => act(() => run.getSaves(user, io, answered))}
          onAuto={(on) => act(() => run.setAuto(user, io, on))}
          onAdd={(provider: Provider) => act(() => run.startAdd(user, io, provider))}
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

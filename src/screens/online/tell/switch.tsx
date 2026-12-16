// The switch Tell me on Discord when a public table opens (docs/design-system.md, Online play, Tell me on Discord): on the empty state of Public tables and in Settings, Online play, beside Let players remind me on Discord. The
// setting lives on the account server (`/profile/tell`); the switch reads it when it shows, shows a change at once and goes back when the server does not take it. An account with no Discord sign-in sees it dimmed with
// the reason. Nothing is asked while the player is signed out, and the switch draws nothing until the setting is read.
import { useEffect, useState } from "react";
import { View } from "react-native";

import { putTellOpen, readTellOpen, type RemindSetting } from "../../account/api";
import { Label, SettingSwitch } from "../../kit/chrome";
import { useOnlineAccount } from "../use-account";
import { TELL_SETTING, TELL_SETTING_DETAIL, TELL_SETTING_FAILED, TELL_SETTING_NO_DISCORD } from "./words";

export function TellOpenSwitch({ testID }: { testID: string }) {
  const { io, state } = useOnlineAccount();
  const signedIn = state.kind === "signed-in";
  const [setting, setSetting] = useState<RemindSetting | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!signedIn) return undefined;
    let current = true;
    void readTellOpen(io).then((answer) => {
      if (current && answer.ok) setSetting(answer.value);
    });
    return () => {
      current = false;
    };
  }, [io, signedIn]);
  if (!signedIn || setting === null) return null;
  async function change(on: boolean): Promise<void> {
    if (setting === null) return;
    const before = setting;
    setSetting({ ...before, on });
    setFailed(false);
    const done = await putTellOpen(io, on);
    if (done.ok) setSetting(done.value);
    else {
      setSetting(before);
      setFailed(true);
    }
  }
  return (
    <View>
      <SettingSwitch roomy testID={testID} label={TELL_SETTING} detail={setting.discord ? TELL_SETTING_DETAIL : TELL_SETTING_NO_DISCORD} value={setting.on} dim={!setting.discord} onChange={(on) => void change(on)} />
      {failed ? (
        <Label tone="danger" testID={`${testID}-failed`}>
          {TELL_SETTING_FAILED}
        </Label>
      ) : null}
    </View>
  );
}

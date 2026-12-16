// Join with a code as a sheet (docs/design-system.md, Online play, The front door): the field for a table code or an invite link and Join. A link or the long code opens the table at once; a short code asks the account server (`invite/join-code.ts`).
// The refusal reads under the field. It was the Online tables fold's control; the testIDs are the same.
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { PrimaryButton, TextButton } from "../../kit/chrome";
import { Text } from "../../../ui/text";
import { joinWith } from "../invite/join-code";
import { JOIN_BUTTON, JOIN_LABEL, JOIN_PLACEHOLDER, JOIN_TITLE } from "../invite/words";
import { PaperField, Sheet, useNight } from "../sheets";
import { useOnlineAccount } from "../use-account";
import { PICK_CLOSE } from "./words";

export function JoinSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const router = useRouter();
  const night = useNight();
  const { io, state } = useOnlineAccount();
  const signedIn = state.kind === "signed-in";
  const [text, setText] = useState("");
  const [said, setSaid] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  function close(): void {
    setText("");
    setSaid(null);
    onClose();
  }
  function join(): void {
    if (asking || text.trim() === "") return;
    setAsking(true);
    void joinWith(text, signedIn, io).then((outcome) => {
      setAsking(false);
      if (outcome.kind === "say") return setSaid(outcome.line);
      close();
      router.push({ pathname: "/online/[code]", params: { code: outcome.code } });
    });
  }
  return (
    <Sheet
      visible={visible}
      onClose={close}
      closeLabel={PICK_CLOSE}
      testID="online-join-sheet"
      title={JOIN_TITLE}
      footer={
        <View className="mt-3 items-center">
          <TextButton testID="online-join-close" label={PICK_CLOSE} tone={night ? "accent" : "ink"} onPress={close} />
        </View>
      }
    >
      <View className="gap-3">
        <PaperField
          testID="online-join-field"
          value={text}
          onChange={(next) => {
            setText(next);
            setSaid(null);
          }}
          onSubmit={join}
          label={JOIN_LABEL}
          placeholder={JOIN_PLACEHOLDER}
        />
        {said !== null ? (
          <Text testID="online-join-bad" className="text-label text-danger">
            {said}
          </Text>
        ) : null}
        <PrimaryButton testID="online-join" label={JOIN_BUTTON} surface={night ? "night" : "paper"} disabled={text.trim() === "" || asking} onPress={join} />
      </View>
    </Sheet>
  );
}

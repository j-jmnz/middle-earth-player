// The sheet of a question asked while a gamepad is in use (src/ui/web/page-ask-store.ts): the title, its line and an equal button for each answer, on paper over the table. Escape and the scrim cancel.
import { useEffect } from "react";
import { Modal, Pressable, useWindowDimensions, View } from "react-native";
import { useStore } from "zustand";

import { SecondaryButton } from "../../../ui/buttons.tsx";
import { Text } from "../../../ui/text.tsx";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { answerPageAsk, hostPageAsk, pageAsk } from "../../../ui/web/page-ask-store.ts";
import { useWords } from "../../../ui/words/index.ts";
import { SheetFrame } from "../../choice/sheet-paper.tsx";

const cancel = () => answerPageAsk();

export function PageAskSheet() {
  const w = useWords();
  const t = useTableTokens();
  const s = useUiScale();
  const { height } = useWindowDimensions();
  const ask = useStore(pageAsk, (state) => state.ask);
  useEffect(hostPageAsk, []);
  if (ask === null) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={cancel}>
      <View className="flex-1 items-center justify-center" style={{ padding: 16 * s }}>
        <Pressable testID="page-ask-scrim" focusable={false} accessibilityRole="button" accessibilityLabel={w.a11yCloseQuestion} onPress={cancel} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: t.night, opacity: 0.72 }} />
        <View style={{ width: "100%", maxWidth: 440 * s }}>
          <SheetFrame testID="page-ask" corners="all" animated={false} paddingTop={20} maxHeight={height - 32 * s}>
            <Text accessibilityRole="header" className="font-display text-title text-ink">
              {ask.title}
            </Text>
            {ask.message ? (
              <Text className="text-body" style={{ color: t.ink, marginTop: 8 * s }}>
                {ask.message}
              </Text>
            ) : null}
            <View style={{ gap: 10 * s, marginTop: 16 * s }}>
              {ask.buttons.map((button) => (
                <SecondaryButton key={button.text} label={button.text ?? ""} testID={`page-ask-${button.style ?? "default"}`} paper destructive={button.style === "destructive"} onPress={() => answerPageAsk(button)} />
              ))}
            </View>
          </SheetFrame>
        </View>
      </View>
    </Modal>
  );
}

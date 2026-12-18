// The scenario picker behind Open a table (docs/design-system.md, Online play, The front door): the scenarios the Scenarios tab lists, under their boxes in the tab's order, with the tab's own search
// (`searchHub`). A tap closes the sheet and opens that scenario's briefing with Online chosen (`table=private`; a public table is the briefing's own Table choice). The tab's rows open the briefing as before.
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";

import { scenarioName } from "../../data/campaign-data";
import { searchHub } from "../../campaign/hub-items";
import { PaperSheet, TextButton } from "../../kit/chrome";
import { SheetModal } from "../../kit/sheet-modal";
import { Text } from "../../../ui/text";
import { PaperField, useNight } from "../sheets";
import { pickHint, pickNumber, pickSpoken } from "./words";
import { useWords } from "../../../ui/words";

/** A box of the tab with the scenarios the app can deal, as the tab computes them. */
export type PickBox = { box: { id: string; name: string; find?: string }; playable: readonly { id: string; number: number }[] };

// The sheet's share of the window's height: the list scrolls and Close stays in view.
const SHEET_SHARE = 0.86;

export function ScenarioSheet({ visible, boxes, onClose }: { visible: boolean; boxes: readonly PickBox[]; onClose: () => void }) {
  const w = useWords();
  const router = useRouter();
  const night = useNight();
  const { height } = useWindowDimensions();
  const [query, setQuery] = useState("");
  if (!visible) return null;
  const found = searchHub(boxes, [], query, scenarioName);
  const close = (): void => {
    setQuery("");
    onClose();
  };
  const pick = (scenarioId: string): void => {
    close();
    router.push({ pathname: "/standalone/briefing/[scenarioId]", params: { scenarioId, table: "private" } });
  };
  return (
    <SheetModal visible onRequestClose={close} scrimLabel={w.onFrPickClose}>
      <View testID="online-pick-sheet" collapsable={false}>
        <PaperSheet
          title={w.onFrPickTitle}
          night={night}
          maxHeight={height * SHEET_SHARE}
          footer={
            <View className="mt-3 items-center">
              <TextButton testID="online-pick-close" label={w.onFrPickClose} tone={night ? "accent" : "ink"} onPress={close} />
            </View>
          }
        >
          <Text className={`text-body ${night ? "text-bone" : "text-ink"}`}>{w.onFrPickBody}</Text>
          <View className="mt-3">
            <PaperField testID="online-pick-search" value={query} onChange={setQuery} onSubmit={() => undefined} label={w.onFrPickSearch} placeholder={w.onFrPickSearch} />
          </View>
          {found.boxes.length === 0 ? (
            <Text testID="online-pick-empty" className={`mt-4 text-body ${night ? "text-muted" : "text-inkMuted"}`}>
              {w.onFrPickNone}
            </Text>
          ) : null}
          {found.boxes.map(({ box, playable }) => (
            <View key={box.id} testID={`online-pick-box-${box.id}`} className="mt-4">
              <Text accessibilityRole="header" className={`mb-1 text-label uppercase ${night ? "text-muted" : "text-inkMuted"}`}>
                {box.name}
              </Text>
              {playable.map(({ id, number }) => (
                <Pressable
                  key={id}
                  testID={`online-pick-${id}`}
                  accessibilityRole="button"
                  accessibilityLabel={pickSpoken(scenarioName(id), number, w)}
                  accessibilityHint={pickHint(scenarioName(id), w)}
                  onPress={() => pick(id)}
                  className={`min-h-touch justify-center border-b py-2 ${night ? "border-hairline" : "border-inkLine"}`}
                >
                  <Text className={`font-display text-body ${night ? "text-bone" : "text-ink"}`}>{scenarioName(id)}</Text>
                  <Text className={`text-label ${night ? "text-muted" : "text-inkMuted"}`}>{pickNumber(number, w)}</Text>
                </Pressable>
              ))}
            </View>
          ))}
        </PaperSheet>
      </View>
    </SheetModal>
  );
}

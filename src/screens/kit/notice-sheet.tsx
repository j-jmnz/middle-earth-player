// The notice sheet (docs/design-system.md, Components, NoticeSheet): a sheet that rises from the bottom over a dimmed screen on a phone and floats
// centred on a wide one, on the ask sheets' frame (SheetModal, PaperSheet), in the theme in force (user instruction, 2026-12-14). It tells one or
// more parts, each a title over its sentences, and may end with a pair of answers drawn at the same weight: two secondary buttons, never a
// primary, so neither answer is the one the sheet pushes. The scrim and Back give `onClose`. The caller decides when it opens and what the
// answers do; the sheet stores nothing.
import { useWindowDimensions, View } from "react-native";

import { SecondaryButton } from "../../ui/buttons";
import { Text } from "../../ui/text";
import { useSizeClass } from "../../ui/use-size-class";
import { PaperSheet } from "./chrome-frame";
import { splitNotice, type NoticeAnswer, type NoticePart } from "./notice-parts";
import { SheetModal } from "./sheet-modal";

/** At or past this text scale the two answers stack, so a long word never squeezes the other. */
const STACK_FROM = 1.3;

function Sentences({ part }: { part: NoticePart }) {
  return (
    <View className="gap-2">
      {part.sentences.map((sentence) => (
        <Text key={sentence} className="text-body text-ink">
          {sentence}
        </Text>
      ))}
    </View>
  );
}

export function NoticeSheet({
  open,
  onClose,
  closeLabel,
  testID,
  parts,
  answers,
}: {
  open: boolean;
  /** The scrim, Back and a reader's escape gesture give it. */
  onClose: () => void;
  /** What a screen reader hears on the scrim. */
  closeLabel: string;
  testID: string;
  parts: readonly NoticePart[];
  /** Two answers at the same weight, in reading order. */
  answers?: readonly [NoticeAnswer, NoticeAnswer];
}) {
  const stacked = useWindowDimensions().fontScale >= STACK_FROM;
  // The two answers share the width in compact; outside it they stand centred, each as wide as its words.
  const share = useSizeClass().size === "compact";
  if (!open) return null;
  const { first, rest } = splitNotice(parts);
  const footer =
    answers == null ? undefined : (
      <View testID={`${testID}-answers`} className={stacked ? "mt-5 gap-3" : share ? "mt-5 flex-row gap-3" : "mt-5 flex-row flex-wrap justify-center gap-3"}>
        {answers.map((answer) => (
          <View key={answer.testID} className={stacked || !share ? undefined : "flex-1"}>
            <SecondaryButton
              paper
              testID={answer.testID}
              label={answer.label}
              onPress={answer.onPress}
              {...(answer.accessibilityLabel != null ? { accessibilityLabel: answer.accessibilityLabel } : {})}
              {...(answer.accessibilityHint != null ? { accessibilityHint: answer.accessibilityHint } : {})}
            />
          </View>
        ))}
      </View>
    );
  return (
    <SheetModal visible onRequestClose={onClose} scrimLabel={closeLabel}>
      <View testID={testID} collapsable={false}>
        <PaperSheet title={first.title} {...(footer != null ? { footer } : {})}>
          <View testID={first.testID}>
            <Sentences part={first} />
          </View>
          {rest.map((part) => (
            <View key={part.title} testID={part.testID} className="mt-5">
              <Text accessibilityRole="header" className="mb-2 font-display text-heading text-ink">
                {part.title}
              </Text>
              <Sentences part={part} />
            </View>
          ))}
        </PaperSheet>
      </View>
    </SheetModal>
  );
}

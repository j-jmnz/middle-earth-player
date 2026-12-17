// The model of the notice sheet (notice-sheet.tsx), apart from the view so a test can read it.
export type NoticePart = {
  title: string;
  /** The body, one paragraph each. */
  sentences: readonly string[];
  testID?: string;
};

export type NoticeAnswer = {
  label: string;
  onPress: () => void;
  testID: string;
  /** What a screen reader hears when it differs from the label. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

/** The first part's title is the sheet's header (the reader's focus lands on it); the other parts head their own sentences. */
export function splitNotice(parts: readonly NoticePart[]): { first: NoticePart; rest: readonly NoticePart[] } {
  const [first, ...rest] = parts;
  if (first == null) throw new Error("A notice has at least one part");
  return { first, rest };
}

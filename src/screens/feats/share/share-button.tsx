// The Share button of an earned feat's sheet and of each done printed achievement (docs/design-system-feats.md, The share sheet): a text button, since the sheet's one primary stays Done. A feat that is not
// earned and a line that is not done never render it, so the only way to a share is a record the player holds.
import { TextButton } from "../../kit/chrome";
import { useWords } from "../../../ui/words";

export function ShareButton({ testID, label, night = false, onPress }: { testID: string; label: string; night?: boolean; onPress: () => void }) {
  const w = useWords();
  return <TextButton testID={testID} label={w.ftShare} accessibilityLabel={label} tone={night ? "accent" : "ink"} onPress={onPress} />;
}

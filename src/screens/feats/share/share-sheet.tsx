// The share sheet on its own, for a printed achievement, a game and a family (docs/design-system-feats.md, The share sheet): a `SheetModal` around the share panel. A feat's sheet shows the same panel in its own modal instead
// (sheet.tsx), since two modals never stand one over the other on the phone.
import { useWindowDimensions } from "react-native";

import type { ShareInput } from "./share-fields";
import { useWords } from "../../../ui/words";
import { SheetModal } from "../../kit/sheet-modal";
import { SharePanel } from "./share-panel";

const SHEET_SHARE = 0.9;

export function ShareSheet({ fields, onClose }: { fields: ShareInput; onClose: () => void }) {
  const { height } = useWindowDimensions();
  const w = useWords();
  return (
    <SheetModal visible onRequestClose={onClose} scrimLabel={w.a11yCloseShare}>
      <SharePanel fields={fields} onDone={onClose} maxHeight={height * SHEET_SHARE} />
    </SheetModal>
  );
}

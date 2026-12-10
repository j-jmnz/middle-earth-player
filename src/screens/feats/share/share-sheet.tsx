// The share sheet on its own, for a printed achievement (docs/design-system-feats.md, The share sheet): a `SheetModal` around the share panel. A feat's sheet shows the same panel in its own modal instead
// (sheet.tsx), since two modals never stand one over the other on the phone.
import { useWindowDimensions } from "react-native";

import type { ShareFields } from "../../../campaign/feats/share/fields.ts";
import { SheetModal } from "../../kit/sheet-modal";
import { SharePanel } from "./share-panel";

const SHEET_SHARE = 0.9;

export function ShareSheet({ fields, onClose }: { fields: ShareFields; onClose: () => void }) {
  const { height } = useWindowDimensions();
  return (
    <SheetModal visible onRequestClose={onClose} scrimLabel="Close the share sheet">
      <SharePanel fields={fields} onDone={onClose} maxHeight={height * SHEET_SHARE} />
    </SheetModal>
  );
}

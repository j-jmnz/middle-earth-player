// A feat's sheet on a screen of the Feats route (docs/design-system-feats.md, A feat's sheet): See this game in History closes the sheet and opens History scrolled to the game.
import { useRouter } from "expo-router";

import { FeatSheet } from "./sheet";
import type { SheetModel } from "./sheet-model";

export function FeatSheetHost({ model, onClose }: { model: SheetModel; onClose: () => void }) {
  const router = useRouter();
  return (
    <FeatSheet
      model={model}
      onClose={onClose}
      onHistory={(history) => {
        onClose();
        router.push({ pathname: "/history", params: { kind: history.kind, game: history.refId } });
      }}
    />
  );
}

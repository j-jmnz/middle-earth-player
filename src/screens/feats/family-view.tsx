// A family's page, the second level of the Feats screen (docs/design-system-feats.md, A family's page): a pushed route with Back and the family's name as the title over the family's body (family-body.tsx).
// Back returns to the first level, which is kept as it was. An expanded window shows a family in the first level's right pane instead (wide.tsx); an address opened there still lands here.
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";

import type { Tier } from "../../campaign/feats/catalogue";
import type { FamilyFields } from "../../campaign/feats/share/card-fields";
import { NavBar, Screen } from "../kit/chrome";
import { goBack } from "../nav/go-back";
import { FamilyBody } from "./family-body";
import { ShareSheet } from "./share/share-sheet";
import { FeatSheetHost } from "./sheet-host";
import { useFeats } from "./use-feats";
import { tierWord } from "./words";
import { useWords } from "../../ui/words";

export function FamilyView({ tier }: { tier: Tier }) {
  const router = useRouter();
  const w = useWords();
  const feats = useFeats();
  // The family card a Share button opened; it ends when the page is left, as the feat's sheet does.
  const [shared, setShared] = useState<FamilyFields | null>(null);
  useFocusEffect(useCallback(() => () => setShared(null), []));
  return (
    <Screen testID={`feats-family-${tier}`} scene="calm" scrim>
      <NavBar onBack={() => goBack(router, "/feats")} backTestID="feats-family-back" backLabel={w.ftTitle} title={tierWord(tier, w)} />
      <FamilyBody tier={tier} feats={feats} onShare={setShared} />
      {feats.sheet ? <FeatSheetHost model={feats.sheet} onClose={feats.closeSheet} /> : null}
      {shared ? <ShareSheet fields={shared} onClose={() => setShared(null)} /> : null}
    </Screen>
  );
}

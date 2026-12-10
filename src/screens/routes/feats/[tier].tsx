// One family of the Feats screen (src/screens/feats/family-view.tsx): its feats, with Show.
import { Redirect, useLocalSearchParams } from "expo-router";

import { isTier } from "../../feats/cabinet";
import { FamilyView } from "../../feats/family-view";
import { routeCode } from "../../nav/route-code";

export default function FeatsFamily() {
  const params = useLocalSearchParams<{ tier: string }>();
  const tier = routeCode(params.tier);
  // An address that names no family opens the Feats screen.
  if (!isTier(tier)) return <Redirect href="/feats" />;
  return <FamilyView tier={tier} />;
}

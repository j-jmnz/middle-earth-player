// The later release Check now or the daily check found, or null (docs/architecture.md, Update check): Settings' Updates page and the category list's line read it.
import { useStore } from "zustand";

import { offerOf, updateStore } from "../../ui/update/offer";
import { APP_VERSION, useUpdateOffer } from "./offer";

export function useShownOffer(): string | null {
  // The offer stays here after the ribbon is closed (src/ui/update/offer.ts). Check now's answer shows its offer even with the switch off: the player asked.
  const asked = useStore(updateStore, (state) => (state.manual === "answered" ? offerOf(state.stored, APP_VERSION, true) : null));
  return useUpdateOffer() ?? asked;
}

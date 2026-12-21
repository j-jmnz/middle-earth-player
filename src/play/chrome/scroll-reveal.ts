// A control that opens something below itself asks the scroll that holds it to bring that into view (docs/design-system.md, Settings). The page that owns a scroll provides the function; without a provider, nothing scrolls.
import { createContext, type ComponentRef } from "react";
import type { View } from "react-native";

export type RevealNode = ComponentRef<typeof View>;

export const ScrollRevealContext = createContext<(node: RevealNode | null) => void>(() => undefined);

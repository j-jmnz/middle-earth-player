// The fit factor the table is drawn at, for a piece that caps its own size at the Text size (src/screens/table/top-bar.canvaskit.tsx: the seat dials stop at Large) and
// must then grow with the table. The fit frame provides it (src/screens/table/web/fit-frame.tsx); 1 without a frame.
import { createContext, useContext } from "react";

export const FitFactorContext = createContext<number>(1);

export function useFitFactor(): number {
  return useContext(FitFactorContext);
}

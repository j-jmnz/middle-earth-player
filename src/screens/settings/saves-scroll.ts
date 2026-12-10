// What the Saves page's Account panel, the last on the page, asks of the page's scroll: the end in view, so the delete question that opens under its rows is fully above the dock (page.tsx gives it).
import { createContext } from "react";

export const ScrollToEnd = createContext<() => void>(() => {});

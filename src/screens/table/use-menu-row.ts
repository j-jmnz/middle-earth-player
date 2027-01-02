// What a row of the table's menu does (src/play/chrome/table-menu-items.ts): the menu closes, then the row acts. Used by the table view; an online table words its Resign differently, because the other player must agree.
import { useRouter } from "expo-router";
import { useCallback } from "react";
import { Alert } from "react-native";

import type { Reading } from "../../play/chrome/reading";
import type { TableStore } from "../../play/store/store";
import { useWords, type Words } from "../../ui/words";
import { goBack } from "../nav/go-back";
import type { TableNav } from "./table-nav";
import type { TableMenuRow } from "./update-menu";

/** The words of the Resign question: the local table's, or an online table's (the other player's OK is asked). */
export type ResignWords = { title: string; body: string; keep: string; confirm: string };

export const localResign = (w: Words): ResignWords => ({ title: w.tblResignTitle, body: w.tblResignBody, keep: w.onResignKeep, confirm: w.menuResign });

/** The words of the Restart question (a local table and a campaign Defeat screen). */
export const localRestart = (w: Words) => ({ title: w.tblRestartTitle, body: w.tblRestartBody, keep: w.onResignKeep, confirm: w.menuRestart });

type Setters = { closeMenu: () => void; setReading: (reading: Reading) => void; clearPreview: () => void; showSetup: () => void; sortHand: () => void };

/** `ask` opens the app's own question for Resign (an online table's); without it the platform's alert asks. `hands` asks to change the table's Open hands option or opens the Spectators sheet (an online table's). */
export function useMenuRow(store: TableStore, nav: TableNav, set: Setters, resign: ResignWords, ask?: () => void, hands?: (row: "hands" | "spectators") => void) {
  const router = useRouter();
  const w = useWords();
  const { closeMenu, setReading, clearPreview, showSetup, sortHand } = set;
  return useCallback(
    (id: TableMenuRow) => {
      closeMenu();
      switch (id) {
        case "leave":
          if (nav.leave) nav.leave();
          else goBack(router, nav.back);
          return;
        case "log":
        case "setAside":
        case "settings":
          // The reading panel of the row's own name (src/play/chrome/reading.ts).
          setReading({ kind: id });
          return;
        case "rules":
          router.push("/glossary");
          return;
        case "booklet":
          if (nav.booklet) router.push({ pathname: "/booklet/[id]", params: nav.booklet });
          return;
        case "setup":
          clearPreview();
          showSetup();
          return;
        case "sortHand":
          sortHand();
          return;
        case "hands":
        case "spectators":
          hands?.(id);
          return;
        case "restart": {
          // Asked first: the game is lost, and Undo does not cross the new deal.
          const words = localRestart(w);
          Alert.alert(words.title, words.body, [
            { text: words.keep, style: "cancel" },
            { text: words.confirm, style: "destructive", onPress: () => nav.restart?.() },
          ]);
          return;
        }
        case "resign":
          // Asked first: a resigned scenario is lost and its outcome opens.
          if (ask) {
            ask();
            return;
          }
          Alert.alert(resign.title, resign.body, [
            { text: resign.keep, style: "cancel" },
            { text: resign.confirm, style: "destructive", onPress: () => store.getState().dispatch({ type: "Resign" }) },
          ]);
          return;
        default: {
          const unreachable: never = id;
          throw new Error(`Unknown menu row ${String(unreachable)}`);
        }
      }
    },
    [router, nav, store, closeMenu, setReading, clearPreview, showSetup, sortHand, resign, ask, hands, w],
  );
}

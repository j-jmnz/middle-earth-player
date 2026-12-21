// The web build's table (the phone's file is table-canvas.native.tsx, which draws with Skia). Skia on the web needs CanvasKit loaded first
// (ui/skia/skia-web.ts), so this entry point is a gate. It also starts the load on mount, if nothing has: until CanvasKit is ready (and if it
// never loads) the table is the reader table, the same list a screen reader or Show the table as a list gets on the phone, and then it imports the Skia
// file by its explicit path. No Skia module is evaluated during the static render or before CanvasKit.
import { lazy, memo, Suspense, useEffect } from "react";
import { useStore } from "zustand";

import { startCanvasKit, useCanvasKit } from "../../ui/skia/skia-web.ts";
import { ReaderTable } from "./reader-table.tsx";
import { RowFeetProbe } from "./row-feet-probe.tsx";
import type { TableCanvasProps } from "./table-canvas-types.ts";
import { relayKeys } from "./table-keys.ts";
import { AltLookLayer } from "./web/alt-look-layer.tsx";
import { altLookStore } from "./web/alt-look-store.ts";
import { PadCursorLayer } from "./web/pad-cursor-layer.tsx";
import { followPad, padTable, setPadGlow } from "./web/pad-table.ts";
import { NO_HIGHLIGHT } from "../store/peek.ts";
import { revealWaitStore } from "../motion/reveal-wait-store.ts";
import { useSpotlightHold } from "../spotlight/use-spotlight.ts";
import { PageAskSheet } from "../chrome/web/page-ask.tsx";
import { ShortcutSheet } from "../chrome/web/shortcut-sheet.tsx";
import { StopsAsk } from "../chrome/web/stops-ask.tsx";
import { shortcutSheet } from "../../ui/web/shortcut-sheet-store.ts";
import { registerTable } from "../../ui/web/gamepad/table-port.ts";
import { onStopsLayerOpen, stopsAsk } from "../../ui/web/stops-store.ts";

const Drawn = lazy(() => import("./table-canvas.native.tsx").then((module) => ({ default: module.TableCanvas })));

// The list while the canvas is not there: the rows' feet are told as the canvas tells them, and the reader table lists the cards. The screen
// passes the seed whenever this gate is not ready (choice/use-table-choice.ts).
function ListTable(props: TableCanvasProps) {
  return (
    <>
      <RowFeetProbe {...props} />
      {props.readerSeed ? <ReaderTable {...props} readerSeed={props.readerSeed} /> : null}
    </>
  );
}

// The keys the table maps, wherever the focus is (table-keys.ts), and a gamepad's buttons (web/pad-table.ts), while the table is on screen, the shortcut list the ? key opens (shortcut-sheet.tsx) and the first game's question about
// Pauses (stops-ask.tsx). The Pauses panel the S key opens is the table screen's (chrome/pauses-panel.tsx).
function TableKeys({ store, highlight }: Pick<TableCanvasProps, "store" | "highlight">) {
  // The cards the open moment asks about, which the pad's cursor goes to first.
  const peeking = useStore(store, (state) => state.viewedSeat != null || state.watching);
  const { tappable } = peeking ? NO_HIGHLIGHT : highlight;
  useEffect(() => setPadGlow(tappable), [tappable]);
  // The canvas is shut while a spotlight plays or a revealed card waits, and says nothing when it opens: the cursor looks again on the frame after.
  const spotlit = useSpotlightHold(store);
  const waits = useStore(revealWaitStore, (state) => state.next != null);
  useEffect(() => {
    if (spotlit || waits) return;
    const frame = requestAnimationFrame(followPad);
    return () => cancelAnimationFrame(frame);
  }, [spotlit, waits]);
  useEffect(() => {
    const unbind = relayKeys();
    const unregister = registerTable(padTable);
    // A Pauses layer opening over the table puts the Alt look back: an open cover shows no look.
    const unwatch = onStopsLayerOpen(() => altLookStore.getState().set(null));
    return () => {
      unbind();
      unregister();
      unwatch();
      // A list left open does not open again over the next table.
      shortcutSheet.getState().set(false);
      stopsAsk.getState().set(false);
    };
  }, []);
  return (
    <>
      <ShortcutSheet />
      <PageAskSheet />
      <StopsAsk store={store} />
    </>
  );
}

function TableOrList(props: TableCanvasProps) {
  const status = useCanvasKit();
  // The splash starts the load after its first frame, but it may be gone before that frame comes; a table that mounts with the load idle starts it itself.
  useEffect(() => {
    startCanvasKit();
  }, []);
  return (
    <>
      <TableKeys store={props.store} highlight={props.highlight} />
      <AltLookLayer picture={props.picture} nameOf={props.nameOf} revision={props.pictureRevision} />
      <PadCursorLayer />
      {status !== "ready" ? (
        <ListTable {...props} />
      ) : (
        <Suspense fallback={<ListTable {...props} />}>
          <Drawn {...props} />
        </Suspense>
      )}
    </>
  );
}

export const TableCanvas = memo(TableOrList);

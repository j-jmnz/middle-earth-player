// The web build's table (the phone's file is table-canvas.native.tsx, which draws with Skia). Skia on the web needs CanvasKit loaded first
// (ui/skia/skia-web.ts), so this entry point is a gate. It also starts the load on mount, if nothing has: until CanvasKit is ready (and if it
// never loads) the table is the reader table, the same list a screen reader or Show the table as a list gets on the phone, and then it imports the Skia
// file by its explicit path. No Skia module is evaluated during the static render or before CanvasKit.
import { lazy, memo, Suspense, useEffect } from "react";

import { startCanvasKit, useCanvasKit } from "../../ui/skia/skia-web.ts";
import { ReaderTable } from "./reader-table.tsx";
import { RowFeetProbe } from "./row-feet-probe.tsx";
import type { TableCanvasProps } from "./table-canvas-types.ts";
import { relayKeys } from "./table-keys.ts";
import { AltLookLayer } from "./web/alt-look-layer.tsx";
import { altLookStore } from "./web/alt-look-store.ts";
import { ShortcutSheet } from "../chrome/web/shortcut-sheet.tsx";
import { StopsAsk } from "../chrome/web/stops-ask.tsx";
import { StopsPanel } from "../chrome/web/stops-panel.tsx";
import { shortcutSheet } from "../../ui/web/shortcut-sheet-store.ts";
import { onStopsLayerOpen, stopsAsk, stopsPanel } from "../../ui/web/stops-store.ts";
import type { TableStore } from "../store/store.ts";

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

// The keys the table maps, wherever the focus is (table-keys.ts), while the table is on screen, the shortcut list the ? key opens (shortcut-sheet.tsx), the Stops panel the S key
// opens (stops-panel.tsx) and the first game's question about Stops (stops-ask.tsx).
function TableKeys({ store }: { store: TableStore }) {
  useEffect(() => {
    const unbind = relayKeys();
    // A Stops layer opening over the table puts the Alt look back: an open cover shows no look.
    const unwatch = onStopsLayerOpen(() => altLookStore.getState().set(null));
    return () => {
      unbind();
      unwatch();
      // A list left open does not open again over the next table.
      shortcutSheet.getState().set(false);
      stopsPanel.getState().set(false);
      stopsAsk.getState().set(false);
    };
  }, []);
  return (
    <>
      <ShortcutSheet />
      <StopsPanel store={store} />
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
      <TableKeys store={props.store} />
      <AltLookLayer picture={props.picture} nameOf={props.nameOf} revision={props.pictureRevision} />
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

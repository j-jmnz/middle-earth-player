// What a right click on a choice row does on the web and the desktop (docs/design-system-table.md, Pointer and keys; choice/web/sheet-paper.canvaskit.tsx):
// a row whose long press reads a card opens that card and keeps the browser's menu shut; a row with no card has no handler, so the browser's menu opens.

/** The row's `onContextMenu`, or undefined for a row whose long press reads no card. */
export function rowContextMenu(read: (() => void) | null | undefined): ((event: { preventDefault: () => void }) => void) | undefined {
  if (!read) return undefined;
  return (event) => {
    event.preventDefault();
    read();
  };
}

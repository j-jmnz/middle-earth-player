// What the touch rules of the page's stylesheet cannot hold still on Safari (page-styles.ts, TOUCH_CSS): older Safari pinches the page by a `gesturestart` event whatever `touch-action` says, so a pinch that starts
// on the table is cancelled there. A pinch on any other screen is left alone (the card's picture zooms by it). The web app and the desktop builds, started with the page's stylesheet.
/** The table's root: the one place the stylesheet (page-styles.ts) and the pinch guard both name it. */
export const TABLE = '[data-testid="table"]';

/** Whether a gesture that starts on `target` is the table's. */
export function onTable(target: EventTarget | null): boolean {
  return typeof (target as Element | null)?.closest === "function" && (target as Element).closest(TABLE) !== null;
}

type Doc = Pick<Document, "addEventListener">;

/** Cancels a pinch that starts on the table. Once for the life of the page. */
export function startTouchGuards(doc: Doc): void {
  doc.addEventListener(
    "gesturestart",
    (event) => {
      if (onTable(event.target)) event.preventDefault();
    },
    { passive: false },
  );
}

// Whether an element is on screen on the web. The web stack keeps a route under a pushed one mounted, laid out and hidden (`visibility: hidden`: page-styles.ts, A screen
// under a pushed one), so a query by testID still finds the table and its layers behind Settings, Rules or a card's details; a caller that acts on what it found checks
// this first. `visibilityProperty` makes the browser count a hidden element as not shown, as it counts one that is not displayed. A browser without `checkVisibility`
// (none the desktop app ships) counts every element as shown.
export function shown(element: { checkVisibility?: (options?: { visibilityProperty?: boolean }) => boolean }): boolean {
  return typeof element.checkVisibility !== "function" || element.checkVisibility({ visibilityProperty: true });
}

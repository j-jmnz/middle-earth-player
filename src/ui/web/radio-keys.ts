// A radio group's keys on the web and the desktop (src/play/chrome/web/preset-radios.tsx; docs/design-system-table.md, Stops and Always use): the group is one Tab stop,
// and the arrows move the choice and select it: Down and Right to the next one, Up and Left to the one before, Home and End to the first and the last, wrapping at neither end.
// Pure, so a test reads it.

/** The index a key moves a group of `count` to from `at` (-1 when none is chosen), or null for a key the group leaves to the page. */
export function radioKey(key: string, at: number, count: number): number | null {
  if (count <= 0) return null;
  switch (key) {
    case "ArrowDown":
    case "ArrowRight":
      return Math.min(at + 1, count - 1);
    case "ArrowUp":
    case "ArrowLeft":
      return Math.max(at - 1, 0);
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

// When a progression screen has two columns (docs/design-system.md, Progression): a window wider than it is tall and wide enough for two columns of reading (a phone in landscape, a tablet in landscape).
const TWO_COLUMNS_MIN = 640;

export function twoColumns(window: { width: number; height: number; s: number }): boolean {
  return window.width > window.height && window.width >= TWO_COLUMNS_MIN * window.s;
}

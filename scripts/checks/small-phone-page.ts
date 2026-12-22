// What `pnpm test small` (small-phone.ts) reads in the page. Playwright sends the function's source to the browser, so everything it uses is inside it.

/** The faults of the page as it stands: a text under `floor` points, a word broken inside itself, `primary` cut or covered, a sideways scroll. */
export function readPage({ floor, primary }: { floor: number; primary: string | null }): string[] {
  const faults: string[] = [];
  const shown = (element: Element): boolean => {
    const box = element.getBoundingClientRect();
    return element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < innerHeight;
  };
  if (document.documentElement.scrollWidth > innerWidth) faults.push(`the page is ${document.documentElement.scrollWidth} wide`);
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const holder = node.parentElement;
    const text = node.textContent ?? "";
    if (!holder || !text.trim() || !shown(holder)) continue;
    const size = Number.parseFloat(getComputedStyle(holder).fontSize);
    if (size < floor) faults.push(`"${text.trim().slice(0, 40)}" is ${size.toFixed(1)} points`);
    // A word on two lines gives a box on each. One that breaks after a hyphen or a slash is whole on each side of it.
    for (const match of text.matchAll(/[\p{L}\p{N}']+/gu)) {
      const range = document.createRange();
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      if (new Set([...range.getClientRects()].filter((box) => box.width > 0).map((box) => Math.round(box.top))).size > 1) faults.push(`"${match[0]}" breaks inside the word`);
    }
  }
  if (primary != null) {
    const button = [...document.querySelectorAll(`[data-testid="${primary}"]`)].find(shown);
    if (!button) return [...faults, `${primary} is not in the first window`];
    const box = button.getBoundingClientRect();
    const middle = box.left + box.width / 2;
    // Just inside its top and its foot, where the dock or a bar would lie over it.
    for (const [edge, y] of [["top", box.top + 3], ["foot", box.bottom - 3]] as const) {
      const hit = y >= 0 && y < innerHeight ? document.elementFromPoint(middle, y) : null;
      if (!hit || !button.contains(hit)) faults.push(`the ${edge} of ${primary} is covered or off the window`);
    }
  }
  return faults;
}

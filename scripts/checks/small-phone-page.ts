// What `pnpm test small` (small-phone.ts) reads in the page. Playwright sends the function's source to the browser, so everything it uses is inside it.

/**
 * The faults of the page: a text under `floor` points, a word broken inside itself, a text past the window's side, `primary` cut or
 * covered in the first window, and a list whose first item (`first`, a selector) starts under the top 40% of the window. The texts are read down the whole page, as far as its lists have drawn.
 */
export function readPage({ floor, primary, first }: { floor: number; primary: string | null; first: string | null }): string[] {
  const faults: string[] = [];
  const shown = (element: Element): boolean => {
    const box = element.getBoundingClientRect();
    return element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && box.width > 0 && box.height > 0;
  };
  const inWindow = (element: Element): boolean => shown(element) && element.getBoundingClientRect().bottom > 0 && element.getBoundingClientRect().top < innerHeight;
  // A row meant to scroll sideways (the filter chips) holds texts past the side. The screens clip what is too wide, so the page itself never grows.
  const inRow = (element: Element | null): boolean => element != null && ((/auto|scroll/.test(getComputedStyle(element).overflowX) && element.scrollWidth > element.clientWidth + 1) || inRow(element.parentElement));
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const holder = node.parentElement;
    const text = node.textContent ?? "";
    if (!holder || !text.trim() || !shown(holder)) continue;
    const size = Number.parseFloat(getComputedStyle(holder).fontSize);
    if (size < floor) faults.push(`"${text.trim().slice(0, 40)}" is ${size.toFixed(1)} points`);
    const side = holder.getBoundingClientRect();
    if ((side.right > innerWidth + 1 || side.left < -1) && !inRow(holder)) faults.push(`"${text.trim().slice(0, 40)}" runs past the window's side`);
    // A word on two lines gives a box on each. One that breaks after a hyphen or a slash is whole on each side of it.
    for (const match of text.matchAll(/[\p{L}\p{N}']+/gu)) {
      const range = document.createRange();
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      if (new Set([...range.getClientRects()].filter((box) => box.width > 0).map((box) => Math.round(box.top))).size > 1) faults.push(`"${match[0]}" breaks inside the word`);
    }
  }
  if (first != null) {
    const item = [...document.querySelectorAll(first)].find(inWindow);
    const top = item?.getBoundingClientRect().top;
    if (top == null) faults.push(`no ${first} in the first window`);
    else if (top > innerHeight * 0.4) faults.push(`the first item (${first}) starts at ${Math.round((100 * top) / innerHeight)}% of the window, not in its top 40%`);
  }
  if (primary != null) {
    const button = [...document.querySelectorAll(`[data-testid="${primary}"]`)].find(inWindow);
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

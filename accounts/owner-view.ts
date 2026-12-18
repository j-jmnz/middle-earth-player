// The parts the owner's statistics page is drawn with in the browser (owner-tabs.ts): elements, number formats, figure tiles, bar charts in SVG, bar lists and the sortable, searchable table.
// Every value goes into the page as text (`textContent`, an attribute), never as HTML, so a name from the database cannot add markup. Bundled into the page's script (owner-client.generated.ts).

type Child = Node | string | number | null | undefined | false | readonly Child[];
type Props = Record<string, string | number | boolean | ((event: Event) => void) | undefined>;

/** An element: `on<event>` props add a listener, `text` sets the text, a false or undefined prop is left out, the rest are attributes. */
export function h(tag: string, props: Props = {}, ...children: Child[]): HTMLElement {
  const element = document.createElement(tag);
  setProps(element, props);
  append(element, children);
  return element;
}

const SVG = "http://www.w3.org/2000/svg";

export function s(tag: string, props: Props = {}, ...children: Child[]): SVGElement {
  const element = document.createElementNS(SVG, tag);
  setProps(element, props);
  append(element, children);
  return element;
}

function setProps(element: Element, props: Props): void {
  for (const [name, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (typeof value === "function") element.addEventListener(name.slice(2), value);
    else if (name === "text") element.textContent = String(value);
    else element.setAttribute(name, value === true ? "" : String(value));
  }
}

function append(element: Element, children: readonly Child[]): void {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) append(element, child);
    else element.append(typeof child === "object" ? (child as Node) : String(child));
  }
}

/** A number with thousands marked; up to `digits` decimals, none for a whole number. */
export function num(value: number | null | undefined, digits = 0): string {
  return value === null || value === undefined ? "—" : value.toLocaleString("en-GB", { maximumFractionDigits: digits });
}

export function pct(value: number | null): string {
  return value === null ? "—" : `${value}%`;
}

/** `2026-12-17` as `17 Dec`, or with the year when `year` is set. */
export function shortDay(day: string, year = false): string {
  const date = new Date(`${day}T00:00:00Z`);
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC", ...(year ? { year: "numeric" } : {}) });
}

/** A figure tile: a label, the figure, and a line under it. `trend` colours the line: up, down or none. */
export function tile(label: string, value: string, sub = "", trend = ""): HTMLElement {
  return h("div", { class: "tile" }, h("p", { class: "tile-label", text: label }), h("p", { class: "tile-value", text: value }), sub ? h("p", { class: `tile-sub ${trend}`, text: sub }) : null);
}

/** A panel with a title and a line on what it shows. */
export function card(title: string, note: string, ...children: Child[]): HTMLElement {
  return h("div", { class: "card" }, h("h3", { text: title }), note ? h("p", { class: "note", text: note }) : null, ...children);
}

export interface BarPart {
  n: number;
  /** The CSS class that colours the part (`s0`…`s5`, `won`, `lost`). */
  tone: string;
  name: string;
}
export interface Bar {
  key: string;
  label: string;
  parts: BarPart[];
}

/**
 * Stacked vertical bars in SVG, sized by the page (the view box scales): a grid at the top, the middle and zero, a few labels under the bars, and on each bar a tip with its label and parts. A wide
 * chart scrolls inside its panel on a narrow screen.
 */
export function barChart(bars: readonly Bar[], legend: readonly BarPart[] = []): HTMLElement {
  if (bars.length === 0) return h("p", { class: "empty", text: "No data in this range." });
  const width = Math.max(320, bars.length * 14);
  const height = 180;
  const top = 10;
  const bottom = 22;
  const left = 34;
  const plot = height - top - bottom;
  const max = Math.max(1, ...bars.map((bar) => bar.parts.reduce((sum, part) => sum + part.n, 0)));
  const ceiling = niceCeiling(max);
  const step = (width - left) / bars.length;
  const gap = Math.min(4, step * 0.25);
  const labelEvery = Math.max(1, Math.ceil(bars.length / 8));
  const grid = [0, ceiling / 2, ceiling].map((value) => {
    const y = top + plot - (value / ceiling) * plot;
    return s("g", {}, s("line", { x1: left, x2: width, y1: y, y2: y, class: "rule" }), s("text", { x: left - 6, y: y + 4, class: "axis", "text-anchor": "end", text: num(value) }));
  });
  const columns = bars.map((bar, index) => {
    const x = left + index * step + gap / 2;
    let y = top + plot;
    const total = bar.parts.reduce((sum, part) => sum + part.n, 0);
    const tip = [`${bar.label}: ${num(total)}`, ...bar.parts.filter((part) => part.n > 0 && bar.parts.length > 1).map((part) => `${part.name} ${num(part.n)}`)].join(" · ");
    const rects = bar.parts.map((part) => {
      const tall = (part.n / ceiling) * plot;
      y -= tall;
      return part.n > 0 ? s("rect", { x, y, width: Math.max(1, step - gap), height: tall, class: part.tone, rx: 1.5 }) : null;
    });
    const label = index % labelEvery === 0 ? s("text", { x: x + (step - gap) / 2, y: height - 6, class: "axis", "text-anchor": "middle", text: bar.key }) : null;
    // A full-height hit area, so a short bar is as easy to point at as a tall one.
    return s("g", { class: "col", "data-tip": tip, tabindex: 0 }, s("rect", { x: left + index * step, y: top, width: step, height: plot, class: "hit" }), s("title", { text: tip }), ...rects, label);
  });
  const chart = s("svg", { viewBox: `0 0 ${width} ${height}`, class: "chart", role: "img", "aria-label": `${bars.length} bars`, style: `min-width:${Math.min(width, 900)}px` }, grid, columns);
  const scroll = h("div", { class: "scroll" }, chart);
  // A chart wider than its panel opens on its newest bars, at the right.
  requestAnimationFrame(() => (scroll.scrollLeft = scroll.scrollWidth));
  return h("div", {}, legend.length > 0 ? h("div", { class: "legend" }, legend.map((part) => h("span", {}, h("i", { class: `dot ${part.tone}` }), part.name))) : null, scroll);
}

/** A round top for a chart's scale: the first of 1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6 and 8 times a power of ten that holds `max`. */
export function niceCeiling(max: number): number {
  const power = 10 ** Math.floor(Math.log10(max));
  return [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((one) => one * power).find((one) => one >= max) ?? max;
}

export interface Line {
  label: string;
  value: number;
  /** The text after the bar: the value, a share, a win rate. */
  after: string;
  /** A second, darker part of the bar from zero (the wins of a row of games). */
  inner?: number;
  tip?: string;
}

/** Horizontal bars, one row each, scaled to the largest value. */
export function barList(lines: readonly Line[], limit = 12): HTMLElement {
  if (lines.length === 0) return h("p", { class: "empty", text: "No data." });
  const max = Math.max(1, ...lines.map((line) => line.value));
  return h(
    "ul",
    { class: "bars" },
    lines.slice(0, limit).map((line) =>
      h(
        "li",
        { title: line.tip ?? `${line.label}: ${line.after}` },
        h("span", { class: "bar-label", text: line.label }),
        h("span", { class: "bar-track" }, h("span", { class: "bar-fill", style: `width:${(line.value / max) * 100}%` }, line.inner === undefined ? null : h("span", { class: "bar-inner", style: `width:${line.value === 0 ? 0 : (line.inner / line.value) * 100}%` }))),
        h("span", { class: "bar-after", text: line.after }),
      ),
    ),
    lines.length > limit ? h("li", { class: "more", text: `${lines.length - limit} more` }) : null,
  );
}

export interface Column<Row> {
  key: string;
  label: string;
  /** The value the column sorts by; a number sorts high first on the first click. */
  sort: (row: Row) => string | number | null;
  show?: (row: Row) => Child;
  num?: boolean;
  /** A bar under the number, scaled to the column's largest value. */
  bar?: boolean;
  /** Long text that wraps, so the table stays narrow. */
  wrap?: boolean;
}

export interface TableState {
  sorts: Record<string, { key: string; dir: number }>;
  searches: Record<string, string>;
  shown: Record<string, number>;
}

export interface TableOptions<Row> {
  /** The text the search box looks in; no search box without it. */
  find?: (row: Row) => string;
  /** Makes each row a button. */
  onRow?: (row: Row) => void;
  selected?: (row: Row) => boolean;
  /** The order before a header is pressed: else the first number column, high first. */
  sort?: { key: string; dir: number };
}

/**
 * A table that sorts by a column when its header is pressed (again for the other way), keeps only the rows whose `find` text holds the search box's words, and shows 50 rows at a time. It redraws
 * itself only, so the search box keeps its focus.
 */
export function dataTable<Row>(state: TableState, id: string, columns: readonly Column<Row>[], rows: readonly Row[], options: TableOptions<Row> = {}): HTMLElement {
  const { find, onRow, selected } = options;
  const holder = h("div", { class: "table-holder" });
  const draw = (): void => {
    const sort = state.sorts[id] ?? options.sort ?? { key: columns.find((column) => column.num)?.key ?? columns[0].key, dir: -1 };
    const column = columns.find((one) => one.key === sort.key) ?? columns[0];
    const words = (state.searches[id] ?? "").toLowerCase().split(/\s+/).filter(Boolean);
    const kept = rows.filter((row) => words.every((word) => (find ? find(row) : "").toLowerCase().includes(word)));
    const sorted = [...kept].sort((a, b) => sort.dir * compare(column.sort(a), column.sort(b)));
    const shown = state.shown[id] ?? 50;
    const maxes = new Map(columns.filter((one) => one.bar).map((one) => [one.key, Math.max(1, ...rows.map((row) => Number(one.sort(row) ?? 0)))]));
    const head = h(
      "tr",
      {},
      columns.map((one) =>
        h(
          "th",
          { class: one.num ? "n" : "", "aria-sort": one.key === sort.key ? (sort.dir > 0 ? "ascending" : "descending") : "none" },
          h("button", {
            type: "button",
            id: `sort-${id}-${one.key}`,
            class: "sort",
            text: `${one.label}${one.key === sort.key ? (sort.dir > 0 ? " ▲" : " ▼") : ""}`,
            onclick: () => {
              const same = sort.key === one.key;
              state.sorts[id] = { key: one.key, dir: same ? -sort.dir : one.num ? -1 : 1 };
              draw();
            },
          }),
        ),
      ),
    );
    const body = sorted.slice(0, shown).map((row) =>
      h(
        "tr",
        onRow ? { class: selected?.(row) ? "row-button on" : "row-button", tabindex: 0, onclick: () => onRow(row), onkeydown: (event: Event) => ((event as KeyboardEvent).key === "Enter" ? onRow(row) : undefined) } : {},
        columns.map((one) => {
          const value = one.show ? one.show(row) : one.sort(row);
          const max = maxes.get(one.key);
          return h("td", { class: one.num ? "n" : one.wrap ? "wrap" : "" }, value === null ? "—" : typeof value === "number" ? num(value) : value, max === undefined ? null : h("span", { class: "cell-bar", style: `width:${(Number(one.sort(row) ?? 0) / max) * 100}%` }));
        }),
      ),
    );
    const more = kept.length > shown ? h("button", { type: "button", class: "ghost", text: `Show ${Math.min(50, kept.length - shown)} more`, onclick: () => ((state.shown[id] = shown + 50), draw()) }) : null;
    const count = `${num(Math.min(shown, kept.length))} of ${num(kept.length)} rows${kept.length < rows.length ? ` (${num(rows.length)} before the search)` : ""}`;
    holder.replaceChildren(
      h("div", { class: "scroll" }, h("table", {}, h("thead", {}, head), h("tbody", {}, body.length > 0 ? body : h("tr", {}, h("td", { colspan: columns.length, class: "empty", text: "No rows match." }))))),
      h("p", { class: "note", text: count }),
      ...(more ? [more] : []),
    );
  };
  const search = find
    ? h("input", {
        type: "search",
        class: "search",
        placeholder: "Search",
        "aria-label": "Search the table",
        value: state.searches[id] ?? "",
        oninput: (event: Event) => {
          state.searches[id] = (event.target as HTMLInputElement).value;
          state.shown[id] = 50;
          draw();
        },
      })
    : null;
  draw();
  return h("div", {}, search, holder);
}

/** Numbers before text, null last; text by its numbers too (1.10 after 1.9). */
export function compare(a: string | number | null, b: string | number | null): number {
  if (a === b) return 0;
  if (a === null) return -1;
  if (b === null) return 1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true });
}

/** A row of buttons of which one is on: a range, a period. Each has an id, so the focus comes back to it after a redraw (owner-client.ts). */
export function segmented(label: string, options: readonly [value: string, text: string][], value: string, pick: (value: string) => void): HTMLElement {
  return h(
    "div",
    { class: "segmented", role: "group", "aria-label": label },
    options.map(([one, text]) => h("button", { type: "button", id: `seg-${label}-${one}`, class: one === value ? "on" : "", "aria-pressed": one === value ? "true" : "false", text, onclick: () => pick(one) })),
  );
}

/** A labelled select whose first choice is "All". */
export function picker(label: string, options: readonly [value: string, text: string][], value: string, pick: (value: string) => void): HTMLElement {
  return h(
    "label",
    { class: "picker" },
    h("span", { text: label }),
    h(
      "select",
      { id: `pick-${label}`, onchange: (event: Event) => pick((event.target as HTMLSelectElement).value) },
      [["", "All"] as const, ...options].map(([one, text]) => h("option", { value: one, selected: one === value, text })),
    ),
  );
}

/** One tip near the pointer for every chart: it reads the `data-tip` of the bar under the pointer or with the focus. */
export function chartTips(root: HTMLElement): void {
  const tip = h("div", { class: "tip", role: "status" });
  document.body.append(tip);
  const show = (target: EventTarget | null, x: number, y: number): void => {
    const column = target instanceof Element ? target.closest("[data-tip]") : null;
    if (!column) {
      tip.classList.remove("on");
      return;
    }
    tip.textContent = column.getAttribute("data-tip");
    tip.classList.add("on");
    const box = tip.getBoundingClientRect();
    tip.style.left = `${Math.min(window.innerWidth - box.width - 8, Math.max(8, x - box.width / 2))}px`;
    tip.style.top = `${Math.max(8, y - box.height - 12)}px`;
  };
  root.addEventListener("pointermove", (event) => show(event.target, event.clientX, event.clientY));
  root.addEventListener("pointerleave", () => tip.classList.remove("on"));
  root.addEventListener("focusin", (event) => {
    const box = (event.target as Element).getBoundingClientRect();
    show(event.target, box.left + box.width / 2, box.top);
  });
}

/** Saves `text` as a file through a link the browser follows. */
export function download(name: string, type: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = h("a", { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

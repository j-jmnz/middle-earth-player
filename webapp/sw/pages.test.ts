import { describe, expect, it } from "vitest";

import { keyOf } from "./kinds.ts";
import { NOT_FOUND_KEY, pageFor } from "./pages.ts";

const FILES = ["index.html", "cards.html", "settings/index.html", "history.html", "(tabs)/cards.html", "table/[saveId].html", "+not-found.html"];
const PAGES = new Set(FILES.map((file) => keyOf(file) ?? ""));
const DYNAMIC = ["table/[saveId].html"];
const at = (path: string) => pageFor(path, PAGES, DYNAMIC);

describe("the page a navigation gets", () => {
  it("answers the root with the home page", () => {
    expect(at("/")).toEqual({ page: "index.html", status: 200 });
  });

  it("answers a path with or without a slash by the file the export has, as auto-trailing-slash does", () => {
    expect(at("/history")).toEqual({ page: "history.html", status: 200 });
    expect(at("/history/")).toEqual({ page: "history.html", status: 200 });
    expect(at("/settings")).toEqual({ page: "settings/index.html", status: 200 });
    expect(at("/settings/")).toEqual({ page: "settings/index.html", status: 200 });
  });

  it("answers a route with a parameter with its page", () => {
    expect(at("/table/save-1")).toEqual({ page: keyOf("table/[saveId].html"), status: 200 });
    expect(at("/table/save%201/")).toEqual({ page: keyOf("table/[saveId].html"), status: 200 });
  });

  it("answers a file's own name", () => {
    expect(at("/cards.html")).toEqual({ page: "cards.html", status: 200 });
  });

  it("answers anything else with the not-found page and a 404", () => {
    expect(at("/nowhere")).toEqual({ page: NOT_FOUND_KEY, status: 404 });
    expect(at("/table/a/b")).toEqual({ page: NOT_FOUND_KEY, status: 404 });
    expect(at("/table/%E0%A4%A")).toEqual({ page: NOT_FOUND_KEY, status: 404 });
  });

  it("names the not-found page by its key", () => {
    expect(NOT_FOUND_KEY).toBe("%2Bnot-found.html");
    expect(PAGES.has(NOT_FOUND_KEY)).toBe(true);
  });
});

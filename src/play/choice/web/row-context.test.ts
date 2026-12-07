import { describe, expect, it, vi } from "vitest";

import { rowContextMenu } from "./row-context.ts";

describe("a right click on a choice row", () => {
  it("opens the card a long press reads, with the browser's menu kept shut", () => {
    const read = vi.fn();
    const preventDefault = vi.fn();
    rowContextMenu(read)?.({ preventDefault });
    expect(read).toHaveBeenCalledOnce();
    expect(preventDefault).toHaveBeenCalledOnce();
  });

  it("leaves a row with no card to the browser's menu", () => {
    expect(rowContextMenu(null)).toBeUndefined();
    expect(rowContextMenu(undefined)).toBeUndefined();
  });
});

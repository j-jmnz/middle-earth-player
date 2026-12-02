// The pinch guard of the web app's table (touch-guards.ts): a gesture that starts inside the table is cancelled, any other is left alone.
import { describe, expect, it } from "vitest";

import { onTable, startTouchGuards } from "./touch-guards.ts";

const element = (inside: boolean) => ({ closest: (selector: string) => (inside && selector === '[data-testid="table"]' ? {} : null) }) as unknown as EventTarget;

describe("onTable", () => {
  it("is true for a target inside the table, false for any other and for none", () => {
    expect(onTable(element(true))).toBe(true);
    expect(onTable(element(false))).toBe(false);
    expect(onTable(null)).toBe(false);
    expect(onTable({} as EventTarget)).toBe(false);
  });
});

describe("startTouchGuards", () => {
  it("cancels a gesturestart on the table only", () => {
    type Handler = (event: { target: EventTarget; preventDefault: () => void }) => void;
    const seen: { handler: Handler | null; options: unknown } = { handler: null, options: null };
    startTouchGuards({
      addEventListener: (type: string, listener: Handler, option: unknown) => {
        expect(type).toBe("gesturestart");
        seen.handler = listener;
        seen.options = option;
      },
    } as never);
    expect(seen.options).toEqual({ passive: false });
    let cancelled = 0;
    seen.handler?.({ target: element(false), preventDefault: () => (cancelled += 1) });
    expect(cancelled).toBe(0);
    seen.handler?.({ target: element(true), preventDefault: () => (cancelled += 1) });
    expect(cancelled).toBe(1);
  });
});

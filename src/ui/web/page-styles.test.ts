// The page's own stylesheet (page-styles.ts): the focus ring, the dock "i" hit area and the column's fade into the margin, in rem.
import { describe, expect, it } from "vitest";

import { readFileSync } from "node:fs";

import { touchSlop } from "../ui-scale.ts";
import { pageCss, SIDE_VAR } from "./page-styles.ts";

// The sizes are in rem, which is 14 pt times the scale in force (the root layout's, the table's fit frame's while the table shows): a size in pt at Medium is its rem times 14.
const pt = (rems: number, scale: number): number => Math.round(rems * 14 * scale * 100) / 100;

describe("pageCss", () => {
  it("draws the design ring, 2 pt wide and 2 pt off in accentHigh, for a keyboard's focus only, in rem so it follows the scale", () => {
    const css = pageCss();
    expect(css).toContain(":focus-visible { outline: 0.14286rem solid rgb(var(--accentHigh)); outline-offset: 0.14286rem; }");
    expect(pt(0.14286, 1)).toBe(2);
    expect(pt(0.14286, 1.3)).toBe(2.6);
    expect(pt(0.14286, 2 * 1.15)).toBe(4.6);
  });

  it("draws a gamepad's ring over the control's face, not twice on one that wears its own, and round a field it has not entered", () => {
    const css = pageCss();
    expect(css).toMatch(/^html\[data-pad\] .*:focus:not\(\[data-testid\$="-scrim"\], \[data-testid="dock-more"\]\):not\(\[style\*="outline-style: none"\]\)::after \{ .*inset: 0;.*border: 0\.14286rem solid rgb\(var\(--accentHigh\)\);/m);
    expect(css).toMatch(/^html\[data-pad\] \[data-pad-at\], .*:has\(> \[data-pad-at\]\) \{ outline: /m);
  });

  it("rounds a fold header's ring to its face and lifts it above the section's body", () => {
    expect(pageCss()).toContain('[role="button"][data-testid^="section-"]:focus-visible { position: relative; z-index: 1; border-radius: 0.85714rem; }');
    expect(pt(0.85714, 1.3)).toBe(15.6);
  });

  it("keeps the ring's room under the booklet's Close button", () => {
    expect(pageCss()).toContain(":has(> [data-testid=\"booklet-close\"]) { padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 0.28571rem); }");
    expect(pt(0.28571, 1)).toBe(4);
  });

  it("pads the dock's 26 pt pill to 44 pt: 9 pt above and below at Medium, the phone's own slop at a larger scale, none once the pill is as tall", () => {
    const css = pageCss();
    expect(css).toContain("top: calc(-1 * max(0px, calc((max(44px, 3.14286rem) - 1.85714rem) / 2))); bottom: calc(-1 * max(0px, calc((max(44px, 3.14286rem) - 1.85714rem) / 2))); left: -0.42857rem; right: -0.85714rem;");
    // The same arithmetic as touchSlop (ui-scale.ts) at each scale: (max(44, 44 s) - 26 s) / 2.
    for (const scale of [0.875, 1, 1.3, 2.3]) expect(Math.max(0, (Math.max(44, pt(3.14286, scale)) - pt(1.85714, scale)) / 2)).toBeCloseTo(touchSlop(scale, 26 * scale), 1);
    expect(pt(0.42857, 1.3)).toBe(7.8);
  });

  it("carries the column's fade into the side margin, clearing to nothing at the window's edge", () => {
    const css = pageCss();
    // The column's fade is named by the gradient its inline style carries (table/view.tsx), the margin's width is the fit frame's variable, and nothing shows with none.
    expect(css).toContain('[style*="radial-gradient(100% 100% at 100% 100%"]::after { content: ""; position: absolute; top: 0; bottom: 0; left: 100%; width: var(--fit-side, 0px);');
    expect(css).toContain("linear-gradient(to top, rgb(var(--night)) 0%, rgb(var(--night) / 0.92) 35%, rgb(var(--night) / 0) 100%)");
    expect(css).toContain("mask-image: linear-gradient(to right, #000 0%, rgba(0, 0, 0, 0.55) 40%, transparent 100%)");
    expect(css).toContain("pointer-events: none");
    expect(SIDE_VAR).toBe("--fit-side");
  });

  it("names the column's fade by the gradient the table view writes", () => {
    const view = readFileSync(new URL("../../screens/table/view.tsx", import.meta.url), "utf8");
    expect(view).toContain("radial-gradient(100% 100% at 100% 100%, ${t.night} 0%, ${withAlphaHex(t.night, 0.92)} 35%, ${withAlphaHex(t.night, 0)} 100%)");
  });

  it("paints no hub that is behind the one in front", () => {
    expect(pageCss()).toContain('[style*="z-index: -1"] > [inert] { visibility: hidden; }');
  });

  it("names a hidden hub by what the tab navigator writes on it", () => {
    // The rule's selector follows this line of the navigator: when it changes, the selector changes with it.
    const view = readFileSync(new URL("../../../node_modules/expo-router/build/react-navigation/bottom-tabs/views/BottomTabView.js", import.meta.url), "utf8");
    expect(view).toContain("zIndex: isFocused ? 0 : -1");
  });

  it("keeps the layout of a screen under a pushed one, and paints none of it", () => {
    expect(pageCss()).toContain('[inert][style*="display: none"] { display: flex !important; visibility: hidden; }');
  });

  it("names a screen under a pushed one by what the stack navigator writes on it", () => {
    // The rule's selector follows these lines of the navigator and of its screen: when they change, the selector changes with them.
    const stack = readFileSync(new URL("../../../node_modules/expo-router/build/react-navigation/native-stack/views/NativeStackView.js", import.meta.url), "utf8");
    expect(stack).toContain("&& !routeIsPreloaded ? 'flex' : 'none'");
    const screen = readFileSync(new URL("../../../node_modules/expo-router/build/react-navigation/elements/getUnfocusedScreenProps.js", import.meta.url), "utf8");
    expect(screen).toContain("inert: !focused");
  });

  it("adds the touch rules only when asked (the web app and the desktop)", () => {
    expect(pageCss()).not.toContain("overscroll-behavior");
    const css = pageCss(true);
    expect(css).toContain("html, body { overscroll-behavior: none; }");
    expect(css).toContain("html { touch-action: manipulation; }");
    expect(css).toContain('[data-testid="table"] { touch-action: pan-x pan-y; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }');
  });
});

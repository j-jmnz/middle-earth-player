// The web's Text (text.canvaskit.tsx): the phone's "Tap" reads "Click" in an instruction, and never in a card's printed words.
import { readFileSync } from "node:fs";

import { createElement } from "react";
// @ts-expect-error react-dom ships no types here, and a test alone renders with it.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { tableSettings } from "../table-settings.ts";

vi.mock("react-native", () => ({
  Text: ({ children }: { children?: unknown }) => createElement("span", null, children as string),
  TextInput: () => null,
  AccessibilityInfo: { addEventListener: () => ({ remove: () => {} }), isReduceMotionEnabled: async () => false, isBoldTextEnabled: async () => false, isScreenReaderEnabled: async () => false },
  Platform: { OS: "web", select: (options: Record<string, unknown>) => options.web ?? options.default },
}));

// The app's JSX runtime is NativeWind's, which loads React Native itself.
vi.mock("nativewind/jsx-runtime", () => import("react/jsx-runtime"));
vi.mock("nativewind/jsx-dev-runtime", () => import("react/jsx-dev-runtime"));

const { Text } = await import("./text.canvaskit.tsx");

describe("the web's Text", () => {
  it("leaves the card name of 22024 as printed", () => {
    const words = JSON.parse(readFileSync(new URL("../../../data/cards-es.json", import.meta.url), "utf8")) as { code: string; name?: string }[];
    const name = words.find((card) => card.code === "22024")?.name ?? "";
    expect(name).toContain("Toca");
    const spy = vi.spyOn(tableSettings, "getInitialState").mockImplementation(tableSettings.getState);
    const before = tableSettings.getState().settings;
    tableSettings.setState({ settings: { ...before, language: "es" } });
    try {
      expect(renderToStaticMarkup(createElement(Text, null, name))).not.toContain(name);
      expect(renderToStaticMarkup(createElement(Text, { verbatim: true }, name))).toBe(`<span>${name}</span>`);
    } finally {
      tableSettings.setState({ settings: before });
      spy.mockRestore();
    }
  });
});

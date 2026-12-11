// The web and desktop hand-off of a card (send-picture.ts): the image goes to the clipboard where the browser allows it, otherwise it downloads as a PNG, and the haptic callback runs once and only when one of the two worked.
import { afterEach, describe, expect, it, vi } from "vitest";

import type { PictureFile } from "./picture-file";
import { sendPicture } from "./send-picture";

const file = (blob: Blob | null): PictureFile => ({ uri: "blob:x", name: "a-dark-post.png", blob, remove: () => undefined });
const png = new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" });

class FakeItem {
  items: Record<string, Blob>;
  constructor(items: Record<string, Blob>) {
    this.items = items;
  }
}

afterEach(() => vi.unstubAllGlobals());

describe("sendPicture on the web", () => {
  it("copies the image and says copied", async () => {
    const write = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { clipboard: { write } });
    vi.stubGlobal("ClipboardItem", FakeItem);
    const hand = vi.fn();
    expect(await sendPicture(file(png), hand)).toBe("copied");
    expect(write).toHaveBeenCalledOnce();
    expect(hand).toHaveBeenCalledOnce();
  });

  it("downloads the PNG when the clipboard refuses", async () => {
    vi.stubGlobal("navigator", { clipboard: { write: async () => Promise.reject(new Error("no")) } });
    vi.stubGlobal("ClipboardItem", FakeItem);
    const link = { href: "", download: "", rel: "", click: vi.fn(), remove: vi.fn() };
    vi.stubGlobal("document", { createElement: () => link, body: { appendChild: vi.fn() } });
    const hand = vi.fn();
    expect(await sendPicture(file(png), hand)).toBe("saved");
    expect(link).toMatchObject({ href: "blob:x", download: "a-dark-post.png" });
    expect(link.click).toHaveBeenCalledOnce();
    expect(hand).toHaveBeenCalledOnce();
  });

  it("fails, with no haptic, where it can neither copy nor download", async () => {
    vi.stubGlobal("navigator", {});
    const hand = vi.fn();
    expect(await sendPicture(file(null), hand)).toBe("failed");
    expect(hand).not.toHaveBeenCalled();
  });
});

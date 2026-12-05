import { beforeEach, describe, expect, it, vi } from "vitest";

const share = vi.fn();
const copy = vi.fn();

vi.mock("react-native", () => ({ Share: { share: (...args: unknown[]) => share(...args), dismissedAction: "dismissedAction", sharedAction: "sharedAction" } }));
vi.mock("../table/clipboard", () => ({ copyText: (...args: unknown[]) => copy(...args) }));
vi.mock("../kit/toast", () => ({ showToast: vi.fn() }));

const { copyDeckText, shareDeckText } = await import("./send-text.ts");

describe("shareDeckText", () => {
  beforeEach(() => {
    share.mockReset();
    copy.mockReset();
  });

  it("hands the text to the share sheet under the deck's name", async () => {
    share.mockResolvedValue({ action: "sharedAction" });
    expect(await shareDeckText("Hobbits", "Deck: Hobbits\n")).toBe("shared");
    expect(share).toHaveBeenCalledWith({ title: "Hobbits", message: "Deck: Hobbits\n" });
    expect(copy).not.toHaveBeenCalled();
  });

  it("does nothing more when the player closes the sheet", async () => {
    share.mockResolvedValue({ action: "dismissedAction" });
    expect(await shareDeckText("Hobbits", "x")).toBe("dismissed");
    share.mockRejectedValue(Object.assign(new Error("closed"), { name: "AbortError" }));
    expect(await shareDeckText("Hobbits", "x")).toBe("dismissed");
    expect(copy).not.toHaveBeenCalled();
  });

  it("copies the text where the browser cannot share, and says when that fails too", async () => {
    share.mockRejectedValue(new Error("Share is not supported in this browser"));
    copy.mockResolvedValue(true);
    expect(await shareDeckText("Hobbits", "x")).toBe("copied");
    copy.mockResolvedValue(false);
    expect(await shareDeckText("Hobbits", "x")).toBe("failed");
  });
});

describe("copyDeckText", () => {
  it("answers whether the text is on the clipboard", async () => {
    copy.mockResolvedValue(true);
    expect(await copyDeckText("x")).toBe("copied");
    copy.mockResolvedValue(false);
    expect(await copyDeckText("x")).toBe("failed");
  });
});

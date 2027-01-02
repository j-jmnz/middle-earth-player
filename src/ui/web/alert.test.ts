import { describe, expect, it, vi } from "vitest";

import { webAlert } from "./alert";
import { setPadActive } from "./gamepad/pad-store";
import { answerPageAsk, askOnPage, hostPageAsk, pageAsk } from "./page-ask-store";

// The web's Alert.alert (src/ui/web/alert.ts), which the table menu's Resign asks through (issue #331).
describe("webAlert", () => {
  const resignButtons = (resign: () => void, keep: () => void) => [
    { text: "Keep playing", style: "cancel" as const, onPress: keep },
    { text: "Resign", style: "destructive" as const, onPress: resign },
  ];

  it("runs the action when the player confirms", () => {
    const resign = vi.fn();
    const keep = vi.fn();
    const confirm = vi.fn(() => true);
    webAlert({ confirm })("Resign this scenario?", "The game is lost and its outcome opens.", resignButtons(resign, keep));
    expect(confirm).toHaveBeenCalledWith("Resign this scenario?\n\nThe game is lost and its outcome opens.");
    expect(resign).toHaveBeenCalledOnce();
    expect(keep).not.toHaveBeenCalled();
  });

  it("runs the cancel when the player declines, and when the host has no confirm", () => {
    const resign = vi.fn();
    const keep = vi.fn();
    webAlert({ confirm: () => false })("Resign this scenario?", undefined, resignButtons(resign, keep));
    webAlert({})("Resign this scenario?", undefined, resignButtons(resign, keep));
    expect(resign).not.toHaveBeenCalled();
    expect(keep).toHaveBeenCalledTimes(2);
  });

  it("takes the first button as the cancel when none is styled so", () => {
    const first = vi.fn();
    const second = vi.fn();
    webAlert({ confirm: () => false })("Go?", undefined, [{ text: "No", onPress: first }, { text: "Yes", onPress: second }]);
    expect(first).toHaveBeenCalledOnce();
    expect(second).not.toHaveBeenCalled();
  });

  it("asks on the page while a gamepad is in use, where closing it is the cancel", () => {
    const resign = vi.fn();
    const keep = vi.fn();
    const confirm = vi.fn(() => true);
    const ask = () => webAlert({ confirm }, askOnPage)("Resign?", "The game is lost.", resignButtons(resign, keep));
    const away = hostPageAsk();
    setPadActive(true);
    ask();
    expect(pageAsk.getState().ask?.title).toBe("Resign?");
    answerPageAsk();
    expect(keep).toHaveBeenCalledOnce();
    expect(pageAsk.getState().ask).toBeNull();
    ask();
    answerPageAsk(pageAsk.getState().ask?.buttons[1]);
    expect(resign).toHaveBeenCalledOnce();
    expect(confirm).not.toHaveBeenCalled();
    setPadActive(false);
    ask();
    expect(confirm).toHaveBeenCalledOnce();
    // With no sheet to draw it (a Defeat screen opened by itself), a pad's question goes to the browser's box.
    away();
    setPadActive(true);
    ask();
    expect(pageAsk.getState().ask).toBeNull();
    expect(confirm).toHaveBeenCalledTimes(2);
    setPadActive(false);
  });

  it("shows a message with one button or none, then runs that button", () => {
    const alert = vi.fn();
    const ok = vi.fn();
    webAlert({ alert })("Copied", "Paste it.", [{ text: "OK", onPress: ok }]);
    webAlert({ alert })("Copied");
    expect(alert.mock.calls).toEqual([["Copied\n\nPaste it."], ["Copied"]]);
    expect(ok).toHaveBeenCalledOnce();
  });
});

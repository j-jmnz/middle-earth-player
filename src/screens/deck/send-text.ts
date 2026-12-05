// Copy text and Share as text, the two ways a deck leaves the app as RingsDB's text export (export-text.ts): on the Decks tab's
// Manage (Copy text) and in the deck editor's head (both). Copy writes the clipboard (../table/clipboard.ts). Share opens the
// system share sheet (React Native's Share; on the web, the browser's navigator.share, which react-native-web calls). Where the
// browser cannot share (most desktop browsers and the desktop build), Share copies instead and says so. Nothing is sent by the
// app: the text goes only where the player shares or pastes it (PRIVACY.md).
import { Share } from "react-native";

import { showToast } from "../kit/toast";
import { copyText } from "../table/clipboard";

/** What one tap did: the share sheet took the text, the player closed it, the text went to the clipboard, or nothing worked. */
export type SendOutcome = "shared" | "dismissed" | "copied" | "failed";

// The player closing the share sheet: iOS answers dismissedAction, the browser rejects with an AbortError.
function closedSheet(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { name?: unknown }).name === "AbortError";
}

/** Opens the share sheet with the deck's text; where there is no share sheet, puts the text on the clipboard. */
export async function shareDeckText(name: string, text: string): Promise<SendOutcome> {
  try {
    const result = await Share.share({ title: name, message: text });
    return result.action === Share.dismissedAction ? "dismissed" : "shared";
  } catch (error) {
    if (closedSheet(error)) return "dismissed";
    return (await copyText(text)) ? "copied" : "failed";
  }
}

/** Puts the deck's text on the clipboard. */
export async function copyDeckText(text: string): Promise<SendOutcome> {
  return (await copyText(text)) ? "copied" : "failed";
}

/** The toast after a Copy text or a Share as text: a copy names where to paste, a failure says so, a share or a closed sheet says nothing. */
export function sayOutcome(name: string, outcome: SendOutcome): void {
  if (outcome === "copied") showToast(`Copied ${name} as text. Paste it into RingsDB's Import.`);
  else if (outcome === "failed") showToast("Could not copy the deck. This device has no clipboard the app can write to.", { tone: "danger" });
}

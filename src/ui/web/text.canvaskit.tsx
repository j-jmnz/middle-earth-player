// The app's Text and TextInput on the web and the desktop (../text.tsx is the phone's, unchanged; metro.config.js serves this file from this web folder in its place on the web platform only): the
// phone's, with the phone's "Tap" in an instruction worded "Click" for a mouse (ui/web/click-words.ts). It is a copy of the phone's file from its first function on (it holds
// the face hooks the phone's file keeps to itself), held to it by scripts/checks/web-copies.test.ts.
import { useSyncExternalStore, type ComponentProps } from "react";
import { useStore } from "zustand";
import { Text as NativeText, TextInput as NativeTextInput, type TextInputProps, type TextProps } from "react-native";

import { accessibility, subscribeAccessibility } from "../accessibility.ts";
import { off, usePlainTitles } from "../display-prefs.ts";
import { faceClass } from "../faces.ts";
import { tableSettings } from "../table-settings.ts";
import { clickChildren } from "./click-words.ts";
import { usePadActive } from "./gamepad/pad-store.ts";

// Bold Text (the phone's, read from the one accessibility store) and the Title font setting decide the face (faces.ts). Each is one boolean
// snapshot, so a text re-renders only when its own answer changes.
const boldOn = () => accessibility().boldText;

function useFaceClass(className: string | undefined): string {
  const bold = useSyncExternalStore(subscribeAccessibility, boldOn, off);
  const plain = usePlainTitles();
  return faceClass(className, { bold, plain });
}

// `ref` reaches the native text through the props (React 19); it is typed so a screen reader's focus can be sent to a title (use-reader-focus.ts).
// `verbatim` marks printed words (a card's name, traits and text): the web copy leaves the phone's "Tap" in them, and the phone ignores it.
export function Text({ className, children, verbatim, ...props }: TextProps & { className?: string; verbatim?: boolean; ref?: ComponentProps<typeof NativeText>["ref"] }) {
  const face = useFaceClass(className);
  const language = useStore(tableSettings, (state) => state.settings.language);
  const pad = usePadActive();
  return (
    <NativeText className={face} {...props}>
      {verbatim ? children : clickChildren(children, language, pad)}
    </NativeText>
  );
}

export function TextInput({ className, ...props }: TextInputProps & { className?: string }) {
  const face = useFaceClass(className);
  return <NativeTextInput className={face} {...props} />;
}

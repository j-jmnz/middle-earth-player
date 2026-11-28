// React Native's `Alert.alert` on the web and the desktop. react-native-web's does nothing, so a question asked through it (the table menu's Resign,
// src/screens/table/view.tsx) never opens and its button never runs. This puts the browser's own boxes behind it, which Electron draws as the
// platform's: one button or none is `alert` and then that button, two or more are `confirm`, where OK runs the last button that is not the cancel
// and Cancel runs the cancel (the one styled `cancel`, else the first). Put behind `Alert.alert` by the table's web variant (src/screens/table/use-table-back.canvaskit.ts),
// never on the phone, whose files stay as they are (docs/architecture.md, Screens).
import type { AlertButton } from "react-native";

type Host = { alert?: (message: string) => void; confirm?: (message: string) => boolean };

/** `Alert.alert` answered by the host's `alert` and `confirm`. */
export function webAlert(host: Host): (title: string, message?: string, buttons?: AlertButton[]) => void {
  return (title, message, buttons) => {
    const text = message ? `${title}\n\n${message}` : title;
    const all = buttons ?? [];
    if (all.length < 2) {
      host.alert?.(text);
      all[0]?.onPress?.();
      return;
    }
    const cancel = all.find((b) => b.style === "cancel") ?? all[0];
    const action = all.filter((b) => b !== cancel).at(-1);
    const ok = host.confirm?.(text) ?? false;
    (ok ? action : cancel)?.onPress?.();
  };
}


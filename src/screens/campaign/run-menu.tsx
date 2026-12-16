// The More menu of a hub's other runs (docs/design-system.md, Campaigns (campaign list), Other journeys): a 44 pt button of three dots at the
// end of each `RunRow` opens a popover under it, in the table menu's frame (popover-frame.tsx), with the row's open action and Archive.
// The popover draws in a layer over the hub's page (HubPage `overlay`), placed from the button's window frame less the layer's own; a tap
// outside closes it and does nothing else, a row closes it and then acts, and Android Back and leaving the screen close it too.
import { useCallback, useEffect, useRef, useState, type ComponentRef, type RefObject } from "react";
import { BackHandler, Pressable, StyleSheet, View } from "react-native";

import { useFocusRing } from "../../ui/focus-ring";
import { PopoverFrame, PopoverRow, POPOVER_PAD, type PopoverRowItem, type PressableRef } from "../../ui/popover-frame";
import { touch, useUiScale } from "../../ui/ui-scale";
import { usePalette } from "../kit/palette-hook";
import { placeOf, type Frame } from "./run-menu-place";

export type { Frame };

const WIDTH = 220;
// A popover row's height (popover-frame.tsx), to tell whether the menu fits under its button.
const ROW = 48;
export type RunMenuItem = PopoverRowItem & { onPress: () => void };
// The open menu: the run it is for, its rows and the button's frame in the window.
type Open = { id: string; items: readonly RunMenuItem[]; anchor: Frame };

export type RunMenuState = { open: Open | null; show: (open: Open) => void; close: () => void };

/** Which run's menu is open, if any. */
export function useRunMenu(): RunMenuState {
  const [open, setOpen] = useState<Open | null>(null);
  // `close` is stable, so a focus effect and Android Back can depend on it.
  const close = useCallback(() => setOpen(null), []);
  return { open, show: setOpen, close };
}

/** Three dots in a row, drawn as views, in the faint ink of a row's chevron. */
function Dots({ color, s }: { color: string; s: number }) {
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ flexDirection: "row", gap: 3 * s }}>
      {[0, 1, 2].map((dot) => (
        <View key={dot} style={{ width: 4 * s, height: 4 * s, borderRadius: 2 * s, backgroundColor: color }} />
      ))}
    </View>
  );
}

/** The More button at the end of a run's row: 44 pt, spoken as "More for {run}". It measures itself and hands its window frame to `onOpen`. */
export function RunMoreButton({ testID, label, expanded, onOpen }: { testID: string; label: string; expanded: boolean; onOpen: (anchor: Frame) => void }) {
  const palette = usePalette();
  const s = useUiScale();
  const ring = useFocusRing();
  const self = useRef<ComponentRef<typeof Pressable>>(null);
  const size = touch(s, 44);
  return (
    <Pressable
      {...ring.props}
      ref={self}
      testID={testID}
      collapsable={false}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Opens a menu with Archive"
      accessibilityState={{ expanded }}
      onPress={() => self.current?.measureInWindow((x, y, width, height) => onOpen({ x, y, width, height }))}
      style={{ width: size, height: size }}
    >
      {({ pressed }) => (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", borderRadius: size / 2, ...ring.style }}>
          <Dots color={expanded || pressed ? palette.accent : palette.faint} s={s} />
        </View>
      )}
    </Pressable>
  );
}

/**
 * The layer over the hub's page that holds the open menu. It fills the page and lets every touch through until a menu opens; its own
 * window frame, read on layout, turns the button's frame into the popover's place. `ids` names the layer, the scrim and the popover.
 */
export function RunMenu({ menu, idPrefix }: { menu: RunMenuState; idPrefix: string }) {
  const s = useUiScale();
  const layer = useRef<ComponentRef<typeof View>>(null);
  const [frame, setFrame] = useState<Frame | null>(null);
  const first = useRef<PressableRef>(null);
  const open = menu.open;
  const { close } = menu;
  const isOpen = open != null;
  useEffect(() => {
    if (!isOpen) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      close();
      return true;
    });
    return () => subscription.remove();
  }, [isOpen, close]);
  // The menu's height: its rows and the frame's padding, for the choice between under and over the button.
  const height = (open?.items.length ?? 0) * touch(s, ROW) + 2 * POPOVER_PAD * s;
  const place = open && frame ? placeOf(open.anchor, frame, height) : { top: 0, right: 0 };
  return (
    <View ref={layer} pointerEvents="box-none" style={StyleSheet.absoluteFill} onLayout={() => measure(layer, setFrame)}>
      <PopoverFrame
        open={isOpen && frame != null}
        place={place}
        width={WIDTH * s}
        origin={place.top == null ? "100% 100%" : "100% 0%"}
        ids={{ layer: `${idPrefix}-menu-layer`, scrim: `${idPrefix}-menu-scrim`, popover: `${idPrefix}-menu` }}
        closeLabel="Close the menu"
        focusRef={first}
        onClose={close}
      >
        {(open?.items ?? []).map((item, index) => (
          <PopoverRow
            key={item.testID}
            item={item}
            rowRef={index === 0 ? first : undefined}
            onPress={() => {
              close();
              item.onPress();
            }}
          />
        ))}
      </PopoverFrame>
    </View>
  );
}

// Reads the layer's window frame. A module-level helper, so the component body holds no callback that reads a ref during a render.
function measure(layer: RefObject<ComponentRef<typeof View> | null>, set: (frame: Frame) => void): void {
  layer.current?.measureInWindow((x, y, width, height) => set({ x, y, width, height }));
}

/** A run's menu rows: its open action under `openLabel`, then Archive under `archiveLabel`. Test ids follow the row's (`<rowId>-open`, `<rowId>-archive`). */
export function runMenuItems(rowId: string, name: string, open: { label: string; onPress: () => void }, archive: { label: string; onPress: () => void }): RunMenuItem[] {
  return [
    { testID: `${rowId}-open`, label: open.label, accessibilityLabel: `${open.label}, ${name}`, onPress: open.onPress },
    { testID: `${rowId}-archive`, label: archive.label, accessibilityLabel: `${archive.label}, ${name}`, accessibilityHint: "Moves it to History. Restore brings it back.", onPress: archive.onPress },
  ];
}

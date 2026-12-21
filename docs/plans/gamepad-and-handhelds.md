# Plan: a gamepad, and the Windows and Linux handhelds

The desktop app runs on Windows and Linux (`docs/architecture.md`, Desktop) and is played with a mouse, a keyboard or a finger (`docs/design-system-table.md`, Pointer and keys). A handheld PC (a Steam Deck, a ROG Ally, a Legion Go, an MSI Claw) is a small touch screen with a gamepad built in and no keyboard. This plan makes the web build read a gamepad, so every screen and the drawn table can be played with one, and makes the desktop app start well on a handheld.

Sections 1 to 7 are run by `orchestrator` in order. Section 1 has no gamepad code and can ship alone. Each section ends on a device check that only the user can make (Device checks): a cloud session has no handheld and no gamepad.

## Decisions

All are the agent's recommendations of 2026-12-21. The points under Open for the user wait for an answer; the work of sections 1 to 4 does not depend on them.

- **The gamepad is read in the web build, by the browser's Gamepad API.** The desktop app and the web app at `https://ringsplayer.app` get it from the same files. No native module, no SDL, no Steamworks: the shell stays a bundle with no dependencies (`docs/architecture.md`, Desktop, Packaging).
- **The phone's files do not change.** Gamepad code lives in web-only files (`src/ui/web/`, `src/play/canvas/web/`, the `.canvaskit` variants), as the pointer and the keys do. `pnpm test phone-bundle` and `scripts/checks/phone-files.test.ts` hold it. A gamepad on the Android or iOS app is not in this plan.
- **One path for one action.** A button runs what a key or a click runs today: the table's `TableKey` route (`src/screens/table/web/table-key-route.ts`), a control's own press, the hand's acts (`src/play/canvas/web/hand-keys.ts`). No button sends an intent by itself, so Two taps, the spotlight gate, the phase pause, Undo and the last move's line stay as they are.
- **A cursor that snaps, not a pointer that floats.** The stick and the D-pad move a mark from one thing to the nearest thing in that direction: a control on a screen, a card or a pile at the table. A floating pointer is what the Deck's trackpad already gives; it is slow on a 7 inch screen.
- **Only a pad the browser maps as `standard` is read.** A raw device with another layout is ignored, so a pad that Steam Input already turns into keys cannot act twice.
- **The system's keyboard writes text.** The app draws no keyboard of its own in this plan (Open for the user).
- **The AppImage is the Linux handheld's file.** SteamOS and Bazzite have a read-only system, so the `.deb` does not install there. A Flatpak is not in this plan (Open for the user).
- **A fixed button map with one switch** (Swap confirm and back). A full remap is not in this plan; Steam Input remaps at the system's level.

## What the plan rests on

- **The code today.** The table's keys are `src/ui/web/table-shortcuts.ts` (what a key means), `src/play/canvas/table-keys.ts` (who gets it) and `src/screens/table/web/table-key-route.ts` (what runs). The drawn canvas takes no keyboard focus, so a card on the table needs the mouse, a finger or Table as a list (`ACCESSIBILITY.md`, Known gaps). Outside the table, Tab moves through the controls in document order; no key moves the focus by direction. The table's layout gives every card and pile a rectangle (`TableLayout.slots`, `src/play/layout/layout.ts`). A full-screen layer keeps the focus inside it (`src/ui/web/modal-layers.ts`). A finger on the web build plays the phone's gestures, so the app is already playable by touch on a handheld.
- **The Gamepad API.** `navigator.getGamepads()` lists nothing until a button is pressed on the page, then gives each pad's buttons and axes; it has no button events, so a page polls it on each frame (https://web.dev/articles/gamepad). It asks no permission, so the shell's policy of refusing every permission request does not block it, and `app://middle-earth-player` is a secure origin. Chromium gives an XInput-style pad (the Xbox 360 layout, which the Deck under Steam Input and the Windows handhelds present) the `standard` mapping (https://chromium.googlesource.com/chromium/src/+/refs/tags/81.0.4044.93/device/gamepad/gamepad_standard_mappings_linux.cc).
- **Linux reads pads through udev.** Chromium lists gamepads from udev (joydev, evdev, hidraw). An AppImage runs on the host and sees it. A Flatpak does not unless its manifest gives `/run/udev` or all devices (https://discourse.flathub.org/t/gamepads-not-working-in-various-applications/518).
- **The Deck's keyboard.** Steam + X opens Steam's keyboard in Gaming Mode and in Desktop Mode. Only a game that calls Steamworks (`ShowFloatingGamepadTextInput`) can open it by itself (https://steamcommunity.com/groups/SteamClientBeta/discussions/3/3185738755279036096). On Windows the touch keyboard opens when a finger taps a text field.
- **Size.** A Steam Deck is 1280 by 800 pixels on 7 inches, about 215 pixels to the inch at a scale of 1. A phone's point is about 1/160 inch. So at Medium the Deck draws every control at about three quarters of the size a phone draws it, and a 44 pt target is about 5 mm. A ROG Ally (1920 by 1080 on 7 inches at Windows' 150%) comes to the same. The first launch picks the interface size from the window alone (`src/screens/settings/default-scale.ts`), which gives both of them Medium.

## Not verified

No handheld was at hand. Each point is a device check of its section, and a section's design changes if its check fails.

- That a non-Steam Electron app started from Gaming Mode opens with its sandbox on. A 2022 report needed `--no-sandbox` (https://steamcommunity.com/app/1675200/discussions/1/4826187053916237100). The app never sets that flag itself; if the check fails, the cause is found first, and the guide names a launch option only as the last answer.
- That the Deck's pad under Steam Input reaches `navigator.getGamepads()` in the AppImage, as `standard`, once and not twice.
- That the built-in pads of the ROG Ally, the Legion Go and the MSI Claw report `standard` in Chromium on Windows.
- That SteamOS runs the AppImage without the `libfuse2` step of `guide/install.md`.
- That Steam's overlay and Steam + X work over the app's window, and that the Windows touch keyboard opens on a field the pad focused (it is expected not to; a finger's tap opens it).
- The names by which a handheld is known (section 1). They are read from the devices, not from memory.
- That `element.focus()` from a button press shows the browser's focus ring. Chromium decides `:focus-visible` from the last input, and a gamepad is not one, so section 3 draws the ring itself.

## The buttons

Named as on an Xbox pad, which is what the Deck and the Windows handhelds print. With Swap confirm and back on, A and B change places.

| Button | On a screen | At the table |
| --- | --- | --- |
| D-pad, left stick | Move the focus to the nearest control that way | Move the cursor to the nearest card, pile or control that way |
| A | Press the focused control | What a click on the cursor's card does; press the focused control |
| B | Back, or close the top layer (Escape) | Back: close the top layer, lower the hand (Escape) |
| X | | Press the dock's primary (Space) |
| Y | | Show the cursor's card large (the right click) |
| LB, RB | The tab before, the tab after | The hand: raise it, then the card before or after (Left, Right) |
| Right stick | Scroll the list or the page under the focus | Scroll the open panel or the preview's text |
| View | | Undo (Ctrl+Z) |
| Menu | Settings | The table menu |

The triggers and the stick clicks do nothing. A held D-pad or stick repeats as a held arrow does; a held A, B, X, Y or View does not, so nothing sends twice.

## 1. A handheld without a gamepad

What a handheld needs before any button works. It ships by itself.

- **Knowing a handheld.** The main process works out once whether it runs on one (`desktop/handheld.ts`, new, pure and tested): Steam's own variables for a Deck and for a Gaming Mode session, then the machine's product name against a short list read from the devices. The preload exposes it as one more member, `handheld()`; `docs/architecture.md` (Desktop, Preload) and the smoke's check of the preload's surface change with it. A browser cannot know, so the web app never says it is on a handheld.
- **Interface size.** On a handheld the first launch starts one step larger than the window alone gives (`defaultUiScale`, `src/screens/settings/default-scale.ts`). A stored size is never replaced, as now. The step is checked on a Deck and on a Windows handheld against the 44 pt target, and `docs/design-system.md` (Settings) says the rule.
- **Full screen.** In a Gaming Mode session the window opens in full screen, since there is no window frame to leave and the menu bar has no pointer to reach it. Elsewhere it opens as it does now. Settings, Appearance keeps its Full screen switch.
- **Install steps.** `guide/install.md` gets a Steam Deck part (download the AppImage in Desktop Mode, make it executable, Add a Non-Steam Game, pick a gamepad layout) and a Windows handheld part (the installer, and adding the app to Armoury Crate or Legion Space). The README's download table and `scripts/release/notes.ts` name the AppImage as the file for a Steam Deck.
- **Exit.** `pnpm desktop smoke` is green with the new member; the unit tests of `handheld.ts` and of the first-launch size are green. Device checks: the app opens from Gaming Mode in full screen, a finger plays a round, and the first-launch size is readable.

## 2. Reading a pad

No screen changes in this section.

- **State** (`src/ui/web/gamepad/pad-state.ts`, new, pure). From one pad's snapshot and the one before it: which buttons went down, which direction the D-pad or the left stick holds (a dead zone, and a wider one to let go, so a resting stick never flickers), the repeat of a held direction (a first wait, then a steady rate), and the right stick's scroll speed. Tests read every number.
- **Loop** (`pad-loop.ts`, new). One module store, as the code standards ask of a platform listener many components read. It listens for `gamepadconnected` and `gamepaddisconnected` and polls on `requestAnimationFrame` only while a `standard` pad is connected and the page is shown (`src/ui/web/page-shown.ts`); with no pad it costs nothing. It stops on unmount and when the last pad goes.
- **Which input is in use.** The store says whether the last input was a pad, a key or the pointer (`table-keys.ts` tracks the last two today, for the focus ring). The focus ring, the cursor and the button prompts show only while it is the pad, so a mouse or touch player sees nothing new.
- **Setting.** Controller is a desktop setting beside Keyboard shortcuts (`src/ui/web/key-prefs.ts`), on by default: off reads no pad. Its words go in every language's catalogue (`docs/architecture.md`, Menu words).
- **Exit.** Unit tests; `src/play/compiler.test.ts` stays at zero bailouts; a scratch `pnpm browser run` script with a stubbed `navigator.getGamepads` shows the store following a press.

## 3. The screens by pad

- **Direction** (`src/ui/web/gamepad/nearest.ts`, new, pure). From a rectangle and a direction, the nearest rectangle among the candidates: those whose centre lies that way, ranked by distance along the direction plus a heavier weight across it. One function serves the screens and the table (section 4).
- **Candidates.** The controls the top layer shows: what `CONTROL` matches in `table-keys.ts`, text fields and sliders, not `inert`, not hidden under a pushed screen (`src/ui/web/shown.ts`). A direction with no candidate does nothing. The first press on a screen with no focus takes the first control.
- **Focus.** The move is `element.focus()` with `scrollIntoView` on the nearest edge. While the pad is the input in use, the page's styles (`src/ui/web/page-styles.ts`) draw the design system's focus ring on `:focus`, since the browser's own `:focus-visible` does not count a gamepad.
- **Press and back.** A clicks the focused control. B is Escape where a layer or a popover is open and the stack's Back elsewhere; on a hub it does nothing. LB and RB change the tab (`src/screens/routes/(tabs)/_layout.tsx`). Menu opens Settings from a hub.
- **Sliders and lists.** On a slider, left and right are its arrows (`src/ui/web/volume-keys.ts`) and up and down leave it. The right stick scrolls the nearest scrollable parent of the focus. A long list (the card pool, History) repeats along its rows at the held rate.
- **The booklet reader.** LB and RB turn the page, the right stick pans, and X and Y zoom out and in: the keys it has today (`ACCESSIBILITY.md`, Known gaps).
- **Exit.** Unit tests of `nearest.ts` on real screen layouts taken as rectangle fixtures; `pnpm test a11y` green; shots of two screens with the ring (`pnpm browser shot` after a stubbed press). `ux` reviews. Device check: every screen from the hubs to a briefing is reached and left with the pad alone.

## 4. The table by pad

- **Cursor** (`src/play/canvas/web/pad-cursor.ts`, new, pure, with its store). Its candidates are the layout's slots, moved to page coordinates, and the table's controls (the dock, the command column, the top bar) as section 3 finds them. So the stick walks from a card to the dock's buttons and back with one rule. While a sheet, a panel, a preview or the menu is open, only that layer's controls are candidates, which is section 3's rule.
- **Drawing.** The cursor is a ring in the focus ring's colour and width around the slot, on a layer over the canvas as the Alt look's is (`src/play/canvas/web/alt-look-layer.tsx`), so a move records no canvas scene. It follows a slot that moves and goes to the nearest slot when its card leaves. It shows only while the pad is the input in use.
- **A, Y, X, View, Menu.** A on a slot runs the tap a click runs (`afterTap`); A on a control clicks it. Y opens what a right click opens. X, View and B run `primary`, `undo` and `escape` through the table's key route, by a new entry that takes a `TableKey` from the pad, so the route's gates (a spotlight, a scrub, a layer over the table) hold for the pad. Controller on with Keyboard shortcuts off still runs them. Menu opens the table menu.
- **The hand.** LB and RB run the hand's `prev` and `next`, which raise it. While the pad holds it open, A is `play` (a second A confirms, as Enter, Enter does), Y is `look` and B is `close`. Down from the lowest row of the table raises the hand too, and up lowers it.
- **A pick.** When a moment that asks for cards opens and the cursor's slot does not glow (`src/play/canvas/highlight-of.ts`), the cursor moves to the first slot that does. It still moves over every card, so the player can read one before choosing.
- **Table as a list.** Its rows and tray are controls, so section 3 already works there, with X, View, LB and RB as above.
- **Docs.** `docs/design-system-table.md` gets a Gamepad section beside Pointer and keys, and `ACCESSIBILITY.md` says the drawn table takes a gamepad.
- **Exit.** Unit tests of the cursor on layout fixtures and of the route's new entry; no golden, step log or `data/` file moves (no engine change); a scratch script plays a round of a fixture with stubbed presses; shots of the cursor on a card, on the dock and in a pick. `reviewer` and `ux` review. Device check: a whole scenario is played with the pad alone.

## 5. Prompts and words

- **Dock hints.** Where a dock button shows its key (`hints`, `src/ui/web/key-prefs.ts`; `src/play/choice/dock/buttons.canvaskit.tsx`), it shows the button's glyph while the pad is the input in use: X on the primary. The glyphs are drawn shapes with a letter, in the design system's tokens, not a vendor's art.
- **The list of buttons.** The shortcut sheet (`src/play/chrome/web/shortcut-sheet.tsx`) shows the table of The buttons while the pad is in use, and the table menu's row opens it. Settings shows the same list under Controller, with Swap confirm and back.
- **Words.** Instructions that say Click say Press while the pad is in use (`src/ui/web/click-words.ts`). Every new string is a key in every language's catalogue and passes `avoid-ai-writing` in detect mode.
- **Exit.** The words tests; shots of the dock and the sheet in both themes.

## 6. Writing text

- A on a text field focuses it. While it holds the focus, B leaves it and the D-pad moves the caret, not the focus.
- On a Deck (section 1's flag), a line under the focused field says that Steam + X opens the keyboard. On Windows, the line says to tap the field.
- The fields are few: a deck's and a profile's name, the card search, the deck import, a table's code and chat, the log's notes. Every one keeps a way out by pad.
- **Exit.** Device check: a deck is named on a Deck and on a Windows handheld.

## 7. Rumble

- The table's haptics (`src/ui/haptics.ts`) play on the pad that made the last press, through `vibrationActuator.playEffect("dual-rumble")` where the pad has one, short and weak, under the Haptics setting. A pad without an actuator plays nothing.
- **Exit.** Unit tests of the mapping from a haptic to an effect. Device check: the Sent tick is felt and Haptics off stops it.

## Device checks

For the user, on a Steam Deck (Gaming Mode and Desktop Mode) and on one Windows handheld, with a build from `pnpm desktop pack` or a dry-run release. Each line names the section it closes.

1. The AppImage starts from Gaming Mode with no launch option, in full screen, and a finger plays a round (1).
2. Steam's overlay, Steam + X and the Quick Access menu open over the app (1, 6).
3. The first-launch size is readable at arm's length, and a 44 pt control is easy to tap (1).
4. The pad moves the focus once for each press, in Gaming Mode and in Desktop Mode with Steam running (2, 3).
5. A scenario is played from the briefing to the result with the pad alone (4).
6. A deck is named (6). The Sent tick is felt (7).

## Open for the user

- **Which handhelds are at hand for the checks.** The plan assumes a Steam Deck and one Windows handheld. With only one of them, the other's lines in the guide are marked as not tested.
- **A keyboard drawn by the app.** Recommended: no. The fields are few and each system has a keyboard. If the Windows check shows that reaching the screen for every field is poor, a small keyboard for names and the search is a section 8.
- **A Flatpak.** Recommended: no for now. The AppImage works on a read-only system and a Flatpak needs device access for the pad. Flathub's rules for a fan-made game with a publisher's art are a separate question. A `.flatpak` file on the Releases page is possible later.
- **A full remap of the buttons.** Recommended: after the first release with a pad, if players ask. The Game Accessibility Guidelines list remapping as a basic point, and Steam Input gives it on a Deck but Windows gives none.

## Not in this plan

- A gamepad on the Android and iOS apps.
- A Steam release, Steamworks and Deck Verified.
- Windows on Arm and Linux on Arm builds.
- PlayStation and Nintendo glyphs. Their pads work as `standard` ones; the prompts show the Xbox letters.

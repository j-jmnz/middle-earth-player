# Plan: check the gamepad and the handhelds on a device

The app reads a gamepad (`docs/design-system-table.md`, Gamepad) and the desktop app starts ready on a handheld PC (`docs/architecture.md`, Desktop). All of it was checked with a simulated gamepad in Chromium and with unit tests. What is left needs a device, so only the user can do it. When a check fails, its fix is the work; when all pass, delete this file and the line "Nobody has tested the app on these handhelds yet" in `guide/install.md`.

## Device checks

On a Steam Deck (Gaming Mode and Desktop Mode) and on one Windows handheld, with a build from `pnpm desktop pack` or a dry-run release.

1. The AppImage starts from Gaming Mode with no launch option, in full screen, and a finger plays a round. A 2022 report of another Electron app needed `--no-sandbox` (https://steamcommunity.com/app/1675200/discussions/1/4826187053916237100); the app never sets that flag, so find the cause first.
2. SteamOS runs the AppImage without `libfuse2`.
3. Steam's overlay, Steam + X and the Quick Access menu open over the app.
4. The first-launch size is readable at arm's length, and a control is easy to tap.
5. The pad moves the ring once for each press, in Gaming Mode and in Desktop Mode with Steam running. If nothing moves, see what `navigator.getGamepads()` gives: only a pad mapped as `standard` is read.
6. A scenario is played from the briefing to the result with the pad alone, and a deck is named.
7. The Sent tick is felt, and Vibration off stops it.
8. An MSI Claw is known as a handheld: its larger first size and the line under a text field show. Its firmware name is taken from MSI's shop pages (`desktop/handheld.ts`), not from a device.

## Not planned

- A keyboard drawn by the app: the fields are few and each system has one. Reopen this if check 6 shows that a field is poor to reach on Windows.
- A Flatpak, a full remap of the buttons, PlayStation and Nintendo names for them, and a gamepad on the Android and iOS apps.

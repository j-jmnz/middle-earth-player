// A web variant that has to copy a phone file (metro.config.js serves `X.canvaskit.ts(x)` in its place on the web platform) differs from it by the listed edits and nothing
// else, so a change to the phone's file shows up here until the copy follows it (docs/architecture.md, Screens).
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ROOT, tracked } from "./tracked.ts";

type Edit = readonly [from: string, to: string];

const read = (file: string): string => readFileSync(path.join(ROOT, file), "utf8");
// The file from `marker` on, or without its opening `//` comment: each copy has a header of its own.
// With `to`, the part ends after the first `to` that follows (a copy of one block of a longer file).
const body = (text: string, marker?: string, to?: string): string => {
  const start = marker === undefined ? text.search(/^(?!\/\/)/m) : text.indexOf(marker);
  expect(start, `no ${marker} in the file`).toBeGreaterThanOrEqual(0);
  if (to === undefined) return text.slice(start);
  const end = text.indexOf(to, start);
  expect(end, `no ${to} after ${marker}`).toBeGreaterThanOrEqual(0);
  return text.slice(start, end + to.length);
};

const COPIES: readonly { phone: string; web: string; from?: string; to?: string; edits: readonly Edit[] }[] = [
  {
    phone: "src/play/spotlight/use-spotlight.ts",
    web: "src/play/spotlight/use-spotlight.canvaskit.ts",
    edits: [
      ['import { Platform } from "react-native";\n', ""],
      [
        '// The web build lists the table and has no canvas to play a spotlight on.\nconst CANVAS = Platform.OS !== "web";',
        "// A canvas draws the spotlight on every platform (the web's once CanvasKit has loaded, and until then the list table ends each gate: reader-gate.ts).\nconst CANVAS = true;",
      ],
    ],
  },
  {
    // Space and 1 to 9 for the dock's buttons, each wearing its key (the header of buttons.canvaskit.tsx).
    phone: "src/play/choice/dock/buttons.tsx",
    web: "src/play/choice/dock/buttons.canvaskit.tsx",
    edits: [
      ["import { announce } from \"../../../ui/announce.ts\";\n", "import { announce } from \"../../../ui/announce.ts\";\nimport { buttonKey } from \"../../../ui/web/table-shortcuts.ts\";\nimport { KeyHint, useDockKeys } from \"./web/dock-keys.tsx\";\n"],
      ["    setArmed(null);\n    onButton(button);\n  };\n", "    setArmed(null);\n    onButton(button);\n  };\n  // Space and 1 to 9 run the same press (web/dock-keys.tsx).\n  const keysHere = useDockKeys(dock, press);\n"],
      ["          <PrimaryButton\n            label={primary.label}\n            testID={primary.testID}\n            dock\n            tone={primary.reach ? \"phase\" : \"accent\"}\n            compact={dense}\n            disabled={!ready}\n            accessibilityLabel={primaryLabel}\n            accessibilityHint={primaryHint}\n            onFocusChange={setPrimaryFocus}\n            onPress={() => press(primary)}\n          />\n", "          <KeyHint label={ready ? (w.shortcutKeys.space ?? null) : null} here={keysHere} word={primary.label}>\n            <PrimaryButton\n              label={primary.label}\n              testID={primary.testID}\n              dock\n              tone={primary.reach ? \"phase\" : \"accent\"}\n              compact={dense}\n              disabled={!ready}\n              accessibilityLabel={primaryLabel}\n              accessibilityHint={primaryHint}\n              onFocusChange={setPrimaryFocus}\n              onPress={() => press(primary)}\n            />\n          </KeyHint>\n"],
      ["          {dock.secondary.map((button) => (\n            <SecondaryButton key={button.testID} label={button.label} testID={button.testID} edged={button.reach === \"run\"} lit={button.reach === \"run\" && armed === button.testID} leading={button.reach === \"run\" && !dense ? skipMark : undefined} tight={dense} disabled={cardWaits || dock.held === true} accessibilityHint={button.arm ? w.dockTapTwice : undefined} onPress={() => press(button)} />\n          ))}\n", "          {dock.secondary.map((button, index) => (\n            <KeyHint key={button.testID} label={buttonKey(index)} here={keysHere} corner dense={dense}>\n              <SecondaryButton label={button.label} testID={button.testID} edged={button.reach === \"run\"} lit={button.reach === \"run\" && armed === button.testID} leading={button.reach === \"run\" && !dense ? skipMark : undefined} tight={dense} disabled={cardWaits || dock.held === true} accessibilityHint={button.arm ? w.dockTapTwice : undefined} onPress={() => press(button)} />\n            </KeyHint>\n          ))}\n"],
    ],
  },
  {
    // The keys, the focus, the slider's values and the pointer a page needs (the header of volume-slider.canvaskit.tsx).
    phone: "src/ui/sound/volume-slider.tsx",
    web: "src/ui/sound/volume-slider.canvaskit.tsx",
    edits: [
      ["import { stepVolume, volumeAt, volumeWords } from \"./volume.ts\";\n", "import { stepVolume, volumeAt, volumeWords } from \"./volume.ts\";\nimport { volumeKey } from \"../web/volume-keys.ts\";\n"],
      ["            onAccessibilityAction={(event) => onChange(stepVolume(value, event.nativeEvent.actionName === \"increment\"))}\n            style={{ flex: 1, minHeight: touch(s, ROW), justifyContent: \"center\" }}\n", "            onAccessibilityAction={(event) => onChange(stepVolume(value, event.nativeEvent.actionName === \"increment\"))}\n            focusable\n            aria-valuemin={0}\n            aria-valuemax={100}\n            aria-valuenow={Math.round(shown * 100)}\n            aria-valuetext={volumeWords(shown)}\n            onKeyDown={(event) => keyed(event, value, onChange)}\n            style={{ flex: 1, minHeight: touch(s, ROW), justifyContent: \"center\", cursor: \"pointer\" }}\n"],
      ["// The 44 pt target, as the switch row's.\nconst ROW = 44;\n", "// The 44 pt target, as the switch row's.\nconst ROW = 44;\n\n// A key the row moves the volume for is its own: the page does not scroll on it.\nfunction keyed(event: { nativeEvent: { key: string }; preventDefault: () => void }, value: number, onChange: (next: number) => void): void {\n  const next = volumeKey(event.nativeEvent.key, value);\n  if (next === null) return;\n  event.preventDefault();\n  onChange(next);\n}\n"],
    ],
  },
  {
    phone: "src/ui/text.tsx",
    web: "src/ui/web/text.canvaskit.tsx",
    from: "// Bold Text (the phone's",
    edits: [
      ["export function Text({ className, ...props }:", "export function Text({ className, children, ...props }:"],
      ["  return <NativeText className={face} {...props} />;\n", "  const language = useStore(tableSettings, (state) => state.settings.language);\n  return (\n    <NativeText className={face} {...props}>\n      {clickChildren(children, language)}\n    </NativeText>\n  );\n"],
    ],
  },
  {
    // The rail that names all seven phases where they fit (the header of phase-rail.canvaskit.tsx).
    phone: "src/play/phases/phase-rail.tsx",
    web: "src/play/phases/phase-rail.canvaskit.tsx",
    edits: [
      ['import { Text } from "../../ui/text.tsx";\n', 'import { Text } from "../../ui/text.tsx";\nimport { AllPhases, useAllPhases } from "./web/all-phases.tsx";\n'],
      ['  return (\n    <Pressable\n      testID="rail"\n', '  const all = useAllPhases(rail);\n  return (\n    <Pressable\n      testID="rail"\n      onLayout={all.onRail}\n'],
      ["          {/* What is on the table when it opens appears; it does not slide or fade in. */}\n", "          {all.measure}\n          {all.shown ? <AllPhases rail={rail} stopAhead={stopAhead} glow={glow} /> : (\n          // What is on the table when it opens appears; it does not slide or fade in.\n"],
      ["          </LayoutAnimationConfig>\n", "          </LayoutAnimationConfig>\n          )}\n"],
    ],
  },
  {
    // The seat dials capped at Large, then grown by the fit factor (the header of top-bar.canvaskit.tsx).
    phone: "src/screens/table/top-bar.tsx",
    web: "src/screens/table/top-bar.canvaskit.tsx",
    edits: [
      ['import { UiScaleContext, useUiScale } from "../../ui/ui-scale";\n', 'import { UiScaleContext, useUiScale } from "../../ui/ui-scale";\nimport { useFitFactor } from "../../ui/web/fit-factor";\n'],
      ["  const s = useUiScale();\n  const screen = useWindowDimensions();", "  const s = useUiScale();\n  // The cap on the seat dials is on the Text size; the fit factor multiplies what is left.\n  const fitFactor = useFitFactor();\n  const screen = useWindowDimensions();"],
      ["value={dialScale(s)}", "value={dialScale(s / fitFactor) * fitFactor}"],
    ],
  },
  {
    phone: "src/screens/data/database-error.tsx",
    web: "src/screens/data/database-error.canvaskit.tsx",
    from: "export class DatabaseBoundary",
    edits: [],
  },
  {
    // The web variants' ribbon: a waiting service worker beside the release offer, Reload for Download (the header of ribbon.canvaskit.tsx).
    phone: "src/screens/update/ribbon.tsx",
    web: "src/screens/update/ribbon.canvaskit.tsx",
    edits: [
      ["import { offerDetail, offerLinkHint, offerLinkLabel, offerTitle, ribbonShows, updateStore } from \"../../ui/update/offer\";\n", "import { offerDetail, offerLinkHint, offerLinkLabel, offerTitle, ribbonShows, updateStore } from \"../../ui/update/offer\";\nimport { applyWorkerUpdate, closeWorkerOffer, WORKER_OFFER } from \"../../ui/web/worker-updates\";\n"],
      ["import { usePathname } from \"expo-router\";\n", "import { usePathname, useRootNavigationState } from \"expo-router\";\n"],
      ["import { ribbonFits } from \"./ribbon-place\";\n", "import { draftIsDirty, useDeckDraft } from \"../deck/draft\";\nimport { ribbonFits } from \"./ribbon-place\";\nimport { tableInStack } from \"./table-stack\";\nimport { useWorkerOffer } from \"./worker-offer\";\n"],
      ["  announce(offerTitle(version));\n", "  announce(version === WORKER_OFFER ? wordsNow().updateWorkerTitle : offerTitle(version));\n"],
      ["            {offerTitle(version, w)}\n          </Text>\n          <Text className=\"text-label text-muted\">{offerDetail(APP_VERSION, w)}</Text>\n", "            {version === WORKER_OFFER ? w.updateWorkerTitle : offerTitle(version, w)}\n          </Text>\n          <Text className=\"text-label text-muted\">{version === WORKER_OFFER ? w.updateWorkerDetail : offerDetail(APP_VERSION, w)}</Text>\n"],
      ["        <TextButton label={w.actionDownload} tone=\"accent\" testID=\"update-ribbon-get\" accessibilityLabel={offerLinkLabel(version, w)} accessibilityHint={offerLinkHint(w)} onPress={() => openReleasePage(version)} />\n", "        {version === WORKER_OFFER ? (\n          <TextButton label={w.updateWorkerAction} tone=\"accent\" testID=\"update-ribbon-reload\" accessibilityHint={w.updateWorkerHint} onPress={applyWorkerUpdate} />\n        ) : (\n          <TextButton label={w.actionDownload} tone=\"accent\" testID=\"update-ribbon-get\" accessibilityLabel={offerLinkLabel(version, w)} accessibilityHint={offerLinkHint(w)} onPress={() => openReleasePage(version)} />\n        )}\n"],
      ["<GlassIconButton label={w.updateCloseNext} testID=\"update-ribbon-close\" mark={(color) => <CrossMark color={color} />} onPress={() => dismissUpdate(version)} />", "<GlassIconButton\n          label={version === WORKER_OFFER ? w.updateCloseNow : w.updateCloseNext}\n          testID=\"update-ribbon-close\"\n          mark={(color) => <CrossMark color={color} />}\n          onPress={() => (version === WORKER_OFFER ? closeWorkerOffer() : dismissUpdate(version))}\n        />"],
      ["  const offer = useUpdateOffer();\n", "  const released = useUpdateOffer();\n  // The web app's waiting service worker comes first; in every other build it is null and the release offer stands.\n  // A reload drops the whole stack, so the offer waits while a game is anywhere in it (Rules or a card opened from the table) and while the deck editor holds changes it has not saved.\n  const gameInStack = tableInStack(useRootNavigationState()?.routes);\n  const unsavedDeck = useDeckDraft(draftIsDirty);\n  const offer = useWorkerOffer(gameInStack || unsavedDeck) ?? released;\n"],
      ["import { useWords } from \"../../ui/words\";\n", "import { useWords, wordsNow } from \"../../ui/words\";\nimport { webAppBuild } from \"../nav/webapp\";\nimport { AndroidSheet } from \"../browser/android-sheet\";\nimport { InstallSheet } from \"../browser/install-sheet\";\nimport { PicturesAsk } from \"../images/web/ask-sheet\";\n"],
      ["    <View style={{ flex: 1 }}>\n      {shown ?", "    <View style={{ flex: 1 }}>\n      {/* The web app's sheets, never two at once: the install steps for Safari on iOS in a tab (browser/install-sheet.tsx) or the Android app notice (browser/android-sheet.tsx), then the one question about pictures, once, at its first launch (images/web/ask-sheet.tsx, which waits for either); nothing in any other build. */}\n      {webAppBuild() ? <InstallSheet /> : null}\n      {webAppBuild() ? <AndroidSheet /> : null}\n      {webAppBuild() ? <PicturesAsk /> : null}\n      {shown ?"],
    ],
  },
  {
    // A radio tile that can say a note as its hint (the header of radio-tile.canvaskit.tsx).
    phone: "src/screens/kit/radio-tile.tsx",
    web: "src/screens/kit/radio-tile.canvaskit.tsx",
    edits: [
      ["export function RadioTile({ selected, testID, label, onPress, className, children }: { selected: boolean; testID: string; label: string; onPress: () => void; className: string; children: ReactNode }) {", "export function RadioTile({ selected, testID, label, hint, onPress, className, children }: { selected: boolean; testID: string; label: string; hint?: string; onPress: () => void; className: string; children: ReactNode }) {"],
      ["      accessibilityLabel={label}\n", "      accessibilityLabel={label}\n      accessibilityHint={hint}\n"],
    ],
  },
  {
    // The category list with Saves' own line in the web app (the header of home.canvaskit.tsx).
    phone: "src/screens/settings/home.tsx",
    web: "src/screens/settings/home.canvaskit.tsx",
    from: "export function CategoryList(",
    to: "  );\n}\n",
    edits: [
      [
        "  return (\n    <View testID=\"app-settings-categories\">",
        "  const backedUpAt = useBackedUpAt();\n  const storageLine = useStorageLine();\n  // The lines the web app's build says in place of the catalog's: the last backup's day under Saves, and the size on this device under Storage once it is known.\n  const webLine = (id: CategoryId): string | null => {\n    if (!webAppBuild()) return null;\n    if (id === \"saves\") return backupLine(backedUpAt, localDay, w);\n    return id === \"storage\" && storageLine !== \"\" ? storageLine : null;\n  };\n  return (\n    <View testID=\"app-settings-categories\">",
      ],
      ["detail={category.id === \"updates\" ? aboutLine : (storageDetail(category.id, fanLine) ?? languageDetail(category.id, settings, pictureLanguage, w) ?? statsDetail(category.id, statsLine) ?? categorySummary(category.id, settings, SCREEN_PLATFORM, w))}", "detail={category.id === \"updates\" ? aboutLine : (webLine(category.id) ?? storageDetail(category.id, fanLine) ?? languageDetail(category.id, settings, pictureLanguage, w) ?? statsDetail(category.id, statsLine) ?? categorySummary(category.id, settings, SCREEN_PLATFORM, w))}"],
    ],
  },
  {
    // A scenario's scene that renders again when its file lands or goes (the header of art.canvaskit.tsx).
    phone: "src/screens/art/art.tsx",
    web: "src/screens/art/art.canvaskit.tsx",
    edits: [
      ["import { scanAssets } from \"../images/scan-map\";\nimport { useCachedImage } from \"../images/store\";\n", "import { scanAssets } from \"../images/scan-map\";\nimport { useCachedImage } from \"../images/store\";\nimport { webAppBuild } from \"../nav/webapp\";\nimport { useHere } from \"../images/web/here-hooks\";\n"],
      ["/**\n * A scenario's picture:", "// Whether the scene's file can be shown now; in the web app's build the component renders again when that changes (web/here.ts), in every other build it never does.\nconst useSceneHere: (key: string) => boolean = webAppBuild() ? useHere : () => true;\n\n/**\n * A scenario's picture:"],
      ["  const card = useSceneCard(scenarioId);\n  const kept = useCachedImage(card ? `${card.code}.scene` : \"\");", "  const card = useSceneCard(scenarioId);\n  const here = useSceneHere(card ? `${card.code}.scene` : \"\");\n  const kept = useCachedImage(card ? `${card.code}.scene` : \"\");"],
      ["    const scene = card ? (scanAssets", "    const scene = card && here ? (scanAssets"],
      ["  }, [card, kept]);\n}\n\n/** How tall", "  }, [card, here, kept]);\n}\n\n/** How tall"],
    ],
  },
  {
    // The hooks the held layer shares with the phone's spotlight layer (the header of held-layer.tsx: change the two together).
    phone: "src/play/spotlight/layer.native.tsx",
    web: "src/play/spotlight/held-layer.tsx",
    from: "  const s = useUiScale();\n",
    to: "  }, [canPlay, theme]);\n",
    edits: [],
  },
  {
    phone: "src/play/canvas/table-canvas.native.tsx",
    web: "src/play/canvas/row-feet-probe.tsx",
    from: "// Until the screen has measured",
    to: "  return null;\n}\n",
    edits: [["function RowFeetProbe", "export function RowFeetProbe"]],
  },
  {
    // A hand card is also posed by the mouse's lift, in place (the header of hand-scrub.canvaskit.tsx).
    phone: "src/play/canvas/hand-scrub.native.tsx",
    web: "src/play/canvas/hand-scrub.canvaskit.tsx",
    edits: [
      ["import { cardFrame } from \"./frame.ts\";\nimport type { Scrub } from \"./hand-gestures.native.ts\";\nimport type { CardSlot } from \"../layout/layout.ts\";\n", "import { cardFrame } from \"./frame.ts\";\nimport type { Scrub as PhoneScrub } from \"./hand-gestures.native.ts\";\nimport type { CardSlot } from \"../layout/layout.ts\";\n"],
      ["import { scrubPose } from \"./scrub-pose.ts\";\nimport type { TableTokens } from \"../../ui/tokens.ts\";\n\n", "import { scrubPose } from \"./scrub-pose.ts\";\nimport { mousePose, type MouseLift } from \"./web/scrub-under.ts\";\nimport type { TableTokens } from \"../../ui/tokens.ts\";\n\ntype Scrub = PhoneScrub & { mouse?: MouseLift };\n\n"],
      ["  const room = scrub.spread.room;\n  const { cx, cy } = cardFrame(slot);\n", "  const room = scrub.spread.room;\n  const mouse = scrub.mouse;\n  const place = mouse?.places[at];\n  const { cx, cy } = cardFrame(slot);\n"],
      ["    const pose = scrubPose(slot, target, { rise: scrub.rise.get(), apart: scrub.apart.get(), lift: scrub.lift.get() }, lifted, room, drop);\n    return [{ translateX: pose.dx }, { translateY: pose.dy }, { scale: pose.scale }, { rotate: pose.rot }];\n  }, [slot, target, top, at, room]);\n  return (\n", "    const pose = scrubPose(slot, target, { rise: scrub.rise.get(), apart: scrub.apart.get(), lift: scrub.lift.get() }, lifted, room, drop);\n    // The mouse's card stands straight up from its resting place; the one it left, in its own place, falls back.\n    const up = !mouse ? 0 : at === mouse.index.get() ? mouse.lift.get() : !top && at === mouse.left.get() ? mouse.drop.get() : 0;\n    const own = place && up > 0 ? mousePose(slot, place, up) : { dx: 0, dy: 0, rot: 0 };\n    return [{ translateX: pose.dx + own.dx }, { translateY: pose.dy + own.dy }, { scale: pose.scale }, { rotate: pose.rot + own.rot }];\n  }, [slot, target, top, at, room, mouse, place]);\n  return (\n"],
    ],
  },
  {
    // The browser decodes and resizes each card picture off the main thread (createImageBitmap) in place of CanvasKit's decode and halving steps,
    // a few at once, and a replaced copy is kept while the committed map draws it.
    phone: "src/play/canvas/table-images.native.ts",
    web: "src/play/canvas/table-images.canvaskit.ts",
    edits: [
      ["import { boxesKey, coverPixels, pixelBoxes, redecode, SLACK, sourceId, type Box, type SourceId } from \"./table-pictures.ts\";\n", "import { boxesKey, coverPixels, pixelBoxes, redecode, SLACK, sourceId, type Box, type SourceId } from \"./table-pictures.ts\";\nimport { splitRetired } from \"./web/retired.ts\";\n"],
      ["  /** Disposes the copies the canvas has stopped drawing: called once the map without them is committed. */\n  disposeRetired(): void {\n    const done = this.retired;\n    this.retired = [];\n", "  /** Disposes the copies the canvas has stopped drawing: called once `drawn` is committed. One replaced since that map was announced is still in it, and waits for the next (web/retired.ts). */\n  disposeRetired(drawn: ReadonlyMap<string, SkImage>): void {\n    const { done, kept } = splitRetired(this.retired, drawn);\n    this.retired = kept;\n"],
      ["    this.disposeRetired();\n", "    this.disposeRetired(NONE);\n"],
      ["    pictures.disposeRetired();\n", "    pictures.disposeRetired(images);\n"],
      ["import { FilterMode, MipmapMode, Skia, type SkImage } from \"@shopify/react-native-skia\";\n", "import { Skia, type SkImage } from \"@shopify/react-native-skia\";\n"],
      ["import { Image as RNImage, PixelRatio } from \"react-native\";\n\n", "import { Image as RNImage, PixelRatio } from \"react-native\";\n\nimport { encodedSize } from \"../../ui/skia/encoded-size.ts\";\n"],
      ["// Draws `image` into a surface `w` x `h` with linear filtering, and releases `image`.\nfunction redraw(image: SkImage, w: number, h: number): SkImage {\n  const surface = Skia.Surface.Make(w, h);\n  if (!surface) return image;\n  surface.getCanvas().drawImageRectOptions(image, Skia.XYWHRect(0, 0, image.width(), image.height()), Skia.XYWHRect(0, 0, w, h), FilterMode.Linear, MipmapMode.None);\n  const next = surface.makeImageSnapshot();\n  surface.dispose();\n  image.dispose();\n  return next;\n}\n\n// The decoded file brought down to cover `box` (pixels), keeping its shape: halved while it is more than twice the size (each\n// linear step then averages every pixel it drops), then drawn to the size.\nfunction atSize(full: SkImage, box: Box): SkImage {\n  const target = coverPixels({ w: full.width(), h: full.height() }, box, 1);\n  let image = full;\n  while (image.width() >= 2 * target.w && image.height() >= 2 * target.h) {\n    const half = redraw(image, Math.round(image.width() / 2), Math.round(image.height() / 2));\n    // No surface (memory pressure): keep what there is rather than try again.\n    if (half === image) return image;\n    image = half;\n  }\n  return image.width() === target.w && image.height() === target.h ? image : redraw(image, target.w, target.h);\n}\n\n", "// The file decoded by the browser at the size that covers `box` (pixels), keeping its shape: createImageBitmap decodes and resizes it off the main\n// thread, with the filter that matches the phone's halving steps (resizeQuality \"medium\"), and CanvasKit takes the bitmap as an image it uploads\n// to each canvas that draws it. A file whose header does not give its size is decoded whole first, then resized from that bitmap.\n"],
      ["    const data = await Skia.Data.fromURI(uri);\n    const full = Skia.Image.MakeImageFromEncoded(data);\n    data.dispose();\n    return full ? atSize(full, box) : null;\n", "    const response = await fetch(uri);\n    if (!response.ok) return null;\n    const blob = await response.blob();\n    const declared = encodedSize(new Uint8Array(await blob.arrayBuffer()));\n    const whole = declared ? null : await createImageBitmap(blob);\n    const size = declared ?? { w: whole?.width ?? 0, h: whole?.height ?? 0 };\n    const target = coverPixels(size, box, 1);\n    const options: ImageBitmapOptions = { resizeWidth: target.w, resizeHeight: target.h, resizeQuality: \"medium\" };\n    const bitmap = await (whole ? createImageBitmap(whole, options) : createImageBitmap(blob, options));\n    whole?.close();\n    return Skia.Image.MakeImageFromNativeBuffer(bitmap);\n"],
      ["// How long a frame may spend decoding before the rest wait for the next frame (ms): the work that blocks the JS thread is the\n// decode and the downscale, and a 60 Hz frame is 16 ms.\nconst FRAME_BUDGET = 6;\n", "// How many decodes run at once. The browser decodes on threads of its own, so the main thread only starts each and takes its bitmap, and a\n// few side by side fill a table of twenty cards in a few frames, where one at a time waited out each decode.\nconst AT_ONCE = 4;\n"],
      [" * The decodes run one at a time, and the next starts at once while the frame has used under FRAME_BUDGET ms (one decode at least),\n * else a frame later, so a draw of several cards does not stall the frames after it.\n", " * Up to AT_ONCE decodes run at a time, each started as soon as one ends: the browser decodes off the main thread, so a draw of several\n * cards does not stall the frames after it.\n"],
      ["  private busy = false;\n", "  private running = 0;\n"],
      ["  // The frames waiting: one to announce what has finished, one to start the next decode.\n", "  // The frame waiting to announce what has finished.\n"],
      ["  private pumping: number | null = null;\n", ""],
      ["    if (this.pumping != null) cancelAnimationFrame(this.pumping);\n", ""],
      ["    this.announcing = null;\n    this.pumping = null;\n", "    this.announcing = null;\n"],
      ["  // Decodes the next job, then the one after it while the frame (begun at `began`, ms) has budget left, else a frame later.\n  private pump(began: number = performance.now()): void {\n    if (this.busy) return;\n    const next = this.next();\n    if (!next) return;\n    const [code, job] = next;\n    this.queue.delete(code);\n    // The box the code wants now, not the one it was queued for; a code that left the table is not decoded.\n    const wanted = this.wanted.get(code);\n    if (!wanted) {\n      this.loading.delete(code);\n      this.pump(began);\n      return;\n    }\n    const box = redecode(job.box, wanted, this.slack) ? wanted : job.box;\n    this.busy = true;\n    void decode(job.source, box).then((image) => {\n      this.busy = false;\n      if (this.loading.get(code) === job.box) this.loading.delete(code);\n      this.keep(code, box, job.src, image);\n      if (performance.now() - began < FRAME_BUDGET) {\n        this.pump(began);\n        return;\n", "  // Starts the next jobs while fewer than AT_ONCE decodes run; each that ends starts the next.\n  private pump(): void {\n    while (this.running < AT_ONCE) {\n      const next = this.next();\n      if (!next) return;\n      const [code, job] = next;\n      this.queue.delete(code);\n      // The box the code wants now, not the one it was queued for; a code that left the table is not decoded.\n      const wanted = this.wanted.get(code);\n      if (!wanted) {\n        this.loading.delete(code);\n        continue;\n"],
      ["      this.pumping = requestAnimationFrame(() => {\n        this.pumping = null;\n", "      const box = redecode(job.box, wanted, this.slack) ? wanted : job.box;\n      this.running += 1;\n      void decode(job.source, box).then((image) => {\n        this.running -= 1;\n        if (this.loading.get(code) === job.box) this.loading.delete(code);\n        this.keep(code, box, job.src, image);\n"],
      ["      });\n    });\n", "      });\n    }\n"],
    ],
  },
  {
    // expo-sqlite's own file, copied for the synchronous save's wall-clock wait (src/screens/data/web/sync-wait.ts); metro.config.js serves the copy on the web platform.
    phone: "node_modules/expo-sqlite/web/WorkerChannel.ts",
    web: "src/screens/data/web/worker-channel.ts",
    edits: [
      ["import { Deferred } from './Deferred';\nimport { serialize, deserialize } from './SyncSerializer';\nimport {\n", "import { Deferred } from '../../../../node_modules/expo-sqlite/web/Deferred';\nimport { serialize, deserialize } from '../../../../node_modules/expo-sqlite/web/SyncSerializer';\nimport { SYNC_CLOCK_EVERY, giveBackSyncBuffers, syncWaitExpired, takeSyncBuffers } from './sync-wait';\nimport {\n"],
      ["} from './web.types';", "} from '../../../../node_modules/expo-sqlite/web/web.types';"],
      [
        "  const lockBuffer = new SharedArrayBuffer(4);\n  const lock = new Int32Array(lockBuffer);\n  const resultBuffer = new SharedArrayBuffer(1024 * 1024);\n",
        "  const buffers = takeSyncBuffers();\n  const { lockBuffer, resultBuffer } = buffers;\n  const lock = new Int32Array(lockBuffer);\n",
      ],
      ["  resultCopy.set(new Uint8Array(resultArray.buffer, 4, length));\n", "  resultCopy.set(new Uint8Array(resultArray.buffer, 4, length));\n  giveBackSyncBuffers(buffers);\n"],
      [
        "  let i = 0;\n  // @ts-expect-error: Remove this when TypeScript supports Atomics.pause\n  const useAtomicsPause = typeof Atomics.pause === 'function';\n  while (Atomics.load(lock, 0) === PENDING) {\n    ++i;\n\n    if (useAtomicsPause) {\n      if (i > 1_000_000) {\n        throw new Error('Sync operation timeout');\n      }\n      // @ts-expect-error: Remove this when TypeScript supports Atomics.pause\n      Atomics.pause();\n    } else {\n      // NOTE(kudo): Unfortunate for the busy loop,\n      // because we don't have a way for main thread to yield its execution to other callbacks.\n      if (i > 1000_000_000) {\n        throw new Error('Sync operation timeout');\n      }\n    }\n  }\n",
        "  const startedAt = performance.now();\n  let i = 0;\n  const useAtomicsPause = typeof Atomics.pause === 'function';\n  while (Atomics.load(lock, 0) === PENDING) {\n    ++i;\n\n    if (i % SYNC_CLOCK_EVERY === 0 && syncWaitExpired(startedAt, performance.now())) {\n      throw new Error('Sync operation timeout');\n    }\n    if (useAtomicsPause) {\n      Atomics.pause();\n    }\n  }\n",
      ],
    ],
  },
];

describe("web variants that copy a phone file", () => {
  for (const { phone, web, from, to, edits } of COPIES) {
    it(`${web} is ${phone} apart from its listed edits`, () => {
      let expected = body(read(phone), from, to);
      for (const [from, to] of edits) {
        expect(expected.split(from).length - 1, `the phone's file no longer holds: ${from}`).toBe(1);
        expected = expected.replace(from, () => to);
      }
      expect(body(read(web), from, to)).toBe(expected);
    });
  }
});

// Metro keeps one answer for a specifier a folder asks twice (per origin folder, specifier and platform), and metro.config.js redirects a phone file to its variant for every
// importer but the variant itself. So the specifier a variant uses to reach its phone file must be one no other file in its folder uses: otherwise a cached answer sent that file to
// the variant (or the variant to itself) depending on who asked first.
describe("the specifier a web variant reaches its phone file by", () => {
  const variants = tracked(["src"]).filter((file) => /\.canvaskit\.tsx?$/.test(file));
  const sourcesIn = (dir: string): string[] => tracked(["src"]).filter((file) => path.posix.dirname(file) === dir && /\.tsx?$/.test(file));

  it("finds the variants this check is about", () => {
    expect(variants.length).toBeGreaterThan(5);
  });

  for (const variant of variants) {
    it(`${variant} is the only file of its folder that asks for its phone file's specifier`, () => {
      const dir = path.posix.dirname(variant);
      const text = read(variant);
      const phoneBase = path.posix.basename(variant).replace(/\.canvaskit\.tsx?$/, "");
      const phoneFiles = [path.posix.join(dir, `${phoneBase}.native`), path.posix.join(dir, phoneBase), path.posix.join(dir, "..", `${phoneBase}.native`), path.posix.join(dir, "..", phoneBase)].map((file) => path.posix.normalize(file));
      const specifiers = [...text.matchAll(/from\s+["'](\.[^"']*)["']/g)]
        .map((match) => match[1] ?? "")
        .filter((specifier) => phoneFiles.includes(path.posix.normalize(path.posix.join(dir, specifier.replace(/\.tsx?$/, "")))));
      // A variant that is a copy of its phone file imports nothing of it; a copy of the whole file has no specifier to share.
      for (const specifier of specifiers) {
        const askers = sourcesIn(dir).filter((file) => file !== variant && !/\.test\.tsx?$/.test(file) && new RegExp(`["']${specifier.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["']`).test(read(file)));
        expect(askers, `${specifier} is also asked for by ${askers.join(", ")}`).toEqual([]);
      }
    });
  }
});

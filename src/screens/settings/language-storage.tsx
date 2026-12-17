// The Card pictures by language section of the Storage page of the phone, the desktop and the web app (docs/design-system.md, Pictures on this device): English, which is included and has no button, then a row for each
// language the build offers (Italiano, Español, Deutsch) with Download, Pause, Resume, Remove, its size, "N of M pictures" and the line a stopped download leaves. A held picture is drawn in place of the English one and
// Remove brings the English back, so the row is the only control. Nothing downloads until the player taps Download; no mode and no other download starts it (images/language/session.ts). No count shows until the launch
// scan has read the folder. The credit of each source is on the About page.
import { useState } from "react";
import { View } from "react-native";
import { useStore } from "zustand";

import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import { useWords, type Words } from "../../ui/words";
import { countOf } from "../images/fan-made/plan";
import { IDLE, type FanMade } from "../images/fan-made/run";
import { groupOf, type LanguageCode } from "../images/language/files";
import { QUEUE_FILES, QUEUE_LANGUAGES, downloadLanguage, pauseLanguage, removeLanguage } from "../images/language/session";
import { failureLine } from "../images/language/words";
import type { Freed, Removed } from "../images/storage/words";
import { Label } from "../kit/chrome";
import { StorageGroup } from "./storage-group";
import { StorageRow } from "./storage-row";

const NAMES: Record<LanguageCode, Removed> = { it: { kind: "group", name: "Italian" }, es: { kind: "group", name: "Spanish" }, de: { kind: "group", name: "German" } };
const nameOf = (code: LanguageCode, w: Words): string => (code === "es" ? w.languageSpanishName : code === "de" ? w.languageGermanName : w.languageItalianName);

// One language's row with its failure line, over the queue's state.
function LanguageRow({ queue, code }: { queue: FanMade; code: LanguageCode }) {
  const s = useUiScale();
  const w = useWords();
  const held = useStore(queue.store, (state) => state.held);
  const run = useStore(queue.store, (state) => state.runs[groupOf(code)] ?? IDLE);
  // What the open Remove question says it frees, or null while it is closed.
  const [asking, setAsking] = useState<Freed | null>(null);
  const count = countOf(QUEUE_FILES, groupOf(code), held);
  return (
    <View style={{ gap: 4 * s }}>
      <StorageRow
        row={count}
        name={nameOf(code, w)}
        what={NAMES[code]}
        keep={run.paused ? "stopped" : run.running ? "kept" : "none"}
        busy={run.running && !run.paused}
        everything={false}
        asking={asking}
        also={w.languageRemoveAlso}
        onStart={() => downloadLanguage(code)}
        onResume={() => downloadLanguage(code)}
        onStop={() => pauseLanguage(code)}
        onAsk={() => setAsking({ bytes: count.heldBytes, held: count.held > 0 })}
        onConfirm={() => {
          setAsking(null);
          void removeLanguage(code);
        }}
        onKeep={() => setAsking(null)}
      />
      {run.failure ? (
        <Label tone="danger" testID={code === "it" ? "pictures-failure-language" : `pictures-failure-language-${code}`}>
          {failureLine(run.failure, w)}
        </Label>
      ) : null}
    </View>
  );
}

export function LanguageStorage({ queue }: { queue: FanMade }) {
  const s = useUiScale();
  const w = useWords();
  const scanned = useStore(queue.store, (state) => state.scanned);
  const held = useStore(queue.store, (state) => state.held);
  if (!scanned) return <Label testID="language-storage-reading">{w.storageReading}</Label>;
  const bytes = QUEUE_LANGUAGES.reduce((total, code) => total + countOf(QUEUE_FILES, groupOf(code), held).heldBytes, 0);
  const site = QUEUE_LANGUAGES.some((code) => code !== "it");
  return (
    // Each language's row carries its Remove, so the section's heading has none.
    <StorageGroup id="language" title={w.languageGroupTitle} what={{ kind: "group", name: "Italian" }} bytes={bytes} removable={false} stops={false} asking={null} onAsk={() => undefined} onConfirm={() => undefined} onKeep={() => undefined}>
      {QUEUE_LANGUAGES.includes("it") ? <Label testID="language-storage-note">{w.languageNote}</Label> : null}
      {site ? <Label testID="language-storage-site-note">{w.languageSiteNote}</Label> : null}
      <View testID="pictures-row-english" className="min-h-touch flex-row flex-wrap items-center justify-between" style={{ paddingVertical: 6 * s, columnGap: 12 * s }}>
        <Text className="shrink text-body font-semibold text-bone">{w.languageEnglishName}</Text>
        <Label testID="pictures-state-english" tone="bone">
          {w.languageEnglishState}
        </Label>
      </View>
      {QUEUE_LANGUAGES.map((code) => (
        <LanguageRow key={code} queue={queue} code={code} />
      ))}
    </StorageGroup>
  );
}

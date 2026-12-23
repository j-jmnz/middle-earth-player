// The card pictures' half of the Language page of Settings (page.tsx) on the phone, the desktop and the web app (docs/design-system.md, Pictures on this device). First the Card picture language setting, a choice of its own
// beside the menu language: English, then each language the build offers. Then the section Card pictures by language: a row for each offered language (Italiano, Español, Deutsch) with Download, Pause, Resume, Remove, its
// size, a line "N of M pictures · From <source>" and the line a stopped download leaves. Download also chooses that language, and Remove of the chosen one brings the English back. Nothing downloads until the player taps
// Download; no mode, no choice of a language and no other download starts it (images/language/session.ts). Nothing shows until the launch scan has read the folder. The credit of each source ends the Language page (page.tsx).
import { useState } from "react";
import { View } from "react-native";
import { useStore } from "zustand";

import { SettingChoice } from "../../play/chrome/setting-row";
import { ChoiceList } from "../../ui/choices/choice-list";
import { tableSettings } from "../../ui/table-settings";
import { useUiScale } from "../../ui/ui-scale";
import { LANGUAGE_NAMES, useWords, type Words } from "../../ui/words";
import { countOf } from "../images/fan-made/plan";
import { IDLE, type FanMade, type FanMadeState } from "../images/fan-made/run";
import { groupOf, type LanguageCode } from "../images/language/files";
import { QUEUE_FILES, QUEUE_LANGUAGES, choosePictureLanguage, downloadLanguage, pauseLanguage, removeLanguage, resumeLanguage, shownPictureLanguage } from "../images/language/session";
import { LANGUAGE_WORDS, failureLine } from "../images/language/words";
import type { Freed } from "../images/storage/words";
import { Label } from "../kit/chrome";
import { StorageGroup } from "./storage-group";
import { StorageRow } from "./storage-row";

// The line under a row's name: how many of the list's pictures are here, and whose server they come from (the Italian community's, or this site's).
const coversOf = (code: LanguageCode, held: number, total: number, w: Words): string => (code === "it" ? w.languageCoversItalian({ held, total }) : w.languageCoversSite({ held, total }));

// One language's row with its failure line, over the queue's state.
function LanguageRow({ queue, code }: { queue: FanMade; code: LanguageCode }) {
  const s = useUiScale();
  const w = useWords();
  const held = useStore(queue.store, (state) => state.held);
  const run = useStore(queue.store, (state) => state.runs[groupOf(code)] ?? IDLE);
  const shown = useStore(tableSettings, (state) => shownPictureLanguage(state.settings.pictureLanguage, held));
  // What the open Remove question says it frees, or null while it is closed.
  const [asking, setAsking] = useState<Freed | null>(null);
  const count = countOf(QUEUE_FILES, groupOf(code), held);
  return (
    <View style={{ gap: 4 * s }}>
      <StorageRow
        row={count}
        name={LANGUAGE_WORDS[code].name(w)}
        covers={coversOf(code, count.held, count.total, w)}
        what={{ kind: "group", name: code }}
        keep={run.paused ? "stopped" : run.running ? "kept" : "none"}
        busy={run.running && !run.paused}
        everything={false}
        asking={asking}
        {...(shown === code ? { also: w.languageRemoveAlso } : {})}
        onStart={() => downloadLanguage(code)}
        onResume={() => resumeLanguage(code)}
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

// The Card picture language setting: English, then each language the build offers, with how much of it is on the device. The choice downloads nothing and leaves the menu language alone.
function PictureLanguageRow({ held }: { held: FanMadeState["held"] }) {
  const w = useWords();
  const shown = useStore(tableSettings, (state) => shownPictureLanguage(state.settings.pictureLanguage, held));
  const offered = QUEUE_LANGUAGES.map((code) => {
    const count = countOf(QUEUE_FILES, groupOf(code), held);
    return { value: code, word: LANGUAGE_NAMES[code], state: count.held > 0 ? w.pictureLanguageHeld({ held: count.held, total: count.total }) : w.pictureLanguageNone };
  });
  return (
    <SettingChoice title={w.pictureLanguageTitle} detail={w.pictureLanguageLine} testID="app-settings-picture-language">
      <ChoiceList choices={[{ value: "en", word: LANGUAGE_NAMES.en, state: w.languageEnglishState }, ...offered]} value={shown} onChange={choosePictureLanguage} testIDPrefix="app-settings-picture-language" accessibilityLabel={w.pictureLanguageTitle} />
    </SettingChoice>
  );
}

export function LanguageStorage({ queue }: { queue: FanMade }) {
  const w = useWords();
  const scanned = useStore(queue.store, (state) => state.scanned);
  const held = useStore(queue.store, (state) => state.held);
  if (!scanned) return <Label testID="language-storage-reading">{w.storageReading}</Label>;
  const bytes = QUEUE_LANGUAGES.reduce((total, code) => total + countOf(QUEUE_FILES, groupOf(code), held).heldBytes, 0);
  return (
    <View>
      <PictureLanguageRow held={held} />
      {/* Each language's row carries its Remove, so the section's heading has none. */}
      <StorageGroup id="language" title={w.languageGroupTitle} what={{ kind: "group", name: "it" }} bytes={bytes} removable={false} stops={false} asking={null} onAsk={() => undefined} onConfirm={() => undefined} onKeep={() => undefined}>
        <Label testID="language-storage-note">{w.languageNote}</Label>
        {QUEUE_LANGUAGES.map((code) => (
          <LanguageRow key={code} queue={queue} code={code} />
        ))}
      </StorageGroup>
    </View>
  );
}

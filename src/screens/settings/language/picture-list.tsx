// The Card pictures list of the Language page (docs/design-system.md, Pictures on this device), on the phone, the desktop and the web app: English, then each language the build offers, the choice and the download in
// one row. A tap picks the language; where nothing of it is on the device the tap downloads it too, and the row says so with the size. The row then holds its bar, Pause, Resume, Remove with its question, and the line
// a stopped download leaves. No mode, no other download and no launch starts one (images/language/session.ts). Until the launch scan has read the folder it is one line.
import { useState } from "react";
import { View } from "react-native";
import { useStore } from "zustand";

import { ChoiceList, type ListChoice } from "../../../ui/choices/choice-list";
import { tableSettings } from "../../../ui/table-settings";
import { LANGUAGE_NAMES, useWords, type Words } from "../../../ui/words";
import type { PictureLanguage } from "../../../ui/words/languages";
import { countOf } from "../../images/fan-made/plan";
import { IDLE, type FanMade, type FanMadeState } from "../../images/fan-made/run";
import { languageLine, languageState, tapDownloads } from "../../images/language/choice";
import { groupOf, type LanguageCode } from "../../images/language/files";
import { QUEUE_FILES, QUEUE_LANGUAGES, choosePictureLanguage, downloadLanguage, pauseLanguage, removeLanguage, resumeLanguage, shownPictureLanguage } from "../../images/language/session";
import { failureLine } from "../../images/language/words";
import { barPart, barShows, mainAction } from "../../images/storage/rows";
import { actionLabel, actionWords, removeLabels, type Freed } from "../../images/storage/words";
import { Label, ProgressBar, TextButton } from "../../kit/chrome";
import { RemoveAsk } from "../storage-row";

type Asking = { code: LanguageCode; freed: Freed };

const stateOf = (code: LanguageCode, state: FanMadeState) => {
  const count = countOf(QUEUE_FILES, groupOf(code), state.held);
  const run = state.runs[groupOf(code)] ?? IDLE;
  return { count, run, at: languageState(count, run), passed: run.failure === "missing" };
};

type Row = ReturnType<typeof stateOf>;

/** The language the cards show their pictures in, and its state in words for the page's card; null until the launch scan has read the folder. */
export function useShownPictures(queue: FanMade): { language: PictureLanguage; line: string | null } | null {
  const w = useWords();
  const state = useStore(queue.store);
  const chosen = useStore(tableSettings, (each) => each.settings.pictureLanguage);
  if (!state.scanned) return null;
  const language = shownPictureLanguage(chosen, state.held);
  if (language === "en") return { language, line: null };
  const { count, run, at, passed } = stateOf(language, state);
  if (run.failure && !passed) return { language, line: failureLine(run.failure, w) };
  if (at === "ready") return { language, line: null };
  return { language, line: at === "none" ? w.stateNone : languageLine(count, at, passed, w) };
}

// The buttons at a row's end: Pause, Resume or the rest of a part download, then Remove while something is here. A row with nothing here has none: its own tap is the
// download. Nor does one whose run has just found the rest missing on the server: the same run would find it missing again.
function RowButtons({ code, row, onAsk }: { code: LanguageCode; row: Row; onAsk: () => void }) {
  const w = useWords();
  const { count, run, at, passed } = row;
  const what = { kind: "group", name: code } as const;
  const action = tapDownloads(at) || (at === "partly" && passed) ? null : mainAction(at, false);
  const removable = count.held > 0 || run.running || run.paused;
  if (!action && !removable) return null;
  const press = action?.does === "stop" ? pauseLanguage : action?.does === "resume" ? resumeLanguage : downloadLanguage;
  return (
    <View className="flex-row items-center">
      {action ? <TextButton label={actionWords(w)[action.label]} testID={`pictures-${action.does === "stop" ? "stop" : "start"}-${count.id}`} accessibilityLabel={actionLabel(action.label, what, w)} onPress={() => press(code)} /> : null}
      {removable ? <TextButton label={w.actionRemove} tone="muted" testID={`pictures-remove-${count.id}`} accessibilityLabel={removeLabels(what, w).confirm} onPress={onAsk} /> : null}
    </View>
  );
}

// What stands under a row's words: the Remove question alone while it is open, so its answers are in view in the smallest sheet, else its bar while it is started and the line a download
// left. Pictures the server lacks are no failure, so that line is muted. Null when there is none, so the row takes no room for it.
function belowOf(code: LanguageCode, row: Row, shown: boolean, asking: Asking | null, close: () => void, w: Words) {
  const { count, run, at, passed } = row;
  if (asking) {
    return (
      <RemoveAsk
        id={count.id}
        what={{ kind: "group", name: code }}
        freed={asking.freed}
        stops={false}
        {...(shown ? { also: w.languageRemoveAlso } : {})}
        onConfirm={() => {
          close();
          void removeLanguage(code);
        }}
        onKeep={close}
      />
    );
  }
  const bar = barShows(count, at) && !passed;
  if (!bar && !run.failure) return null;
  return (
    <>
      {bar ? <ProgressBar {...barPart(count)} /> : null}
      {run.failure ? (
        <Label tone={passed ? "muted" : "danger"} testID={code === "it" ? "pictures-failure-language" : `pictures-failure-language-${code}`}>
          {failureLine(run.failure, w)}
        </Label>
      ) : null}
    </>
  );
}

export function PictureLanguageList({ queue }: { queue: FanMade }) {
  const w = useWords();
  const state = useStore(queue.store);
  const shown = useStore(tableSettings, (each) => shownPictureLanguage(each.settings.pictureLanguage, state.held));
  // The language whose Remove question is open, with what it says it frees.
  const [asking, setAsking] = useState<Asking | null>(null);
  if (!state.scanned) return <Label testID="language-storage-reading">{w.storageReading}</Label>;
  const offered = QUEUE_LANGUAGES.map((code): ListChoice<PictureLanguage> => {
    const row = stateOf(code, state);
    const { count, at, passed } = row;
    const asked = asking?.code === code ? asking : null;
    return {
      value: code,
      word: LANGUAGE_NAMES[code],
      state: languageLine(count, at, passed, w),
      stateTestID: `pictures-state-${count.id}`,
      testID: `pictures-row-${count.id}`,
      ...(tapDownloads(at) ? { mark: "↓" } : {}),
      side: <RowButtons code={code} row={row} onAsk={() => setAsking({ code, freed: { bytes: count.heldBytes, held: count.held > 0 } })} />,
      below: belowOf(code, row, shown === code, asked, () => setAsking(null), w),
    };
  });
  const pick = (code: PictureLanguage): void => {
    if (code !== "en" && tapDownloads(stateOf(code, state).at)) downloadLanguage(code);
    else choosePictureLanguage(code);
  };
  return <ChoiceList fill choices={[{ value: "en", word: LANGUAGE_NAMES.en, state: w.languageAlwaysHere }, ...offered]} value={shown} onChange={pick} testIDPrefix="app-settings-picture-language" accessibilityLabel={w.languagePictures} />;
}

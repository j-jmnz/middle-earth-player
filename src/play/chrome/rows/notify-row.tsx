// The Notify me when the window is hidden row (Settings, Online play; docs/design-system.md, Online play): a switch that asks the browser for the permission when it is turned on and stays off, with the reason, when the
// browser does not allow it. Drawn only where the platform has notifications (settings-catalog.ts, `shown`).
import { useState } from "react";

import { askNoticePermission } from "../../../ui/notice/decision-notice.ts";
import { SettingSwitch } from "../../../ui/setting-switch.tsx";
import { useWords } from "../../../ui/words/index.ts";

/** Whether the browser allows notifications now, asking when it has not been asked. Module level: a component holds no `try`. */
async function allowed(): Promise<boolean> {
  return (await askNoticePermission()) === "granted";
}

export function DecisionNotifyRow({ title, on, onChange, testID, bare }: { title: string; on: boolean; onChange: (on: boolean) => void; testID: string; bare: boolean }) {
  const w = useWords();
  const [denied, setDenied] = useState(false);
  const change = (next: boolean): void => {
    if (!next) {
      setDenied(false);
      onChange(false);
      return;
    }
    void allowed().then((granted) => {
      setDenied(!granted);
      onChange(granted);
    });
  };
  const line = denied ? w.setLineDecisionNotifyDenied : w.setLineDecisionNotify;
  return <SettingSwitch roomy label={title} detail={bare && !denied ? undefined : line} hint={line} value={on} onChange={change} testID={testID} />;
}

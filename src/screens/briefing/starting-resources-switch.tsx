// The switch of the starting resources numbers under the difficulty switch (docs/design-system.md, Briefing), drawn only with the house rule on: a muted
// caption over a stretched Segmented of the numbers the difficulty allows, the printed one first. Each number is heard as "2 resources each".
import type { StartingResources } from "../../catalog/scenario-data";
import { Label, Segmented } from "../kit/chrome";
import { useWords } from "../../ui/words";

export function StartingResourcesSwitch({ choices, value, onChange }: { choices: readonly StartingResources[]; value: StartingResources; onChange: (next: StartingResources) => void }) {
  const w = useWords();
  const options = choices.map(String);
  const labels = Object.fromEntries(choices.map((count) => [String(count), w.startingResourcesOption({ count })]));
  return (
    <>
      <Label tone="muted" className="mt-3 mb-1" testID="briefing-starting-resources-title">
        {w.startingResourcesTitle}
      </Label>
      <Segmented options={options} value={String(value)} onChange={(next) => onChange(Number(next) as StartingResources)} testIDPrefix="starting-resources" stretch accessibilityLabel={w.startingResourcesTitle} labels={labels} />
    </>
  );
}

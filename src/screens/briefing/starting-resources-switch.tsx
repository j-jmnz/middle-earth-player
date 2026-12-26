// The switch of the starting resources numbers under the difficulty switch (docs/design-system.md, Briefing), drawn only with the house rule on: a muted
// caption over a Segmented (beside it, unstretched, outside compact) of the numbers the difficulty allows, the printed one first and marked "Printed". Each number is heard as "2 resources each", the printed one with ", as printed".
import { printedStartingResources, type Difficulty, type StartingResources } from "../../catalog/scenario-data";
import { Label, Segmented } from "../kit/chrome";
import { useWords } from "../../ui/words";
import { useSizeClass } from "../../ui/use-size-class";
import { ChoiceLine } from "./choice-line";

export function StartingResourcesSwitch({ difficulty, choices, value, onChange }: { difficulty: Difficulty; choices: readonly StartingResources[]; value: StartingResources; onChange: (next: StartingResources) => void }) {
  const w = useWords();
  const options = choices.map(String);
  const printed = String(printedStartingResources(difficulty));
  // The printed number carries the caption "Printed" and is heard "..., as printed".
  const labels = Object.fromEntries(choices.map((count) => [String(count), String(count) === printed ? w.startingResourcesOptionPrinted({ count }) : w.startingResourcesOption({ count })]));
  const { size } = useSizeClass();
  const wide = size !== "compact";
  const title = (
    <Label tone="muted" className={wide ? "" : "mt-3 mb-1"} testID="briefing-starting-resources-title">
      {w.startingResourcesTitle}
    </Label>
  );
  const picker = <Segmented options={options} value={String(value)} onChange={(next) => onChange(Number(next) as StartingResources)} testIDPrefix="starting-resources" stretch={!wide} accessibilityLabel={w.startingResourcesTitle} labels={labels} marks={Object.fromEntries([[printed, w.startingResourcesPrinted]])} />;
  if (wide) return <ChoiceLine title={title} control={picker} className="mt-2" />;
  return (
    <>
      {title}
      {picker}
    </>
  );
}

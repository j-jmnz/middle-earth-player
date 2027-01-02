// The difficulty of a briefing (the campaign's and the standalone one): the switch, what the choice changes, the encounter deck's count and the Starting resources house rule under it.
import { View } from "react-native";

import type { ScenarioFacts } from "../../campaign/briefing";
import { DIFFICULTIES, isHouseRule, startingResourceChoices, type Difficulty, type StartingResources } from "../../catalog/scenario-data";
import { GameIcon } from "../../ui/game-icon";
import { useSizeClass } from "../../ui/use-size-class";
import { useWords, type Words } from "../../ui/words";
import { difficultyWords } from "../data/difficulty-words";
import { Chip, Label, Section, Segmented } from "../kit/chrome";
import { ChoiceLine } from "./choice-line";
import { StartingResourcesSwitch } from "./starting-resources-switch";

// What each difficulty changes (ltp.easy-mode, easy-mode.easy-mode, and the Nightmare setup card), in the briefing under the switch.
// With the Starting resources house rule on and a number that is not the printed one, the note names it and says "House rule".
function difficultyNote(difficulty: Difficulty, w: Words, startingResources?: StartingResources): string {
  if (startingResources !== undefined && isHouseRule(difficulty, startingResources)) {
    if (difficulty === "Easy") return w.difficultyNoteEasyHouse({ count: startingResources });
    if (difficulty === "Normal") return w.difficultyNoteNormalHouse({ count: startingResources });
  }
  return difficulty === "Easy" ? w.difficultyNoteEasy : difficulty === "Normal" ? w.difficultyNoteNormal : w.difficultyNoteNightmare;
}

// The Eye of Sauron marks Nightmare on the switch (the Scenarios list's game line and the table's top bar carry it too).
const DIFFICULTY_ICONS: Partial<Record<Difficulty, "nightmare">> = { Nightmare: "nightmare" };

/**
 * The difficulty, with what it changes and the encounter deck's size beside its heading. Nightmare, with the Eye of Sauron, is offered
 * only for a scenario whose Nightmare deck the app plays (`nightmare`, src/campaign/playable.ts).
 */
export function DifficultyPicker({
  facts,
  difficulty,
  onDifficulty,
  nightmare = false,
  fixed = false,
  startingResources,
  onStartingResources,
}: {
  facts: ScenarioFacts;
  difficulty: Difficulty;
  onDifficulty: (next: Difficulty) => void;
  nightmare?: boolean;
  // The game is played at Nightmare alone (a progression's Nightmare step): a chip says so in place of the switch.
  fixed?: boolean;
  // The Starting resources house rule (starting-resources.ts): the number shown, with the switch of the numbers under the difficulty switch. Absent while the setting is off and at Nightmare.
  startingResources?: StartingResources | undefined;
  onStartingResources?: (next: StartingResources) => void;
}) {
  const w = useWords();
  const { size, small, s } = useSizeClass();
  const wide = size !== "compact";
  const options = nightmare ? DIFFICULTIES : DIFFICULTIES.filter((option) => option !== "Nightmare");
  const count = <Chip label={w.difficultyEncounterCards({ count: facts.deckSize })} />;
  const picker = fixed ? (
    // Read as the switch would be: the group's name and the choice.
    <View className="flex-row self-start" accessible accessibilityRole="text" accessibilityLabel={`${w.difficultyTitle}, ${w.difficultyNightmare}`}>
      <Chip testID="briefing-difficulty-fixed" label={w.difficultyNightmare} leading={<GameIcon name="nightmare" size={14 * s} tint="threat" />} />
    </View>
  ) : (
    <Segmented options={options} value={difficulty} onChange={onDifficulty} testIDPrefix="difficulty" stretch={!wide} icons={DIFFICULTY_ICONS} words={difficultyWords(w)} accessibilityLabel={w.difficultyTitle} />
  );
  const resources = startingResources !== undefined && onStartingResources ? <StartingResourcesSwitch difficulty={difficulty} choices={startingResourceChoices(difficulty)} value={startingResources} onChange={onStartingResources} /> : null;
  // What the difficulty changes, for a first game (ltp.easy-mode, easy-mode.easy-mode).
  const note = (
    <Label testID="briefing-difficulty-note" tone="muted" className={wide ? "" : "mt-2"}>
      {difficultyNote(difficulty, w, startingResources)}
    </Label>
  );
  // Outside compact the title, the switch and the note are one line, and the starting resources a line under it.
  if (wide) {
    return (
      <>
        <ChoiceLine title={<Section title={w.difficultyTitle} />} control={picker} help={note} aside={count} />
        {resources}
      </>
    );
  }
  // On a small phone the switch says what it is by its choices, and the count stands beside the note.
  if (small) {
    return (
      <View className="mt-3">
        {picker}
        {resources}
        <View className="flex-row items-center gap-3">
          <View className="min-w-0 flex-1">{note}</View>
          {count}
        </View>
      </View>
    );
  }
  return (
    <>
      <Section title={w.difficultyTitle} className="mt-4" right={count} />
      {picker}
      {resources}
      {note}
    </>
  );
}

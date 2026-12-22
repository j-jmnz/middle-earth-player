// The Hard/Expert Mode card for a campaign with XP (docs/design-system.md, Briefing): a switch of None and the two cards, and the note of what the app applies. Shared by the campaign setup and each briefing.
import { MODE_CARDS, MODE_CARD_NAME, modeXp, type ModeCard } from "../../campaign/xp";
import { EFFECTS } from "../../effects";
import { useWords, wordsNow, type Words } from "../../ui/words";
import { useSizeClass } from "../../ui/use-size-class";
import { Label, Section, Segmented } from "../kit/chrome";

// The Hard/Expert Mode card's options (dcce.hard-expert), as the switch words: None leaves the card out. The note says what the app applies, the
// XP the side's Resolution gains; the card's printed text is in the card inspect screen.
// The stored word of "no card"; the switch says it in the table's words.
const NONE = "None";
const MODE_OPTIONS: readonly string[] = [NONE, ...MODE_CARDS.map((mode) => MODE_CARD_NAME[mode])];

// What the switch says for each stored option: only "no card" is the table's word, the cards keep their printed names.
function noneWords(w: Words): Record<string, string> {
  return { None: w.modeNone };
}

function optionOf(mode: ModeCard | null): string {
  return mode == null ? NONE : MODE_CARD_NAME[mode];
}

function modeOfOption(option: string): ModeCard | null {
  return MODE_CARDS.find((mode) => MODE_CARD_NAME[mode] === option) ?? null;
}

function modeNote(mode: ModeCard | null, setup: boolean, w: Words = wordsNow()): string {
  if (mode == null) return w.modeNoteNone({ setup });
  return w.modeNoteCard({ name: MODE_CARD_NAME[mode], xp: modeXp(EFFECTS, mode), setup });
}

/**
 * The Hard/Expert Mode card for a campaign with XP: the campaign setup offers it for every briefing (`setup`), each briefing may change it
 * (dcce.hard-expert).
 */
export function ModePicker({ mode, onMode, testIDPrefix, campaignName, setup }: { mode: ModeCard | null; onMode: (next: ModeCard | null) => void; testIDPrefix: string; campaignName: string; setup?: boolean }) {
  const w = useWords();
  const option = optionOf(mode);
  const { size } = useSizeClass();
  return (
    <>
      <Section title={w.modeCardTitle} className="mt-4" />
      <Segmented options={MODE_OPTIONS} value={option} onChange={(next) => onMode(modeOfOption(next))} testIDPrefix={testIDPrefix} stretch={size === "compact"} words={noneWords(w)} accessibilityLabel={w.modeLabel({ campaign: campaignName })} />
      <Label testID={`${testIDPrefix}-note`} tone="muted" className="mt-2">
        {modeNote(mode, setup === true, w)}
      </Label>
    </>
  );
}


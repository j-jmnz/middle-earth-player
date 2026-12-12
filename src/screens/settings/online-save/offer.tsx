// What the Online save section offers while signed in: the state's one button, or its two choices with the later side's in the lit silver, or, in their place while a question stands,
// that question (ask-in-place.tsx). The Replace answer is made only here, with the online save the question showed.
import { View } from "react-native";

import type { Answered } from "../../account/sync-run";
import { choiceAsk, type Place, type StateWords } from "../../account/words";
import { AskInPlace } from "../../kit/ask-in-place";
import { PrimaryButton, SecondaryButton } from "../../kit/chrome";
import { useWords } from "../../../ui/words";

/** What a question that stands asks: the button's get, one of the two choices, or the delete. `seen` is the revision of the online save the player was looking at (null when none). */
export type Asking = { what: "get" | "device" | "online" | "delete"; seen: string | null } | null;

type Props = {
  words: StateWords | null;
  asking: Asking;
  /** The side that changed later when both did. */
  later: "device" | "online" | null;
  place: Place;
  busy: boolean;
  gap: number;
  ask: (what: "get" | "device" | "online") => void;
  stop: () => void;
  onUpload: (replace?: Answered) => void;
  onGet: (answered: Answered) => void;
};

export function Offer({ words, asking, later, place, busy, gap, ask, stop, onUpload, onGet }: Props) {
  const w = useWords();
  const keep = (what: string) => ({ testID: "app-settings-online-keep", accessibilityLabel: what, onPress: stop });
  if (asking?.what === "get" || asking?.what === "online") {
    const seen = asking.seen;
    const sentence = asking.what === "get" ? (words?.button?.ask ?? "") : choiceAsk("online", later ?? "online", place, w);
    const replaceHere = () => {
      stop();
      onGet({ asked: true, seen });
    };
    const confirm = { label: w.acctReplace, testID: "app-settings-online-confirm", accessibilityLabel: `Replace everything on ${place} with the online save`, onPress: replaceHere };
    return <AskInPlace testID="app-settings-online-ask" sentence={sentence} confirm={confirm} keep={keep(`Keep what is on ${place}`)} />;
  }
  if (asking?.what === "device") {
    const seen = asking.seen;
    const replaceOnline = () => {
      stop();
      onUpload({ asked: true, seen });
    };
    const confirm = { label: w.acctReplace, testID: "app-settings-online-confirm", accessibilityLabel: `Replace the online save with the saves on ${place}`, onPress: replaceOnline };
    return <AskInPlace testID="app-settings-online-ask" sentence={choiceAsk("device", later ?? "device", place, w)} confirm={confirm} keep={keep("Keep the online save")} />;
  }
  if (words?.button) {
    const { label, ask: question } = words.button;
    const upload = question === null;
    return <PrimaryButton label={label} testID={upload ? "app-settings-online-upload" : "app-settings-online-get"} accessibilityHint={upload ? `Puts the saves on ${place} online` : `Asks before it replaces the saves on ${place}`} disabled={busy} onPress={upload ? () => onUpload() : () => ask("get")} />;
  }
  if (words?.choices) {
    // The later side's answer is the lit one, as its tile is the lighter one; the other is the secondary button. Latest is the tile's word, so the buttons carry none.
    return (
      <View style={{ gap }}>
        {words.choices.map((choice) => {
          const props = { label: choice.label, testID: `app-settings-online-keep-${choice.side}`, accessibilityHint: "Asks before it replaces anything", disabled: busy, onPress: () => ask(choice.side) };
          return choice.latest ? <PrimaryButton key={choice.side} {...props} /> : <SecondaryButton key={choice.side} {...props} tone="bone" />;
        })}
      </View>
    );
  }
  return null;
}

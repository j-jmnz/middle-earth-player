// The fixed phrases and the free-text switch in the chat panel (docs/design-system.md, Online play, Fixed phrases and free text; docs/online-chat-duties.md, Fixed phrases). Plain pieces of the panel: the row of phrase chips above the field, and
// the switch a public table has in place of an always-open field.
import { Pressable, View } from "react-native";

import { CHAT_PHRASES, type ChatPhrase } from "../../../campaign/online/protocol";
import { SettingSwitch } from "../../../ui/setting-switch";
import { Text } from "../../../ui/text";
import { useUiScale } from "../../../ui/ui-scale";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { freeNote, type Talk } from "./talk";
import { chatPhraseWords, phrasesOlder } from "./words";
import { useWords } from "../../../ui/words";

/** The six phrases as chips, in the order the words file lists them. A tap sends the phrase's id. Off (dimmed, not pressable) while the other player's app cannot show phrases. */
export function PhraseRow({ onSay, enabled }: { onSay: (say: ChatPhrase) => void; enabled: boolean }) {
  const w = useWords();
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <View testID="chat-phrases" accessibilityRole="toolbar" accessibilityLabel={w.onChPhrasesGroup} className="flex-row flex-wrap" style={{ gap: 8 * s, marginBottom: 10 * s }}>
      {CHAT_PHRASES.map((say) => (
        <Pressable key={say} testID={`chat-phrase-${say}`} accessibilityRole="button" accessibilityState={{ disabled: !enabled }} disabled={!enabled} onPress={() => onSay(say)} hitSlop={{ top: 4 * s, bottom: 4 * s }} style={{ minHeight: 36 * s, borderRadius: 18 * s, paddingHorizontal: 14 * s, justifyContent: "center", backgroundColor: t.raised, opacity: enabled ? 1 : 0.45 }}>
          <Text className="text-label" style={{ color: t.bone }}>
            {chatPhraseWords(w)[say]}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** The note under the phrases when the other player's app is older. */
export function PhrasesOlder({ name }: { name: string }) {
  const w = useWords();
  const t = useTableTokens();
  return (
    <Text testID="chat-phrases-older" className="mb-2 text-label" style={{ color: t.faint }}>
      {phrasesOlder(name, w)}
    </Text>
  );
}

/** The switch Free text at this table, with the note that says where the table stands. Either player can turn it off at once. */
export function FreeTextSwitch({ talk, name, onChange }: { talk: Talk; name: string; onChange: (on: boolean) => void }) {
  const w = useWords();
  const t = useTableTokens();
  return (
    <View testID="chat-free" style={{ marginTop: 4 }}>
      <SettingSwitch label={w.onChFreeText} hint={freeNote(talk, name)} value={talk.mine} onChange={onChange} testID="chat-free-switch" />
      <Text testID="chat-free-note" accessibilityLiveRegion="polite" className="mt-1 text-label" style={{ color: t.faint }}>
        {freeNote(talk, name)}
      </Text>
    </View>
  );
}

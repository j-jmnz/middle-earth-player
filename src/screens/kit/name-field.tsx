// A field for a name on a paper sheet, with the button that uses it (docs/design-system.md, Collection and Decks): a new collection's or
// deck list's name, or a new name for one. The button is off while the field holds no name; Enter does the same as the button.
import { useState } from "react";
import { View } from "react-native";

import { cleanName, NAME_MAX } from "../collection/collections";
import { withAlphaHex } from "../../ui/tokens";
import { Text, TextInput } from "../../ui/text";
import { useWords } from "../../ui/words";
import { SecondaryButton } from "./chrome";
import { usePalette } from "./palette-hook";

export function NameField({
  label,
  start,
  button,
  testID,
  onName,
}: {
  // The field's name, said by a screen reader and shown over it ("New list").
  label: string;
  // The name the field opens with: empty for a new one, the current name for a rename.
  start: string;
  // The button's word ("Add", "Rename").
  button: string;
  testID: string;
  onName: (name: string) => void;
}) {
  const palette = usePalette();
  const w = useWords();
  const [value, setValue] = useState(start);
  const name = cleanName(value);
  const changed = name != null && name !== cleanName(start);
  function submit(): void {
    if (name == null || !changed) return;
    onName(name);
    setValue(start === "" ? "" : name);
  }
  return (
    <View className="mb-3">
      <Text className="mb-1 text-label text-inkLabel">{label}</Text>
      <View className="flex-row items-center gap-2">
        <TextInput
          testID={testID}
          value={value}
          onChangeText={setValue}
          maxLength={NAME_MAX}
          accessibilityLabel={label}
          placeholder={w.dlsName}
          placeholderTextColor={palette.inkMuted}
          onSubmitEditing={submit}
          returnKeyType="done"
          className="min-h-touch min-w-0 flex-1 rounded-control px-4 text-body text-ink"
          style={{ backgroundColor: withAlphaHex(palette.ink, 0.08) }}
        />
        <SecondaryButton testID={`${testID}-submit`} label={button} paper disabled={!changed} accessibilityLabel={name ? `${button} ${name}` : button} onPress={submit} />
      </View>
    </View>
  );
}

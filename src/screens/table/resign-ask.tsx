// The online table's Resign question (docs/brief.md, Screens, Online table): a sheet of the app's own, with the words of the request ("Ask to resign" and "Keep playing"), so the web app and the desktop show the same buttons as a phone
// and not a browser's OK and Cancel. Confirm sends the table's Resign, which the room puts to the other player.
import { NoticeSheet } from "../kit/notice-sheet";
import type { ResignWords } from "./use-menu-row";

export function ResignAsk({ open, words, onClose, onConfirm }: { open: boolean; words: ResignWords; onClose: () => void; onConfirm: () => void }) {
  return (
    <NoticeSheet
      open={open}
      onClose={onClose}
      closeLabel={words.keep}
      testID="online-resign-sheet"
      parts={[{ title: words.title, sentences: [words.body] }]}
      answers={[
        { label: words.keep, testID: "online-resign-sheet-keep", onPress: onClose },
        { label: words.confirm, testID: "online-resign-sheet-confirm", onPress: onConfirm },
      ]}
    />
  );
}

// The books column of Rules in a large window (docs/design-system.md, Rules): the books as rows, not covers, and under them the
// glossary's letters, each a jump to the first title of that letter in the entries beside it.
import { useRouter } from "expo-router";
import { View } from "react-native";

import { ListRow, Section, TextButton } from "../kit/chrome";
import { FAN_MADE_BOOKLETS, OFFICIAL_BOOKLETS, type Booklet } from "../booklets/books";
import { fanMadeShown, publisherName } from "../data/fan-made";
import { FanMadeMark } from "../kit/fan-made-parts";
import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";

// The books keep the testIDs they had on the campaign list; the others are `booklet-open-<id>`.
export const bookTestId = (id: string): string => (id === "fellowship-of-the-ring" ? "booklet-open" : `booklet-open-${id}`);

function BookRows({ books }: { books: readonly Booklet[] }) {
  const router = useRouter();
  return (
    <>
      {books.map((book) => (
        <ListRow
          key={book.id}
          dense
          testID={bookTestId(book.id)}
          label={book.name}
          detail={book.publisher === undefined ? undefined : publisherName(book.publisher)}
          detailIcons={book.publisher === undefined ? undefined : <FanMadeMark testID={`booklet-fan-made-${book.id}`} />}
          onPress={() => router.push({ pathname: "/booklet/[id]", params: { id: book.id } })}
        />
      ))}
    </>
  );
}

/** The official books, then the fan-made rules sheets where the screens show fan-made content. */
export function BookList() {
  const w = useWords();
  return (
    <>
      <Section title={w.ruBooks} />
      <BookRows books={OFFICIAL_BOOKLETS} />
      {fanMadeShown() && FAN_MADE_BOOKLETS.length > 0 ? (
        <View testID="rules-fan-made-books" className="mt-4">
          <Section title={w.ruFanMadeSheets} />
          <BookRows books={FAN_MADE_BOOKLETS} />
        </View>
      ) : null}
    </>
  );
}

/** The glossary's initial letters as 44 pt buttons that wrap in the column. */
export function LetterIndex({ letters, onJump }: { letters: readonly { letter: string; at: number }[]; onJump: (at: number) => void }) {
  const s = useUiScale();
  const w = useWords();
  return (
    <View testID="rules-letters" className="flex-row flex-wrap">
      {letters.map(({ letter, at }) => (
        <View key={letter} className="items-center" style={{ width: 44 * s }}>
          <TextButton label={letter} accessibilityLabel={w.a11yRulesLetter({ letter })} testID={`rules-letter-${letter}`} onPress={() => onJump(at)} />
        </View>
      ))}
    </View>
  );
}

import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { useDeferredValue, useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from "react";
import { Pressable, ScrollView, View, type LayoutChangeEvent } from "react-native";

import { BodyText, ListRow, Screen, SearchField, Section, TwoPane } from "../kit/chrome";
import { FAN_MADE_BOOKLETS, OFFICIAL_BOOKLETS, type Booklet } from "../booklets/books";
import { fanMadeShown, publisherName } from "../data/fan-made";
import { FanMadeMark } from "../kit/fan-made-parts";
import { GameIcon } from "../../ui/game-icon";
import { tileSurface } from "../../ui/surfaces";
import { useTableTokens } from "../../ui/use-table-tokens";
import { withAlphaHex } from "../../ui/tokens";
import { SceneArt } from "../art/art";
import { usePalette } from "../kit/palette-hook";
import { RuleBody } from "./detail";
import { BookList, bookTestId, LetterIndex } from "./books-list";
import { rulesColumns } from "./columns";
import { glossary, glossaryEntry, letterStarts, searchGlossary } from "./glossary";
import { capWidth, measuredWidth, PAGE_INSET, roomWidth, SEARCH_WIDTH } from "../../ui/size-class";
import { useUiScale } from "../../ui/ui-scale";
import { useSizeClass } from "../../ui/use-size-class";
import { Text } from "../../ui/text";
import { announce } from "../../ui/announce";
import { useWords } from "../../ui/words";

// The scene each book's tile opens on: the first scenario it prints. The Rules Reference prints none, so it takes the core box's
// second scenario, a scene no other tile shows.
const BOOK_SCENE: Readonly<Record<string, string>> = {
  "fellowship-of-the-ring": "a-shadow-of-the-past",
  "learn-to-play": "passage-through-mirkwood",
  "rules-reference": "journey-along-the-anduin",
  "the-dark-of-mirkwood": "the-oath",
  "dream-chaser": "voyage-across-belegaer",
  "ered-mithrin": "journey-up-the-anduin",
  "angmar-awakened": "intruders-in-chetwood",
  "the-two-towers": "the-uruk-hai",
  "the-return-of-the-king": "the-passing-of-the-grey-company",
};

// The books as tiles 150 pt tall: the scene of the book dimmed under its name, the Lore book glowing in the corner. Two to a row at
// phone width (and in the expanded right pane), four to a row in a medium window. A fan-made book (a publisher's rules sheet) has no
// scene and carries the Fan-made mark in its corner.
function BookCovers({ cover, books }: { cover: string; books: readonly Booklet[] }) {
  const palette = usePalette();
  const t = useTableTokens();
  const s = useUiScale();
  const router = useRouter();
  const w = useWords();
  return (
    <View className="flex-row flex-wrap gap-2.5">
      {books.map((book) => (
        <Pressable
          key={book.id}
          testID={bookTestId(book.id)}
          collapsable={false}
          accessibilityRole="button"
          accessibilityLabel={book.publisher === undefined ? w.a11yOpenBook({ name: book.name }) : w.a11yOpenBookFanMade({ name: book.name, publisher: publisherName(book.publisher) })}
          onPress={() => router.push({ pathname: "/booklet/[id]", params: { id: book.id } })}
          className={cover}
        >
          {({ pressed }) => (
            <View className="overflow-hidden rounded-item" style={{ height: 150 * s, ...tileSurface(pressed, t) }}>
              {BOOK_SCENE[book.id] ? <SceneArt scenarioId={BOOK_SCENE[book.id]} height={150 * s} fade={0.25} fadeTo={palette.dusk} /> : null}
              <View className="absolute bottom-0 left-0 right-0 top-0 justify-between p-3">
                <View className="flex-row items-start justify-between">
                  <View style={{ filter: `drop-shadow(0 0 6px ${withAlphaHex(palette.glow, 0.7)})` }}>
                    <GameIcon name="lore" size={22 * s} tint="accent" />
                  </View>
                  {book.publisher === undefined ? null : <FanMadeMark testID={`booklet-fan-made-${book.id}`} />}
                </View>
                <Text className="font-display text-heading text-bone" numberOfLines={3}>
                  {book.name}
                </Text>
              </View>
            </View>
          )}
        </Pressable>
      ))}
    </View>
  );
}

// The official books, then, where the screens show fan-made content, the fan-made rules sheets under a heading of their own.
function Books({ cover }: { cover: string }) {
  const w = useWords();
  const fanMade = fanMadeShown() && FAN_MADE_BOOKLETS.length > 0;
  return (
    <>
      <Section title={w.ruBooks} />
      <BookCovers cover={cover} books={OFFICIAL_BOOKLETS} />
      {fanMade ? (
        <View testID="rules-fan-made-books" className="mt-4">
          <Section title={w.ruFanMadeSheets} />
          <BookCovers cover={cover} books={FAN_MADE_BOOKLETS} />
        </View>
      ) : null}
    </>
  );
}

// The glossary, searched by name, under `header`: the search first, since a player reaches for a rule mid-game. The Rules tab
// shows the books as covers at the head of the list, so they scroll away with the glossary (in landscape nothing else would
// scroll); the table's Rules opens it without them (the table has its own Booklet). The books step aside while a query is typed,
// so the keyboard leaves room for results. Four covers share one row from a tablet's width, two a row below it. Expanded, it is a
// list-detail (docs/design-system.md, Rules): the search and the glossary at the left, the picked rule at the right, and in the empty
// right pane the books (the Rules tab) or a line saying what to do (the glossary); a large window gives the Rules tab three columns
// (columns.ts), the books and letters first; medium sits the phone's list in a readable column.
export function RulesView({ header, books, testID }: { header: ReactNode; books: boolean; testID: string }) {
  const { size, s, rail, large, width: windowWidth } = useSizeClass();
  const router = useRouter();
  const w = useWords();
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  // The field shows each keystroke at once; the results catch up when React has time, so typing never waits on the search.
  const query = useDeferredValue(search);
  const visible = useMemo(() => searchGlossary(glossary(), query), [query]);
  const expanded = size === "expanded";
  // The width the three columns share, seeded from the window so the first frame has them. A view both expanded layouts have measures it,
  // so a window resized out of two panes finds the three again.
  const [room, setRoom] = useState(() => Math.max(0, roomWidth(windowWidth, large, s) - 2 * PAGE_INSET * s));
  const columns = books && large ? rulesColumns(room, s) : null;
  const cover = size === "medium" ? "min-w-[22%] max-w-[25%] flex-1" : "min-w-[45%] max-w-[50%] flex-1";
  const entry = picked ? glossaryEntry(picked) : null;
  const listRef = useRef<FlashListRef<(typeof visible)[number]>>(null);
  // A pick made in the pane (See also) brings its row into view in the list, when the search leaves it there, and is announced.
  // Only a new pick moves the list; typing in the search does not.
  const reveal = useEffectEvent((id: string) => {
    const at = visible.findIndex((item) => item.id === id);
    if (at >= 0) void listRef.current?.scrollToIndex({ index: at, animated: true });
    const title = glossaryEntry(id)?.title;
    if (title) announce(title);
  });
  useEffect(() => {
    if (!expanded || !picked) return;
    reveal(picked);
  }, [picked, expanded]);

  const measureRoom = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width;
    setRoom((current) => measuredWidth(current, next));
  };

  const searchWords = columns ? w.ruSearchAll : w.ruSearch;
  // Medium caps the field; a pane's column is its width.
  const searchRow = (
    <View className="mt-1 flex-row" style={size === "medium" ? { maxWidth: SEARCH_WIDTH * s } : undefined}>
      <SearchField testID="rules-search" value={search} onChangeText={setSearch} placeholder={searchWords} accessibilityLabel={searchWords} />
    </View>
  );
  const list = (
    <View className="min-h-0 flex-1">
      <FlashList
        ref={listRef}
        data={visible}
        extraData={picked}
        keyExtractor={(item) => item.id}
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={
          <View testID="rules-list-head" className={columns ? "pt-2" : undefined}>
            {books && expanded && !columns ? <ListRow dense testID="rules-books-row" label={w.ruBooks} detail={w.ruBooksDetail} selected={picked === null} onPress={() => setPicked(null)} /> : null}
            {books && !expanded && search.trim() === "" ? (
              <View className="mt-4">
                <Books cover={cover} />
              </View>
            ) : null}
            {columns ? null : <Section title={w.ruGlossary} className="mt-4" />}
          </View>
        }
        ListFooterComponent={<View className="pb-safe" />}
        ListEmptyComponent={
          <BodyText testID="rules-empty" tone="muted" className="mt-6">
            {w.ruNoMatch}
          </BodyText>
        }
        renderItem={({ item }) => (
          <ListRow
            testID={`rule-${item.id}`}
            dense={rail}
            label={item.title}
            detail={item.source}
            selected={expanded ? item.id === picked : undefined}
            onPress={expanded ? () => setPicked(item.id) : () => router.push({ pathname: "/rule/[id]", params: { id: item.id } })}
          />
        )}
      />
    </View>
  );

  // The picked rule, or the line or covers that stand in for it, at a reading column's width at the pane's start edge.
  const detail = (
    <ScrollView key={picked ?? "none"} testID="rules-detail" className="min-h-0 flex-1" contentContainerStyle={{ paddingTop: 16 * s }} showsVerticalScrollIndicator={false}>
      <View style={{ width: "100%", maxWidth: capWidth(size, "readable", s) ?? undefined }}>
        {entry ? (
          <RuleBody entry={entry} onSeeAlso={setPicked} reading />
        ) : books && !columns ? (
          <View testID="rules-books">
            <Books cover={cover} />
          </View>
        ) : (
          <BodyText testID="rules-pick" tone="muted">
            {w.ruChoose}
          </BodyText>
        )}
      </View>
    </ScrollView>
  );

  if (columns) {
    // A letter brings its first title to the head of the list; a search ranks the rows, so the letters step aside while one is typed.
    const jump = (at: number) => {
      void listRef.current?.scrollToIndex({ index: at, animated: true });
      const title = visible[at]?.title;
      if (title) announce(title);
    };
    return (
      <Screen testID={testID} scene="calm">
        {header}
        <View className="min-h-0 flex-1 flex-row" style={{ gap: columns.gap }} onLayout={measureRoom}>
          <ScrollView testID="rules-books" className="min-h-0" style={{ width: columns.books, flexGrow: 0 }} contentContainerStyle={{ paddingTop: 4 * s, paddingBottom: 32 * s }} showsVerticalScrollIndicator={false}>
            <BookList />
            {query.trim() === "" ? (
              <View className="mt-4">
                <Section title={w.ruGlossary} />
                <LetterIndex letters={letterStarts(visible)} onJump={jump} />
              </View>
            ) : null}
          </ScrollView>
          <View className="min-h-0" style={{ width: columns.list }}>
            {searchRow}
            {list}
          </View>
          {detail}
        </View>
      </Screen>
    );
  }

  if (expanded) {
    return (
      <Screen testID={testID} scene="calm">
        {header}
        <View className="min-h-0 flex-1" onLayout={measureRoom}>
          <TwoPane
            kind="list-detail"
            start={
              <>
                {searchRow}
                {list}
              </>
            }
            end={detail}
          />
        </View>
      </Screen>
    );
  }

  // Medium sits the search and the list in a reading column under a full-width header; compact is the phone's list, unwrapped.
  const cap = capWidth(size, "readable", s);
  return (
    <Screen testID={testID} scene="calm">
      {header}
      {cap == null ? (
        <>
          {searchRow}
          {list}
        </>
      ) : (
        <View className="min-h-0 flex-1" style={{ width: "100%", maxWidth: cap, alignSelf: "center" }}>
          {searchRow}
          {list}
        </View>
      )}
    </Screen>
  );
}

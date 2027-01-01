import { useFocusEffect, useRouter } from "expo-router";
import { useShownName } from "../../play/cards/spanish/card-names";
import { useCallback, useRef, useState } from "react";
import { FlashList } from "@shopify/flash-list";
import { ScrollView, View, type ViewStyle } from "react-native";

import { formatDeckRefusal } from "../../catalog/deck-save";
import { BodyText, ListRow, NavBar, PrimaryButton, Screen, ScreenTitle, SearchField, SecondaryButton, Section, SphereMark, markedSphere, type MarkedSphere } from "../kit/chrome";
import { placeNewDeck } from "../deck/deck-lists-store";
import { startNewDeck } from "../deck/draft";
import { savedDeckName } from "../deck/status";
import { listDecks, readDeck, writeDeck } from "../deck/store";
import { buildDecklist, cardUrl, DROPPED_LOOKUPS_MAX, deckRefusal, droppedLabel, droppedLookups, droppedSentence, REQUEST_TIMEOUT_MS, fetchFailureMessage, parseDecklistRef, prebuiltBody, prebuiltList, prebuiltNotApplied, withNotApplied, prebuiltDetail, readDecklistBody, ringsDbUrl, type BuiltDecklist, type FetchFailure, type PrebuiltRow } from "../deck/import";
import { deckFileRefusal, readDeckFile, type DeckFileResult, type FileCard, type PickedDeckFile } from "../deck/import-file";
import { deckFileCards } from "../deck/import-file-cards";
import { pickDeckFile } from "../deck/pick-deck-file";
import { useDatabases } from "../data/databases";
import { poolOf } from "../pool/cache";
import type { PrebuiltDeck } from "../../catalog/prebuilt-deck";
import { fieldCap, HUB_WIDE, PAGE_INSET, gutter } from "../../ui/size-class";
import { useUiScale } from "../../ui/ui-scale";
import { useSizeClass } from "../../ui/use-size-class";
import { PrebuiltGrid } from "../deck/prebuilt-grid";
import { goBack } from "../nav/go-back";
import { sideSplit } from "../nav/split-columns";
import { useListGutter } from "../nav/list-gutter";
import { showToast } from "../kit/toast";
import { useWords } from "../../ui/words";

// The form's column, in logical points.
const FORM_PANE = { min: 320, max: 420 };

// A failed request, read by fetchFailureMessage (deck/import.ts).
class RingsDbFailure extends Error {
  readonly failure: FetchFailure;
  constructor(failure: FetchFailure) {
    super("RingsDB request failed");
    this.failure = failure;
  }
}

// One request, given up after REQUEST_TIMEOUT_MS: a server that never answers, or never ends its answer, counts as no answer.
async function readJson(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    let response: Response;
    try {
      response = await fetch(url, { signal: controller.signal });
    } catch {
      throw new RingsDbFailure({ kind: "no-answer" });
    }
    if (!response.ok) throw new RingsDbFailure({ kind: "status", status: response.status });
    try {
      return (await response.json()) as unknown;
    } catch (error) {
      if (controller.signal.aborted) throw new RingsDbFailure({ kind: "no-answer" });
      throw error;
    }
  } finally {
    clearTimeout(timer);
  }
}

// The name of a card outside the pool, asked of RingsDB; its code when the code is not a card code or RingsDB gives no name.
async function droppedName(code: string): Promise<string> {
  const url = cardUrl(code);
  if (!url) return droppedLabel(code, null);
  try {
    const payload = await readJson(url);
    return droppedLabel(code, typeof payload === "object" && payload !== null && "name" in payload ? payload.name : null);
  } catch {
    return droppedLabel(code, null);
  }
}

// The try/catch and try/finally below live here because the React Compiler cannot compile them inside a component.
// The deck or decklist as fetched, how the request failed, or null when the answer was not JSON.
async function fetchJson(url: string): Promise<{ payload: unknown } | { failure: FetchFailure } | null> {
  try {
    return { payload: await readJson(url) };
  } catch (error) {
    return error instanceof RingsDbFailure ? { failure: error.failure } : null;
  }
}

// The picked deck file, null when the player closed the chooser, or "failed" when it could not be read.
async function pickedFile(): Promise<PickedDeckFile | null | "failed"> {
  try {
    return await pickDeckFile();
  } catch {
    return "failed";
  }
}

// The deck a picked file holds, or "failed" when reading it throws (the catalog query, or a file the reader did not foresee).
function readPicked(picked: PickedDeckFile, cards: () => readonly FileCard[]): DeckFileResult | "failed" {
  try {
    return readDeckFile(picked.name, picked.text, picked.bytes, cards());
  } catch {
    return "failed";
  }
}

// Runs `run` with the busy flag up, and down again however it ends.
async function whileBusy(setBusy: (busy: boolean) => void, run: () => Promise<void>): Promise<void> {
  setBusy(true);
  try {
    await run();
  } finally {
    setBusy(false);
  }
}

export default function DeckImportScreen() {
  const router = useRouter();
  const w = useWords();
  const shownName = useShownName();
  // Beside a rail or sidebar, where the width holds both, the form is a start column and the pre-built decks a grid beside it.
  // Without the two columns the screen keeps a reading column.
  const list = useListGutter("readable", 0);
  const scale = useUiScale();
  const { rail, size } = useSizeClass();
  // Beside a rail or sidebar the rows start at the page inset (docs/design-system.md, Tablets).
  const edge = PAGE_INSET * scale;
  const split = rail ? sideSplit(list.width - 2 * Math.max(gutter(list.width, size, HUB_WIDE, scale), edge), scale, FORM_PANE) : null;
  const pad = list.rowPad;
  const { catalog, user } = useDatabases();
  // The deck-legal pool and the cards with a line the app does not apply: read once per catalog (pool/cache.ts), shared with the Cards tab and the
  // deck editor. A pre-built deck row says how many of its cards the app does not fully apply (docs/brief.md, Three layers), so the
  // player can pick a deck the app plays as printed.
  const { byCode: pool, notApplied: inactive } = poolOf(catalog);
  // The list is built on the first look (deck/import.ts); each group heading stays at the top while its decks scroll under it.
  const { rows: prebuiltRows, sticky } = prebuiltList();
  const [value, setValue] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [fileMessage, setFileMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // One editor per tap: a second tap before the editor is on screen does nothing. Coming back here clears it.
  const opening = useRef(false);
  useFocusEffect(
    useCallback(() => {
      opening.current = false;
    }, []),
  );

  async function onImport(): Promise<void> {
    if (busy || opening.current) return;
    setMessage(null);
    const ref = parseDecklistRef(value);
    if (!ref) {
      setMessage(w.dlNotRingsDb);
      return;
    }
    await whileBusy(setBusy, async () => {
      const fetched = await fetchJson(ringsDbUrl(ref));
      if (fetched && "failure" in fetched) {
        setMessage(fetchFailureMessage(ref, fetched.failure, w));
        return;
      }
      // A deck its owner does not share, or an unknown id, comes back as a refusal with status 200, not an error status.
      const refusal = fetched ? deckRefusal(fetched.payload) : null;
      if (refusal) {
        setMessage(refusal === "private" ? w.dlPrivateDeck : w.dlMissingDeck);
        return;
      }
      const body = fetched ? readDecklistBody(fetched.payload) : null;
      if (!body) {
        setMessage(w.dlUnreadable);
        return;
      }
      const built = buildDecklist(body, pool);
      // The first few unknown cards are looked up by name; the rest, and a code that is not a card code, are only counted.
      const lookups = [...droppedLookups(built.droppedCodes)];
      const names = await Promise.all(lookups.map((code) => droppedName(code)));
      save(built, names, new Set(built.droppedCodes).size - lookups.length);
    });
  }

  // A deck file RingsDB lets the player download, read with no network (deck/import-file.ts): saved like a fetched deck, the cards the app
  // does not have named in the toast by the file's own names.
  async function onImportFile(): Promise<void> {
    if (busy || opening.current) return;
    setMessage(null);
    setFileMessage(null);
    await whileBusy(setBusy, async () => {
      const picked = await pickedFile();
      if (picked === null) return;
      if (picked === "failed") {
        setFileMessage("That file could not be read.");
        return;
      }
      const read = readPicked(picked, () => deckFileCards(catalog));
      if (read === "failed") {
        setFileMessage("That file could not be read.");
        return;
      }
      if ("refusal" in read) {
        setFileMessage(deckFileRefusal(read.refusal));
        return;
      }
      const built = buildDecklist(read.deck.body, pool);
      const dropped = [...new Set(built.droppedCodes)].map((code) => droppedLabel(code, read.deck.names.get(code)));
      // Named up to the online import's limit, the rest counted.
      const labels = [...read.deck.unknown, ...dropped];
      const named = labels.slice(0, DROPPED_LOOKUPS_MAX);
      save(built, named, labels.length - named.length, setFileMessage);
    });
  }

  // A pre-built deck is local data. It opens in the editor, where Save is the one action: nothing is saved by the tap,
  // and the 47-card core decks show what they lack. A code the bundled catalog lacks is named by its code.
  function onPrebuilt(deck: PrebuiltDeck): void {
    if (busy || opening.current) return;
    opening.current = true;
    const built = buildDecklist(prebuiltBody(deck), pool);
    startNewDeck({
      name: built.name,
      heroes: built.heroes,
      cards: built.cards,
      side: built.side,
      // The editor's note line also carries the deck's note: a printed condition, the change for two decks played together, or why a core deck is short of 50.
      droppedNote: [droppedSentence(built.droppedCodes, 0, w), deck.note].filter((text) => text).join(" ") || null,
    });
    router.push({ pathname: "/deck/[id]", params: { id: "new" } });
  }

  // Saves an imported deck, ready to play or not, and goes back to the deck list. A hero listed twice is refused: the list
  // itself is wrong.
  function save(built: BuiltDecklist, names: readonly string[], unnamed: number, refuse?: (message: string) => void): void {
    if (built.heroLimit) {
      (refuse ?? setMessage)(formatDeckRefusal({ cardName: built.heroLimit.cardName, rule: w.dlDeckLimitOne }));
      return;
    }
    const name = savedDeckName(built.name, listDecks(user).map((deck) => deck.name), w);
    const id = writeDeck(user, { id: null, name, heroes: built.heroes, cards: built.cards, side: built.side });
    if (!readDeck(user, id)) return;
    // Into the list the deck list has open, as a deck built there.
    placeNewDeck(id);
    opening.current = true;
    // Back on the deck list, which reads the new deck on focus; the toast names what was dropped.
    const dropped = droppedSentence(names, unnamed, w);
    showToast(dropped ? w.dlImportedDropped({ name, dropped }) : w.dlImported({ name }), { carry: true });
    goBack(router, "/decks");
  }

  // The heroes' spheres, once each, in hero order.
  function spheres(deck: PrebuiltDeck): MarkedSphere[] {
    return [...new Set(deck.heroes.flatMap((code) => markedSphere(pool.get(code)?.sphereCode ?? null) ?? []))];
  }

  // The screen is not inset, so a pinned group heading spans the width as a bar; every row pads itself.
  const form = (style: ViewStyle | undefined) => (
    <View className="px-6 pb-2" style={style}>
      {/* Beside a rail or sidebar the title stands beside Back, as on the other pushed screens. */}
      {rail ? null : (
        <View className="pt-6">
          <ScreenTitle>{w.dkImport}</ScreenTitle>
        </View>
      )}
      <Section title="RingsDB" className="mt-4" />
      <View className="flex-row" style={fieldCap(size, scale, FORM_PANE.max)}>
        <SearchField testID="deck-import-input" value={value} onChangeText={setValue} placeholder={w.dlRingsDbField} accessibilityLabel={w.a11yRingsDbField} search={false} />
      </View>
      {message ? (
        <BodyText tone="danger" className="mt-4">
          {message}
        </BodyText>
      ) : null}
      <View className="mt-6">
        <PrimaryButton testID="deck-import-submit" label={w.dkImport} disabled={busy} onPress={() => void onImport()} />
      </View>
      {busy ? (
        <BodyText testID="deck-import-busy" tone="muted" className="mt-4">
          {w.dlImporting}
        </BodyText>
      ) : null}
      <Section title={w.dimFromFile} className="mt-8" />
      <BodyText tone="muted">{w.dimFromFileHint}</BodyText>
      {fileMessage ? (
        <BodyText testID="deck-import-file-message" tone="danger" className="mt-4">
          {fileMessage}
        </BodyText>
      ) : null}
      <View className="mt-4">
        <SecondaryButton testID="deck-import-file" label={w.dimImportFile} disabled={busy} onPress={() => void onImportFile()} />
      </View>
    </View>
  );

  function deckRow(deck: PrebuiltDeck) {
    return (
      <ListRow
        testID={`deck-prebuilt-${deck.id}`}
        label={deck.name}
        detail={withNotApplied(prebuiltDetail(deck, (code) => shownName(code, pool.get(code)?.name ?? code)), prebuiltNotApplied(deck, inactive, w))}
        detailIcons={spheres(deck).map((sphere) => <SphereMark key={sphere} sphere={sphere} size={12} />)}
        onPress={() => onPrebuilt(deck)}
      />
    );
  }

  function renderRow({ item }: { item: PrebuiltRow }) {
    if (item.kind === "group") {
      return (
        <View accessibilityRole="header" className="px-6 pb-1 pt-4" style={pad}>
          <Section title={item.title} />
        </View>
      );
    }
    return (
      <View className="px-6" style={pad}>
        {deckRow(item.deck)}
      </View>
    );
  }

  return (
    <Screen scene="calm" inset={false}>
      <View className="px-6" style={rail ? { paddingHorizontal: edge } : undefined}>
        <NavBar title={rail ? w.dkImport : undefined} backLabel={w.tabDecks} backTestID="deck-import-back" onBack={() => goBack(router, "/decks")} />
      </View>
      <View className="min-h-0 flex-1" onLayout={list.onLayout}>
        {split ? (
          <View className="flex-1 flex-row" style={{ paddingHorizontal: edge, gap: split.gap }}>
            <ScrollView testID="deck-import-form" style={{ width: split.side, flexGrow: 0 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <View className="pb-safe">{form({ paddingHorizontal: 0 })}</View>
            </ScrollView>
            <PrebuiltGrid rows={prebuiltRows} width={split.main} deckRow={deckRow} />
          </View>
        ) : (
          <FlashList
            data={prebuiltRows}
            keyExtractor={(item) => (item.kind === "group" ? `group-${item.title}` : item.deck.id)}
            getItemType={(item) => item.kind}
            renderItem={renderRow}
            stickyHeaderIndices={sticky}
            ListHeaderComponent={form(pad)}
            ListFooterComponent={<View className="pb-safe" />}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            style={{ flex: 1 }}
          />
        )}
      </View>
    </Screen>
  );
}

// The Language page of Settings (docs/design-system.md, Settings; user decision, 2026-12-23): the languages a player chooses, apart from each other: menus, card text and card pictures. In a compact or a short window
// each is a card that says what it is set to and opens its list in a sheet. In any other the lists stand open in a panel each, side by side where the room takes it, so a choice needs no sheet. A build that downloads
// no language's pictures shows no pictures choice. The page ends with what stays in English and the credits of the picture sources.
import { useState, type ReactNode } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";

import { MenuLanguageList } from "../../../play/chrome/setting-row";
import { useFocusRing } from "../../../ui/focus-ring";
import { useReduceMotion } from "../../../ui/motion-run";
import { ACTION_GROUP } from "../../../ui/size-class";
import { tileSurface } from "../../../ui/surfaces";
import type { TableSettings } from "../../../ui/table-settings";
import { Text } from "../../../ui/text";
import { useSizeClass } from "../../../ui/use-size-class";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { LANGUAGE_NAMES, useWords } from "../../../ui/words";
import { CARD_TEXT_LANGUAGE_OPTIONS, shownCardTextLanguage } from "../../../ui/words/languages";
import { ChoiceList } from "../../../ui/choices/choice-list";
import type { FanMade } from "../../images/fan-made/run";
import { languageQueue } from "../../images/language/session";
import { CardThumbFrame, useCardPreview } from "../../images/picture";
import { Label, PaperSheet, PrimaryButton, Section } from "../../kit/chrome";
import { SheetModal } from "../../kit/sheet-modal";
import { filterSheetAnimation } from "../../pool/filter";
import { PictureLanguageList, useShownPictures } from "./picture-list";

// The card whose picture shows the chosen language (Aragorn, the first card of the Core Set, which every list names).
const SAMPLE = "01001";
const RADIUS = 16;
// The narrowest an open list stands beside the other one; under it the panels stack.
const PANEL_MIN = 260;
const PAD = 16;
const PANEL_GAP = 16;

type Which = "menus" | "text" | "pictures";
type Change = (change: Partial<TableSettings>) => void;

// The sample card as the table draws it now, so a change of picture language is seen; nothing in a build with no picture of it here.
function SampleCard({ width, height }: { width: number; height: number }) {
  const source = useCardPreview(SAMPLE, null);
  return source ? <CardThumbFrame code={SAMPLE} source={source} width={width} height={height} /> : null;
}

// Compact: one choice as a card, what it is over what it is set to, the whole card one target.
function ChoiceCard({ id, title, value, line, sample, onPress }: { id: Which; title: string; value: string; line?: string | null; sample?: ReactNode; onPress: () => void }) {
  const t = useTableTokens();
  const { s } = useSizeClass();
  const ring = useFocusRing();
  return (
    <Pressable {...ring.props} testID={`language-card-${id}`} accessibilityRole="button" accessibilityLabel={line ? `${title}, ${value}. ${line}` : `${title}, ${value}`} onPress={onPress}>
      {({ pressed }) => (
        <View style={{ borderRadius: RADIUS * s, ...ring.style }}>
          <View className="flex-row items-center" style={{ padding: 16 * s, gap: 12 * s, borderRadius: RADIUS * s, ...tileSurface(pressed, t) }}>
            <View className="min-w-0 flex-1" style={{ gap: 2 * s }}>
              <Label>{title}</Label>
              <Text testID={`language-value-${id}`} className="text-title font-semibold text-bone">
                {value}
              </Text>
              {line ? <Label testID={`language-line-${id}`}>{line}</Label> : null}
            </View>
            {sample}
            <Text className="text-title text-muted">›</Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}

// One width for every open panel, also one that wraps to a row of its own: as many columns as `row` takes, at most `count`. Null until the row is measured.
function panelWidth(row: number, count: number, s: number): number | null {
  if (row <= 0) return null;
  const gap = PANEL_GAP * s;
  const columns = Math.max(1, Math.min(count, Math.floor((row + gap) / (PANEL_MIN * s + gap))));
  return Math.min((ACTION_GROUP + 2 * PAD) * s, Math.floor((row - gap * (columns - 1)) / columns));
}

// Medium and up: one choice as a panel with its list open.
function ChoicePanel({ id, title, width, paired, sample, children }: { id: Which; title: string; width: number | null; paired: boolean; sample?: ReactNode; children: ReactNode }) {
  const t = useTableTokens();
  const { s } = useSizeClass();
  return (
    <View testID={`language-panel-${id}`} style={{ ...(width === null ? { flexGrow: 1, flexShrink: 1, flexBasis: PANEL_MIN * s, maxWidth: (ACTION_GROUP + 2 * PAD) * s } : { width }), padding: PAD * s, gap: 12 * s, borderRadius: RADIUS * s, ...tileSurface(false, t) }}>
      {/* Side by side (`paired`) the two headings stand as high as the sample card, so the lists start on one line. */}
      <View className="flex-row items-center" style={{ gap: 12 * s, minHeight: paired ? 64 * s : undefined }}>
        <Text accessibilityRole="header" className="min-w-0 flex-1 text-body font-semibold text-bone">
          {title}
        </Text>
        {sample}
      </View>
      {children}
    </View>
  );
}

function ListSheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const w = useWords();
  const { s } = useSizeClass();
  const { height } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  return (
    <SheetModal visible={open} animationType={filterSheetAnimation(reduceMotion)} onRequestClose={onClose} scrimLabel={w.a11yCloseList({ label: title })}>
      <PaperSheet
        night
        title={title}
        maxHeight={height * 0.88}
        footer={
          <View style={{ paddingTop: 16 * s }}>
            <PrimaryButton testID="language-sheet-done" label={w.doneButton} onPress={onClose} />
          </View>
        }
      >
        {children}
      </PaperSheet>
    </SheetModal>
  );
}

function PicturesCard({ queue, onPress }: { queue: FanMade; onPress: () => void }) {
  const w = useWords();
  const { s } = useSizeClass();
  const shown = useShownPictures(queue);
  return <ChoiceCard id="pictures" title={w.languagePictures} value={shown ? LANGUAGE_NAMES[shown.language] : "…"} line={shown ? shown.line : w.storageReading} sample={<SampleCard width={52 * s} height={73 * s} />} onPress={onPress} />;
}

// The card text's languages, each named in itself.
function CardTextList({ settings, onChange }: { settings: TableSettings; onChange: Change }) {
  const w = useWords();
  return <ChoiceList fill choices={CARD_TEXT_LANGUAGE_OPTIONS.map((value) => ({ value, word: LANGUAGE_NAMES[value] }))} value={shownCardTextLanguage(settings.cardTextLanguage, settings.language)} onChange={(cardTextLanguage) => onChange({ cardTextLanguage })} testIDPrefix="app-settings-card-text" accessibilityLabel={w.languageCardText} />;
}

export function LanguagePage({ settings, onChange }: { settings: TableSettings; onChange: Change }) {
  const w = useWords();
  const { size, s, short } = useSizeClass();
  // The sheet that is open. A window that grows past the cards shows the lists in the page, so it closes there.
  const [open, setOpen] = useState<Which | null>(null);
  const [row, setRow] = useState(0);
  const width = panelWidth(row, languageQueue ? 3 : 2, s);
  // A short window (a phone on its side) has the room for one panel and no hint of the other, so it takes the cards too.
  const cards = size === "compact" || short;
  if (!cards && open !== null) setOpen(null);
  const close = (): void => setOpen(null);
  const textName = LANGUAGE_NAMES[shownCardTextLanguage(settings.cardTextLanguage, settings.language)];
  return (
    <View testID="app-settings-page-language" style={{ gap: 12 * s }}>
      {cards ? (
        <>
          <ChoiceCard id="menus" title={w.languageMenus} value={LANGUAGE_NAMES[settings.language]} onPress={() => setOpen("menus")} />
          <ChoiceCard id="text" title={w.languageCardText} value={textName} onPress={() => setOpen("text")} />
          {languageQueue ? <PicturesCard queue={languageQueue} onPress={() => setOpen("pictures")} /> : null}
          <ListSheet open={open === "menus"} title={w.languageMenus} onClose={close}>
            <MenuLanguageList fill language={settings.language} onChange={onChange} testID="app-settings-language" accessibilityLabel={w.languageMenus} />
          </ListSheet>
          <ListSheet open={open === "text"} title={w.languageCardText} onClose={close}>
            <View style={{ gap: 12 * s }}>
              <CardTextList settings={settings} onChange={onChange} />
              <Label testID="language-card-text-line">{w.languageCardTextLine}</Label>
            </View>
          </ListSheet>
          {languageQueue ? (
            <ListSheet open={open === "pictures"} title={w.languagePictures} onClose={close}>
              <PictureLanguageList queue={languageQueue} />
            </ListSheet>
          ) : null}
        </>
      ) : (
        <View className="flex-row flex-wrap items-start" style={{ gap: PANEL_GAP * s }} onLayout={(event) => setRow(event.nativeEvent.layout.width)}>
          <ChoicePanel id="menus" title={w.languageMenus} width={width} paired={languageQueue != null}>
            <MenuLanguageList fill language={settings.language} onChange={onChange} testID="app-settings-language" accessibilityLabel={w.languageMenus} />
          </ChoicePanel>
          <ChoicePanel id="text" title={w.languageCardText} width={width} paired={languageQueue != null}>
            <CardTextList settings={settings} onChange={onChange} />
            <Label testID="language-card-text-line">{w.languageCardTextLine}</Label>
          </ChoicePanel>
          {languageQueue ? (
            <ChoicePanel id="pictures" title={w.languagePictures} width={width} paired sample={<SampleCard width={46 * s} height={64 * s} />}>
              <PictureLanguageList queue={languageQueue} />
            </ChoicePanel>
          ) : null}
        </View>
      )}
      <View style={{ gap: 4 * s }}>
        {languageQueue ? <Label testID="language-pictures-fallback">{w.languagePicturesFallback}</Label> : null}
        <Label testID="language-english-only">{w.languageEnglishOnly}</Label>
      </View>
      <View testID="app-settings-language-credits" style={{ gap: 4 * s }}>
        <Section title={w.languageCreditsTitle} className="mt-4" />
        <Label testID="app-settings-credits-italian">{w.italianCredits}</Label>
        <Label testID="app-settings-credits-spanish">{w.spanishCredits}</Label>
        <Label testID="app-settings-credits-german">{w.germanCredits}</Label>
        <Label testID="app-settings-credits-spanish-text">{w.spanishTextCredits}</Label>
      </View>
    </View>
  );
}

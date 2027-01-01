// A card's details (docs/design-system.md, Card): its row from the catalog, its picture, the facts under the name (type, sphere and
// traits on one line, the stats), its text, its errata and the decks it is in. The card screen draws them under the picture;
// the Cards hub on a tablet in landscape draws them in the pane beside the pool (CardDetailPane), with no navigation.
import { eq } from "drizzle-orm";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";

import { cards, packs, type UpgradedStats } from "../../catalog/schema";
import { Chevron, Eyebrow, FanMadeMark, sphereLabel, typeLabel, useTitleShadow } from "../kit/chrome";
import { useDatabases } from "../data/databases";
import { listDecks } from "../deck/store";
import { enqueueImageDownloads } from "../images/queue";
import { imageLayoutSize, shownCardImage } from "../images/policy";
import { remotePictureUrl } from "../images/remote";
import { InspectCardImage } from "../images/picture";
import { usePictureFor } from "../images/lookup";
import { usePalette } from "../kit/palette-hook";
import { cardCorner } from "../../ui/card-corner";
import { CardTextView } from "../../play/cards/card-text-view";
import type { ShownWords } from "../../play/cards/spanish/card-words";
import { EnglishName, EnglishTextNote } from "../../play/cards/spanish/card-words-view";
import { inLanguage } from "../../play/cards/spanish/spoken";
import { traitLine } from "../../play/cards/card-text";
import { GameIcon } from "../../ui/game-icon";
import { SPHERE_TINT, sphereIcon, typeIcon, type IconName } from "../../ui/icon-map";
import { notApplied, type NotApplied } from "../../play/cards/not-applied";
import { NotAppliedView } from "../../play/cards/not-applied-view";
import { dropShadowOf, rowSurface } from "../../ui/surfaces";
import { withAlphaHex, type TableTokens } from "../../ui/tokens";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { Text } from "../../ui/text";
import { motkAllyCode } from "../groups/motk";
import { fanMadeShown, publisherName, setLine } from "../data/fan-made";
import { leaveToTab } from "../nav/to-tab";
import { STAT_PAD, statColumns, statWordSize } from "./stat-row";

export type CardRow = {
  code: string;
  name: string;
  typeCode: string;
  typeName: string;
  sphereCode: string | null;
  sphereName: string | null;
  cost: string | null;
  threat: number | null;
  willpower: number | null;
  attack: number | null;
  defense: number | null;
  health: number | null;
  questPoints: number | null;
  engagementCost: number | null;
  isUnique: boolean;
  traits: string | null;
  text: string | null;
  errata: string | null;
  imagesrc: string | null;
  // Side B's picture to download and its own title, where it has them (card-back.ts).
  backImagesrc: string | null;
  backName: string | null;
  // The stats side B prints where the catalog holds them (card-back.ts, sideBRow).
  upgraded: UpgradedStats | null;
  // The publisher's id, the set and the version of its release for a fan-made card (src/catalog/origin.ts); null on an official card.
  fanMade: { publisher: string; set: string; version: string | null } | null;
};

/** The catalog's row for a card, or undefined when the catalog lacks it. */
export function useCardRow(code: string | null): CardRow | undefined {
  const { catalog } = useDatabases();
  return useMemo(() => {
    if (!code) return undefined;
    const found = catalog
      .select({
        code: cards.code,
        name: cards.name,
        typeCode: cards.typeCode,
        typeName: cards.typeName,
        sphereCode: cards.sphereCode,
        sphereName: cards.sphereName,
        cost: cards.cost,
        threat: cards.threat,
        willpower: cards.willpower,
        attack: cards.attack,
        defense: cards.defense,
        health: cards.health,
        questPoints: cards.quest,
        engagementCost: cards.engagementCost,
        isUnique: cards.isUnique,
        traits: cards.traits,
        text: cards.text,
        errata: cards.errata,
        imagesrc: cards.imagesrc,
        backImagesrc: cards.backImagesrc,
        backName: cards.backName,
        upgraded: cards.upgraded,
        origin: cards.origin,
        originVersion: cards.originVersion,
        packCode: cards.packCode,
      })
      .from(cards)
      .where(eq(cards.code, code))
      .get();
    if (!found) return undefined;
    const { origin, originVersion, packCode, ...row } = found;
    // A fan-made card is opened only where the app offers fan-made content (fanMadeShown): elsewhere its row reads as any other and no pack is looked up.
    const fan = origin !== null && fanMadeShown();
    const pack = !fan ? null : catalog.select({ name: packs.name }).from(packs).where(eq(packs.code, packCode)).get();
    return { ...row, fanMade: !fan ? null : { publisher: origin, set: pack?.name ?? packCode, version: originVersion } };
  }, [catalog, code]);
}

/**
 * The card's picture as the screens draw it: the cached file, the bundled scan, or the remote preview while neither is on the phone;
 * its intrinsic size, so a quest card (printed sideways) is told apart; and the download queued once.
 */
export function useCardPicture(code: string | null, imagesrc: string | null) {
  const { resolved, source } = shownCardImage({ ...usePictureFor(code ?? ""), imagesrc });
  const remote = !source && imagesrc ? remotePictureUrl(imagesrc) : null;
  const preview = source ?? (remote ? { uri: remote } : null);
  const intrinsic = resolved.kind === "file" || resolved.kind === "asset" ? { width: resolved.width, height: resolved.height } : remote ? { width: 423, height: 600 } : null;
  useEffect(() => {
    if (!code || !imagesrc) return;
    enqueueImageDownloads([{ code, imagesrc, first: true }]);
  }, [code, imagesrc]);
  return { preview, intrinsic };
}

/** The glow a card's picture stands in: its sphere's colour, else the accent, over a deep shadow. */
export function cardGlowOf(sphereCode: string | null, palette: ReturnType<typeof usePalette>, t: TableTokens): string {
  const tint = SPHERE_TINT[sphereCode ?? ""];
  const color = tint && tint !== "faint" ? palette[tint] : palette.accent;
  return `${dropShadowOf(t, 30, 60, 0.95)}, 0 0 60px ${withAlphaHex(color, 0.35)}`;
}

/** The picture at `width`, rounded and lit by its sphere's glow. `children` wraps the image (the card screen's pinch zoom). */
export function CardPicture({ row, preview, intrinsic, width, wrap }: {
  row: Pick<CardRow, "code" | "name" | "sphereCode">;
  preview: { uri: string } | number;
  intrinsic: { width: number; height: number };
  width: number;
  wrap?: (image: React.ReactNode, size: { width: number; height: number }) => React.ReactNode;
}) {
  const palette = usePalette();
  const t = useTableTokens();
  const size = imageLayoutSize(intrinsic.width, intrinsic.height, width);
  const image = <InspectCardImage code={row.code} name={row.name} source={preview} width={size.width} height={size.height} />;
  // The card screen's corner, the one every card picture shares (10 pt at its 236 pt phone width).
  const corner = cardCorner(size.width, size.height);
  return (
    <View className="self-center" style={{ width: size.width, height: size.height, borderRadius: corner, boxShadow: cardGlowOf(row.sphereCode, palette, t) }}>
      <View style={{ width: size.width, height: size.height, borderRadius: corner, overflow: "hidden" }}>{wrap ? wrap(image, size) : image}</View>
    </View>
  );
}

function costOrThreat(row: { typeCode: string; cost: string | null; threat: number | null }): { stat: "cost" | "threat"; value: string } | null {
  if (row.typeCode === "hero") {
    if (row.threat != null) return { stat: "threat", value: String(row.threat) };
    if (row.cost) return { stat: "cost", value: row.cost };
    return null;
  }
  if (row.cost && row.cost.length > 0) return { stat: "cost", value: row.cost };
  if (row.threat != null) return { stat: "threat", value: String(row.threat) };
  return null;
}

// A number with the game's icon beside it in Marcellus SC, its word in sentence case under them, on the ground with no surface. `width`
// is its share of a row; without one it is as wide as its words.
function Stat({ label, value, icon, width }: { label: string; value: string; icon: IconName; width?: `${number}%` }) {
  const s = useUiScale();
  return (
    <View accessible accessibilityLabel={`${label} ${value}`} className="items-center py-1" style={{ paddingHorizontal: STAT_PAD * s, ...(width ? { width } : null) }}>
      <View className="flex-row items-center gap-1">
        <GameIcon name={icon} size={15 * s} tint="muted" />
        <Text className="font-display text-bone" style={{ fontSize: 22 * s, lineHeight: 27 * s }}>
          {value}
        </Text>
      </View>
      <Text className="mt-0.5 text-center text-muted" style={{ fontSize: statWordSize(s), lineHeight: statWordSize(s) * 1.25 }}>
        {label}
      </Text>
    </View>
  );
}

/**
 * The name in Marcellus SC with the unique mark before it, then type, sphere and traits on one line, centred or (`align`) at the start. `copies`: the line under them that says how
 * many copies the open game holds (card-copies.ts).
 */
export function CardName({ row, words = null, size = 28, align, copies = null }: { row: CardRow; words?: ShownWords | null; size?: number; align?: "start"; copies?: string | null }) {
  const s = useUiScale();
  const w = useWords();
  const shadow = useTitleShadow();
  const type = typeIcon(row.typeCode);
  const sphere = row.sphereName || type ? sphereLabel(row.sphereName, w) : null;
  const traits = words ? words.traits : traitLine(row.traits);
  const mark = sphereIcon(row.sphereCode);
  const centred = align !== "start";
  const justify = centred ? "justify-center " : "";
  const textAlign = centred ? "text-center " : "";
  return (
    <View className={centred ? "items-center" : "items-start"}>
      <View className={`flex-row items-center ${justify}gap-2`}>
        {row.isUnique ? <GameIcon name="unique" size={(size * 0.62) * s} tint="bone" /> : null}
        <Text verbatim accessibilityRole="header" {...inLanguage(words?.englishName ? "es" : undefined)} className={`${centred ? "text-center" : "shrink"} font-display text-bone`} style={{ fontSize: size * s, lineHeight: size * 1.2 * s, ...shadow }}>
          {words?.name ?? row.name ?? row.code}
        </Text>
      </View>
      <EnglishName words={words} centred={centred} />
      <View testID="card-kind" className={`mt-1.5 flex-row flex-wrap items-center ${justify}gap-x-3 gap-y-1`}>
        <View className="flex-row items-center gap-1.5">
          {type ? <GameIcon name={type} size={14 * s} tint="muted" /> : null}
          <Text className="text-label text-muted">{typeLabel(row.typeCode, row.typeName, w)}</Text>
        </View>
        {sphere ? (
          <View className="flex-row items-center gap-1.5">
            {mark ? <GameIcon name={mark} size={14 * s} tint={SPHERE_TINT[row.sphereCode ?? ""] ?? "faint"} /> : null}
            <Text className="text-label text-muted">{sphere}</Text>
          </View>
        ) : null}
        {traits ? (
          <Text testID="card-traits" verbatim {...inLanguage(words ? (words.spanishTraits ? "es" : "en") : undefined)} className="text-label italic text-muted">
            {traits}
          </Text>
        ) : null}
      </View>
      {copies ? (
        <Text testID="card-copies" className={`mt-1.5 ${textAlign}text-label text-muted`}>
          {copies}
        </Text>
      ) : null}
      {row.fanMade ? <FanMadeLines fanMade={row.fanMade} centred={centred} /> : null}
      {motkAllyCode(row.code) ? (
        <Text testID="card-browse-only" className={`mt-1.5 ${textAlign}text-label text-muted`}>
          {w.plMotkNote}
        </Text>
      ) : null}
    </View>
  );
}

/** A fan-made card's mark, its publisher with the set and its version, and where its rulings come from (docs/plans/fan-made-content.md, 4. Screens). */
function FanMadeLines({ fanMade, centred }: { fanMade: NonNullable<CardRow["fanMade"]>; centred: boolean }) {
  const w = useWords();
  const textAlign = centred ? "text-center " : "";
  return (
    <View testID="card-fan-made" className={`mt-3 ${centred ? "items-center" : "items-start"} gap-1.5`}>
      <FanMadeMark />
      <Text testID="card-publisher" className={`${textAlign}text-label text-muted`}>
        {`${publisherName(fanMade.publisher)} \u00b7 ${setLine(fanMade.set, fanMade.version, w)}`}
      </Text>
      <Text testID="card-rulings" className={`${textAlign}text-label text-faint`}>
        {w.plRulings}
      </Text>
    </View>
  );
}

/**
 * The row of stats and the card's text, with the lines no effect record reads and what the card still does without them. `noteUnapplied`
 * false leaves that note out: the card screen's side B, whose lines are not the ones the note reads.
 */
export function CardFacts({ row, words = null, noteUnapplied = true, align }: { row: CardRow; words?: ShownWords | null; noteUnapplied?: boolean; align?: "start" }) {
  const w = useWords();
  const s = useUiScale();
  const { fontScale } = useWindowDimensions();
  const [room, setRoom] = useState(0);
  const unapplied: NotApplied | null = noteUnapplied ? notApplied(row.code, row.typeCode, row.errata ?? row.text, undefined, w) : null;
  const cost = costOrThreat(row);
  // Spanish for the eye alone: "Not applied" and its lines read the English text.
  const text = words ? words.text : row.text;
  const stats: { label: string; value: string; icon: IconName }[] = [
    ...(cost ? [{ label: cost.stat === "cost" ? w.plStatCost : w.plStatThreat, value: cost.value, icon: cost.stat }] : []),
    ...(row.willpower != null ? [{ label: w.plStatWillpower, value: String(row.willpower), icon: "willpower" as const }] : []),
    ...(row.attack != null ? [{ label: w.plStatAttack, value: String(row.attack), icon: "attack" as const }] : []),
    ...(row.defense != null ? [{ label: w.plStatDefense, value: String(row.defense), icon: "defense" as const }] : []),
    ...(row.health != null ? [{ label: w.plStatHitPoints, value: String(row.health), icon: "hitPoints" as const }] : []),
    ...(row.engagementCost != null ? [{ label: w.plStatEngagement, value: String(row.engagementCost), icon: "engagementCost" as const }] : []),
    ...(row.questPoints != null ? [{ label: w.plStatQuestPoints, value: String(row.questPoints), icon: "questPoints" as const }] : []),
  ];
  // Centred stats share the row evenly; a row whose words do not all fit becomes two (stat-row.ts).
  const columns = statColumns(stats.map((stat) => stat.label), room, s, fontScale);
  const even = columns === stats.length;
  return (
    <View onLayout={(event) => setRoom(event.nativeEvent.layout.width)}>
      {stats.length > 0 ? (
        <View testID="card-stats" className={`mt-4 flex-row flex-wrap ${align === "start" ? "gap-x-2 " : even ? "justify-around " : "justify-center "}gap-y-2`}>
          {stats.map((stat) => (
            <Stat key={stat.label} {...stat} {...(align === "start" || even ? {} : { width: `${100 / columns}%` as const })} />
          ))}
        </View>
      ) : null}
      {text || unapplied ? (
        <View className="mt-5">
          <EnglishTextNote words={words} />
          <View className={words?.inEnglish ? "mt-2" : undefined}>
            <CardTextView text={text} testID="card-text" language={words ? (words.inEnglish ? "en" : "es") : undefined} />
          </View>
          {unapplied ? (
            <View className={text ? "mt-3 pt-3" : undefined}>
              <NotAppliedView notApplied={unapplied} />
            </View>
          ) : null}
        </View>
      ) : null}
      {row.errata ? (
        <View className="mt-5">
          <Eyebrow tone="accent" header>{w.plErrata}</Eyebrow>
          <View className="mt-2">
            <CardTextView text={row.errata} language={words ? "en" : undefined} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** "In 2 decks · Stealth and Steadfastness, …": the saved decks that hold the card, as a row that opens Decks. Nothing when none do. */
export function DeckUse({ code }: { code: string }) {
  const { user } = useDatabases();
  const router = useRouter();
  const w = useWords();
  const palette = usePalette();
  const t = useTableTokens();
  const s = useUiScale();
  const names = useMemo(
    () =>
      listDecks(user)
        .filter((deck) => deck.heroes.includes(code) || deck.cards.some((card) => card.code === code))
        .map((deck) => deck.name),
    [user, code],
  );
  if (names.length === 0) return null;
  return (
    <Pressable testID="card-decks" accessibilityRole="button" accessibilityLabel={w.a11yInDecks({ count: names.length, names: names.join(", ") })} onPress={() => leaveToTab(router, "/decks")}>
      {({ pressed }) => (
        <View className="mt-4 flex-row items-center gap-3 rounded-item px-3.5" style={{ minHeight: 48 * s, ...rowSurface(pressed, t) }}>
          <Text className="min-w-0 flex-1 text-label text-muted" numberOfLines={1}>
            {w.plInDecks({ count: names.length, names: names.join(", ") })}
          </Text>
          <Chevron direction="right" color={palette.faint} size={8} />
        </View>
      )}
    </Pressable>
  );
}

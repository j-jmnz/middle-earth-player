// One card of the table as the canvas draws it: its body, the marks in its shape and the upright layer of badges, tokens and pills, moved
// by the card's motion. `TablePiece` is memoized on `samePiece` (table-piece.ts), so a render of the canvas rebuilds only the cards whose
// drawing changed (docs/architecture.md, Performance). The leaving ghosts draw their body through `drawBody` too.
import { Group } from "@shopify/react-native-skia";
import { memo } from "react";

import { Moving } from "../motion/card-motion.native.tsx";
import { CardMarks, Glow, PickRing } from "./card-marks.native.tsx";
import { Badges, BADGE_H, BandName, CardBody, COUNT_ROOM, type Fonts, HeldMark, NotAppliedMark, Tokens } from "./pieces.native.tsx";
import { BLANK_WORD } from "../words/card-bars.ts";
import { SURPRISE_MARK } from "../readouts/eorl/beacon-words.ts";
import { ATTACKERS_PILL } from "../readouts/eorl/mounts-words.ts";
import { CHAMPION_WORD } from "../words/scenarios/haradrim/umbar-table.ts";
import { SHIELD_WORD } from "../words/scenarios/against-the-shadow/vale.ts";
import { AlsoEnemyMark, badgeReach, BandChip, BlankMarkView, CombatPill, CurrentQuestMark, DelayedMark, DeterminedMarkView, EngagementMark, FireMarkView, FootCount, OptionMarkView, PlaceMarkView, SeatChipView, ShipLossView, StackMark, StageMarks, SuccessMedallion, UnderMarkView, underBoxOf } from "./mark-pieces.native.tsx";
import { alsoPlaces, alsoStripPlan } from "./also/also-mark.ts";
import { badgeRoom, coveredBand, footPillSpan, type FootBox } from "./badge-room.ts";
import { StatBand } from "./band/stat-band.native.tsx";
import { TOKEN } from "./token-spots.ts";
import { countInStrip, underRect } from "./under-mark.ts";
import { sphereIcon } from "../../ui/icon-map.ts";
import { Pile } from "./pile-piece.native.tsx";
import { type CardSlot, type Rect } from "../layout/layout.ts";
import { shownBounds } from "../layout/hits.ts";
import { progressInStrip, resourceMark } from "./table-canvas-views.ts";
import { footStopOf, samePiece, underLifted, type BodyProps, type PieceProps } from "./table-piece.ts";

/**
 * The card itself (it turns when exhausted), with the glow of the open moment under it, and what is drawn upright on it: tokens, effects,
 * the open moment's marks. `slot` is passed apart from `p.slot` so the back of a card that flips is drawn from the same props face down.
 */
export function drawBody(p: BodyProps, slot: CardSlot, dim: boolean) {
  const { image, name, fonts, backs, t, s } = p;
  // A pile, or the top of the deck the rules let the player play now (Gandalf): face up and picked like a hand card.
  if (slot.kind === "pile" || slot.zone === "deck") {
    // A discard pile holding a card the seat may play from it (Elven-light) glows and wears the play mark; its list plays the card. A
    // playable deck top glows and wears it too, so it reads apart from a faceup top that cannot be played now (142002:A:1).
    const playable = p.tappable;
    const pile = <Pile slot={slot.zone === "deck" && slot.kind === "card" ? { ...slot, faceDown: false } : slot} image={image} fan={p.fan} name={name} fonts={fonts} label={slot.bare !== true} playable={playable} backs={backs} t={t} s={s} />;
    return playable ? (
      <Group>
        <Glow slot={slot} picked={false} t={t} s={s} />
        {pile}
      </Group>
    ) : (
      pile
    );
  }
  // A Reanimated Dead is a player card lying facedown: its back is the player's.
  const encounterBack = !slot.dead && (slot.kind === "shadow" || slot.zone === "staging" || slot.zone === "engaged" || slot.zone === "encounterDeck");
  const picked = p.picked > 0;
  const glows = slot.kind === "card" && (picked || p.tappable);
  return (
    <Group opacity={dim ? 0.35 : 1}>
      {glows ? <Glow slot={slot} picked={picked} t={t} s={s} /> : null}
      <CardBody slot={slot} image={image} name={name} sphere={sphereIcon(p.sphere)} fonts={fonts} encounterBack={encounterBack} backs={backs} nameLines={p.nameLines} nameFoot={p.nameFoot} t={t} s={s} />
    </Group>
  );
}

// What is drawn in the card's shape, inside its turned group: the accent edge, the picked edge, the veil, the beat ring.
function drawFrame(p: PieceProps) {
  const { slot } = p;
  if (slot.kind === "pile") return null;
  const card = slot.kind === "card";
  return <CardMarks slot={slot} tappable={card && p.tappable} picked={card ? p.picked : 0} dimmed={p.dimmed} beat={p.beat} t={p.t} s={p.s} veiled={p.veiledHand} />;
}

// The words a card wears in the foot pill column, not on its name at the top: Blank, Shield (the Morgul Bodyguard), Champion (Escape from Umbar) and Safe (the enemy Surprise Attack marked).
// Orc Battalion's "Atk 1/3" (the attackers against the 3 it needs) is one too: its number changes, so the word is matched by its shape.
const FOOT_WORDS: ReadonlySet<string> = new Set([BLANK_WORD, SHIELD_WORD, CHAMPION_WORD, SURPRISE_MARK]);
const isFootWord = (word: string): boolean => FOOT_WORDS.has(word) || ATTACKERS_PILL.test(word);

// The x where the pill a card wears at its foot ends (a committed character's Willpower pill, a defender's or attacker's combat pill), or null with none.
function footEnd(info: NonNullable<PieceProps["info"]>, rect: Rect, visible: number, resources: number, fonts: Fonts, s: number): number | null {
  const width = info.willpower != null ? 32 * s : info.combat ? 18 * s + fonts.badge.getTextWidth(String(info.combat.value)) + 5 * s : null;
  if (width == null) return null;
  const span = footPillSpan(visible, width, resources, s);
  return rect.x + span.left + span.width;
}

// The held or counted pill at a card's foot as a box from the card's top left, or null with none (a card in the hand, a count in the strip's row): the effect pills stand beside it when they have no row (`footChipPlan`).
function footBoxOf(p: PieceProps, rect: Rect, stripRow: boolean, stripRight: number | null, stripBare: boolean): FootBox | null {
  const { slot, info, fonts, s } = p;
  if (!info?.under || slot.zone === "hand") return null;
  const under = underBoxOf(rect, info.under, slot.exhausted, underLifted(info, slot.resources), stripRow, stripRight, p.underNameRows, fonts, s, stripBare, slot.statBand != null);
  const box = under?.box;
  return box && !box.inStrip ? { left: box.x - rect.x, width: box.width, top: box.y - rect.y, height: box.height } : null;
}

// The strip of a location that is also an enemy, whose text stays inside its card (alsoStripPlan); null on any other card.
function alsoStripOf(p: PieceProps, rect: Rect, stripCount: string | null) {
  const { slot, info, fonts, s } = p;
  if (!info?.also || info.questPoints == null) return null;
  const spaced = `${slot.progress} / ${info.questPoints}`;
  const tight = `${slot.progress}/${info.questPoints}`;
  const plan = alsoStripPlan({ rect, spaced: fonts.numbers.getTextWidth(spaced), tight: fonts.numbers.getTextWidth(tight), count: stripCount != null ? fonts.badge.getTextWidth(stripCount) : null, progress: slot.progress > 0 && !progressInStrip(slot.progress, info.questPoints), resources: slot.resources > 0, s });
  return { ...plan, label: plan.tight ? tight : spaced };
}

// What stays upright over the card: badges, tokens, effect pills, the check ring, the open moment's number.
function drawOverlay(p: PieceProps) {
  const { slot, info, fonts, tokens, t, s, contrast } = p;
  if (slot.kind === "pile") return null;
  // The Stormcaller's stage keeps its strip and tokens in the part its area's cards leave uncovered.
  const rect = shownBounds(slot);
  // The veil is drawn in the card's turned group, under this upright layer, so a veiled card's tokens and marks are faded
  // here instead; the option pill stays bright.
  const veiled = p.dimmed;
  // A loot card's band keeps its right end for the sphere glyph (a card with no picture) and the owner chip, so its name stops short of them.
  const glyph = slot.loot === true && p.image == null && sphereIcon(p.sphere) != null ? 16 * s : 0;
  const chip = slot.loot === true && p.stripChip ? fonts.small.getTextWidth(p.stripChip) + 9 * s : 0;
  const loot = { glyph, clear: glyph + chip };
  const stop = footStopOf(slot, info, p.optionMark, s, p.underNameRows);
  // A counted pill that would stand over the name of a card wearing the strip stands in the strip's row instead (countInStrip); the strip's text keeps left of it and of the progress token.
  const stripRow = info?.questPoints != null;
  const stripCount = info?.under && countInStrip(rect.h, s, info.under.count != null, stripRow, info.under.belowName === true) ? (info.under.countText ?? String(info.under.count)) : null;
  const alsoStrip = alsoStripOf(p, rect, stripCount);
  const token = alsoStrip ? alsoStrip.token : slot.progress > 0 && !progressInStrip(slot.progress, info?.questPoints ?? null);
  const stripRight = token ? rect.x + rect.w - TOKEN * s : null;
  const stripBare = alsoStrip?.bare === true;
  // Where a location that is also an enemy stands its stat pill and its chip, clear of each other.
  const places = info?.also ? alsoPlaces(rect.h, s, info.under != null || info.seat != null, info.seat != null) : null;
  // An upright card in a stacked area's covered band stands its effect column under the title and right of its resource token, so its name shows; `coveredStep` is the width the next card in its row leaves.
  const covered = coveredBand(slot.coveredFrom != null, slot.exhausted, slot.resources, s, slot.coveredStep ?? rect.w);
  const foot = covered ? null : footBoxOf(p, rect, stripRow, stripRight, stripBare);
  const effectCount = info ? info.effects.stats.length + info.effects.flags.length : 0;
  // Effects with no row on a sideways card over its stat band: their count stands between the resource and the damage token.
  const bandCount = !covered && foot == null && slot.statBand != null && effectCount > 0 && badgeRoom(rect.h, s, BADGE_H * s, { stop, titleRows: p.titleRows, pills: effectCount }) === 0;
  const footCountEnd = covered && info && info.effects.stats.length + info.effects.flags.length > 0 && badgeRoom(rect.h, s, BADGE_H * s, { stop, covered, titleRows: p.titleRows, pills: info.effects.stats.length + info.effects.flags.length }) === 0 ? footEnd(info, rect, covered.width, slot.resources, fonts, s) : null;
  return (
    <Group>
      <Group opacity={veiled ? 0.55 : 1}>
        {info ? <Badges slot={slot} rect={rect} foot={foot} effects={info.effects} willpower={info.willpower} commitStat={info.commitStat} questPoints={info.questPoints} stripCount={stripCount} stripRight={stripRight} stripPlan={alsoStrip} stop={stop} covered={covered} stageLoses={info.stageLoses} titleRows={p.titleRows} owner={p.owner} fonts={fonts} images={tokens} t={t} s={s} contrast={contrast} /> : null}
        {p.stats && slot.statBand != null ? <StatBand rect={rect} height={slot.statBand} left={slot.statLeft ?? 0} room={slot.statRoom ?? null} stats={p.stats} lit={p.litStat} fonts={fonts} images={tokens} t={t} s={s} /> : null}
        {info?.combat ? <CombatPill rect={rect} combat={info.combat} resources={slot.resources} visible={covered?.width ?? rect.w} fonts={fonts} t={t} s={s} /> : null}
        {covered && info && footCountEnd != null ? <FootCount rect={rect} count={info.effects.stats.length + info.effects.flags.length} end={footCountEnd} visible={covered.width} fonts={fonts} t={t} s={s} /> : null}
        {bandCount ? <FootCount rect={rect} count={effectCount} end={rect.x + (TOKEN + 5) * s} visible={rect.w} fonts={fonts} t={t} s={s} /> : null}
        {info?.engagement && !info.also ? <EngagementMark rect={rect} cost={info.engagement.cost} engages={info.engagement.engages} fonts={fonts} images={tokens} t={t} s={s} /> : null}
        {info?.fire ? <FireMarkView rect={rect} mark={info.fire} fonts={fonts} images={tokens} t={t} s={s} /> : null}
        {info?.side?.loses ? <FireMarkView rect={rect} mark={info.side.loses} fonts={fonts} images={tokens} t={t} s={s} /> : null}
        {info?.side?.current ? <CurrentQuestMark rect={rect} clear={badgeReach(info.effects, fonts, s, rect.h, stop, rect.w, covered, p.titleRows, foot)} fonts={fonts} t={t} s={s} /> : null}
        {info?.determined && isFootWord(info.determined.word) ? <BlankMarkView rect={rect} word={info.determined.word} lifted={info.under != null || info.seat != null || info.engagement != null || info.combat != null || info.fire != null || info.loss != null || info.questPoints != null} fonts={fonts} t={t} s={s} /> : null}
        {info?.determined && !isFootWord(info.determined.word) ? <DeterminedMarkView rect={rect} word={info.determined.word} clear={badgeReach(info.effects, fonts, s, rect.h, stop, rect.w, covered, p.titleRows, foot)} fonts={fonts} t={t} s={s} /> : null}
        {info?.seat ? <SeatChipView rect={rect} text={info.seat.chip} lifted={info.engagement != null || info.also != null} top={places?.chip ?? null} fonts={fonts} t={t} s={s} /> : null}
        {info?.loss ? <ShipLossView rect={rect} mark={info.loss} fonts={fonts} t={t} s={s} /> : null}
        {info?.place ? <PlaceMarkView rect={rect} mark={info.place} t={t} s={s} /> : null}
        {info?.under ? <UnderMarkView rect={underRect(rect, slot.zone === "hand", s)} mark={info.under} sideways={slot.exhausted} strip={underLifted(info, slot.resources)} stripRow={stripRow} stripRight={stripRight} stripBare={stripBare} banded={slot.statBand != null} nameRows={p.underNameRows} fonts={fonts} t={t} s={s} /> : null}
        {info?.also && places ? <AlsoEnemyMark rect={rect} also={info.also} banded={slot.statBand != null} top={places.pill} fonts={fonts} images={tokens} t={t} s={s} /> : null}
        {info?.delayed ? <DelayedMark rect={rect} t={t} s={s} /> : null}
        {p.stageMarks ? <StageMarks rect={rect} pill={p.stageMarks.pill} apart={p.stageMarks.apart} fonts={fonts} t={t} s={s} /> : null}
        <Tokens slot={slot} rect={rect} images={tokens} fonts={fonts} t={t} s={s} sphere={slot.resources > 0 ? resourceMark(p.sphere, t) : null} contrast={contrast} progressInStrip={progressInStrip(slot.progress, info?.questPoints ?? null) || info?.under?.progress === true || alsoStrip?.token === false} resourcesHidden={slot.shown != null && info?.seat != null} />
        {p.inactive ? <NotAppliedMark rect={rect} t={t} s={s} /> : null}
        {slot.kind === "card" && slot.faceDown && slot.held ? <HeldMark rect={rect} icon="hero" t={t} s={s} /> : null}
        {slot.kind === "card" && slot.faceDown && slot.dead ? <HeldMark rect={rect} icon="threat" t={t} s={s} /> : null}
        {slot.stack != null ? <StackMark slot={slot} fonts={fonts} t={t} s={s} /> : null}
        {slot.kind === "attachment" && !slot.faceDown ? <BandName slot={slot} name={p.name} clear={loot.clear} fonts={fonts} t={t} s={s} /> : null}
        {p.stripChip && slot.loot === true ? <BandChip slot={slot} text={p.stripChip} right={loot.glyph + (slot.stack != null ? COUNT_ROOM * s : 0)} fonts={fonts} t={t} s={s} /> : null}
        {p.stripChip && slot.loot !== true ? <SeatChipView rect={rect} text={p.stripChip} lifted={false} fonts={fonts} t={t} s={s} /> : null}
      </Group>
      {slot.success != null && slot.success > 0 ? <SuccessMedallion slot={slot} fonts={fonts} t={t} s={s} /> : null}
      {slot.kind === "card" ? <PickRing rect={rect} picked={p.picked} share={p.share} dimmed={veiled} fonts={fonts} t={t} s={s} /> : null}
      {slot.kind === "card" && p.optionMark ? <OptionMarkView rect={rect} mark={p.optionMark} fonts={fonts} images={tokens} t={t} s={s} /> : null}
    </Group>
  );
}

function Piece(p: PieceProps) {
  // A card that flips shows its printed back until the midpoint of the turn; one that turns over in place shows the face it leaves.
  const from = p.turnedFrom;
  const back = p.motion.flip ? (from ? drawBody({ ...p, image: from.image, name: from.name }, { ...p.slot, picture: from.picture }, false) : drawBody(p, { ...p.slot, faceDown: true }, false)) : undefined;
  return (
    <Moving slot={p.slot} motion={p.motion} clock={p.clock} back={back} frame={drawFrame(p)} overlay={drawOverlay(p)}>
      {drawBody(p, p.slot, p.lifted)}
    </Moving>
  );
}

/** One card, drawn again only when `samePiece` says what it draws has changed. The caller gives it a key (`kind:id`). */
export const TablePiece = memo(Piece, samePiece);

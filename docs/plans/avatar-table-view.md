# Plan: the avatar table view

A crowded table shrinks, stacks and folds its cards (`docs/design-system-table.md`, Spacing and the play area's rows), and the text on a table card is too small to read at any size. This plan adds a second look for the table, Avatars: each card in play is a portrait in a frame with its core stats under it, and the full card opens on a press or a hover. The Cards look stays the default and does not change.

Not built. Sections 1 to 7 are run by `orchestrator` in order. The engine, the goldens and the saves are not touched: the view reads the same state.

## Decisions

- **Every card in play is an avatar** (user instruction, 2026-12-13): heroes, allies, enemies, locations and objectives, in the play area, the staging area, the engagement area and the active location's place.
- **The frames are generated with Higgsfield** (user instruction, 2026-12-13), and **each theme tints them** (user instruction, 2026-12-13).
- **The frames are a thin worn band with mist round it** (user decision, 2026-12-14, from mock-ups on a render of the game in the three themes).
- **A card with an action has a gold glow; an exhausted card is grey and dim** (user instruction, 2026-12-13). Both are exceptions to `docs/design-system.md` (Direction), which gives glows the sphere's colour and replaces the framed card. The exceptions hold in the Avatars look only.
- **A hero and an ally must read as different pieces** (user instruction, 2026-12-13).
- The rest are the agent's recommendations of 2026-12-13:
  - **What stays a card.** The quest card, the hand, the decks and piles, encounter side quests, face-up shadow cards, and every piece a scenario adds to the table (`docs/design-system-table.md`, Top bar and its scenario sections). Their text or their shape is what the player reads there.
  - **No name on an avatar.** The picture identifies the card. The full card, the screen reader's label and the table as a list give the name as they do now.
  - **One master image for each kind of frame, tinted in code.** Twelve generated images (four kinds, three themes) would differ in shape from one generation to the next, so the picture's opening would not line up.
  - **The crop is a region of the card picture, cut when the piece is drawn.** No portrait file is bundled.
  - **Objectives.** An objective that is a character takes the ally frame, or the hero frame for an objective-hero. Any other objective takes the location frame. Both have their own tint.
  - **The full card.** A setting chooses how it opens with a mouse: on hover, or on a press as now.

## The piece

An avatar is drawn by the table canvas, as a card is (`docs/design-system-table.md`, Canvas). From back to front:

1. The glow, when the open moment asks about the card: a blurred gold disc behind the frame, wider than the frame's mist so that the two do not read as one, and a thin bright edge inside the opening. The same data lights it as lights a card today (`highlightOf`, `isTappable`).
2. The portrait, clipped to the frame's opening.
3. The frame, in the theme's tint.
4. The stat strip, drawn by the canvas over the frame's lower edge, never painted into the frame: at a phone's size a plate in the image is about 8 pt high, too small for a number. A character shows willpower, attack and defense. An enemy shows threat, attack and defense. A location shows threat and quest points. A number an effect changed is in the good or the danger colour, from the values `cardEffects` already reads.
5. Badges: hit points left at the top right (danger fill when the card has damage), the sphere's gem at the top left, resources on a hero or progress on a location at the lower left.

States:

| State | Cards look | Avatars look |
| --- | --- | --- |
| Exhausted | A quarter turn | No turn. The portrait is greyscale and dimmed, the frame loses most of its colour, the strip and badges fade a step. |
| Unconscious | A half turn | The portrait is turned upside down inside the frame, and grey. |
| Committed to the quest | A step higher, with a willpower pill | A step higher. The willpower number on the strip takes the accent. |
| Not asked about during a pick | Night veil | The same veil, clipped to the frame's outline. |

The 44 pt tap target (`MIN_TARGET`) is the floor for an avatar, as for a card.

## Heroes and allies

Four things differ, so that the difference shows in greyscale, on a small screen and to a player who cannot tell the tints apart.

| | Hero | Ally |
| --- | --- | --- |
| Outline | A thin worn band with a small peak at the top, in bright mist that curls round it | A thinner plain band with almost no mist |
| Size | 1.15 times an ally | The base size |
| Tint | The theme's bright metal | The theme's dull metal |
| Badges | The resource badge is always shown, at 0 too | No resource badge |

Heroes stand first in the play area with a wider gap after the last one, in the order the Cards look gives them. An enemy's frame is a band with thorns in torn smoke and a location's is a band arch with mist along its base, so no encounter card can pass for a player card.

## The crop

A card picture is the scan of a printed card (`docs/design-system.md`, Card art). The printed layout of a card type is the same on every card of that type, so a portrait is a fixed region of the picture, given as fractions of its width and height. `pnpm assets scans` already cuts the print bleed off a picture before it packs it (`bleedCut`), so the fractions hold across the picture sources.

- **Regions.** `src/screens/art/crop.ts` has the region of a player card's painting (`PAINTING`) and the function that places a picture so that a region covers a box (`cropFrame`). The file moves to `src/ui/art/crop.ts` with `pnpm move`, because `src/play` cannot import `src/screens`. It gains one region for each printed layout an avatar draws: hero, ally, enemy, location, objective, ship-enemy and ship-objective. Each new region is measured on the pinned scans, not written from memory.
- **Focus.** The opening is round or arched and the region is a rectangle, so the picture is scaled until the region covers the opening and is centred on a focus point inside the region. The focus defaults to the middle, a little above centre for a character, where a face mostly is.
- **Overrides.** A card whose subject sits off the focus gets its own focus point in `src/ui/art/portrait-focus.ts`, by card code, with the reason. No face detection: the build stays offline and deterministic.
- **Checking.** `pnpm assets portraits <scenario-id | pack | codes>` writes contact sheets of the cropped portraits to `.agent/portraits/` (not committed), each cell with its code. An agent reads the sheets for a text box, a border or a cut face, and fixes the region or adds an override. Every card type and every picture source (RingsDB, Hall of Beorn, the JvZijp proxies, the Nightmare decks, ALeP) is on at least one sheet before the regions are final.
- **Cost.** The table decodes a picture at the box it is drawn in (`pictureBoxes`, `src/play/canvas/table-pictures.ts`). For an avatar that box is the whole picture at the crop's scale: the opening's width divided by the region's width. With an opening of about 33 pt and a region 0.78 of the card wide, the picture is decoded about 42 pt wide, less than the 51 pt card of today, so the Avatars look holds less picture memory than the Cards look. The memory test for a crowded table gets an Avatars case.
- **Missing picture.** A card with no picture draws its name on raised night inside the opening, as a card does.

## The frames and their tints

Four masters: hero, ally, enemy, location.

- **Generation.** Each is generated with Higgsfield as a front view in grey-white on black, with no colour of its own, so that a tint decides the hue. A script takes each pixel's brightness as its opacity, which keeps the mist's soft edge, trims the margin and packs the master at 256 px. The masters are committed under `assets/images/avatars/`, and the prompt of each is in the commit body. They are original designs.
- **Geometry.** `src/ui/art/avatar-frames.ts` records each master's opening (centre, size, round or arch) and its strip anchor as fractions, measured from the packed file. A test fails when a master changes and its record does not.
- **Tint.** `src/ui/tokens.ts` gains one colour for each kind in each theme (Dark, Light, Mordor): `avatarHero`, `avatarAlly`, `avatarEnemy`, `avatarLocation`, `avatarObjective`, and `avatarGlow` for the gold. On a theme change the canvas draws each master once in the token's colour, with its brightest parts lifted toward white on Dark and Mordor, and keeps the four tinted images. On Light the ground is pale, so the tokens are dark and the mist reads as ink. It does not tint on every frame. A tinted image is released only after no drawn state uses it (`.claude/rules/code-standards.md`, Rendering the table and screens).
- **Reading the tints.** In every theme the enemy tint is the warmest and darkest, the hero tint the brightest. The gold glow must stand clear of the hero tint and of Mordor's fire accent, so `designer` sets the tokens with `pnpm browser shot` in the three themes, and `ux` reviews them.
- **Credit.** The About page credits the frames as it credits the feat pictures (`docs/design-system-feats.md`, Credit line).

## Attachments, shadow cards and tokens

- **Attachments.** Each attachment is a small disc on the lower right arc of its host's frame, in its sphere's colour, or the danger colour for an encounter card. Three are shown, then "+n". A disc is not a tap target. When the open moment asks about an attachment, or an attachment has an action, its disc takes the glow and a tap on the host opens its attachments as a row of avatars over the host, each a full tap target. The full card of the host lists them, as the preview does now.
- **Shadow cards.** A face-down shadow card is a card-back disc at the enemy's lower left with its count. A face-up one stays a card beside the enemy.
- **Tokens.** Damage is in the hit point badge. Resources and progress are badges. No token image is drawn on an avatar.
- **Combat marks and motion.** A mark between an enemy and a character keeps its place rule, from the avatars' boxes. A card that enters or leaves play moves as it does now, from and to its avatar's box.

## The sections

### 1. The crop

Move `crop.ts`, add the regions, the focus and the override file, and the `pnpm assets portraits` command. Exit: the contact sheets of one core scenario, one Nightmare deck and one ALeP scenario show no text box, border or cut face.

### 2. The frames

Generate the four masters, pack them, record their geometry, add the tint tokens and the tinted-image cache. Exit: `pnpm browser shot` of a scratch route shows the four frames in the three themes.

### 3. The stats an avatar shows

Add `avatarStats` beside `cardEffects` (`src/play/cards`): for a card in play, its kind (hero, ally, enemy, location, objective), its sphere, and each shown stat with its printed and its current value. The table slot stays geometry. Exit: a test of one hero with a boost, one damaged enemy and one location with progress.

### 4. The piece

Draw the avatar in new files beside `table-piece.native.tsx` (`pieces.native.tsx` is near the file-size limit): portrait, frame, strip, badges, glow, the grey state. Exit: `src/play/compiler.test.ts` is at zero bailouts, and a scratch scene shows each state.

### 5. The layout

`tableLayout` takes the look. In Avatars, a piece's footprint is its frame's box, the same ready and exhausted; a hero's is 1.15 times an ally's; rows wrap, then shrink to the tap floor, then fold as the last step. The rules are in new files beside `play-area.ts` and `row-place.ts`. The Cards rules, their tests and the crowded-table baseline do not change. Exit: an Avatars baseline for the crowded Fellowship and Mirkwood tables, with every piece at full size.

### 6. Attachments, shadows, marks and motion

As the section above says. Exit: a pick that asks about an attachment is answered in two taps, shown with `pnpm game scene` and `pnpm browser shot`.

### 7. The settings, the hover and the docs

- **Table look**: Cards or Avatars, in the Display group, default Cards (`src/ui/table-settings.ts`, `src/play/chrome/settings-catalog.ts`). A change takes effect at once, in the middle of a game too.
- **Full card with a mouse**: On hover or On a press, web and desktop only, default On a press. Hover waits a quarter of a second, and the Alt look stays (`docs/design-system-table.md`, Pointer and keys). On a phone a long press opens the full card, and a tap does when the open moment does not ask about the card, as now.
- Update `docs/design-system-table.md` (Canvas, Spacing and the play area's rows, Pictures on the table, Cards, Tokens and effects, Gestures, Pointer and keys), `docs/design-system.md` (Direction, Card art, Settings) and `docs/brief.md` (Table screen).

Exit: a game played in Avatars in the browser from the Setup to the end of a round, in the three themes, then `reviewer` and `ux`.

## Checks

- The view changes `.native` files that the phone and the web share, so its commits carry a `Phone-change:` line (`docs/architecture.md`, Screens).
- No file passes the file-size limit, and no listed file grows.
- Undo, relaunch replay, the spotlight, the haptics and the last move's line behave the same in both looks.
- Nothing is sent or stored that was not before, apart from two settings in the table's settings row, so `PRIVACY.md` does not change.

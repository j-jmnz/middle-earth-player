# Design system — Feats

The look of the Feats screens: the Feats screen with its Achievements part, a feat's sheet, the Feats earned group at the end of a game, the toast and the settings. What a feat is, the order of the tiers and the Decisions are in `docs/brief.md` (Feats; the ids and conditions are `src/campaign/feats/catalogue.ts`); the colours, type, surfaces and components are `docs/design-system.md`, and every piece here is built from them. The pictures are the 384 px PNGs in `assets/images/feats/`, one for each feat (its id) and `seal-*` for the printed lists.

## The picture and its seat

**Light** keeps a **seat** under every picture, a flat tile with the item radius (12) that the picture fills to 88% and centres, so a feat reads as a find laid on a mount. The picture is fixed art, so the seat is chosen by its tone (`featSeatSurface`, `src/ui/surfaces.ts`):

| Seat | Fill | Tiers |
| --- | --- | --- |
| Pale | `paperPressed` (`#D2C4A6`) | stone, silver, gold, Nightmare, Slayer: dark pictures |
| Dark | `FEAT_SEAT_DARK` (`#0C0E11`, Dark's dusk) | Kindred, mithril, the seals: pale pictures |

**Dark** has no seat (user instruction, 2026-12-10): a pale tile on a dark page does not work. A picture stands on the ground with a **bone edge**: a thin pale line (about `#E6DCC4`) that follows the picture's own broken outline, so its chips and cracks still show, a faint soft pale halo just outside it and a soft dark drop shadow under it. It is baked into the picture file, since a Feats row lives in a FlashList where nothing is filtered (`docs/design-system.md`, Performance): `assets/images/feats/edge/<id>.png` is the picture on a canvas a third wider (512 px for a 384 px picture, a sixth of padding a side) so the halo and the shadow are not cut, written by `pnpm assets feats-baked` (`scripts/build/pack-feats.ts`). The edge sizes are the prototype's CSS for an 84 pt picture (`drop-shadow(0 0 0.6px) x2`, `0 0 5px` at 35%, `0 6px 8px` at 70% black) in pixels of the 384 px picture. The image is drawn 4/3 as wide as the badge inside the same box, centred, so the badge is the same 88% of the box as on Light and the box, the layout and every control are unchanged; only the transparent halo reaches past the box. A seal on a parchment sheet (Achievements) keeps its dark seat on both themes: the sheet is paper.

**Why a seat on Light and an edge on Dark.** Contrast is measured as the share of a picture's opaque pixels that reach 3:1 against what is behind them (a scratch script over all 73 files, Rec. 709 luminance, WCAG ratio; a graphic needs 3:1 and a picture reads when about a quarter of it does). Bare on Dark's night ground, 32 of 73 earned pictures fall under 25%: Nightmare 3 to 4%, stone 12 to 17%, Slayer 16 to 21%, silver 22 to 30%; they are dark objects on a dark page. On Light's ground (`#E4DCCB`) every tier but one reads (the lowest is 58%); the exception is mithril, a pale star, at 9%. A seat in a middle grey makes both ends worse, so a Light seat is one of two extremes. With the seats above, the least share of any tier is 59% for pale-seated pictures (gold) and 66% for dark-seated ones (Kindred), earned; the seals on a dark row reach 42%, and on parchment 67% or more. On Dark the edge counts as part of the picture: the least share by tier, earned, is Nightmare 10%, stone 13%, silver 23%, Slayer 23%, gold 55%, Kindred 68%, mithril 92%, the seals 48%. The dark tiers stay under a quarter because most of a dark badge is dark; what reads is its outline, and in the band of 12 px inside the outline and 4 px outside (at 384 px) the least share is stone 18%, Nightmare 29%, Slayer 35%, silver 52%, gold 56%, Kindred 61%. This is the user's choice over the seat (a prototype of five looks, option 3).

**Not earned** is the feat's own picture in its own colours, dimmed: the same file as the earned one (`assets/images/feats/<id>.png` on Light, on its seat; `edge/<id>.png` on Dark, with the same bone edge) drawn with `opacity: 0.6` (`LOCKED_OPACITY`, `src/screens/feats/picture.tsx`). A tier's colour stays readable (gold is still bronze, mithril still pale) and an earned badge, at full strength beside it, is clearly the brighter one. The strength was picked by eye from shots on both themes: at 0.55 the Light seat washed the colour out, and nearer 0.7 the two states stopped reading as different at a glance. No grey file is baked: the dim is the image's opacity, which costs nothing in a FlashList, where nothing is filtered. The picture alone is not the signal: the words Not earned are on every row and sheet, and the tier is the section's word and the rim's shape (each tier's rim is its own: notched ring, struck edge, beaded rim, rope, blunt teeth, spikes, eight points).

Sizes (the box, the badge inside it; on Dark the box has no fill): the shelf 72 (64), a row 56 (50), Latest 88 (78), a Resolution row 64 (56), a feat's sheet 144 (128, the most a 384 px file shows sharp on a 3x screen), a printed list's seal 76 on its sheet and 52 on a row (no inset on the sheet). All scale with the UI scale. The picture is an `expo-image` that decodes at its drawn size, `contentFit` contain, with `recyclingKey` the feat id, and no `Image` is hidden from the reader where words name it (Screen reader, below).

## Feats screen

`feats/index.tsx`, scene `calm`, a pushed route opened by a **Feats capsule** beside History in the header of Campaigns and of Scenarios (`PillButton`, `feats-open`, 14 pt padding a side, the word Feats, spoken "Feats: the feats you have earned and the achievements"; no dot, count, badge or ring, since a ring is the selected state). With the Feats setting Off the capsule is not drawn and the title keeps its width. The route has the `NavBar` (Back, title Feats), then a stretched `Segmented` of Feats and Achievements (`feats-part-feats`, `feats-part-lists`), then the search field (see Search), then the filters. The screen's two parts are Feats, the app's own, and Achievements, the ones the campaign booklets print.

**The list** is a `FlashList` of flat typed items (header, Latest, a section head, a shelf line, a row, Show more, Clear filters, the empty line), as History is. Nothing in a row casts, is blurred or is filtered. A filter or Show more rebuilds the items and changes no order.

**Filters.** Two rows under the control, one choice in each, both radio groups with a label:

- **Show** is a stretched `Segmented`: All, Earned, Not earned (`feats-show-all`, `feats-show-earned`, `feats-show-ahead`; the last id is kept from before the word changed).
- **Kind** is a row of chips that scrolls sideways: Every kind, then Stone, Silver, Gold, Nightmare, Slayer, Kindred, Mithril (`feats-kind-*`). A chip is a 36 pt capsule in a 44 pt target on `chipSurface(on)`: tinted when chosen, tonal when not. The chosen chip is scrolled into view when the screen opens with a filter set. The row stays inside the page's width and fades nothing, so no ancestor scrolls with it on the web.

A filter only hides sections and rows. A section that stays shows all its rows (no Show more), no count appears on a chip, and nothing sorts. Under a filtered list a **Clear filters** accent text button stands centred (`feats-clear`); an empty result is one muted body line, "No feats match these filters." with the button under it.

**Latest** is first when no filter is set: a `rowSurface` item with the seat at 88, the eyebrow Latest in moon over the name (heading type), the condition (body, muted) and a label line with the date and the scenario ("Journey Along the Anduin · 2 December 2026"); one press opens the feat's sheet and the row has a chevron. With no feat earned it is one muted body line: "Feats are recorded at the end of a game."

**A section** for each tier, in the order of the catalogue, headed by `Section`: the tier word in Marcellus SC 15 in moon, then the screen name in label type, muted, and at the end "9 earned" (label type, faint). The tier words are Stone, Silver, Gold, Nightmare, Slayer, Kindred and Mithril; the screen names are First steps, Ways to play, Long roads, For Nightmare games, Foes destroyed, Decks of one people and The last one. There is no total and no percentage. A tier with nothing earned says "0 earned". The Show filter hides a section with nothing to show under it.

**The shelf** is the earned feats in the order earned, as a wrapping grid of cells with the picture (seat 72) and the name under it, centred in Marcellus SC 12 / 16, up to three lines at the phone's default text size and the whole name above it (`capLines`). The columns are the room over `84 × UI scale × the phone's text size`, at least two, so a 342 pt column holds four at Medium, three at Extra large, and a name never breaks inside a word. A cell is one pressable and opens the sheet. A cell has no wash, ring or word beside the name: it is earned because it is on the shelf and the section says so.

**A row** is a feat not earned, in the order of the common path, a `rowSurface` item at least 80 pt tall, 12 pt of padding, 12 between the picture (seat 56, dimmed) and the text, a chevron at the end, one pressable. The text column: the name in heading type (17 / 22); the full condition in body type, muted, never cut; then a label line in faint, "Not earned"; a counted feat adds a `ProgressBar` (3 pt) with the line "Not earned · 14 of 100" (the count and its goal, in the feat's own words, "wins", "lands", "scenarios won"). The tier is the section's word. Rows are 6 pt apart, and the first row of a section that has a shelf is 10 pt lower than the shelf's last line, so the shelf and the feats not earned read as two groups.

**Show more.** A section shows its first three rows. The rest are behind an accent `TextButton`, "Show 11 more" (`feats-more-<tier>`), centred and 44 pt, which shows them all and goes; it is not saved. A screen reader's focus moves to the first row it added. Heard as "Show 11 more Silver feats".

**Nightmare, closed.** For a player with no Nightmare win the section is one `FoldHeader`-style row, folded: the chevron, "Nightmare" in moon with "For Nightmare games" muted, and the summary "Win a Nightmare game to see them" in faint. A press opens it as an ordinary section until the player leaves the screen; it is the only section that can be folded.

**Large text and a narrow phone.** Nothing is cut or capped at 200% text: a row grows with its text and keeps its picture at the top left; a long condition wraps to as many lines as it needs; the Segmented's words wrap in two lines when they no longer fit (`docs/design-system.md`, Type); the shelf loses a column before a name would break; the section head puts "9 earned" on its own line under the names when the three do not fit one line; Latest stacks its picture over its text under 320 pt wide, at a UI scale of 130% or more, or past 130% phone text. A phone 320 pt wide takes the same layout with three shelf columns.

**Light.** The ground, rows, chips and text are the theme's tokens, so Light is the same layout in ink on its ground, with the pictures on their seats (The picture and its seat).

## A feat's sheet

A `SheetModal` with `PaperSheet` (on Light, parchment: a feat is a record, and a sheet that records is paper, `docs/design-system.md`, Direction; on Dark, a **dark sheet**, user instruction, 2026-12-10: the fill of the app's floating surfaces, `floatingSurface`, lit at the top edge, with the bone-edged picture large at the top and the Dark theme's text colours: the eyebrow in moon, the name in bone, the condition and the labels muted, the values bone, the rules and the progress track `hairline`, the bar bone, the Done capsule silver and See this game in History an accent text button), opened by a press on a cell, a row, Latest, or a Feats earned row at the end of a game, and closed with Done (`feat-done`, the sheet's one primary, the ink capsule on paper, the silver capsule on the dark sheet), the scrim, Back or the escape gesture; it returns to where it was opened. Content, centred, top to bottom: the picture (box 144: the seat on Light, `paperPressed` or dark per tier; the bone edge on Dark), the eyebrow in `inkLabel` with the tier word and the state ("Silver · Earned", "Gold · Not earned"), the name (title type, ink), the condition (body, `inkMuted`).

- **Earned**: then rows of a label at the left in `inkMuted` and its value at the right in ink (label type), separated by the space between them and a rule in `inkLine` at 25%: Earned (the date), Scenario, Decks, Game (decks, difficulty, rounds: "Two-handed · Normal · 9 rounds"); last the ink text button **See this game in History**, which opens History on that game.
- **Not earned**: the picture dimmed, then for a counted feat a `ProgressBar` on paper with its line ("14 scenarios won", and its goal at the right), then the four rows What counts, From your games (which of the player's games already count, or "None yet"), Time limit ("None. It never expires.") and Does it unlock anything ("No. It is a record only."). A value that needs two lines wraps and the label stays at the top.

The sheet scrolls when it is taller than the window; at 200% text the rows stack, label over value. The reader's focus lands on the name.

## The end of a game

On the Resolution (`resolution/[saveId].tsx`) and the standalone outcome (`standalone/outcome/[gameId].tsx`) a **Feats earned** group sits under the score tiles and their "Lower score is better." line and above the game's report. It is a `Section` heading ("Feats earned", `feats-earned`) over one row for each feat earned by the game, built like a Feats row without the Not earned line: the seat at 64 (the colour picture), the name in heading type, the condition in body type, muted, and a chevron; a press opens the feat's sheet. It sits on the ground with no panel, 6 pt between rows.

- **A game that earned none shows nothing**: no heading, no line, no reserved space.
- **When it appears.** The group is added when the facts are ready, with no animation: the rows snap in. It never moves a control the player can tap. The `ActionBar` is outside the scroll, so Confirm, Done, Play again and Undo stay put. On a Resolution that has a choice to make (a burden or a boon), the choice tiles are controls under the score, so the group is added **after the last choice and above the report**, never between the score and the tiles; on every other outcome it is under the score. No height is reserved while it waits, since a reserved gap would be a hole on a screen that earned nothing. The scroll view keeps what the player is reading in place when the group is added above it (`maintainVisibleContentPosition`).
- **One haptic, no sound, no full-screen motion**: `tickSent` (`src/ui/haptics.ts`) plays once when the group is added, and not again on a re-render, an Undo or a return to the screen. Under the Quiet and Off settings the group, the haptic and the toast are all absent.
- **Progress.** With Progress at the end of a game on, one label-type muted line under the group names a counted feat the game moved: "A Hundred Victories: 14 wins". It is a line, with no bar. It shows with the group, or alone when the game earned none and moved a counted feat.

On the web and the desktop the group and the line are the same. In Expanded the group is in the title's pane, under the tiles.

## The toast

Only the first award tells by toast: one `showToast` line, "Feats you have already earned are on the Feats screen." (`FIRST_AWARD_LINE`, `src/screens/data/feat-news.ts`), in bone, with no Undo, no icon, no picture and no count. It follows the toast's own rules (`src/screens/kit/toast.ts`: one at a time, a polite live region). Its haptic is `tickSent`. Quiet and Off show none. No other feat tells by toast.

## The settings for feats

In Settings, Gameplay (`playing`), after the last row, as ordinary `SettingRow`s (`docs/design-system.md`, Settings: a semibold name over a muted detail, a stretched `Segmented` under it):

- **Feats**, On, Quiet, Off (`app-settings-feats`). Detail: "On: the end of a game shows the feats it earned. Quiet: nothing is shown, and the Feats screen stays. Off: the Feats capsule is hidden too."
- **Progress at the end of a game**, On, Off (`app-settings-feats-progress`), starting Off. Detail: "One line for a counted feat that the game moved." While Feats is Quiet or Off the row is dimmed, as a switch with no effect is, still saves, and its detail reads "Shown only when Feats is On."
- A muted note under them (`app-settings-feats-note`): "Feats are recorded in every mode, so nothing is lost when you turn them on again. They never send a notification, never expire, never read the clock and never unlock or change anything in play."

Both rows answer a search for feats, achievement and badge. There are no panels round the rows (the canvas draws them).

## Search

A search field (`feats-search`, `SearchField` of `src/screens/kit/chrome-buttons.tsx`, the one Settings uses: a capsule on the tonal fill, a magnifier, a clear mark that appears with text) stands under the Feats / Achievements control and above the filters, on both parts. Its placeholder, label and hint say what the part searches: "Search feats" or "Search achievements".

- **Matching** is `matchesQuery` (`src/screens/feats/search.ts`, pure and tested): every word of the query must appear in the text, case, accents and punctuation ignored (`searchWords`, `searchFold`), a word matching inside a longer one. A feat is read by its name and description; an achievement by its printed name and its printed text (an icon as its word). A query with no word matches everything.
- **Feats part.** Only matching feats show, in their sections, in the catalogue's order. The tier chips and the All / Earned / Not earned filter still apply to what the query finds. A section with no match is hidden, and a section's head still counts what the tier holds earned. While a query is in the field the list is narrowed as a filter narrows it: no Latest, the Nightmare section open, a section's Show more gone because all its matches show. No Clear filters button stands for a query alone; the field's clear mark ends it.
- **Achievements part.** Each booklet with a matching line stands open as its parchment sheet, cut to the matching lines, the Campaign-only part kept apart under its heading; a sheet with no match is hidden. The sheet's head is not a control while a query holds it open.
- **Nothing matches.** One muted body line: "No feat matches “…”." or "No achievement matches “…”." (`feats-empty`, `feats-lists-empty`).
- **The query** lives in the screen's state and ends when the screen is left.
- **Screen reader.** The field is labelled "Search feats" or "Search achievements". After the player stops typing for 700 ms, the number of matches is announced politely (`announce`): "3 feats match", "1 feat matches", "No feat matches"; achievements likewise. Typing announces nothing.

## Achievements

The second part of the Feats route (`feats-part-lists`, "Achievements"; the booklets call each one a printed list). The list is a `FlashList` of one **list row** for each booklet's list: the seal (seat dark on Light, the bone edge on Dark, 52), the list's name in heading type, a muted label "As printed in the campaign booklet · 3 done" (no total) and a chevron; the list that is open is not a row but the parchment sheet itself.

**The sheet** is one `parchmentSurface` panel (`rounded-container`, 14 pt of padding), on the ground in the list, the same on both themes, in ink; its seal keeps the dark seat on both themes. Its head: the seal at 76 beside the eyebrow "Achievement list" in `inkLabel`, the name in title type, and the line "As printed in the campaign booklet · 3 done" in `inkMuted`. Then the achievements in the printed order, a row for each: a 24 pt check at the leading edge (a square with the item radius 6, an ink check when done, an empty box when not; it is the row's state, spoken as a checkbox), the printed name in Marcellus SC 15 ink followed by its printed text in body type, ink, as one paragraph exactly as quoted; a done row adds "Done" in label type bold, `inkLabel`, under it. Rows are separated by a rule in `inkLine` at 25%. A line the app cannot decide has a **dashed** box and "You tick this one by hand" in `inkLabel` under it, and the whole row is the control (44 pt target at least); every other check is not pressable. Campaign-only achievements are their own part under a label-type bold `inkLabel` heading "Campaign-only Achievements". A line for a late card shows once its scenario is reached (`docs/brief.md`, Feats). The sheet grows with its text and scrolls with the list; at 200% text the check stays at the top left of its row.

## Screen reader

Words, not pictures, name a feat: the picture inside a cell or a row is hidden.

- A shelf cell: "The Three Hunters, silver feat, earned" (button, hint "Opens the feat"). A row: "Captain of the West, gold feat, not earned. Win every scenario of the set. 14 of 124 scenarios won" (the progress as a sentence). Latest: "Latest feat: The Three Hunters, silver, earned 2 December 2026 in Journey Along the Anduin". A Feats earned row says the same as a cell.
- A section head is a header: "Silver, ways to play, 3 earned". Show more is a button, the closed Nightmare row a button with `expanded` state. The filters are radiogroups labelled Show and Kind; Clear filters a button. The picture's dimming and the seat are not spoken.
- The sheet is a modal whose title takes focus and is read as "The Three Hunters. Silver feat, earned" (the name, the tier and the state); the eyebrow above it is the same words as text. A printed line's name is followed by a colon, except a name that ends in "?" or "!". The progress bar is spoken as its words.
- The Feats earned group heading is a header; the group is announced once, by the polite live region, as "Feats earned: The Three Hunters, Together We Strike" when it is added; the haptic is not an announcement. The toast is only the live region (`docs/design-system.md`, Screen reader: nothing said twice).
- A printed row is a checkbox with its name and text, its state (checked) and, for a hand-ticked line, the hint "You tick this one by hand".

## Credit line

The pictures are made by a machine, and Settings, About says so. The Cards, data and type block (`app-settings-credits`) ends with one more label-type sentence (`app-settings-credits-feats`): "The pictures for feats and achievements were made by a machine with Higgsfield (GPT Image 2.6)."

## Picture file size

The only size check on a web export is the per-file limit of 25 MiB (`ASSET_FILE_LIMIT`, `scripts/webapp/site.ts`, tested by `scripts/webapp/site.test.ts`). The 73 files total 3.4 MB, the largest is 55 KB (384 × 384, 8-bit palette), and none is flagged, so no smaller file is made and a list row uses the same file as the shelf. A feat not earned uses the same file as an earned one, dimmed, so no grey set is stored; each bone-edged folder (`edge/`) adds 73 more of about 4 MB in all, a little larger since the canvas is wider.

## Where the design departs from the canvas

The user's canvas of eight screens is a layout proposal; these are the places it gives way to the design system or the rules in `docs/brief.md` (Feats).

- **A selected capsule.** The Feats capsule on Campaigns has a silver ring; it has none, since a ring means selected. The canvas's filter chips are a solid accent fill when chosen; the system's chosen chip is the tint (`chipSurface(on)`), and Show is a `Segmented`.
- **A bare picture.** The canvas draws each picture on the page with a 1 pt outline round the box. On Light pictures sit on a seat with no outline (no hairline borders); on Dark they have the baked bone edge, which follows the picture's own outline and is no box.
- **Borders.** The dashed rules between the sheet's rows and the settings' panels are gone: rows are told apart by space, and settings rows have no panel. The feat sheet is parchment on Light, like every sheet that records; on Dark it is a dark sheet, as the canvas draws it.
- **A bar on the Resolution.** The canvas shows a progress bar in a rule-bordered block under the group; Feats says one line, so it is one line.
- **Where the group sits.** The canvas puts it under the score even on a Resolution with a choice; there it goes after the last choice (The end of a game).
- **Settings' title.** The canvas says Playing; the category is Gameplay (`playing`).
- **Rows shown.** The canvas shows a different number of rows in each section; every section shows three.
- **Closing a sheet.** The design does not say how the open parchment sheet closes: its head (the seal, the name and a down chevron) is the control, and the list shows again as a row.
- **Progress setting.** The design says On and Off; the control is a two-word `Segmented` over a boolean (`featsProgress`, `app-settings-feats-progress-on`, `-off`).
- **A win's group.** A campaign win writes its run on Confirm and a standalone win when the outcome is left, so the group judges the run the screen will write once its play facts land (`previewFeats`, `feat-store.ts`); the rows are written with the run. The sheet of a game not yet written dates it at the press and has no "See this game in History".
- **See this game in History.** It opens History scrolled to the game (the `game` route param, cleared once used); the game's card has a still outline of 2 pt in moon for 2.5 seconds, and a screen reader hears "Showing <game>." A game that is not in the list says "That game is not in the list. It may be archived or deleted." under the tabs. There is no detail view.
- **The toast.** Only the first award tells by toast, and the hubs draw it (`useFirstAward`); a stray feat gets no toast and no count.

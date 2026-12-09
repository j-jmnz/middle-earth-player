# Handover: achievements and feats

The plan is `docs/plans/achievements-and-feats.md` on branch `feat/achievements`, started from `feat/online-save`. It is a plan with pictures and screen proposals. No app code is written.

## Rules the user set for this task

- No pull request for the plan (user instruction, 2026-12-08).
- No code and no implementation until the user asks (user instruction, 2026-12-09).
- The system is engaging and satisfying, with nothing predatory, obscure or based on time (user instruction, 2026-12-09). The plan's Decisions and The test of a feat hold this.
- A Hundred Victories and the Slayer family count repetition because the user asked for them. No other feat does.

## What exists

- **The plan**: decisions, two research tables, the first set of feats in four tiers (Stone, Silver, Gold, Mithril) and three families (Nightmare, Slayer, Kindred), and sections 1 to 8 for an orchestrator.
- **The pictures**: one for each feat and three seals, in `assets/images/feats/`, named by feat id. The plan's section 5 gives the recipe.
- **Two artifacts**, private to the user, changed with the claude-artifacts tools:
  - The screens canvas, slug `2ff69b1d-67b1-4540-aae6-87a566d4f4e6`: eight phone screens as `project/<name>.dc.html` with the layout in `project/canvas.json`.
  - The badge page, slug `86df326c-5101-46dc-8530-e34ef2bffd3b`: `index.html` and `img/<id>.png`, built from the plan's feat tables.

## How to change a picture

Higgsfield, `generate_image_batch`, model `gpt_image_2_6`, `quality: max`, `resolution: 4k`, `background: transparent`, `aspect_ratio: 1:1`, with one `medias` entry of role `image_references` whose value is the master job of the tier. The prompt is "Same excavated artefact as the reference image … Replace the emblem with one large simple emblem in worn relief: <one object>. Transparent background. No glow, shine, text, people or faces." A picture takes about seven minutes and 12 credits. Then trim it to its alpha box, pad it square by 4 per cent, reduce it to 384 px and quantize it to 256 colours.

| Tier or family | Master job |
| --- | --- |
| Stone | `17e0defd-b850-459b-827b-c1197c42d8f1` |
| Silver | `8f4aefc8-3ed5-4c26-8fc5-297ae49e5a94` |
| Gold | `aae93166-446c-4adc-bf45-d9b369f3d940` |
| Nightmare | `280af342-c353-4651-830d-eb9c05212e13` |
| Slayer | `d8447fff-a12d-4010-9415-20a5a5a66891` |
| Kindred | `7ed69e79-b3a5-4514-a8f3-f2318de5f67a` |
| Mithril | `db04de56-71a3-4679-bc34-d75b48a471a3` |
| Seals | `dcd8a7c8-7f8f-4f73-8a7e-babd59a24fee` |

## How to change an artifact

- Read the live `project/canvas.json` with `read_file` before each canvas publish, and publish with `publish_files` in patch mode on the version it returns. The user edits the canvas too.
- A canvas screen loads a picture as `/_blob/<id>`; `upload_asset` gives the id.
- After a change to a feat's name, tier, condition or picture, change the plan, the badge page and the canvas's Feats screens together.
- The scripts that wrote both artifacts were in the first session's scratchpad and are not in the repository. A new session reads the live files and edits them.

## Open

- **Deck family.** The user asked for feats for "winning games with a deck family". Kindred reads this as a deck whose heroes are all of one people. The user has not said that this is the meaning.
- **Canvas edits.** Two canvas versions were not this agent's (about 11:13 and 12:50 on 2026-12-09), and a publish went over each. The user has not said whether an edit of theirs was lost.
- **Counts and easy feats.** The Slayer counts and the numbers in the other conditions are first values. Lone Wanderer may be too easy. The plan's section 3 sets them from real games.
- **What an old game keeps.** Not checked in code: whether a run or a campaign log holds destroyed characters and fallen heroes (None Shall Fall, Last One Standing, No One Left Behind, Faithful Company), and whether a game open at the update can be replayed for its play facts.
- **Wording.** `avoid-ai-writing` ran on the plan once in `docs` context. The Slayer, Kindred, filter and first-award text came after it.
- **Rendering.** The published artifacts were checked in a local preview and on contact sheets, never in the artifact viewer.
- **When the plan is built**: `docs/phases/STATUS.md` (Standing decisions) says an account is for the online save only, and the plan's section 7 changes it. This file is deleted with the plan's last commit.

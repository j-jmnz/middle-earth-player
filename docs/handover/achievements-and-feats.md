# Handover: achievements and feats

The plan is `docs/plans/achievements-and-feats.md` on branch `feat/achievements`, started from `feat/online-save`. It is a plan with pictures and screen proposals. No app code is written.

## Rules the user set for this task

- No pull request for the plan (user instruction, 2026-12-08).
- No code and no implementation until the user asks (user instruction, 2026-12-09).
- The system is engaging and satisfying, with nothing predatory, obscure or based on time (user instruction, 2026-12-09). The plan's Decisions and The test of a feat hold this.
- A Hundred Victories and the Slayer family count repetition because the user asked for them. No other feat does.
- Kindred is what the user meant by feats for a deck family: a win with heroes of one people only (user instruction, 2026-12-09).

## What exists

- **The plan**: decisions, two research tables, the first set of feats in four tiers (Stone, Silver, Gold, Mithril) and three families (Nightmare, Slayer, Kindred), and sections 1 to 8 for an orchestrator.
- **The pictures**: one for each feat and three seals, in `assets/images/feats/`, named by feat id. The plan's section 5 gives the recipe.
- **Two artifacts**, private to the user, changed with the claude-artifacts tools:
  - The screens canvas, slug `2ff69b1d-67b1-4540-aae6-87a566d4f4e6`: eight phone screens as `project/<name>.dc.html` with the layout in `project/canvas.json`.
  - The badge page, slug `86df326c-5101-46dc-8530-e34ef2bffd3b`: `index.html` and `img/<id>.png`, built from the plan's feat tables.

## How to change a picture

Higgsfield, `generate_image_batch`, model `gpt_image_2_6`, `quality: max`, `resolution: 4k`, `background: transparent`, `aspect_ratio: 1:1`, with one `medias` entry of role `image_references`. For a new emblem the reference is the master job of the tier, and the prompt is "The same <material> as the reference image … Replace the emblem with one large simple emblem in worn relief: <one object>. Change the outline so it is broken differently from the reference: <two edge faults>. Not polished, not new, no mirror reflections, no sparkles, no glow. Transparent background. No text, people or faces." To change only the finish or the edge, the reference is the feat's own job, and the prompt starts "… with exactly the same emblem". The plan's section 5 gives each tier's material. A picture takes about seven minutes and 12 credits. Then trim it to its alpha box, pad it square by 4 per cent, reduce it to 384 px and quantize it to 256 colours.

| Tier or family | Master job |
| --- | --- |
| Stone | `e1732738-2102-456f-9356-7d3d26cfa8b5` |
| Silver | `7bd068d0-fa6d-42ba-b5ba-bc3c86aaf476` |
| Gold | `891f9caf-7333-4122-a236-b8c7c1a5bf77` |
| Nightmare | `bcc43579-4c95-45d7-ba85-32217a24e78b` |
| Slayer | `b9b2d332-2fdb-447a-aa71-77526341db80` |
| Kindred | `b0c65da2-fff8-4308-b1fc-db82a90dd59a` |
| Mithril | `d9f02d5b-051b-4a5c-aa9a-373464f7d4cc` |
| Seals | `dcd8a7c8-7f8f-4f73-8a7e-babd59a24fee` |

## How to change an artifact

- Read the live `project/canvas.json` with `read_file` before each canvas publish, and publish with `publish_files` in patch mode on the version it returns. The user edits the canvas too.
- A canvas screen loads a picture as `/_blob/<id>`; `upload_asset` gives the id.
- After a change to a feat's name, tier, condition or picture, change the plan, the badge page and the canvas's Feats screens together.
- The scripts that wrote both artifacts were in the first session's scratchpad and are not in the repository. A new session reads the live files and edits them.

## Open

- **Canvas edits.** Two canvas versions were not this agent's (about 11:13 and 12:50 on 2026-12-09), and a publish went over each. The user has not said whether an edit of theirs was lost.
- **Counts and easy feats.** The Slayer counts target about 20 games each (user instruction, 2026-12-09); they and the numbers in the other conditions are first values. Lone Wanderer may be too easy. The plan's section 3 sets them from real games.
- **Rendering.** The published artifacts were checked in a local preview and on contact sheets, never in the artifact viewer.
- **When the plan is built**: `docs/phases/STATUS.md` (Standing decisions) says an account is for the online save only, and the plan's section 7 changes it. This file is deleted with the plan's last commit.

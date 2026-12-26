# Handover: achievements and feats

The rules are in `docs/brief.md` (Feats). The ids, conditions and numbers are `src/campaign/feats/catalogue.ts`. The open work is `docs/plans/achievements-and-feats.md` (a list for each campaign and cycle). This file is deleted with that plan.

## Pictures and artifacts

- **The pictures**: one for each feat and three seals, in `assets/images/feats/`, named by feat id (`seal-ered-mithrin`, `seal-dream-chaser`, `seal-campaign` for the printed lists).
- **Two artifacts**, private to the user, changed with the claude-artifacts tools:
  - The screens canvas, slug `2ff69b1d-67b1-4540-aae6-87a566d4f4e6`: eight phone screens as `project/<name>.dc.html` with the layout in `project/canvas.json`.
  - The badge page, slug `86df326c-5101-46dc-8530-e34ef2bffd3b`: `index.html` and `img/<id>.png`.
- Read the live `project/canvas.json` with `read_file` before each canvas publish, and publish with `publish_files` in patch mode on the version it returns. The user edits the canvas too. A canvas screen loads a picture as `/_blob/<id>`; `upload_asset` gives the id. After a change to a feat's name, tier, condition or picture, change the badge page and the canvas's Feats screens with it.

## How to change a picture

Higgsfield, `generate_image_batch`, model `gpt_image_2_6`, `quality: max`, `resolution: 4k`, `background: transparent`, `aspect_ratio: 1:1`, with one `medias` entry of role `image_references`. For a new emblem the reference is the master job of the tier, and the prompt is "The same <material> as the reference image ... Replace the emblem with one large simple emblem in worn relief: <one object>. Change the outline so it is broken differently from the reference: <two edge faults>. Not polished, not new, no mirror reflections, no sparkles, no glow. Transparent background. No text, people or faces." To change only the finish or the edge, the reference is the feat's own job, and the prompt starts "... with exactly the same emblem". A picture takes about seven minutes and 12 credits. Then trim it to its alpha box, pad it square by 4 per cent, reduce it to 384 px and quantize it to 256 colours.

Materials: Stone is weathered dark slate with a pale inlay; Silver a tarnished hand-struck medallion; Gold the same in old gold with a beaded rim; Kindred yellowed carved bone with a rope rim; Slayer cast bronze with verdigris and a rim of blunt teeth; Nightmare rusted black iron with a broken spiked rim and dull red enamel; Progression cracked terracotta clay with a rim of three steps; Multiplayer copper and pewter riveted along a seam with a double rim; Mithril a pale silver-white eight-pointed star; a seal is a cracked wax seal on parchment.

| Tier or family | Master job |
| --- | --- |
| Stone | `e1732738-2102-456f-9356-7d3d26cfa8b5` |
| Silver | `7bd068d0-fa6d-42ba-b5ba-bc3c86aaf476` |
| Gold | `891f9caf-7333-4122-a236-b8c7c1a5bf77` |
| Nightmare | `bcc43579-4c95-45d7-ba85-32217a24e78b` |
| Slayer | `b9b2d332-2fdb-447a-aa71-77526341db80` |
| Kindred | `b0c65da2-fff8-4308-b1fc-db82a90dd59a` |
| Progression | `548a351c-8e0d-4187-b247-1c1a62369ae4` |
| Multiplayer | `867d0708-ce4c-48b4-9bbe-252df38e02e2` |
| Mithril | `d9f02d5b-051b-4a5c-aa9a-373464f7d4cc` |
| Seals | `dcd8a7c8-7f8f-4f73-8a7e-babd59a24fee` |

## Open

- **The two artifacts** do not show the Progression and Multiplayer families yet.
- **Canvas edits.** Two canvas versions were not the first agent's (about 11:13 and 12:50 on 2026-12-09), and a publish went over each. The user has not said whether an edit of theirs was lost.
- **The pictures are machine-made.** Say if a person should redraw them, or if any emblem should change.

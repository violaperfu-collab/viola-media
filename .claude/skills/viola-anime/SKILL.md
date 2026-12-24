---
name: viola-anime
description: The Viola Perfumes (فيولا) anime look, drawn entirely in code - painted sunset clouds, an old stone wall, the real logo flower and the blue bottle. Makes vertical 9:16 films, stills and covers with no characters and no AI-generation credits. Use this whenever the user asks for a Viola ad, reel, story, post image, cover or product scene in "ستايل الأنمي", "نفس الاستايل", "زي فيديو الزهرة", or asks for any new Viola visual without naming another style, and also when editing the existing film «الزهرة اللي استنّت».
---

# Viola anime style

Everything is rendered by scripts, so a new piece costs no credits and always matches the earlier ones. Look at `assets/look_flower.jpg` and `assets/look_bottle.jpg` first: they are the approved look.

The user writes Egyptian Arabic; reply the same way, briefly, and show pictures rather than describe them.

## What the look is

- **Painting:** soft gradient shading, thin lines, detailed clouds lit from low right with cream-gold rims, worn stone. The user rejected heavy black hatching and harsh red.
- **Palette:** mauve `#4b3a5c` and rose sky falling to peach and yellow at the horizon; brown stone; Viola royal blue as the only cold colour, so the product stands out.
- **Grade:** strong saturation and contrast (`SAT 1.42, CON .62`), sparing blues that are already vivid so glass keeps its detail. The user asked for this explicitly, so keep it in new scenes.
- **No characters.** Light, weather, petals and growth carry the story.
- **Light has a source.** Glows come from the object itself, and small enough to leave its shape visible.
- **Type:** Aref Ruqaa for emotional lines, Cairo for information, white with a soft plum shadow. Few words, colloquial Egyptian.

## Brand rules, learned from the user's corrections

- **Flower:** use the logo artwork itself (`ref/logo_new.png`, cut by `logo_layers.py` and `pieces.py`). A redrawn lookalike was rejected. Loose petals are also cut from it.
- **Bottle:** the blue one with the crystal cap (`ref/bottle_new.png`). The older bottle in `carousel1/` and `action_ad/` is retired. `bottle.py` replaces the 8-petal emblem in the photo with the official logo; mention that if the printed bottles may differ.
- **No phone number and no music** unless asked: both were removed from the first film. Default sound is the scene only (rain, wind, thunder).
- Do not invent prices, offers or claims. Take them from the user.

## Start a project

```bash
bash <skill>/scripts/setup.sh <project dir>    # copies tools and art, makes .venv, cuts the logo and bottle layers
cd <project dir>
```

Needs python3, node with Playwright (titles only) and ffmpeg.

## Stills

```bash
node titles.js layers                                   # only when using --title
.venv/bin/python still.py out.png --subject bottle --title t3
.venv/bin/python still.py out.png --subject flower --clouds .5 --time night
```

`--subject` also takes any transparent PNG; `--clouds 0..1` slides to a different sky; `--time` is dusk, night or winter; `--wall 0` leaves sky only. `--x`, `--base`, `--scale` place the subject. The wall's middle top edge is at y≈1494, so things standing on it have their base near 1524.

## Films

`bash build.sh` renders `film.mp4`, `film_silent.mp4` (for adding a trending sound) and `cover.jpg`; `bash build.sh music` adds the score. As shipped it reproduces «الزهرة اللي استنّت»: light falls, bud sprouts, rain, snow, warmth, night, bloom, petals whirl, bottle appears.

For a new story, edit `film.py`. `render(t)` returns the frame at second `t`, with no state between frames, so any moment can be checked alone and segments render in parallel. Keep it that way.

| To change | Edit |
|---|---|
| Length, main beats | `DUR`, `BLOOM`, `WIND`, `REV` |
| Camera | first `keys(...)` in `render`: time, (centre x, centre y, zoom) |
| Weather and time of day | `tint`, `grey`, `rain`, `sno`, `lay` |
| Clouds moving | `go` (1 to 0 slides the sky; faster means time-lapse) |
| Plant growth, petals opening | `plant()` |
| Words | text in `titles.js`, timing in the titles loop at the end of `render` |
| Sound | `score.py`; its hit times are written in seconds, so move them along with the beats |

Work in this order, because a full render takes minutes and a frame takes seconds:

1. Agree the story in a few lines: one idea, 15-25 s, picture changing by second 2, bottle held at least 3 s at the end.
2. Render key frames: `.venv/bin/python film.py layers frame 0.6,5.8,10.9 a.jpg,b.jpg,c.jpg`. Tile them and look.
3. Fix, then `build.sh`. If only one stretch changed, re-render that with `film.py layers seg <from frame> <to frame> <out.mp4>`.
4. Look at a contact sheet of the finished file and closely at fast moments (bloom, whirl, reveal). Check the logo stays clear of petals and titles clear of the bottle cap.
5. Deliver the film, the silent version and the cover. You can measure sound but not hear it: ask the user to listen before publishing.

## New skies

The painted layers in `layers/` are ready to use. To repaint, run `sky.py layers base|far|mid|near` (the four can run at once, about 2 minutes). Clouds are `bank(x, base y, width, height, seed, ...)` calls: change position and seed for new shapes. Bumpy silhouettes with small lit rims read as cloud; large smooth lumps read as rock.

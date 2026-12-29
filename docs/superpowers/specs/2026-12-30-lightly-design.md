# Lightly: design

Status: look, features and on-device storage approved 2026-12-30. Lightroom preset exchange added the same day at the owner's request; its details below are proposals.

Prototype (look and behaviour): https://claude.ai/artifact/5YiJqMf7hnrcB6xP9C3e3W. This page covers what it can't show.

## What it is

A minimal photo editor that runs in the browser, on a phone first and equally well on a computer. It replaces Lightroom for one person who uses a small part of it: light, colour, and presets that make an ordinary photo look brilliant.

**Why:** Lightroom takes up a lot of phone storage. Lightly must not.

## Goals

- Open a photo, tap a look, save it, in under 15 seconds.
- All the light and colour controls used in everyday editing.
- Many strong presets, dark and moody ones included.
- Presets move both ways between Lightly and Lightroom.
- Feels calm and precise, at the level of a built-in Apple app.

## Not included

Catalogues and folders, masks and brushes, healing, RAW files, AI generation, accounts, social features. Masks are the most likely later addition.

**It has failed if** it feels like a panel full of sliders, if dragging a slider lags, or if it quietly fills the phone.

## Design principles

1. **The photo is the only colour on screen.** The interface is neutral grey and white. Colour appears only on controls that set colour.
2. **Three places: Presets, Adjust, Crop.** Everything lives in one of them.
3. **A preset is only slider positions.** Any look can be opened in Adjust and tuned. Strength fades it from 0 to 100.
4. **Thumbnails show your photo**, never a stock picture.
5. **Nothing is destructive.** Undo everything; press and hold the photo to see the original.

Type is the system font on Apple devices (San Francisco) and Inter elsewhere. On phones, adjustments use value rings and a dial that keep the photo large. On computers they become a side panel with sliders and a histogram.

## Features in version 1

| Area | Contents |
|---|---|
| Presets | 80 looks in 8 collections: Brilliant, Aesthetic, Dark, Film, Cinema, Golden, Travel, Mono. Strength, favourites, your own saved presets |
| Light | Auto, exposure, brightness, contrast, highlights, shadows, whites, blacks |
| Curve | Overall, red, green, blue |
| Color | Warmth, tint, vibrance, saturation |
| Mixer | Hue, saturation and luminance for 8 colours |
| Grading | Colour wheels for shadows, midtones, highlights |
| Effects | Texture, clarity, dehaze, fade, grain, vignette |
| Detail | Sharpen, noise reduction |
| Crop | Ratios, free crop, straighten, rotate, flip |
| Lightroom | Import `.xmp`, `.lrtemplate` and `.dng` presets, or a `.zip` of them. Export any look as `.xmp` |
| Workflow | Undo and redo, compare, copy and paste edits, pinch to zoom, save at full, large or social size |

The prototype has 48 of the 80 presets. It leaves out favourites, free crop handles and pinch to zoom.

## Approaches

**A. Everything on the device (chosen).** Editing runs on the phone's or computer's own graphics chip. Photos are never uploaded. It works offline once opened, has no login and costs almost nothing to host. Trade-off: edits don't follow you from one device to another.

**B. Cloud library.** Photos and edits are uploaded and appear on every device, so originals could be removed from the phone. Trade-off: a login, monthly storage costs, upload waits, and private photos on a server.

**C. Edit on a server.** Rejected: every slider movement would wait for the network.

A is built so that B can be added later: an edit is a small piece of text, separate from the photo.

## Lightroom presets

Lightroom stores a preset as a list of slider values in an `.xmp` file. Lightly uses the same sliders, ranges and eight mixer colours, so the values carry over directly.

**What to expect:** the slider values transfer exactly. The picture will be close but not identical, because Adobe's processing is private and Lightly has its own. The engine gets tuned against reference photos saved from Lightroom.

**Import.** Choose files or drop them in. Each preset lands in a collection named after its Lightroom group. If a preset uses something Lightly can't show, it still imports, with one line saying what is missing.

| In the preset | In Lightly |
|---|---|
| Light, colour, mixer, grading, curves, effects, detail, black and white mix | Applied |
| Adobe or camera profiles, masks, lens corrections, point colour | Not shown, but kept, so exporting again loses nothing |
| Fixed white balance in kelvin, made for RAW photos | Kept but not applied; relative warmth and tint are applied |

**Export.** Any look, built-in or your own, saves as an `.xmp` file. Several at once save as a zip for a computer. On a phone they save one by one, because Adobe's mobile help asks for zips to be extracted first.

**What this changes in the design**

- Curves take any number of points, not five fixed ones.
- Exposure is measured in stops, from -5 to +5, as in Lightroom.
- Grading gains brightness per wheel, a fourth wheel for the whole photo, blending and balance. These sit behind a small "More" so the panel stays simple.
- Black and white is a real mode with its own eight-colour mix.
- Brightness and Fade don't exist in Lightroom. On export they are folded into the curve. Built-in presets don't use them, so all 80 export exactly.

## Storage

- The app itself: a target of under 1 MB.
- For recent photos it keeps the edit and a small preview, not a copy of the original. To continue an old edit you pick the photo again, and Lightly recognises it and restores the edit.
- Saving creates one new JPEG where the user chooses.

## How it is built (builder's calls)

- Vite, React and TypeScript, as a static site on Vercel, installable to the home screen.
- A WebGL2 engine: one shader pass for all adjustments, plus one precomputed blur. The prototype proves this approach; its code is throwaway.
- Preview at screen resolution. Saving renders from the original, in tiles when the photo is larger than the device's texture limit.
- Edits are plain data: preset, strength, own changes, crop. Saved in IndexedDB.
- iPhone photos: respect rotation, wide colour (Display P3) and HEIC, with a converter loaded only in browsers that can't read HEIC. Keep the capture date on saved files.
- Accessibility: every control works by keyboard and has a label. Reduced motion is respected.

## Checks before it ships

- With no edits, the output equals the original.
- Each adjustment and each preset has a reference image test.
- All 80 presets come back unchanged after export and import.
- A preset exported from Lightroom opens in Lightly, and a Lightly preset opens in Lightroom on a computer and on a phone.
- The saved file matches the preview.
- Tested on a real iPhone, a real Android phone and a computer, with a 12-megapixel photo and smooth dragging.

## Build order

1. Engine and Lightroom-compatible settings
2. Lightroom import and export
3. Opening and saving photos
4. The editor: Presets, Adjust, Crop
5. All 80 presets
6. Recent photos, offline use, home screen install
7. Tuning against Lightroom, polish on real phones

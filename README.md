# Lightly

A minimal photo editor for the web. Open a photo, pick a look, fine-tune it, save. It works on phones and computers, and offline once it has been opened.

- **Private.** Photos are edited on your device and never uploaded. Lightly keeps only your edits, your presets and small previews.
- **100 presets** in ten collections, each with a strength slider.
- **Light, curve, color, mixer, grading, effects, detail and crop.**
- **Videos cut to music.** Pick a song and a template, add photos, and save an MP4 for Reels or Stories. The beat is found and the video is made on your device.
- **Subjects cut out.** Five templates lift people, cars and objects off their background: out of the frame, in front of your words, onto stickers, in color on a gray world, or outlined in neon. This happens on your device too, after a one-time download of about 7 MB.
- **Lightroom presets, both ways.** Imports `.xmp`, `.lrtemplate`, `.dng` and `.zip`; exports `.xmp`.

## Run it

Needs Node 22 or newer. The browser tests use an installed copy of Chrome.

```
npm install
npm run dev            # start the app
npm test               # unit tests
npm run test:browser   # browser tests, including the real build and offline use
npm run build          # writes dist/
```

## Where things are

| Folder | What it holds |
|---|---|
| `src/model` | Settings, curves, edits, undo, Auto |
| `src/lightroom` | Reading and writing Lightroom presets |
| `src/engine` | The WebGL renderer, crop maths, saving |
| `src/video` | Beat finding, sample songs, templates and making the video |
| `src/presets` | The built-in looks, one file per collection |
| `src/photo` | Opening photos, dates, what is kept on the device |
| `src/ui` | The interface |

The [design](docs/superpowers/specs/2026-12-30-lightly-design.md) explains the decisions, including how Lightroom's settings are matched and what is left out.

Subjects are found by [U²-Net](https://github.com/xuebinqin/U-2-Net) (the small version, stored at 16 bits) and MediaPipe Selfie Segmentation, both Apache 2.0, in `src/video/models`. They run in [ONNX Runtime Web](https://onnxruntime.ai), MIT.

The photos in `tests/fixtures` and `public/sample.jpg` are from Unsplash.

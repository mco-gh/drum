# Drum

A colorful drum machine for guitarists and songwriters. Pick a style, set the tempo,
lay out your song (intro, verses, choruses, bridge, outro) and Drum plays it the way a
drummer would: bigger beats in the chorus, fills at the end of sections, a crash on the
one. Fine-tune any section on the step grid, then export MIDI, WAV or MP3.

A fully static, offline-capable progressive web app: no server code, no build step, no
login, no sample files. Every drum sound is synthesized with Web Audio, and songs live
in the browser's localStorage.

## Features

- 18 styles with ready-made beats: rock, pop, funk, blues shuffle, 12/8 slow blues,
  country (two-step and train beat), folk, reggae, boom bap, bossa nova, jazz swing,
  Motown, disco, punk, metal, half-time, 6/8 ballad and 3/4 waltz.
- Each style has a main groove and a bigger chorus groove. The generator derives
  bridge and sparse variations, and adds fills, crashes, ghost notes and kick
  variations from the Energy and Complexity settings. 🎲 rerolls a section's variation.
- Tempo: type it, use −/+ (Shift for ±5), drag the slider, or tap it.
- Feel: Energy (song-wide, plus per section), Complexity, Swing and Humanize (timing
  and velocity), five kits (Acoustic, Rock, Brushes, 808, Lo-fi), room reverb and a
  mixer.
- Song sections with type, length, beat, energy, fill and crash; drag to reorder.
  Play the whole song or loop one section, with an optional count-in and a big
  ending hit.
- A grid editor for each section's two-bar beat and its fill bar, with hit, accent
  and ghost brushes. Edits stay with the section until you reset them.
- Eight pads to play along with (keys 1–8). They light up as the track plays.
- Export the song or one section as MP3, WAV (both normalized to −1 dBFS) or a
  General MIDI drum track on channel 10.
- Undo/redo, multiple songs, share-by-link (the song is compressed into the URL
  hash), light/dark/system appearance, screen wake lock while playing.

## Files

- `grooves.js`: instruments, styles, the groove and fill generator, the song model,
  and `buildTimeline()`, which turns a song into timed hits. It's pure JS, so you can
  test it in node.
- `kits.js`: drum synthesis. Each kit is rendered once into short sample buffers with
  an OfflineAudioContext.
- `engine.js`: the mixer graph, the look-ahead live scheduler (with a longer look-ahead
  in background tabs) and offline rendering.
- `export.js`: MIDI writer, WAV encoder, and MP3 via `vendor/lame.min.js`
  ([lamejs](https://github.com/zhuker/lamejs) 1.2.1, LGPL; loaded only when you
  export an MP3).
- `index.html`, `styles.css`, `app.js`: the UI.
- `languages/`: all the text, in English, French, Spanish and German. `i18n.js` puts it on the page.
- `build/check-i18n.mjs`: finds missing or mismatched translations. Run it after changing any text.
- `sw.js`: network-first offline cache. Bump `VERSION` when the file list changes.
- `build/icons/render.sh`: renders the PNG icons from `icons/icon.svg` and
  `build/icons/full-bleed.svg` with headless Chrome.

## Where it lives

Published at https://mco.dev/drum/. This repo is mounted in
[mco-gh/mco.dev](https://github.com/mco-gh/mco.dev) (a Hugo site) as a git submodule
at `static/drum`, so **everything in this repo is public** at `https://mco.dev/drum/...`.

## License

Code by Marc Cohen is licensed under the [Apache License 2.0](LICENSE). If you
redistribute it or build on it, keep the [NOTICE](NOTICE) file with your copy, as the
license requires. I'd also appreciate a credit in your README and on any website or app
you make from it, such as: *Based on [Drum](https://github.com/mco-gh/drum) by Marc Cohen.*
Third-party code and data keep their own licenses, as noted above and in `vendor/`.

© 2026 Marc Cohen

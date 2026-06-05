# Lullabies

Drop mp3 files here and flip the matching row in `src/data/sounds.ts` to
`lullaby('<id>', '<titleKey>', '<lang>', [...age], { asset: require('.../lullabies/<File>.mp3'), thumbVideo: require('.../thumbs/<SameBasename>.mp4') })`.

Muted list / fullscreen loop videos live in `assets/sounds/thumbs/` with the **same basename** as the mp3 (e.g. `Lullaby_Twinkle.mp4`). Ship H.264, yuv420p, max ~720px wide; strip audio (`-an`) to keep size small.

Currently shipped (wired in `src/data/sounds.ts`):

Classical

- `Lullaby_ClassWiegenlied.mp3` → `lullaby_music_box` ("Music Box")
- `Lullaby_Twinkle.mp3` → `lullaby_twinkle` (English category in app)
- `Lullaby_PianoRainfall.mp3` → `lullaby_classic_piano`

Türkçe

- `Lullaby_DandiniDandini.mp3` → `lullaby_dandini` (first 2s trimmed via `startOffsetMs`)
- `Lullaby_Fiş.mp3` → `lullaby_fis_fis` ("Fış Fış Kayıkçı")

English

- `Lullaby_Hush.mp3` → `lullaby_hush`

Deutsch

- `Lullaby_GutenAbend.mp3` → `lullaby_guten_abend` (thumb: `thumbs/Lullaby_GutenAbend.mp4`)

Español

- `Lullaby_Arrorro.mp3` → `lullaby_arrorro`
- `Lullaby_Duermete.mp3` → `lullaby_duermete`

To add a new lullaby, add a new `lullaby(...)` row in `src/data/sounds.ts` and the `sounds.item.*` string in both locale files.

Target 60-120s, 128-160kbps CBR MP3.

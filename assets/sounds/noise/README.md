# Noise sounds

Currently shipped (wired in `src/data/sounds.ts`):

| File                    | Primary tag | Secondary tag |
| ----------------------- | ----------- | ------------- |
| `HeartBeat.mp3`         | Natural     | —             |
| `Campfire.mp3`          | Natural     | —             |
| `Bird_Forest.mp3`       | Natural     | —             |
| `Waves.mp3`             | Natural     | —             |
| `Rain_Window.mp3`       | Natural     | Pink Noise    |
| `Deep_Ocean.mp3`        | Natural     | Brown Noise   |
| `Wind.mp3`              | Natural     | Pink Noise    |
| `Waterfall.mp3`         | Natural     | Pink Noise    |
| `Highway.mp3`           | Brown Noise | —             |
| `Brown_Noise.mp3`       | Brown Noise | —             |
| `Urban.mp3`             | Brown Noise | —             |
| `Rain.mp3`              | Pink Noise  | —             |
| `TV_Static.mp3`         | White Noise | —             |
| `Hair_Dryer.mp3`        | White Noise | —             |
| `Vacuum_Cleaner.mp3`    | White Noise | —             |

To add a new sound: drop the mp3 here, then add a `noise(...)` row in
`src/data/sounds.ts` with the matching `require('../../assets/sounds/noise/<File>.mp3')`.
The multi-tag variant is `noise(id, titleKey, primary, age, require(...), secondary)`.

Target 60-120s, loop-safe, 128-160kbps CBR MP3 to keep bundle size manageable.

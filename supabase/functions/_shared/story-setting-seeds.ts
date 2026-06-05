/**
 * Per-call random "setting seed" — adds opening variety on top of
 * `STORY_SETTING_DESCRIPTIONS` so back-to-back generations with the same
 * `story_setting` do not repeat the same imagery (e.g. fireplace).
 *
 * Used only when the user picked a setting that exists in this map.
 * The LLM is instructed to treat the seed as inspiration, not a verbatim quote.
 */

export const SETTING_SEEDS: Record<string, string[]> = {
  home: [
    'kitchen at dusk — kettle steam, soft lamp',
    'bedroom blanket fort — flashlight glow, hidden cave',
    "grandparent's hallway — old photos, slow ticking clock",
    'rainy window seat — drops on glass, quiet street below',
    'bath time — warm water, a single floating toy',
    'morning curtain light — slow waking, distant bird',
    'balcony at night — far city lights, cool air',
    'playroom rug — wooden blocks, soft footsteps',
    'reading nook — pillow pile, the sound of a page turning',
    'attic — dust dancing in a sunbeam, old toy box',
    'hallway after dinner — slippered feet, faint music from another room',
    'pantry shelf — jars of jam, a stool too tall',
  ],
  nature: [
    'lake shore at dawn — still water, one ripple from a fish',
    'apple orchard in autumn — fallen leaves, a wooden ladder',
    'snowy hill — fresh powder, a single fox track',
    'tide pool — small crab, salty wind',
    'meadow under stars — fireflies, dry grass underfoot',
    'bamboo grove — gentle creak, green-tinted light',
    'misty hillside path — soft footsteps, a sheep bell in the distance',
    'small garden after rain — wet petals, a snail crossing a stone',
    'forest clearing at noon — slanting sunlight, a woodpecker tapping',
    'sandy cove — barefoot prints, the smell of warm seaweed',
    'mountain stream — cold splash on stones, mossy banks',
    'wheat field in summer — golden waves, a distant scarecrow',
  ],
  city: [
    'late evening bus — empty seats, window reflections',
    'small bakery — warm bread smell, a brass bell over the door',
    'rooftop at sunset — pigeons, the rumble of distant trains',
    "metro carriage — gentle hum, a paper book in a stranger's lap",
    'farmers market — colored awnings, a juicy peach',
    'park bench at midday — pigeons gathering, a balloon string tied to the arm',
    'quiet bookstore corner — a creaking floorboard, dust on a forgotten cover',
    'tram stop in the rain — neon puddles, a shared umbrella',
    'courtyard between apartment blocks — laundry lines, children chalking the ground',
    'bridge at twilight — lamp halos, slow boats below',
    'tiny cafe window — steam fogging the glass, two cups on a saucer',
    'corner playground — a swing creaking, a kicked-up cloud of sand',
  ],
  fantasy: [
    'library where books whisper their titles',
    'mountain made of stacked dreams',
    'underwater garden of singing coral',
    'marketplace that appears only in moonlight',
    'school for cloud shepherds',
    'city built on the back of a sleeping whale',
    'forest where every tree remembers a song',
    'staircase that grows one step longer each time it is climbed',
    'lantern shop where each flame holds a memory',
    'pocket-world tucked behind a painting in an ordinary hallway',
    'mailbox that delivers letters between dreams',
    'meadow where shadows have their own gentle opinions',
  ],
};

/**
 * Pure-random pick. Returns `null` when the key is unknown or has no seeds,
 * so the prompt stays clean rather than emitting an empty "Setting seed:" line.
 */
export function pickSettingSeed(key: string | null | undefined): string | null {
  if (!key) return null;
  const list = SETTING_SEEDS[key];
  if (!list || list.length === 0) return null;
  const idx = Math.floor(Math.random() * list.length);
  return list[idx] ?? null;
}

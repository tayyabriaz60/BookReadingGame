/* ============================================
   THE LAST LIBRARIAN — Story Engine
   ============================================ */

const CONFIG = {
  typeSpeed: 28,
  typeSpeedFast: 14,
  timerDefault: 10,
};

const ITEMS = {
  key: { icon: '🗝️', name: 'Rusty Archive Key', tooltip: 'Opens sealed doors' },
  bookmark: { icon: '📖', name: 'Ancient Bookmark', tooltip: 'Glows near forbidden texts' },
  potion: { icon: '🧪', name: 'Healing Elixir', tooltip: 'Restores 30 HP (tap to use)' },
};

const CHAPTER_NAMES = {
  1: 'Awakening',
  2: 'Whispering Stacks',
  3: "Guardian's Trial",
  4: 'Forbidden Vault',
  5: 'The Last Page',
  6: 'Epilogue',
};

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];

/* ----- Game State ----- */
const state = {
  hp: 100,
  gold: 0,
  xp: 0,
  chapter: 1,
  inventory: [],
  flags: {},
  currentScene: null,
  typing: false,
  timerId: null,
  timerInterval: null,
};

/* ----- DOM References ----- */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const dom = {
  container: $('#game-container'),
  chapterNum: $('#chapter-num'),
  chapterTitle: $('#chapter-title'),
  hpBar: $('#hp-bar'),
  hpText: $('#hp-text'),
  goldText: $('#gold-text'),
  xpText: $('#xp-text'),
  inventory: $('#inventory'),
  storyText: $('#story-text'),
  cursor: $('#typewriter-cursor'),
  choices: $('#choices'),
  timerContainer: $('#timer-container'),
  timerBar: $('#timer-bar'),
  timerCount: $('#timer-count'),
  goldFlash: $('#gold-flash'),
  startScreen: $('#start-screen'),
  endScreen: $('#end-screen'),
  endBadge: $('#end-badge'),
  endTitle: $('#end-title'),
  endText: $('#end-text'),
  endStats: $('#end-stats'),
  storyArea: $('.story-area'),
};

/* ============================================
   STORY DATA — Branching Scenes
   ============================================ */
const STORY = {
  /* ── CHAPTER I: AWAKENING ── */
  start: {
    chapter: 1,
    text: `Your eyes snap open. Cold neon light bleeds through cracked stained glass, painting the <span class="highlight">Neon Archives</span> in cyan and shadow.

Dust motes swirl like dying stars. The air tastes of old paper and ozone. A gothic clocktower groans somewhere above — <span class="whisper">tick… tick… tick…</span>

Your head throbs. Last memory: a locked door, a whispered warning, then darkness.

On the marble floor beside you — a glint of <span class="gold-text">gold</span>.`,
    choices: [
      { text: 'Grab the gold coins quickly', next: 'grab_gold', tag: 'safe' },
      { text: 'Search the room first — something feels wrong', next: 'search_room', tag: 'safe' },
    ],
  },

  grab_gold: {
    chapter: 1,
    effects: { gold: 15, xp: 5 },
    goldFlash: true,
    text: `You scoop up <span class="gold-text">15 gold coins</span> embossed with a serpent-and-quill sigil. They hum faintly in your palm.

A shadow detaches from the bookshelf. Something watches.

The east corridor glows cyan. The west stairwell descends into pure black.`,
    choices: [
      { text: 'Take the glowing east corridor', next: 'east_corridor' },
      { text: 'Descend the west stairwell', next: 'west_stairs', tag: 'danger' },
    ],
  },

  search_room: {
    chapter: 1,
    effects: { xp: 10 },
    addItem: 'key',
    text: `Smart. Under a overturned lectern you find a <span class="gold-text">rusty archive key</span> — still warm to the touch. 🗝️

Behind you, shelves rearrange themselves with a sound like bones settling.

A hidden panel in the wall slides open, revealing a narrow passage.`,
    choices: [
      { text: 'Enter the hidden passage', next: 'hidden_passage', tag: 'safe' },
      { text: 'Ignore it — take the main corridor', next: 'east_corridor' },
    ],
  },

  east_corridor: {
    chapter: 1,
    text: `The corridor stretches endlessly. Holographic book spines flicker like dying fireflies. Each step echoes.

Halfway through, the floor tile sinks beneath your foot. <span class="danger">A trap!</span>`,
    timed: 8,
    choices: [
      { text: 'Leap forward — commit to momentum!', next: 'leap_trap', tag: 'danger' },
      { text: 'Drop flat and roll sideways', next: 'roll_trap', tag: 'safe' },
    ],
    timeout: 'trap_fail',
  },

  leap_trap: {
    chapter: 1,
    effects: { hp: -15, xp: 5 },
    shake: true,
    text: `You launch forward as razor-wire lashes the air where you stood. Your shoulder grazes the wire — <span class="danger">-15 HP</span> — but you're through.

Ahead, the corridor opens into the <span class="highlight">Whispering Stacks</span>.`,
    choices: [
      { text: 'Enter the stacks', next: 'stacks_entry' },
    ],
  },

  roll_trap: {
    chapter: 1,
    effects: { xp: 15 },
    text: `You hit the floor and roll cleanly. The trap springs harmlessly above you. Perfect.

A maintenance panel opens, revealing a <span class="gold-text">healing elixir</span> left by a previous survivor. 🧪`,
    addItem: 'potion',
    goldFlash: true,
    choices: [
      { text: 'Take the elixir and enter the stacks', next: 'stacks_entry', tag: 'item' },
    ],
  },

  trap_fail: {
    chapter: 1,
    effects: { hp: -25 },
    shake: 'hard',
    text: `Too slow. Iron jaws clamp your leg. <span class="danger">-25 HP!</span> You wrench free, bleeding, and crawl into the stacks.`,
    choices: [
      { text: 'Stagger into the Whispering Stacks', next: 'stacks_entry' },
    ],
  },

  west_stairs: {
    chapter: 1,
    effects: { hp: -10, gold: 25, xp: 5 },
    shake: true,
    goldFlash: true,
    text: `The stairwell is a void. You feel your way down, step by step. Something cold brushes your ankle — <span class="danger">-10 HP</span>.

At the bottom: a flooded archive room. Floating in the water — a waterproof satchel with <span class="gold-text">25 gold</span> and a strange bookmark. 📖`,
    addItem: 'bookmark',
    choices: [
      { text: 'Climb back up toward the stacks', next: 'stacks_entry' },
    ],
  },

  hidden_passage: {
    chapter: 1,
    effects: { xp: 10, gold: 10 },
    goldFlash: true,
    text: `The passage is lined with glowing runes. You emerge directly inside the <span class="highlight">Whispering Stacks</span>, bypassing every trap.

A bonus cache: <span class="gold-text">10 gold</span> tucked in a hollow book.`,
    choices: [
      { text: 'Look around the stacks', next: 'stacks_entry' },
    ],
  },

  /* ── CHAPTER II: WHISPERING STACKS ── */
  stacks_entry: {
    chapter: 2,
    text: `<span class="highlight">CHAPTER II — The Whispering Stacks</span>

Thousands of books lean toward you like a congregation. They <span class="whisper">whisper</span> — not words, but feelings: hunger, longing, rage.

At the center stands a pedestal with three glowing tomes:
<span class="gold-text">◆ The Codex of Dawn</span> (gold light)
<span class="highlight">◆ The Codex of Dusk</span> (cyan light)
<span class="danger">◆ The Codex of Void</span> (crimson light)`,
    choices: [
      { text: 'Open the Codex of Dawn', next: 'codex_dawn', tag: 'safe' },
      { text: 'Open the Codex of Dusk', next: 'codex_dusk' },
      { text: 'Open the Codex of Void', next: 'codex_void', tag: 'danger' },
    ],
  },

  codex_dawn: {
    chapter: 2,
    effects: { xp: 20, hp: 10 },
    goldFlash: true,
    text: `Warm light floods your chest. The Codex reveals a map of the Archives — including a secret route to the <span class="highlight">Forbidden Vault</span>. <span class="gold-text">+10 HP, +20 XP</span>

But the whispers grow louder. Something knows you read it.`,
    flag: 'knows_vault',
    choices: [
      { text: 'Follow the secret route', next: 'secret_route', tag: 'safe' },
      { text: 'Confront the whispers directly', next: 'confront_whispers', tag: 'danger' },
    ],
  },

  codex_dusk: {
    chapter: 2,
    effects: { xp: 15, gold: 20 },
    goldFlash: true,
    text: `The Codex of Dusk shows you visions of the Archive's last librarian — they left a <span class="gold-text">golden bookmark</span> as a key. +20 gold, +15 XP.

Unless you already have one, a spectral bookmark materializes in your hand. 📖`,
    addItem: 'bookmark',
    choices: [
      { text: 'Press onward to the Guardian\'s Trial', next: 'guardian_entry' },
    ],
  },

  codex_void: {
    chapter: 2,
    effects: { hp: -20, xp: 30 },
    shake: 'hard',
    text: `The Void Codex screams. Dark knowledge burns into your mind — <span class="danger">-20 HP</span> — but you gain forbidden insight. +30 XP.

You now understand the Guardian's language.`,
    flag: 'void_knowledge',
    choices: [
      { text: 'Use void knowledge at the Guardian\'s Trial', next: 'guardian_void', tag: 'item' },
      { text: 'Regret everything — head to the trial normally', next: 'guardian_entry' },
    ],
  },

  secret_route: {
    chapter: 2,
    effects: { gold: 15, xp: 10 },
    goldFlash: true,
    text: `You slip through a bookshelf that swings open like a door. Inside: a curator's cache — <span class="gold-text">15 gold</span>, potion ingredients.

You mix a crude healing elixir. 🧪`,
    addItem: 'potion',
    choices: [
      { text: 'Continue to the Guardian\'s Trial', next: 'guardian_entry' },
    ],
  },

  confront_whispers: {
    chapter: 2,
    timed: 7,
    text: `The books surge forward like a tidal wave of paper and fury. <span class="danger">They're attacking!</span>

You have seconds to act!`,
    choices: [
      { text: 'Use the archive key to unlock a shelf-shield', next: 'key_shield', tag: 'item', requires: 'key' },
      { text: 'Set fire to the nearest shelf — fight fire with fire', next: 'fire_shelf', tag: 'danger' },
      { text: 'Read aloud from any book — appease them', next: 'appease_books', tag: 'safe' },
    ],
    timeout: 'book_attack',
  },

  key_shield: {
    chapter: 2,
    effects: { xp: 25 },
    removeItem: 'key',
    text: `The key fits a hidden lock on a mobile shelf. You spin it into a barricade. The books crash harmlessly against it.

The Guardian's chamber door unlocks in the distance.`,
    choices: [
      { text: 'Enter the Guardian\'s Trial', next: 'guardian_entry' },
    ],
  },

  fire_shelf: {
    chapter: 2,
    effects: { hp: -15, xp: 10 },
    shake: true,
    text: `Flames erupt. The books retreat, scorched — but smoke fills your lungs. <span class="danger">-15 HP</span>.

Through the haze, you see the Guardian's door.`,
    choices: [
      { text: 'Push through the smoke', next: 'guardian_entry' },
    ],
  },

  appease_books: {
    chapter: 2,
    effects: { xp: 20 },
    text: `You recite the first paragraph of every book within reach. The whispers soften to a hum. The books settle.

A grateful spirit drops a <span class="gold-text">healing elixir</span> at your feet. 🧪`,
    addItem: 'potion',
    goldFlash: true,
    choices: [
      { text: 'Proceed to the Guardian\'s Trial', next: 'guardian_entry' },
    ],
  },

  book_attack: {
    chapter: 2,
    effects: { hp: -20 },
    shake: 'hard',
    text: `Paper cuts slice your skin from every direction. <span class="danger">-20 HP!</span> You burst through the stacks, bleeding, toward the only exit.`,
    choices: [
      { text: 'Stumble into the Guardian\'s chamber', next: 'guardian_entry' },
    ],
  },

  /* ── CHAPTER III: GUARDIAN'S TRIAL ── */
  guardian_entry: {
    chapter: 3,
    text: `<span class="highlight">CHAPTER III — The Guardian's Trial</span>

A colossal figure of ink and starlight blocks the chamber. The <span class="gold-text">Archive Guardian</span> speaks without a mouth:

<span class="whisper">"Three questions, mortal reader. Answer wisely — or become another book on my shelf."</span>

<span class="gold-text">Question I:</span> "What is the price of knowledge?"`,
    timed: 12,
    choices: [
      { text: '"Everything you are willing to lose."', next: 'guardian_q1_good', tag: 'safe' },
      { text: '"Gold. Pay the gold and leave me alone."', next: 'guardian_q1_gold', tag: 'item' },
      { text: '"Nothing — knowledge should be free."', next: 'guardian_q1_bad', tag: 'danger' },
    ],
    timeout: 'guardian_timeout',
  },

  guardian_void: {
    chapter: 3,
    effects: { xp: 10 },
    text: `You speak in the Void tongue. The Guardian pauses, impressed.

<span class="whisper">"You read the forbidden codex. Very well — I grant you one free passage."</span>

It points toward the Vault. But the final question still awaits.`,
    flag: 'guardian_favor',
    choices: [
      { text: 'Accept the Guardian\'s trial anyway', next: 'guardian_entry' },
      { text: 'Rush to the Forbidden Vault now', next: 'vault_entry', tag: 'safe' },
    ],
  },

  guardian_q1_good: {
    chapter: 3,
    effects: { xp: 15 },
    text: `The Guardian nods. Ink ripples across its form.

<span class="gold-text">Question II:</span> "A book offers immortality but erases your name from history. Do you read it?"`,
    timed: 10,
    choices: [
      { text: 'Yes — immortality is worth any price', next: 'guardian_q2_immortal', tag: 'danger' },
      { text: 'No — a forgotten life is no life at all', next: 'guardian_q2_mortal', tag: 'safe' },
      { text: 'Read it, but copy it first — share the knowledge', next: 'guardian_q2_share', tag: 'safe' },
    ],
    timeout: 'guardian_timeout',
  },

  guardian_q1_gold: {
    chapter: 3,
    effects: { gold: -20, xp: 5 },
    text: `The Guardian snorts. <span class="gold-text">-20 gold</span> levitates from your pocket into its form.

<span class="whisper">"A merchant's answer. Adequate."</span>

Question II is skipped. But the Guardian's respect is... minimal.`,
    flag: 'paid_guardian',
    choices: [
      { text: 'Face the final question', next: 'guardian_q3', tag: 'danger' },
    ],
  },

  guardian_q1_bad: {
    chapter: 3,
    effects: { hp: -15 },
    shake: true,
    text: `"Naïve." The Guardian flicks a finger. <span class="danger">-15 HP.</span>

<span class="gold-text">Question II:</span> "Prove you understand sacrifice. Offer something from your inventory."`,
    choices: [
      { text: 'Offer the ancient bookmark', next: 'offer_bookmark', tag: 'item', requires: 'bookmark' },
      { text: 'Offer the healing potion', next: 'offer_potion', tag: 'item', requires: 'potion' },
      { text: 'Offer nothing — stand your ground', next: 'guardian_q2_mortal', tag: 'danger' },
    ],
  },

  guardian_q2_immortal: {
    chapter: 3,
    effects: { hp: -10, xp: 20 },
    shake: true,
    flag: 'chose_immortality',
    text: `"Greedy." The Guardian marks you with a void sigil. <span class="danger">-10 HP</span>, but +20 XP.

Final question awaits.`,
    choices: [
      { text: 'Face the final question', next: 'guardian_q3' },
    ],
  },

  guardian_q2_mortal: {
    chapter: 3,
    effects: { xp: 20 },
    flag: 'guardian_respect',
    text: `"Wise." The Guardian's form softens.

<span class="gold-text">Question III:</span> "The Vault holds one book that ends the Archives forever — or saves them. Which do you seek?"`,
    timed: 10,
    choices: [
      { text: 'The book that saves the Archives', next: 'guardian_q3_save', tag: 'safe' },
      { text: 'The book that ends everything', next: 'guardian_q3_end', tag: 'danger' },
      { text: 'Neither — I seek the book about myself', next: 'guardian_q3_self', tag: 'item' },
    ],
    timeout: 'guardian_timeout',
  },

  guardian_q2_share: {
    chapter: 3,
    effects: { xp: 25, gold: 10 },
    goldFlash: true,
    flag: 'guardian_respect',
    text: `"A librarian's heart." The Guardian smiles — a crack of golden light. +25 XP, +10 gold.

Final question:`,
    choices: [
      { text: 'Listen to the final question', next: 'guardian_q3', tag: 'safe' },
    ],
  },

  offer_bookmark: {
    chapter: 3,
    effects: { xp: 15 },
    removeItem: 'bookmark',
    text: `The bookmark dissolves into light. The Guardian absorbs its memory.

<span class="whisper">"You sacrifice history for the present. Bold."</span>`,
    choices: [
      { text: 'Continue to the final question', next: 'guardian_q3' },
    ],
  },

  offer_potion: {
    chapter: 3,
    effects: { xp: 10 },
    removeItem: 'potion',
    text: `The potion shatters into mist. The Guardian seems... amused.

<span class="whisper">"You sacrifice survival for passage. Foolish or brave — I cannot tell."</span>`,
    choices: [
      { text: 'Continue to the final question', next: 'guardian_q3' },
    ],
  },

  guardian_q3: {
    chapter: 3,
    text: `<span class="gold-text">Question III:</span> "One door leads to freedom. One to the Vault. One to oblivion. You may only ask me one question. What do you ask?"`,
    timed: 8,
    choices: [
      { text: '"Which door would YOU choose?"', next: 'guardian_q3_self', tag: 'safe' },
      { text: '"Which door leads to the Vault?"', next: 'vault_entry', tag: 'safe' },
      { text: '"Which door is a trap?"', next: 'guardian_q3_trap', tag: 'danger' },
    ],
    timeout: 'guardian_timeout',
  },

  guardian_q3_save: {
    chapter: 3,
    effects: { xp: 20 },
    flag: 'seeks_salvation',
    text: `"Salvation." The Guardian opens a path of cyan light toward the Vault.

<span class="whisper">"The book you seek is on the highest shelf. Climb carefully."</span>`,
    choices: [
      { text: 'Enter the Forbidden Vault', next: 'vault_entry', tag: 'safe' },
    ],
  },

  guardian_q3_end: {
    chapter: 3,
    effects: { hp: -20, xp: 15 },
    shake: 'hard',
    flag: 'seeks_destruction',
    text: `"Oblivion." The Guardian's eyes flare crimson. <span class="danger">-20 HP</span> — but the Vault door cracks open anyway.`,
    choices: [
      { text: 'Enter the Forbidden Vault', next: 'vault_entry', tag: 'danger' },
    ],
  },

  guardian_q3_self: {
    chapter: 3,
    effects: { xp: 30 },
    flag: 'mystery_path',
    text: `The Guardian falls silent for a long moment.

<span class="whisper">"I would choose the door that doesn't exist."</span>

A fourth door materializes — shimmering, unstable. It leads directly to the Vault's heart.`,
    choices: [
      { text: 'Step through the impossible door', next: 'vault_heart', tag: 'item' },
    ],
  },

  guardian_q3_trap: {
    chapter: 3,
    effects: { hp: -10 },
    shake: true,
    text: `"All doors are traps for the impatient." <span class="danger">-10 HP.</span>

The Vault door opens anyway — you've earned passage through pain.`,
    choices: [
      { text: 'Enter the Forbidden Vault', next: 'vault_entry' },
    ],
  },

  guardian_timeout: {
    chapter: 3,
    effects: { hp: -20 },
    shake: 'hard',
    text: `Silence. The Guardian interprets your hesitation as weakness. <span class="danger">-20 HP!</span>

<span class="whisper">"Time is also a price of knowledge."</span>

The Vault door creaks open regardless.`,
    choices: [
      { text: 'Enter the Forbidden Vault', next: 'vault_entry' },
    ],
  },

  /* ── CHAPTER IV: FORBIDDEN VAULT ── */
  vault_entry: {
    chapter: 4,
    text: `<span class="highlight">CHAPTER IV — The Forbidden Vault</span>

The Vault is a cathedral of forbidden knowledge. Books float in zero gravity, orbiting a pulsing <span class="gold-text">golden core</span>.

Three books drift within reach:
<span class="highlight">◆ The Book of Exits</span> — escape
<span class="gold-text">◆ The Book of Binding</span> — become the new Guardian
<span class="danger">◆ The Book of Unmaking</span> — destroy everything`,
    timed: 12,
    choices: [
      { text: 'Grasp The Book of Exits', next: 'book_exits', tag: 'safe' },
      { text: 'Grasp The Book of Binding', next: 'book_binding', tag: 'item' },
      { text: 'Grasp The Book of Unmaking', next: 'book_unmaking', tag: 'danger' },
    ],
    timeout: 'vault_timeout',
  },

  vault_heart: {
    chapter: 4,
    effects: { xp: 20, gold: 30 },
    goldFlash: true,
    text: `You step through impossible geometry. You stand at the Vault's heart — all three books visible at once, plus a fourth: <span class="highlight">The Unwritten Page</span>.

<span class="gold-text">+30 gold, +20 XP</span> from the golden core's resonance.`,
    flag: 'found_unwritten',
    choices: [
      { text: 'Take The Unwritten Page — write your own ending', next: 'unwritten_page', tag: 'safe' },
      { text: 'Take The Book of Exits — escape normally', next: 'book_exits', tag: 'safe' },
      { text: 'Take The Book of Binding', next: 'book_binding', tag: 'item' },
    ],
  },

  book_exits: {
    chapter: 4,
    effects: { xp: 15 },
    text: `The Book of Exits burns into your memory — every escape route in the Archives. A hidden door opens behind you, revealing starlight.

But the Vault trembles. You hear the Guardian's voice:

<span class="whisper">"You may leave. But the Archives will fall without a keeper."</span>`,
    choices: [
      { text: 'Leave anyway — save yourself', next: 'ending_good', tag: 'safe' },
      { text: 'Stay and search for another way', next: 'vault_dilemma' },
    ],
  },

  book_binding: {
    chapter: 4,
    effects: { xp: 25 },
    flag: 'touched_binding',
    text: `The Book of Binding opens itself. Words crawl up your arms like living tattoos.

Visions flood you — centuries of guardianship, loneliness, power.

<span class="whisper">"Touch the golden core to accept. Or drop the book and run."</span>`,
    timed: 8,
    choices: [
      { text: 'Touch the golden core — accept guardianship', next: 'ending_mystery', tag: 'item' },
      { text: 'Drop the book and grab The Book of Exits', next: 'book_exits', tag: 'danger' },
    ],
    timeout: 'binding_overwhelm',
  },

  book_unmaking: {
    chapter: 4,
    effects: { hp: -30 },
    shake: 'hard',
    text: `The Book of Unmaking screams. Reality cracks. <span class="danger">-30 HP!</span> Books disintegrate around you.

The Archives are collapsing. You have one chance to escape or be buried.`,
    choices: [
      { text: 'Run for the exit — save yourself!', next: 'collapse_escape', tag: 'danger' },
      { text: 'Hold the book open — try to undo the damage', next: 'undo_unmaking', tag: 'danger' },
    ],
  },

  vault_timeout: {
    chapter: 4,
    effects: { hp: -15 },
    shake: true,
    text: `Hesitation. The floating books begin to orbit faster, slashing the air. <span class="danger">-15 HP!</span>

One book bonks you on the head — <span class="highlight">The Book of Exits</span>. Fine. Take it.`,
    choices: [
      { text: 'Grab the book and run', next: 'book_exits' },
    ],
  },

  vault_dilemma: {
    chapter: 4,
    text: `You search the Vault's edges. Behind a floating shelf, you find a <span class="gold-text">healing potion</span> and a note:

<span class="whisper">"The Archives need a guardian who chooses to stay. — The Last Librarian"</span>`,
    addItem: 'potion',
    goldFlash: true,
    choices: [
      { text: 'Use the potion and take the Binding book', next: 'book_binding', tag: 'item', requires: 'potion' },
      { text: 'Take the Exit book and leave', next: 'ending_good', tag: 'safe' },
    ],
  },

  collapse_escape: {
    chapter: 5,
    timed: 6,
    text: `<span class="highlight">CHAPTER V — The Last Page</span>

The ceiling crumbles. Chunks of marble fall like meteors. <span class="danger">RUN!</span>`,
    choices: [
      { text: 'Sprint for the starlight door', next: 'ending_good', tag: 'safe' },
      { text: 'Dive behind a bookshelf for cover', next: 'ending_bad_collapse', tag: 'danger' },
    ],
    timeout: 'ending_bad_collapse',
  },

  undo_unmaking: {
    chapter: 5,
    effects: { hp: -25 },
    shake: 'hard',
    text: `You try to close the book, but the Unmaking is irreversible. <span class="danger">-25 HP.</span> The floor gives way beneath you.`,
    choices: [
      { text: 'Accept your fate', next: 'ending_bad', tag: 'danger' },
    ],
  },

  binding_overwhelm: {
    chapter: 5,
    effects: { hp: -20 },
    shake: 'hard',
    text: `The Binding book consumes your hesitation. It merges with your skin. <span class="danger">-20 HP</span> — but you feel... powerful.`,
    choices: [
      { text: 'Touch the golden core', next: 'ending_mystery' },
      { text: 'Fight the binding — rip the book off', next: 'ending_bad', tag: 'danger' },
    ],
  },

  unwritten_page: {
    chapter: 5,
    text: `<span class="highlight">CHAPTER V — The Last Page</span>

The Unwritten Page is blank — except for a single glowing pen.

You may write <span class="gold-text">one sentence</span> to shape your fate.`,
    timed: 15,
    choices: [
      { text: '"I free the Archives and walk into the dawn."', next: 'ending_good', tag: 'safe' },
      { text: '"I become the keeper of all stories, forever."', next: 'ending_mystery', tag: 'item' },
      { text: '"I unmake the Archives and begin again."', next: 'ending_mystery_reset', tag: 'danger' },
    ],
    timeout: 'unwritten_default',
  },

  unwritten_default: {
    chapter: 5,
    text: `Your hand moves on its own. It writes:

<span class="whisper">"To be continued..."</span>`,
    choices: [
      { text: '...', next: 'ending_mystery' },
    ],
  },

  /* ── ENDINGS ── */
  ending_good: {
    chapter: 6,
    ending: 'good',
    title: 'The Dawn Reader',
    text: `You burst through the hidden door into real dawn. The Neon Archives shimmer behind you — saved, sleeping, waiting.

In your pocket: the knowledge of every escape route. In your heart: the weight of every story you read.

<span class="gold-text">You survived. The books remember your name.</span>`,
  },

  ending_bad: {
    chapter: 6,
    ending: 'bad',
    title: 'Silenced Page',
    text: `The Archives swallow you whole. Your story becomes a footnote in a book no one will ever open.

The whispers stop. The neon fades. The last librarian is gone.

<span class="danger">GAME OVER</span>`,
  },

  ending_bad_collapse: {
    chapter: 6,
    ending: 'bad',
    title: 'Buried in Ink',
    text: `The bookshelf topples, crushing you beneath centuries of knowledge. The Book of Unmaking completes its work.

The Neon Archives collapse into silence.

<span class="danger">GAME OVER</span>`,
  },

  ending_mystery: {
    chapter: 6,
    ending: 'mystery',
    title: 'The New Guardian',
    text: `Your fingers touch the golden core. Light explodes outward — cyan, gold, infinite.

When it fades, you stand where the Guardian stood. The books bow. The whispers sing your name.

But outside the Archives, a new reader pushes open the front door...

<span class="gold-text">TO BE CONTINUED — CHAPTER VI?</span>`,
  },

  ending_mystery_reset: {
    chapter: 6,
    ending: 'mystery',
    title: 'The First Page',
    text: `Reality rewinds. The Archives unmake themselves — then reform, pristine, empty.

You stand at the entrance. A sign reads: <span class="highlight">"Welcome, Librarian."</span>

The cycle begins again. But this time, you know every secret.

<span class="gold-text">TO BE CONTINUED...</span>`,
  },
};

/* ============================================
   ENGINE FUNCTIONS
   ============================================ */

function init() {
  $('#start-btn').addEventListener('click', startGame);
  $('#restart-btn').addEventListener('click', restartGame);
  dom.inventory.addEventListener('click', onInventoryClick);
}

function startGame() {
  dom.startScreen.classList.add('hidden');
  resetState();
  loadScene('start');
}

function restartGame() {
  dom.endScreen.classList.add('hidden');
  resetState();
  loadScene('start');
}

function resetState() {
  clearTimer();
  state.hp = 100;
  state.gold = 0;
  state.xp = 0;
  state.chapter = 1;
  state.inventory = [];
  state.flags = {};
  state.typing = false;
  updateHUD();
  renderInventory();
}

function loadScene(sceneId) {
  if (state.hp <= 0 && sceneId !== 'ending_bad') return;
  clearTimer();
  const scene = STORY[sceneId];
  if (!scene) return;

  state.currentScene = sceneId;

  if (scene.chapter) {
    state.chapter = scene.chapter;
    dom.chapterNum.textContent = ROMAN[scene.chapter] || scene.chapter;
    dom.chapterTitle.textContent = CHAPTER_NAMES[scene.chapter] || '';
  }

  dom.choices.innerHTML = '';
  dom.storyArea.classList.add('fade-out');

  setTimeout(() => {
    applyEffects(scene);
    typewrite(scene.text, () => {
      if (scene.ending) {
        setTimeout(() => showEnding(scene), 1200);
      } else {
        showChoices(scene);
      }
    });
    dom.storyArea.classList.remove('fade-out');
    dom.storyArea.classList.add('fade-in');
  }, 400);
}

function applyEffects(scene) {
  if (scene.effects) {
    if (scene.effects.hp) modifyHP(scene.effects.hp);
    if (scene.effects.gold) modifyGold(scene.effects.gold);
    if (scene.effects.xp) modifyXP(scene.effects.xp);
  }

  if (scene.addItem) addItem(scene.addItem);
  if (scene.removeItem) removeItem(scene.removeItem);
  if (scene.flag) state.flags[scene.flag] = true;

  if (scene.shake) screenShake(scene.shake === 'hard');
  if (scene.goldFlash) triggerGoldFlash();
}

function modifyHP(amount) {
  state.hp = Math.max(0, Math.min(100, state.hp + amount));
  updateHUD();
  if (amount < 0) screenShake(amount <= -20);
  if (state.hp <= 0) {
    setTimeout(() => showEnding(STORY.ending_bad), 800);
  }
}

function modifyGold(amount) {
  state.gold = Math.max(0, state.gold + amount);
  updateHUD();
  if (amount > 0) triggerGoldFlash();
}

function modifyXP(amount) {
  state.xp += amount;
  updateHUD();
}

function addItem(itemId) {
  if (state.inventory.includes(itemId)) return;
  if (state.inventory.length >= 3) return;
  state.inventory.push(itemId);
  renderInventory();
  triggerGoldFlash();
}

function removeItem(itemId) {
  const idx = state.inventory.indexOf(itemId);
  if (idx !== -1) state.inventory.splice(idx, 1);
  renderInventory();
}

function hasItem(itemId) {
  return state.inventory.includes(itemId);
}

function usePotion() {
  if (!hasItem('potion')) return;
  removeItem('potion');
  modifyHP(30);
  screenShake(false);
}

function onInventoryClick(e) {
  const slot = e.target.closest('.inv-slot');
  if (!slot || slot.classList.contains('empty')) return;
  const item = slot.dataset.item;
  if (item === 'potion') {
    usePotion();
    slot.classList.add('active-item');
    setTimeout(() => slot.classList.remove('active-item'), 600);
  }
}

function updateHUD() {
  dom.hpBar.style.width = state.hp + '%';
  dom.hpText.textContent = state.hp;
  dom.goldText.textContent = state.gold;
  dom.xpText.textContent = state.xp;
  dom.hpBar.classList.toggle('low', state.hp <= 25);
}

function renderInventory() {
  const slots = dom.inventory.querySelectorAll('.inv-slot');
  slots.forEach((slot, i) => {
    const item = state.inventory[i];
    if (item && ITEMS[item]) {
      slot.classList.remove('empty');
      slot.dataset.item = item;
      slot.innerHTML = `<span class="slot-icon"></span><span class="tooltip">${ITEMS[item].name}</span>`;
    } else {
      slot.classList.add('empty');
      slot.dataset.item = '';
      slot.innerHTML = '<span class="slot-icon">—</span>';
    }
  });
}

/* ----- Typewriter ----- */
let typeInterval = null;

function typewrite(html, onComplete) {
  clearTypewriter();
  state.typing = true;
  dom.storyText.innerHTML = '';
  dom.cursor.classList.remove('hidden');

  const plain = stripHtml(html);
  let i = 0;
  const speed = plain.length > 300 ? CONFIG.typeSpeedFast : CONFIG.typeSpeed;

  typeInterval = setInterval(() => {
    if (i >= plain.length) {
      clearTypewriter();
      dom.storyText.innerHTML = html;
      dom.cursor.classList.add('hidden');
      state.typing = false;
      if (onComplete) onComplete();
      return;
    }
    i++;
    dom.storyText.innerHTML = truncateHtml(html, i);
  }, speed);
}

function clearTypewriter() {
  if (typeInterval) {
    clearInterval(typeInterval);
    typeInterval = null;
  }
}

function stripHtml(html) {
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  return tmp.textContent || tmp.innerText || '';
}

function truncateHtml(html, maxLen) {
  const plain = stripHtml(html);
  if (maxLen >= plain.length) return html;

  let count = 0;
  let result = '';
  let inTag = false;
  const openTags = [];

  for (let i = 0; i < html.length; i++) {
    const ch = html[i];
    if (ch === '<') {
      inTag = true;
      const tagEnd = html.indexOf('>', i);
      const tag = html.substring(i, tagEnd + 1);
      result += tag;
      if (tag.startsWith('</')) {
        openTags.pop();
      } else if (!tag.endsWith('/>') && !tag.includes('</')) {
        const tagName = tag.match(/<(\w+)/);
        if (tagName) openTags.push(tagName[1]);
      }
      i = tagEnd;
      inTag = false;
      continue;
    }
    if (!inTag) {
      count++;
      if (count > maxLen) break;
      result += ch;
    }
  }

  for (let j = openTags.length - 1; j >= 0; j--) {
    result += `</${openTags[j]}>`;
  }
  return result;
}

/* ----- Choices & Timer ----- */
function showChoices(scene) {
  dom.choices.innerHTML = '';
  const choices = scene.choices || [];

  choices.forEach((choice, idx) => {
    const btn = document.createElement('button');
    btn.className = 'choice-btn hidden-choice';
    btn.style.animationDelay = (idx * 0.12) + 's';

    const requires = choice.requires;
    const disabled = requires && !hasItem(requires);

    if (disabled) btn.classList.add('disabled');

    let tagHtml = '';
    if (choice.tag) {
      tagHtml = `<span class="choice-tag ${choice.tag}">${choice.tag.toUpperCase()}</span>`;
    }

    btn.innerHTML = tagHtml + choice.text;
    btn.addEventListener('click', () => {
      if (disabled) return;
      clearTimer();
      loadScene(choice.next);
    });

    dom.choices.appendChild(btn);
  });

  if (scene.timed) {
    startTimer(scene.timed, () => {
      if (scene.timeout) loadScene(scene.timeout);
    });
  }
}

function startTimer(seconds, onTimeout) {
  clearTimer();
  dom.timerContainer.classList.remove('hidden');
  let remaining = seconds;
  dom.timerCount.textContent = remaining;
  dom.timerBar.style.width = '100%';

  state.timerInterval = setInterval(() => {
    remaining--;
    dom.timerCount.textContent = Math.max(0, remaining);
    dom.timerBar.style.width = ((remaining / seconds) * 100) + '%';

    if (remaining <= 3) {
      dom.timerBar.style.background = 'linear-gradient(90deg, #ff2222, #ff6600)';
    }

    if (remaining <= 0) {
      clearTimer();
      onTimeout();
    }
  }, 1000);

  state.timerId = state.timerInterval;
}

function clearTimer() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
  dom.timerContainer.classList.add('hidden');
  dom.timerBar.style.width = '100%';
  dom.timerBar.style.background = '';
}

/* ----- Visual FX ----- */
function screenShake(hard) {
  dom.container.classList.remove('shake', 'shake-hard');
  void dom.container.offsetWidth;
  dom.container.classList.add(hard ? 'shake-hard' : 'shake');
  setTimeout(() => dom.container.classList.remove('shake', 'shake-hard'), 700);
}

function triggerGoldFlash() {
  dom.goldFlash.classList.remove('active');
  void dom.goldFlash.offsetWidth;
  dom.goldFlash.classList.add('active');
}

/* ----- Endings ----- */
function showEnding(scene) {
  clearTimer();
  dom.endBadge.textContent = 'ENDING REACHED';
  dom.endTitle.textContent = scene.title;
  dom.endTitle.className = 'end-title ' + (scene.ending || '');
  dom.endText.innerHTML = scene.text;
  dom.endStats.innerHTML = `
    <span>HP: <strong>${state.hp}</strong></span>
    <span>Gold: <strong>${state.gold}</strong></span>
    <span>XP: <strong>${state.xp}</strong></span>
  `;
  dom.endScreen.classList.remove('hidden');
}

/* ----- Boot ----- */
document.addEventListener('DOMContentLoaded', init);

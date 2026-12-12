# INKWELL — Draw a World, Then Survive It

> **"Universe ek blank kagaz hai aur aapke paas sirf 100 drops ink hai. Jo ink bachaoge, wahi play mode me emergency platforms banakar aapki jaan bachayegi!"**

Yeh ek minimal **Naturalist's Field Notebook** style 2D World-Builder + Survival Platformer game hai jo **React + Vite + JavaScript + HTML5 Canvas + Plain CSS** me scratch se banaya gaya hai (without any external game engine or UI library), aur `.agents/skills/` ke web/custom-engine game development skills ko follow karta hai.

---

## 1. Core Gameplay Loop

`Build (100 Ink)` -> `Press "Breathe Life"` -> `Collect 3 Seeds in 90s` -> `Reach the Door`

- **Twist:** Jo ink aap build mode me kharch nahi karte, wo Play mode me aapke sath aati hai. Play mode me paper par kahin bhi click karke **4 ink me ek 3-tile emergency platform** draw kar sakte ho (jo 5 seconds baad fade ho jata hai).
- **Build Big vs. Build Lean:** Zyada cheezein banaoge toh play mode me helpless rahoge; smart aur lean banaoge toh platform draw karne ki power bachegi.

---

## 2. Tech Stack & Har Tech Ka Purpose

| Technology | Kis Purpose Ke Liye Use Kiya? |
| :--- | :--- |
| **React 19 + Vite 6** | Fast UI state management (Top ink meter, left category toolbar, bottom bar, Rule dropdowns, Title screen, 3-step Tutorial modal, aur Journal Result page) + instant HMR builds. |
| **HTML5 Canvas (2D)** | 960x540 world canvas (`32 x 18` grid of `30px` tiles) par hand-drawn wobbly ink lines, water ripples, plant growth, creature wobble, aur camera trauma shake render karne ke liye. |
| **Plain CSS (Strict 4-Color Palette)** | Pure field-notebook look bina kisi gradient, glow, shadow, emoji, ya glass card ke. Sirf 4 colors: `#F4F1EA` (Paper), `#1C1C1A` (Ink), `#8A867D` (Secondary), `#B5432A` (Ink meter & danger). |
| **Pure JS Simulation (`src/engine/`)** | Plain JavaScript modules (`loop.js`, `physics.js`, `ecosystem.js`, `rules.js`, `render.js`) — bina React ke 60 Hz fixed loop, physics, ecosystem AI, aur Canvas drawing handle karte hain taaki `node --test` se directly verify ho sake. |
| **React `useReducer` + Context (`src/state/`)** | Per-frame mutable world/physics data ko `useRef` me rakhta hai (0 unnecessary re-renders) aur React state me sirf UI values (`inkLeft`, `mode`, `timeLeft`, `seedsCollected`, `laws`, `rule`) sync karta hai. |
| **Web Audio API Synthesizer** | Zero audio asset files — soft pen scratches, seed chime, jump whoosh, rule trigger chime, aur danger thud runtime par soft low-pass filtered oscillators se generate hote hain (mute toggle ke sath). |

---

## 3. Integrated `.agents` Game Development Skills

Is project (`anirudha` branch) me `.agents/skills/` ke **sirf Web / Custom-Engine Game Development skills** integrate kiye gaye hain:

1. **`router` (`references/custom-engines.md`):** Engine-independent rules (`src/engine/`) ko React UI (`src/components/`) aur state (`src/state/GameContext.jsx`) se decouple rakha.
2. **`platformer`:** Fixed 60 Hz timestep (`1/60s`), coyote time (6 ticks), jump buffer (7 ticks), variable jump cut, aur **flipped-gravity symmetric ceiling collision & downward jumping**.
3. **`game-feel`:** Decaying camera trauma screen shake, landing/jump squash-and-stretch, ink meter shake jab ink kam ho, aur subtle creature wobble — strictly 4 colors ke andar.
4. **`game-ui-ux`:** Responsive 16:9 canvas scaling, touch controls (`Left`, `Right`, `Jump`), pause overlay, 3-step skippable guide, aur journal result screen.
5. **`audio-design`:** Headroom-safe master gain, pitch jitter taaki repeated ink clicks mechanical na lagein, aur instant Mute toggle.
6. **`prototype-fast` & `game-jam`:** Sabse pehle playable core loop (`Build -> Breathe Life -> Seeds -> Door -> Result`) verify karke modular polish add kiya.

---

## 4. Folder Structure

```text
yashDemo/
├── index.html
├── package.json
├── vite.config.js
├── README.md
├── tests/
│   └── inkwell.test.mjs         (Plain JS unit tests for rules, physics & ecosystem)
└── src/
    ├── main.jsx                 (React mount)
    ├── App.jsx                  (Layout shell using GameProvider)
    ├── styles.css               (Plain CSS, strictly 4 notebook colors)
    ├── data/
    │   └── items.js             (All item costs, laws, rules, physics settings, Sample World)
    ├── state/
    │   └── GameContext.jsx      (useReducer + Context for UI values; useRef for 60Hz world data)
    ├── audio/
    │   └── sound.js             (Soft WebAudio procedural SFX + mute)
    ├── components/
    │   ├── TitleScreen.jsx      (Cover page)
    │   ├── TopBar.jsx           (INKWELL title, editable world name, Ink meter, Timer, Seeds)
    │   ├── Toolbar.jsx          (Left category toolbar: Land, Sky, Life, Laws, Rule)
    │   ├── GameCanvas.jsx       (960x540 Canvas, pointer/keyboard handlers, 60Hz loop driver)
    │   ├── BottomBar.jsx        (Selected cost, Undo, Clear, Sample World, Breathe Life)
    │   ├── TutorialModal.jsx    (3-step skippable guide)
    │   ├── JournalResult.jsx    (End-of-run naturalist journal entry)
    │   └── TouchControls.jsx    (Mobile/touch movement & jump buttons)
    └── engine/                  (Plain JS only — zero React imports)
        ├── loop.js              (Fixed 60Hz timestep: rules -> physics -> ecosystem -> win/lose)
        ├── physics.js           (Tile collision, gravity, friction, bounce, water, temp planks)
        ├── ecosystem.js         (Sun/water plant growth, seed drops, Grazer & Hunter states)
        ├── rules.js             (3-tile pack math, refunds, undo, laws, WHEN/THEN rule triggers)
        └── render.js            (Hand-drawn wobbly ink lines, water waves, creatures, ghosts)
```

---

## 5. Setup, Run, Test & Build Commands

### Step 1: Dependencies install karein
```bash
npm install
```

### Step 2: Dev server start karein
```bash
npm run dev
```
Browser me open karein: `http://localhost:3000/`

### Step 3: Automated unit tests chalayein (Rules + Physics + Ecosystem)
```bash
node --test tests/inkwell.test.mjs
```

### Step 4: Production build banayein
```bash
npm run build
```

---

## 6. How Everything Works (Game Mechanics Reference)

### Ink Costs & Categories
- **Land:** Soil (`1 ink / 3 tiles`), Rock (`1 ink / 3 tiles`), Water (`2 ink / 3 tiles`)
- **Sky:** Sun (`8 ink`), Rain cloud (`6 ink`)
- **Life:** Plant (`3 ink`), Grazer (`6 ink`), Hunter (`10 ink`)
- **Laws (`8 ink` each):** Low gravity, Bouncy ground, Slippery ground
- **Your Rule (`12 ink`):** One `"WHEN ___ THEN ___"` card:
  - `WHEN`: `every 15s` | `player touches water` | `a grazer dies`
  - `THEN`: `flip gravity for 5s` | `rain for 5s` | `freeze creatures for 3s` | `grow all plants`

### Build & Play Controls
- **Build Mode:** Left-click/drag to place (hover ghost silhouette + ink cost dikhata hai, placement par ink pulse feedback milta hai), Right-click to erase with full ink refund, `[Undo]`, `[Clear]`, `[Sample World]`, `[Breathe Life]` (needs Soil/Rock + at least 3 Plants).
- **Play Mode:** `WASD` or `Arrow Keys` / `Space` to move and jump (mobile/touch par on-screen `Left`, `Right`, `Jump` buttons); **Left-click canvas** to draw a 3-tile platform for `4 ink` (fades after `5s`); `P` or `Esc` to pause; `Sound: On/Off` for soft WebAudio SFX; `Guide` for 3-step skippable tutorial; `[Back to Build]` restores your built world.
- **UI & Polish:** `< 200ms` (`160ms`) smooth page-turn transitions, responsive `16:9` canvas scaling, aur end me **Journal Result Entry** (world name, ink left, surviving creatures, score).

---

## 6b. Step-by-Step How to Play Guide (With Screenshots)

### Step 1: Notebook Cover Page (`Open Blank Sheet` ya `Sample World`)
![INKWELL Title Screen](screenshots/01_title.png)
- Game open hote hi aapko **Field Notebook** cover dikhega.
- Quick demo ke liye **`Sample World`** dabayein, khud draw karne ke liye **`Open Blank Sheet`**, ya rules samajhne ke liye **`Field Guide (3 Steps)`** kholein.

### Step 2: World Sketch Karein (100 Drops of Ink)
![Build Mode - Sample World](screenshots/02_build_sample.png)
- Left toolbar se **Land** (`Soil`, `Rock`, `Water`), **Sky** (`Sun`, `Rain cloud`), aur **Life** (`Plant`, `Grazer`, `Hunter`) select karke `32 x 18` grid par click ya drag karein.
- Hover karne par ghost preview + exact ink cost dikhta hai; Right-click se erase karke full ink refund milta hai.
- **Important:** `Breathe Life` dabane ke liye kam se kam **1 Soil/Rock tile** aur **3 Plants** zaroori hain, aur plants ko grow karne ke liye **Sun + Water (4 tiles ke andar) ya Rain cloud** chahiye.

### Step 3: Laws & Rule Card Set Karein (Optional Strategy)
![Laws and Rule Card](screenshots/03_rule_card.png)
- **Laws** (`8 ink` each): `Low gravity`, `Bouncy ground`, ya `Slippery ground` toggle karein.
- **Rule Card** (`12 ink`): Ek `"WHEN ___ THEN ___"` rule activate karein (jaise `every 15s` -> `rain for 5s` ya `flip gravity for 5s`). Har trigger par paper ke corner par margin note dikhta hai.

### Step 4: `Breathe Life` — 3 Seeds Collect Karein & Emergency Platforms Banayein
![Play Mode & Emergency Platform](screenshots/04_play_mode.png)
- `WASD` / `Arrow Keys` / `Space` se explore karein aur **90 seconds** ke andar **3 seeds** gather karein.
- Jo ink aapne bachaayi thi, usse play mode me **paper par click karke 4 ink me 3-tile temporary platform** draw kar sakte hain (jo `5s` baad fade ho jata hai).
- Grazers (`~`, `!`, `*`, `x`) plants khate hain aur 20s me starve hote hain; Hunters aapka ya grazers ka picha karte hain (`-10s` on contact). Paper ke bahar girne par `-5s` penalty lagti hai.

### Step 5: Door Cross Karein & Journal Entry Dekhein
![Journal Result Page](screenshots/05_journal_result.png)
- Jaise hi `3/3` seeds collect honge, right side ka **Door** khul jayega (`DOOR OPEN`).
- Door cross karte hi aapka **Expedition Journal Entry** khulega — jahan world name, time left, unspent ink, surviving creatures, aur final score (`timeLeft * 100 + inkLeft * 25 + surviving * 40`) log hota hai. **`Back to Build`** dabakar aap apna built world wapas edit kar sakte hain!

### Ecosystem Rules
- **Plants:** Tabhi grow karte hain jab **Sun** ho aur plant **Water ke 4 tiles ke andar** ya **Rain cloud** (ya rain rule) ke niche ho. Grown plant har **12s** me 1 seed drop karta hai.
- **Grazers:** Plants ko dhundh kar khate hain; 20s bina khane ke starve hokar mar jaate hain (markings: `~` wander, `!` seek, `*` eat, `x` starve, `z` frozen).
- **Hunters:** Grazers ka shikar karte hain, ya agar aap zyada paas ho toh aapka picha karte hain; player ko touch karne par **-10s** penalty lagti hai.
- **Falling Off / Water:** Water player ko slow karta hai; paper ke bahar girne par respawn hota hai aur **-5s** penalty lagti hai.

---

## 7. How to Present to the Presenter / Judges (2-Minute Live Demo Script)

Judge ya presenter ke samne demo seedha aur impactful rakhne ke liye yeh exact order follow karein:

1. **Hook (10 sec):**
   > *"Yeh INKWELL hai — yahan aapko sirf 100 drops ink milti hai ek duniya banane ke liye, aur jo ink aap bachaoge usi se play mode me emergency platforms banakar survive karoge."*
2. **Design & Architecture Pitch (15 sec):**
   > *"Pure field-notebook aesthetic: zero libraries, zero gradients/glows, sirf 4 ink/paper colors, hand-drawn procedural Canvas lines, aur WebAudio synthesis. Engine rules aur physics rendering se bilkul decoupled hain."*
3. **Instant Demo with Sample World (35 sec):**
   - Title screen par **`Sample World`** click karein.
   - Dikhayein ki `54/100` ink bachi hai, Sun + Rain cloud + Water pond + 5 Plants + 1 Grazer set hain.
   - **`Breathe Life`** dabayein -> character chalayein -> paper par click karke **emergency 3-tile ink platform** draw karke dikhayein (`-4 ink`, 5s fade timer).
   - Seed grow hote aur Grazer ke `!` / `*` state marks dikhayein.
4. **Live Twist — Same World, Different Behavior (35 sec):**
   - **`Back to Build`** click karein (built world turant restore ho jata hai!).
   - Ab ya toh **1 Hunter (10 ink)** add karein, ya **Laws** me **Low gravity / Bouncy ground (8 ink)** toggle karein, ya **Rule Card** me `WHEN every 15s -> THEN flip gravity for 5s` activate karein.
   - Dubara **`Breathe Life`** dabayein aur dikhayein ki ek single Law/Hunter/Rule change karne se pura ecosystem aur physics live badal jaata hai!
5. **Wrap-Up (15 sec):**
   - Terminal me `node --test tests/inkwell.test.mjs` (`9/9` tests pass) aur `npm run build` pass dikha kar reliability prove karein.

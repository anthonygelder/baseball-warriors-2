# BASEBALL WARRIORS
## Game Design Document v0.1
**Genre:** 2.5D Pixel Art Beat 'em Up  
**Platform:** PC (Steam)  
**Players:** 1–4 local / online co-op  
**Tone:** Over-the-top cartoon violence meets baseball culture — *Scott Pilgrim* smashed into *Streets of Rage 4*

---

## 1. ELEVATOR PITCH

In the city of **New Baseballmore**, the corrupt **Grand Slam Syndicate** has seized control of every baseball league, stadium, and street corner. Armed with enchanted bats, cursed catchers' mitts, and techniques outlawed by the Baseball Gods themselves, the Syndicate's enforcers rule the city from dawn to the stadium lights' last glow.

Eight anthropomorphic athletes — the last free players — fight back the only way they know: **hit everything, never tag out.**

Classic side-scrolling beat 'em up gameplay, 1–4 players simultaneously, 8-character roster. **City by day. Stadiums by night.**

---

## 2. CORE DESIGN PILLARS

| Pillar | Description |
|---|---|
| **Feel the Hit** | Every punch, swing, and slam has screen-shake, hit-pause, and ridiculous sound design. |
| **Baseball is the World** | Baseball isn't a theme — it's the physics. Everything is a weapon or a hazard. |
| **Readable Chaos** | 4 players + dozens of enemies on screen. Art and hitboxes must never sacrifice clarity. |
| **Crazy Co-op** | The game is *better* with friends. Unique co-op combos reward coordination. |
| **Scott Pilgrim Energy** | Rules are optional. Enemies explode into coins. Reality is a suggestion. |

---

## 3. GAMEPLAY MECHANICS

### 3.1 Core Controls
```
[A]           Light attack (quick jab / bat tap)
[B]           Heavy attack (full bat swing)
[A + A + B]   Launcher combo → aerial juggle
[↑ + B]       Overhead slam
[← / → + B]   Dash attack
[A (air)]     Dive kick
[B (air)]     Aerial bat swing
[X]           Jump
[Y]           Special Move          (uses Special Meter)
[A + B]       Grab → [A] punch / [B] throw / [dir] toss
[LB + RB]     GRAND SLAM SUPER      (full Grand Slam Meter)
[LT]          Dodge roll
[LB]          Block — timed = Perfect Parry → counter
```

### 3.2 The Grand Slam Meter
A glowing 4-segment meter. Fill it with combos, perfect parries, and environmental attacks.

- **1 segment:** Super Move activation  
- **2 segments:** DOUBLE PLAY — tag in a second character mid-combo  
- **4 segments (full):** GRAND SLAM — team super fills the screen, wipes all enemies  

### 3.3 The Combo System (SoR4-inspired)
- **Juggle combo:** Launch → air hit → slam = higher multiplier  
- **Wall bounce:** Throw enemies into walls for follow-ups  
- **Hazard catches:** Catch an enemy's pitch and throw it back (timed window)  
- **Batting:** Ground baseballs can be kicked or batted at enemies  
- **Steal:** Grab an enemy's weapon mid-animation for a one-use power bat  

### 3.4 Environmental Interaction (River City Girls 2 style)
- **Trash cans** — throw, knock enemies inside, lid becomes a frisbee  
- **Dugout benches** — two-hit throw weapon  
- **Hot dog carts** — throwable + grease puddle hazard  
- **Stadium lights** — shoot out to darken a stage section  
- **Foul poles** — climb and kick-drop from above  

### 3.5 Co-op Specials (TMNT inspired)
- **Double Hit** — both players swing simultaneously = ×2 stun  
- **Pitch & Swing** — P1 grabs enemy, P2 bats them across the screen  
- **RELAY THROW** — chain an enemy across all active players  
- **TAG TEAM SUPER** — hold [Y] simultaneously → combined super move  

---

## 4. CHARACTERS

### Starting Characters

**THE MOOSE — The Brawler**
- Weapon: Enchanted Broom-Bat  
- Archetype: All-around / beginner-friendly  
- Special — DUST-UP SWEEP: Spinning broom clears a full arc, launches enemies  
- Super — GRAND SLAM ANTLERS: Charges forward, antlers glow, overhead smash sends everyone flying  
- Passive — HARD HAT: 15% less knockback  

**THE SAMURAI — The Speedster**
- Weapon: Enchanted Katana + Baseball  
- Archetype: Speed / combo specialist  
- Special — STRIKE THREE: Three rapid slashes, each faster, third always crits  
- Super — NO-HITTER: Vanishes, reappears beside every enemy on screen in sequence  
- Passive — BATTING EYE: Extended Perfect Parry window  

### Full Roster of 8

| # | Name | Archetype | Signature |
|---|------|-----------|-----------|
| 1 | **The Moose** | All-around | Broom-bat, antler charge |
| 2 | **The Samurai** | Speed / combo | Katana rush, teleport super |
| 3 | **The Bear** | Power / grapple | Bear hug, AOE eruption |
| 4 | **The Bull** | Tank / crowd control | Unstoppable charge, traffic sign bat |
| 5 | **The Fox** | Trickster / ranged | Trick pitching, trap placement |
| 6 | **The Raccoon** | Thief / support | Starts each stage with a random stolen weapon |
| 7 | **The Eagle** | Air / acrobat | Best air game, diving talon super |
| 8 | **The Tiger** | Berserker | Gets stronger as HP drops — rage mode |

---

## 5. ENEMIES & BOSSES

### Common Enemies

| Name | Role | Behaviour |
|------|------|-----------|
| **The Pitcher** | Ranged | Keeps distance, throws curveballs — interrupt or dodge |
| **The Catcher** | Shield | Blocks frontal attacks with mitt, punishes whiffs |
| **The Batter** | Heavy | Slow, telegraphed big swing — devastating if it connects |
| **The Outfielder** | Rush-down | Fast chase, slide tackle — must be kept at bay |
| **The Umpire** | Support | Buffs nearby enemies with bogus calls — priority target |
| **The Syndicate Suit** | Evasive | Drops coins on hit, teleports short distances, calls backup |

### Act Bosses

| Act | Boss | Gimmick |
|-----|------|---------|
| 1 | **IRON MIKE THE ENFORCER** | Throws shipping containers; full destructible arena |
| 2 | **MADAME CURVEBALL** | Music-synced attacks; disco ball hazard |
| 3 | **COMMISSIONER KNUCKLEBALL** | Changes rules mid-fight ("no jumping", "no weapons") |
| 4 | **THE GRAND SLAM SYNDICATE** | All three previous bosses simultaneously; must split them up |

---

## 6. WORLD & LEVEL STRUCTURE

**12 stages across 4 acts — city by day, stadiums by night.**

```
ACT 1 – THE WAREHOUSE DISTRICT  (Day → Dusk)
  1-1  Riverside Loading Docks
  1-2  Back Alleys          [miniboss: The Closer]
  1-3  The Syndicate Depot  [boss: Iron Mike]

ACT 2 – THE NEON STRIP  (Night)
  2-1  The Strip / Bar Row
  2-2  Syndicate Casino     [indoor stage]
  2-3  The Diamond Club     [boss: Madame Curveball]

ACT 3 – THE BALLPARK  (Dawn)
  3-1  Stadium Approach / Tailgating Zone
  3-2  Dugouts & Locker Room
  3-3  The Field            [boss: Commissioner Knuckleball]

ACT 4 – GRAND SLAM TOWER  (Night)
  4-1  Tower Lobby & Concourse
  4-2  Executive Skybox Floor
  4-3  Rooftop Helipad      [final boss: The Syndicate, all 3]
```

**Level design philosophy:** Horizontal progression through 2–3 enemy wave arenas per stage. Vertical elements (stairs, platforms, rooftops) create positioning strategy. Every area tells the story of how the Syndicate corrupted baseball culture.

---

## 7. PROGRESSION SYSTEM

### XP & Levelling (Scott Pilgrim style)
- Each character has 10 levels. XP earned per hit, combo length, and stage clear.  
- Every 2 levels: new move or passive upgrade.  
- **Shared XP pool** in co-op — all active players level together.

### In-Stage Economy
Enemies drop coins, power-up bats (fire/lightning/ice), food for HP recovery, and baseball cards as collectibles.

### Shop (between stages)
Vintage raccoon shopkeeper sells temporary boosts, life stock, permanent passives, and cosmetic palette swaps.

---

## 8. VISUAL & AUDIO DESIGN

### Art Direction
- **Resolution:** 1920×1080 UI, 480×270 pixel-art gameplay (4× upscaled)  
- **Character style:** Expressive pixel art, exaggerated impact frames — existing moose/samurai assets set the bar  
- **Hit effects:** Scott Pilgrim onomatopoeia text ("CRACK!", "GRAND SLAM!"), screen-filling supers  
- **Backgrounds:** Layered parallax, rich detail — baseball graffiti, neon signs, stadium architecture  

### Audio Direction
- **Act 1:** Gritty hip-hop × funk (SoR4 energy)  
- **Act 2:** Synthwave neon  
- **Act 3:** Stadium rock / pump-up anthems  
- **Act 4:** Orchestral × electronic climax  
- **SFX:** Exaggerated bat cracks, crowd reactions, announcer one-liners ("STRIKE!", "HE'S OUTTA HERE!")  

---

## 9. TECHNICAL SPECIFICATION

### Current Stack (Phaser 3 Prototype)
The existing codebase already has: Player/Enemy state machines, Ball reflect system with co-op blast, procedural SoundEngine, WaveManager with 4 levels, global hit-pause. All solid foundations.

**Recommended Phaser 3 additions:**
- 2nd player input (keyboard + controller)
- Pitcher / Catcher AI archetypes
- Grand Slam Meter UI
- Sprite atlas rendering (replace procedural art with extracted PNGs)

### Recommended Full-Release Engine: Godot 4
Native 2D physics, state machine support, one-codebase cross-platform export, GodotSteam plugin for achievements/leaderboards.

### Asset Pipeline (current state)
```
sprites_moose_clean/   48 sprites — verified clean
sprites_samurai/       45 sprites — verified clean
sprites_bear/          available (procedural, needs art pass)
```

---

## 10. ROADMAP

| Milestone | Goal | ETA |
|-----------|------|-----|
| **M0** | Existing Phaser prototype | ✅ Done |
| **M1 – Prototype** | 2-player co-op, Moose + Samurai playable, 1 full stage, 3 enemy types | 6 weeks |
| **M2 – Vertical Slice** | 3 characters, Act 1 complete, full HUD, OST Act 1 | 4 months |
| **M3 – Alpha** | All 4 acts, 6 characters, online co-op, full enemy roster | 8 months |
| **M4 – Beta** | All 8 characters, polish, accessibility, achievements | 10 months |
| **M5 – Ship** | Steam release + DLC roadmap | 12 months |

---

## 11. INSPIRATIONS AT A GLANCE

| Game | What We Take |
|------|-------------|
| *Streets of Rage 4* | Hit-feel, combo depth, juggle system, art direction quality bar |
| *TMNT: Shredder's Revenge* | Roster balance, co-op specials, accessibility |
| *River City Girls 2* | Breakable environments, shop system, humour |
| *Turtles in Time* | Slapstick physics, screen-throw mechanic |
| *Double Dragon* | Grab/throw co-op, enemy weapon pickup |
| *Scott Pilgrim vs. the World* | XP system, coin drops, onomatopoeia effects, over-the-top supers |
| *Final Fight* | Power/speed/all-round character archetypes |
| *Battletoads* | Environmental hazards and level gimmicks |

---

*Document version 0.1 — Baseball Warriors GDD, June 2026*

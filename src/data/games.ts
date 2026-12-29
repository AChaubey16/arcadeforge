export type GameCategory =
  | "Car & Drift"
  | "Skill & Platform"
  | "Puzzle & Merge"
  | "Endless Runner"
  | ".io & Action";

export type SidebarFilter = "all" | "trending" | GameCategory;

export interface GamePalette {
  primary: string;
  secondary: string;
  accent: string;
  bgStart: string;
  bgEnd: string;
}

export interface GameControls {
  desktop: { key: string; action: string }[];
  mobile: { gesture: string; action: string }[];
  summary: string;
}

export interface GameItem {
  id: string;
  slug: string;
  title: string;
  shortTagline: string;
  category: GameCategory;
  tags: string[];
  featuredSize: "1x1" | "2x2" | "2x1";
  badge?: "HOT" | "NEW" | "TOP";
  playable: boolean;
  releaseLabel?: string;
  trending?: boolean;
  rating: string;
  plays: string;
  controls: GameControls;
  description: string;
  overviewParagraphs: string[];
  howToPlay: string[];
  mechanics: { title: string; detail: string }[];
  proTips: string[];
  palette: GamePalette;
}

export const SITE_URL = "https://arcadeforge.pages.dev";
export const SITE_NAME = "ARCADEFORGE";

export const CATEGORIES: { id: SidebarFilter; label: string; shortLabel: string; description: string }[] = [
  { id: "all", label: "All Games", shortLabel: "All", description: "Every original HTML5 title in the ArcadeForge catalog." },
  { id: "trending", label: "Trending", shortLabel: "Trending", description: "Most-played browser hits climbing the leaderboards right now." },
  { id: "Car & Drift", label: "Car & Drift", shortLabel: "Drift", description: "Precision cornering, isometric sky-tracks, and arcade speed." },
  { id: "Skill & Platform", label: "Skill & Platform", shortLabel: "Platform", description: "Tight jumps, timing puzzles, and mischievous trap gauntlets." },
  { id: "Puzzle & Merge", label: "Puzzle & Merge", shortLabel: "Puzzle", description: "Tactile block clears, hex cascades, and high-score logic loops." },
  { id: "Endless Runner", label: "Endless Runner", shortLabel: "Runner", description: "Zero-latency reflex corridors engineered for one more run." },
  { id: ".io & Action", label: ".io & Action", shortLabel: "Action", description: "Fast arena slicing, plasma duels, and score-attack chaos." },
];

export const GAMES: GameItem[] = [
  {
    id: "af-001",
    slug: "neon-drift-skyline",
    title: "Neon Drift: Skyline",
    shortTagline: "Isometric synthwave drifting across floating sky-bridges",
    category: "Car & Drift",
    tags: ["drift", "synthwave", "endless", "one-button", "skins", "3d-isometric"],
    featuredSize: "2x2",
    badge: "HOT",
    playable: true,
    trending: true,
    rating: "4.9",
    plays: "418K",
    palette: {
      primary: "#6366F1",
      secondary: "#06B6D4",
      accent: "#F43F5E",
      bgStart: "#1E1145",
      bgEnd: "#0B0D14",
    },
    controls: {
      summary: "Hold Space / Click / Touch to drift right; release to drift left along the sky-bridge.",
      desktop: [
        { key: "SPACE / Hold Left Click", action: "Drift Right along +X sky-bridges" },
        { key: "Release", action: "Counter-drift Left along +Y sky-bridges" },
        { key: "P", action: "Pause / Resume the current run" },
        { key: "R", action: "Instant restart after a crash" },
        { key: "M", action: "Toggle procedural synthwave audio" },
      ],
      mobile: [
        { gesture: "Touch & Hold anywhere", action: "Engage right-side drift angle" },
        { gesture: "Lift finger", action: "Snap smoothly into left-side drift" },
        { gesture: "Tap HUD buttons", action: "Pause, mute, or switch car skins" },
      ],
    },
    description:
      "Master Razor-Sharp 90° and 45° Floating Sky-Bridges in Neon Drift: Skyline. Hold to slide right, release to snap left, chain glowing energy orbs, hit boost chevrons, and unlock 4 custom neon drift machines directly in your browser.",
    overviewParagraphs: [
      "Neon Drift: Skyline is an original isometric endless drift racer crafted by ArcadeForge for instant zero-download browser play. Set high above a shimmering synthwave metropolis that transitions seamlessly from warm sunset amber to electric midnight indigo, the game distills pure arcade drifting into a deceptively simple one-button reflex loop.",
      "Every sky-bridge is procedurally assembled from alternating 90-degree hairpin slabs and 45-degree diagonal causeways. Because there are no guardrails along the floating edge, surviving past the first hundred meters requires reading corner geometry early, feathering your drift angle, and balancing risky outer-apex slides against clean inside lines.",
      "Powered by a custom 60fps HTML5 Canvas renderer and a 100% procedural Web Audio API synthesizer, Neon Drift: Skyline generates real-time glowing tire skid-marks, directional drift sparks, sunset-to-midnight horizon gradients, dynamic camera shake, and a driving bass pulse—all running natively with zero external assets or installs.",
    ],
    howToPlay: [
      "Press Spacebar, click and hold the left mouse button, or press and hold anywhere on your mobile touchscreen to launch from the skyline starting pad.",
      "While holding the input, your car carves smoothly toward the right (+X) deck lane. Release the input to pivot seamlessly toward the left (+Y) deck lane.",
      "On 45-degree diagonal bridges, tap in a steady left-right rhythm to surf straight down the glowing center lane without clipping either edge.",
      "Drive through floating cyan energy orbs to build your Drift Combo multiplier and bank currency inside your browser's local garage.",
      "Hit animated golden chevron boost pads for a burst of speed, wider edge forgiveness, and bonus surge points.",
      "Spend your saved orbs in the Skin Garage to unlock four distinct machines: Apex Cyber, Solaris GT, Phantom Zero, and Void Hyper.",
    ],
    mechanics: [
      {
        title: "Dynamic Drift Multiplier",
        detail:
          "Each consecutive corner transition and orb pickup extends your combo timer and increases your active multiplier up to 5X. Letting the timer expire resets your bonus cleanly while preserving your earned orbs.",
      },
      {
        title: "Adaptive Speed & Sky Cycle",
        detail:
          "Forward velocity climbs gradually as your distance rises, shifting the backdrop through Dusk Rose, Electric Twilight, and Deep Midnight phases. Higher speeds reward bigger distance ticks per second.",
      },
      {
        title: "Local Skin Progression",
        detail:
          "Every collected orb is persisted safely in browser localStorage. Unlock Solaris GT (40 orbs), Phantom Zero (90 orbs), and Void Hyper (160 orbs) without creating an account or signing in.",
      },
    ],
    proTips: [
      "Start holding slightly before the painted apex chevron on 90-degree turns so your rear tires sweep smoothly around the inside corner instead of sliding over the outer drop-off.",
      "Never panic on diagonal 45-degree bridges: short, even taps keep your chassis locked dead-center while still generating micro-drift sparks for bonus score.",
      "Boost pads grant brief edge-protection magnetism, making them ideal opportunities to chase risky corner orbs placed slightly off the center line.",
      "Use the subtle audio cues—the rising pitch chime tells you when your combo multiplier is climbing, and the bandpass tire screech confirms your exact drift angle.",
    ],
  },
  {
    id: "af-002",
    slug: "blocky-neon-blast",
    title: "Blocky Neon Blast",
    shortTagline: "Tactile 8x8 glowing block puzzle with multi-line combos",
    category: "Puzzle & Merge",
    tags: ["puzzle", "blocks", "tetris-style", "combo", "relaxing"],
    featuredSize: "2x1",
    badge: "NEW",
    playable: true,
    trending: true,
    rating: "4.8",
    plays: "194K",
    palette: {
      primary: "#06B6D4",
      secondary: "#8B5CF6",
      accent: "#10B981",
      bgStart: "#0D2538",
      bgEnd: "#0E101C",
    },
    controls: {
      summary: "Click a glowing tray piece, then click any valid spot on the 8x8 neon grid to lock it in.",
      desktop: [
        { key: "Click Piece → Click Grid", action: "Select and place neon polyomino pieces" },
        { key: "Hover Grid", action: "Preview placement & highlighted line clears" },
        { key: "1 / 2 / 3", action: "Quick-select piece slots in the tray" },
      ],
      mobile: [
        { gesture: "Tap Tray Piece", action: "Arm the glowing block shape" },
        { gesture: "Tap Board Cell", action: "Snap the piece onto the 8x8 grid" },
      ],
    },
    description:
      "Clear full rows and columns on a vibrant 8x8 cyber grid in Blocky Neon Blast. Chain simultaneous horizontal and vertical wipes for explosive particle showers and huge combo multipliers.",
    overviewParagraphs: [
      "Blocky Neon Blast reimagines the classic 8x8 tray puzzle with crisp dark-arcade lighting, zero-latency click-and-tap placement, and satisfying procedural synth chords on every line wipe.",
      "You receive three neon polyomino shapes at a time. Place all three to refresh your tray. Unlike gravity-fed falling block games, you control the exact tempo—making Blocky Neon Blast equally great for calm strategic planning or frantic high-score combo hunting.",
      "Every cleared row or column triggers a bright shockwave, increments your Blast Streak, and scores exponentially higher when you wipe multiple lines in a single move.",
    ],
    howToPlay: [
      "Select one of the three available neon shapes from the bottom tray (or press keys 1, 2, or 3).",
      "Move your cursor or tap across the 8x8 board to inspect the translucent placement preview. Rows and columns that will clear light up immediately.",
      "Click or tap to drop the piece. Full horizontal rows and vertical columns shatter instantly into glowing particles.",
      "Clear at least one line every turn to grow your Combo Streak multiplier and chase a new local High Score.",
    ],
    mechanics: [
      {
        title: "Cross-Blast Multipliers",
        detail:
          "Completing a row and a column simultaneously awards massive cross-blast bonus points and plays a richer synth harmonic chord.",
      },
      {
        title: "Smart Game-Over Detection",
        detail:
          "The engine automatically checks every remaining piece against every open coordinate on the board so the run ends cleanly the moment no legal move remains.",
      },
    ],
    proTips: [
      "Always leave room for a 3x3 square block somewhere near the center—it is the most common run-ender if you pack the grid haphazardly.",
      "Hold off on clearing a single easy row if your next piece can create a simultaneous 2-line or 3-line Cross Blast for triple the score.",
      "Work from opposite corners inward to preserve long straight lanes for 4-block and 5-block beam pieces.",
    ],
  },
  {
    id: "af-003",
    slug: "troll-trap-dash",
    title: "Troll Trap Dash",
    shortTagline: "Devious neon platformer where the floor fights back",
    category: "Skill & Platform",
    tags: ["platformer", "troll", "trap", "skill", "hardcore"],
    featuredSize: "2x1",
    badge: "HOT",
    playable: true,
    trending: true,
    rating: "4.7",
    plays: "281K",
    palette: {
      primary: "#F43F5E",
      secondary: "#F59E0B",
      accent: "#6366F1",
      bgStart: "#321024",
      bgEnd: "#0E0D16",
    },
    controls: {
      summary: "Run and jump through 4 deceptive neon trap stages—expect fake floors and sneaky spikes!",
      desktop: [
        { key: "A / D or ← / →", action: "Move left and right" },
        { key: "W / ↑ / SPACE", action: "Jump over traps and gaps" },
        { key: "R", action: "Instant zero-lag respawn" },
      ],
      mobile: [
        { gesture: "On-screen ← / → pads", action: "Run precisely along ledges" },
        { gesture: "On-screen JUMP button", action: "Leap cleanly over hidden hazards" },
      ],
    },
    description:
      "Think you can trust a solid neon platform? Think again. Troll Trap Dash packs 4 handcrafted prank stages filled with collapsing tiles, surprise spikes, slippery gaps, and a finish door that runs away when you get close.",
    overviewParagraphs: [
      "Troll Trap Dash celebrates the hilarious unpredictability of classic rage-platformers while keeping restarts lightning-fast and controls razor crisp. Every stage looks completely straightforward—until the exact millisecond you commit to a jump.",
      "With zero wait time between deaths, every failure teaches you one sneaky trick. Memorize the collapsing floor triggers, bait the ambush spikes, and conquer all 4 stages in the fewest possible attempts to lock in your best Death Count score.",
    ],
    howToPlay: [
      "Use Arrow keys or A/D to run toward the glowing cyan portal door on the right edge of the arena.",
      "Press Spacebar, W, or Up Arrow to jump over visible gaps and crimson spike clusters.",
      "Watch carefully for subtle shimmer tells—certain tiles drop away the moment you touch them, and certain portals dodge aside when approached!",
      "Clear all four handcrafted stages to record your best completion score (fewer deaths = higher score).",
    ],
    mechanics: [
      {
        title: "Zero-Friction Respawns",
        detail:
          "Touching a trap blasts your neon cube into sparks and resets you instantaneously at the start pad so the rhythm stays funny and addictive instead of frustrating.",
      },
      {
        title: "4 Escalating Troll Stages",
        detail:
          "Stage 1 introduces collapsing bridges, Stage 2 adds pop-up ambush spikes, Stage 3 reverses expectations with a fleeing portal, and Stage 4 combines every trick into one final gauntlet.",
      },
    ],
    proTips: [
      "Tap lightly on suspected fake floors and step back immediately—most ambush traps trigger even from a glancing touch.",
      "On Stage 3, expect the exit portal to shift backward once before locking into place. Don't celebrate early!",
      "Feather your jump height with short taps to stay clear of low-hanging ceiling spikes.",
    ],
  },
  {
    id: "af-004",
    slug: "orbital-slice",
    title: "Orbital Slice",
    shortTagline: "Swipe plasma blades through glowing geometric energy cores",
    category: ".io & Action",
    tags: ["action", "slicer", "reflex", "arcade", "swipe"],
    featuredSize: "2x1",
    badge: "TOP",
    playable: true,
    trending: true,
    rating: "4.9",
    plays: "336K",
    palette: {
      primary: "#10B981",
      secondary: "#06B6D4",
      accent: "#F59E0B",
      bgStart: "#0B2926",
      bgEnd: "#0B0D14",
    },
    controls: {
      summary: "Swipe across the arena with your mouse or finger to split energy cores while dodging red mines.",
      desktop: [
        { key: "Move Mouse (while held or active)", action: "Slash with your glowing plasma ribbon" },
        { key: "Fast Sweeps", action: "Slice 3+ cores in one stroke for Mega Combos" },
      ],
      mobile: [
        { gesture: "Swipe / Drag finger", action: "Slice airborne energy cores cleanly in half" },
        { gesture: "Avoid Red Hazard Orbs", action: "Striking a pulsing mine costs a shield/run" },
      ],
    },
    description:
      "Carve glowing geometric energy cores in half with a silky plasma ribbon in Orbital Slice. Chain multi-core slash combos, catch rare golden prism cores, and avoid volatile red hazard mines across escalating arcade waves.",
    overviewParagraphs: [
      "Orbital Slice brings crisp arcade slicing physics to the browser with responsive pointer trails, dynamic split-half debris, glowing spark bursts, and escalating multi-core waves.",
      "Whether you prefer mouse precision on desktop or effortless multi-swipe play on mobile, every cut feels snappy and rewarding thanks to hitstop flashes, floating combo badges, and synthesized high-frequency plasma audio.",
    ],
    howToPlay: [
      "Click-and-drag (or simply sweep your cursor quickly / swipe on touchscreens) across the glowing neon cores launching from the bottom edge.",
      "Every sliced core splits into two tumbling halves with bright neon particles and awards points.",
      "Slice 3 or more cores in a single sweeping motion to trigger a MULTI-SLICE bonus multiplier.",
      "Avoid the pulsing crimson hazard mines marked with an X—slicing one detonates your shield immediately. You have 3 shields before the run ends.",
    ],
    mechanics: [
      {
        title: "Golden Prism Cores",
        detail:
          "Rare amber-gold diamond cores rocket higher and faster than standard shapes, rewarding 5X points and restoring intense combo momentum when sliced cleanly.",
      },
      {
        title: "Wave Intensity Scaling",
        detail:
          "As your score rises, launch cadence accelerates and deceptive arc paths mix hazard mines between tempting triple-core clusters.",
      },
    ],
    proTips: [
      "Wait until a cluster of glowing cores reaches the peak of its arc—they pause momentarily near apex, giving you an easy 3X or 4X sweep.",
      "Keep your slashes compact inside the upper half of the screen so you never accidentally swipe straight into a mine emerging from the bottom.",
      "Golden prisms are worth chasing, but only if you confirm no red mine shares the exact same tangent line.",
    ],
  },
  // ---- 8 Scheduled / Coming-Soon Arcade Tiles ----
  {
    id: "af-005",
    slug: "velocity-tunnel-3d",
    title: "Velocity Tunnel 3D",
    shortTagline: "Hyper-speed octagonal tube dodging at Mach neon",
    category: "Endless Runner",
    tags: ["runner", "3d", "tunnel", "reflex", "speed"],
    featuredSize: "2x1",
    badge: "TOP",
    playable: false,
    releaseLabel: "Next Drop",
    trending: true,
    rating: "4.8",
    plays: "Soon",
    palette: {
      primary: "#8B5CF6",
      secondary: "#EC4899",
      accent: "#06B6D4",
      bgStart: "#220F3E",
      bgEnd: "#0B0D14",
    },
    controls: {
      summary: "Rotate the entire tunnel left or right to thread through glowing barrier gates.",
      desktop: [
        { key: "A / D or ← / →", action: "Roll around the octagonal tunnel walls" },
      ],
      mobile: [
        { gesture: "Tap Left / Right half", action: "Spin smoothly between safe lanes" },
      ],
    },
    description:
      "Hurtling through a rotating wireframe hyper-tunnel, Velocity Tunnel 3D challenges your spatial reflexes with shifting laser barriers, gravity-inversion checkpoints, and escalating synthwave tempos.",
    overviewParagraphs: [
      "Velocity Tunnel 3D is currently in final tuning inside the ArcadeForge lab. Built with zero external 3D engines, it renders crisp perspective rings directly on HTML5 Canvas at a locked 60 frames per second.",
      "Expect pulsing audio-reactive walls, clean lane telegraphing, and instant browser restarts engineered for ultra-fast sessions on both desktop and mobile hardware.",
    ],
    howToPlay: [
      "Steer left or right around the 8-sided tunnel interior to line up with open neon gates.",
      "Pass through consecutive center chevrons to charge your hyper-multiplier.",
      "Survive sector transitions as the tunnel shifts hue and rotation velocity.",
    ],
    mechanics: [
      { title: "Sector Escalation", detail: "Every 30 seconds the tunnel accelerates and introduces rotating dual-ring barriers." },
    ],
    proTips: [
      "Keep your focus near the vanishing point rather than right next to your ship so you read barrier openings a full second earlier.",
    ],
  },
  {
    id: "af-006",
    slug: "cyber-snake-arena",
    title: "Cyber Snake Arena",
    shortTagline: "Cut off rival neon serpents in a glowing grid arena",
    category: ".io & Action",
    tags: ["io", "snake", "arena", "boost", "action"],
    featuredSize: "2x1",
    badge: "NEW",
    playable: false,
    releaseLabel: "Coming Soon",
    rating: "4.6",
    plays: "Soon",
    palette: {
      primary: "#06B6D4",
      secondary: "#10B981",
      accent: "#6366F1",
      bgStart: "#0B2430",
      bgEnd: "#0B0D14",
    },
    controls: {
      summary: "Guide your glowing serpent with your cursor and boost to trap rival bots.",
      desktop: [{ key: "Mouse / Arrows + Hold Click", action: "Steer and trigger plasma boost" }],
      mobile: [{ gesture: "Virtual Joystick + Boost", action: "Outmaneuver rival serpents" }],
    },
    description:
      "Fast-paced single-player and smart-bot .io arena action where sharp cutoffs burst rival serpents into luminous energy trails you can absorb.",
    overviewParagraphs: [
      "Cyber Snake Arena brings classic glowing serpent battles into a silky, zero-lag static HTML5 package powered by smart AI opponents that flank, dodge, and compete for central energy cores.",
    ],
    howToPlay: ["Steer with your pointer or arrow keys.", "Collect energy dots to grow longer.", "Force rivals to collide into your luminous body to harvest their massive energy trail."],
    mechanics: [{ title: "Risk-Reward Boost", detail: "Boosting burns a small slice of your tail length in exchange for dramatic intercept speed." }],
    proTips: ["Coil loosely around smaller energy fields to bait aggressive bots into cutting straight into your trail."],
  },
  {
    id: "af-007",
    slug: "hex-merge-pulse",
    title: "Hex Merge Pulse",
    shortTagline: "Chain glowing hexagonal numbers into massive fusions",
    category: "Puzzle & Merge",
    tags: ["merge", "hex", "puzzle", "numbers", "zen"],
    featuredSize: "1x1",
    playable: false,
    releaseLabel: "Coming Soon",
    rating: "4.7",
    plays: "Soon",
    palette: {
      primary: "#F59E0B",
      secondary: "#EF4444",
      accent: "#FDE047",
      bgStart: "#2B1E0E",
      bgEnd: "#0B0D14",
    },
    controls: {
      summary: "Place numbered hex clusters and merge three or more identical values.",
      desktop: [{ key: "Click & Drag", action: "Drop hexagonal tiles onto the honeycomb" }],
      mobile: [{ gesture: "Drag & Release", action: "Snap tiles into glowing merge slots" }],
    },
    description:
      "A soothing yet tactical honeycomb merge puzzler where three matching numbers fuse into a pulsing higher-tier gem with radial blast waves.",
    overviewParagraphs: [
      "Hex Merge Pulse pairs crisp geometric clarity with rewarding cascade physics. Plan multi-step chain fusions to keep the honeycomb board breathing and push past tier 2048.",
    ],
    howToPlay: ["Drop paired hex tiles onto adjacent matching values.", "Match 3+ identical hexes to fuse upward.", "Build high-value cores to unlock radial clearing pulses."],
    mechanics: [{ title: "Chain Pulse Clears", detail: "Fusing a maximum-tier crown tile clears all neighboring tiles for an explosive score spike." }],
    proTips: ["Keep your highest numbers anchored along the bottom rim so mid-tier pairs flow naturally into them."],
  },
  {
    id: "af-008",
    slug: "rooftop-parkour-x",
    title: "Rooftop Parkour X",
    shortTagline: "Momentum vaults across rain-slick neon skyscrapers",
    category: "Skill & Platform",
    tags: ["parkour", "rooftop", "platform", "momentum"],
    featuredSize: "1x1",
    badge: "HOT",
    playable: false,
    releaseLabel: "Coming Soon",
    rating: "4.8",
    plays: "Soon",
    palette: {
      primary: "#EC4899",
      secondary: "#6366F1",
      accent: "#22D3EE",
      bgStart: "#2C102E",
      bgEnd: "#0B0D14",
    },
    controls: {
      summary: "Time your jump, slide, and ledge-vault to preserve blazing rooftop speed.",
      desktop: [{ key: "Space / ↓", action: "Jump over gaps and slide beneath vents" }],
      mobile: [{ gesture: "Swipe Up / Down", action: "Vault and power-slide across skylines" }],
    },
    description:
      "Sprint, vault, and slide across dusk-lit futuristic rooftops while building unstoppable flow momentum and chasing gold medal split times.",
    overviewParagraphs: [
      "Rooftop Parkour X emphasizes crisp landing forgiveness and rhythmic momentum boosts. Land smoothly at the right edge of a ledge to explode into a cyan speed burst.",
    ],
    howToPlay: ["Press Space to jump gaps.", "Hold Down to slide beneath overhead HVAC units.", "Chain clean landings to keep your speed gauge glowing."],
    mechanics: [{ title: "Flow Momentum", detail: "Perfect ledge-edge vaults add bonus speed and unlock higher upper-deck routes." }],
    proTips: ["Wait for the rooftop light strip before jumping to maximize horizontal vault distance."],
  },
  {
    id: "af-009",
    slug: "turbo-drift-touge",
    title: "Turbo Drift Touge",
    shortTagline: "Midnight mountain hairpins and tandem drift scoring",
    category: "Car & Drift",
    tags: ["drift", "touge", "car", "mountain", "racing"],
    featuredSize: "1x1",
    playable: false,
    releaseLabel: "Coming Soon",
    rating: "4.7",
    plays: "Soon",
    palette: {
      primary: "#F97316",
      secondary: "#6366F1",
      accent: "#38BDF8",
      bgStart: "#2D1810",
      bgEnd: "#0B0D14",
    },
    controls: {
      summary: "Initiate weight-transfer drifts through sweeping downhill switchbacks.",
      desktop: [{ key: "A / D + Space", action: "Steer and feather handbrake drift" }],
      mobile: [{ gesture: "Left / Right + Drift button", action: "Hold wide clipping angles" }],
    },
    description:
      "Carve fog-shrouded midnight mountain switchbacks with tuned arcade physics, clipping-point gates, and glowing tail-light ribbons.",
    overviewParagraphs: [
      "Turbo Drift Touge expands the ArcadeForge driving engine from sky-bridges into winding downhill mountain passes with elevation parallax and dynamic headlight cones.",
    ],
    howToPlay: ["Approach corners wide, tap handbrake to kick the tail out, and counter-steer cleanly past every glowing apex marker."],
    mechanics: [{ title: "Clipping Zone Bonus", detail: "Brushing your bumper close to outer neon guardrails multiplies your active drift chain." }],
    proTips: ["Release handbrake just before the mid-corner transition so your momentum carries cleanly into the next switchback."],
  },
  {
    id: "af-010",
    slug: "plasma-pong-overdrive",
    title: "Plasma Pong Overdrive",
    shortTagline: "High-voltage curve shots and laser paddle powerups",
    category: ".io & Action",
    tags: ["pong", "arcade", "reflex", "neon", "versus"],
    featuredSize: "1x1",
    playable: false,
    releaseLabel: "Coming Soon",
    rating: "4.5",
    plays: "Soon",
    palette: {
      primary: "#38BDF8",
      secondary: "#6366F1",
      accent: "#F43F5E",
      bgStart: "#0D1E3A",
      bgEnd: "#0B0D14",
    },
    controls: {
      summary: "Move your paddle swiftly to impart spin and fire overdrive curveballs.",
      desktop: [{ key: "Mouse / W & S", action: "Track the plasma orb and curve shots" }],
      mobile: [{ gesture: "Drag Paddle", action: "Deflect high-speed rallies" }],
    },
    description:
      "Supercharged arcade table tennis featuring curve-spin physics, multiball energy rifts, and escalating AI champions.",
    overviewParagraphs: [
      "Plasma Pong Overdrive transforms the oldest video game concept into a blistering neon rally packed with charge meters, wall ricochets, and micro-screen shake.",
    ],
    howToPlay: ["Strike the orb while moving laterally to bend its trajectory.", "Fill your overdrive bar and smash through AI defenses."],
    mechanics: [{ title: "Velocity Curve", detail: "Faster paddle swings bend the orb trajectory sharply, keeping rallies unpredictable." }],
    proTips: ["Return shots diagonally off the top and bottom energy rails to stretch the AI paddle out of position."],
  },
  {
    id: "af-011",
    slug: "gravity-flip-runner",
    title: "Gravity Flip Runner",
    shortTagline: "Invert ceiling and floor gravity at blazing light-speed",
    category: "Endless Runner",
    tags: ["gravity", "runner", "endless", "sci-fi"],
    featuredSize: "1x1",
    badge: "NEW",
    playable: false,
    releaseLabel: "Coming Soon",
    rating: "4.6",
    plays: "Soon",
    palette: {
      primary: "#14B8A6",
      secondary: "#6366F1",
      accent: "#FBBF24",
      bgStart: "#0C292C",
      bgEnd: "#0B0D14",
    },
    controls: {
      summary: "Tap once to invert gravity and snap cleanly between ceiling and floor tracks.",
      desktop: [{ key: "Space / Click", action: "Flip gravity instantly" }],
      mobile: [{ gesture: "Tap Anywhere", action: "Swap between upper and lower rails" }],
    },
    description:
      "Race through a sleek orbital research corridor where a single tap reverses gravity, dodging laser barriers and riding speed rings.",
    overviewParagraphs: [
      "Gravity Flip Runner pairs effortless one-button input with clever dual-lane obstacle choreography that escalates seamlessly into frantic high-speed flow.",
    ],
    howToPlay: ["Tap to swap between the floor and ceiling.", "Collect cyan stabilizers to slow time briefly during dense laser sections."],
    mechanics: [{ title: "Phase Gates", detail: "Passing through vertical rings flips gravity automatically while granting bonus points." }],
    proTips: ["Flip slightly early—momentum carries you diagonally forward across wide energy pits."],
  },
  {
    id: "af-012",
    slug: "quantum-brick-breaker",
    title: "Quantum Brick Breaker",
    shortTagline: "Shatter neon prism shields with multiplying plasma balls",
    category: "Puzzle & Merge",
    tags: ["breaker", "bricks", "arcade", "physics"],
    featuredSize: "1x1",
    playable: false,
    releaseLabel: "Coming Soon",
    rating: "4.7",
    plays: "Soon",
    palette: {
      primary: "#A855F7",
      secondary: "#06B6D4",
      accent: "#F43F5E",
      bgStart: "#241238",
      bgEnd: "#0B0D14",
    },
    controls: {
      summary: "Slide your energy paddle and angle shots into multiplying prism walls.",
      desktop: [{ key: "Mouse / ← →", action: "Aim and launch plasma spheres" }],
      mobile: [{ gesture: "Drag Paddle", action: "Catch powerups and keep orbs airborne" }],
    },
    description:
      "A crisp, luminous reboot of classic brick-breaking with laser-splitting prisms, chain-detonation cubes, and 100+ wave layouts.",
    overviewParagraphs: [
      "Quantum Brick Breaker brings silky physics bounces, harmonic impact chimes, and explosive multi-ball chaos directly to your browser tab.",
    ],
    howToPlay: ["Launch your plasma orb into the neon brick matrix.", "Catch falling capsules to trigger multiball, wide paddle, and piercing laser beams."],
    mechanics: [{ title: "Harmonic Combo Scale", detail: "Every consecutive brick hit climbs a musical scale without repeating a jarring buzz." }],
    proTips: ["Carve a narrow tunnel up one side wall so your plasma balls bounce wildly above the upper brick layer."],
  },
];

export function getGameBySlug(slug: string): GameItem | undefined {
  return GAMES.find((g) => g.slug === slug);
}

export function getRelatedGames(current: GameItem, count = 4): GameItem[] {
  const others = GAMES.filter((g) => g.slug !== current.slug);
  const sameCategory = others.filter((g) => g.category === current.category);
  const playableFirst = others.filter((g) => g.playable && g.category !== current.category);
  const rest = others.filter((g) => !g.playable && g.category !== current.category);
  return [...sameCategory, ...playableFirst, ...rest].slice(0, count);
}

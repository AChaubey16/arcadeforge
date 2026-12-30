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
  { id: "all", label: "All Games", shortLabel: "All", description: "30 original, instant-play HTML5 games in the ArcadeForge catalog." },
  { id: "trending", label: "Trending", shortLabel: "Trending", description: "Most-played browser hits climbing the leaderboards right now." },
  { id: "Car & Drift", label: "Car & Drift", shortLabel: "Drift", description: "Precision cornering, highway weaving, stunt jumps, and drift parking." },
  { id: "Skill & Platform", label: "Skill & Platform", shortLabel: "Platform", description: "Tight jumps, archers, rooftop vaults, hoops, and prank traps." },
  { id: "Puzzle & Merge", label: "Puzzle & Merge", shortLabel: "Puzzle", description: "Suika fruit drops, jewel blocks, bubble pops, hex merges, and 2048." },
  { id: "Endless Runner", label: "Endless Runner", shortLabel: "Runner", description: "Zero-latency tunnels, neon subways, alpine snowballs, and space shooters." },
  { id: ".io & Action", label: ".io & Action", shortLabel: "Action", description: "Black holes, horde survival, territory turf, snakes, and neon slicing." },
];

type SeedSpec = {
  id: string;
  slug: string;
  title: string;
  shortTagline: string;
  category: GameCategory;
  tags: string[];
  featuredSize: "1x1" | "2x2" | "2x1";
  badge?: "HOT" | "NEW" | "TOP";
  trending?: boolean;
  rating: string;
  plays: string;
  palette: GamePalette;
  summary: string;
  desktop: { key: string; action: string }[];
  mobile: { gesture: string; action: string }[];
  tips: string[];
};

function buildGame(s: SeedSpec): GameItem {
  return {
    id: s.id,
    slug: s.slug,
    title: s.title,
    shortTagline: s.shortTagline,
    category: s.category,
    tags: s.tags,
    featuredSize: s.featuredSize,
    badge: s.badge,
    playable: true,
    trending: s.trending,
    rating: s.rating,
    plays: s.plays,
    palette: s.palette,
    controls: {
      summary: s.summary,
      desktop: s.desktop,
      mobile: s.mobile,
    },
    description: `${s.title} — ${s.shortTagline}. Play free instantly in your browser on desktop or mobile with zero downloads and local high-score saves.`,
    overviewParagraphs: [
      `${s.title} is an original ${s.category.toLowerCase()} game crafted by ArcadeForge for crisp 60fps zero-download browser play. Built directly in TypeScript and HTML5 Canvas with procedural Web Audio SFX, it launches immediately on desktop Chromebooks, laptops, tablets, and mobile phones.`,
      `${s.shortTagline}. Every round delivers snappy controls, glowing particle feedback, combo scoring, and automatic personal-best saving via browser localStorage—no account or sign-up required.`,
    ],
    howToPlay: [
      `Press Play Now to launch ${s.title} directly in Theater Mode.`,
      s.summary,
      "Chain clean moves, pickups, and combos to climb your personal high score tracked in the top utility bar.",
      "Use the bottom utility bar anytime to pause, restart instantaneously, toggle audio, or go fullscreen.",
    ],
    mechanics: [
      { title: "Instant Arcade Flow", detail: "Zero loading walls or menus between rounds—restart in under a tenth of a second to chase one more personal best." },
      { title: "Procedural Audio & Juice", detail: "Synthesized Web Audio chimes, impacts, and visual shockwaves respond dynamically to every combo and streak." },
      { title: "Local High-Score Persistence", detail: "Your best score saves automatically in browser localStorage and updates live in the top ArcadeForge utility bar." },
    ],
    proTips: s.tips,
  };
}

const RAW_GAMES: SeedSpec[] = [
  // ================= CAR & DRIFT (6) =================
  {
    id: "af-001", slug: "neon-drift-skyline", title: "Neon Drift: Skyline",
    shortTagline: "Isometric synthwave drifting across floating sky-bridges with 4 unlockable car skins",
    category: "Car & Drift", tags: ["drift", "synthwave", "endless", "one-button", "skins"],
    featuredSize: "2x2", badge: "HOT", trending: true, rating: "4.9", plays: "418K",
    palette: { primary: "#6366F1", secondary: "#06B6D4", accent: "#F43F5E", bgStart: "#1E1145", bgEnd: "#0B0D14" },
    summary: "Hold Space / Click / Touch to drift right; release to drift left along 90° and 45° sky-bridges.",
    desktop: [{ key: "SPACE / Hold Click", action: "Drift Right along +X bridges" }, { key: "Release", action: "Counter-drift Left along +Y bridges" }, { key: "R", action: "Quick restart" }],
    mobile: [{ gesture: "Touch & Hold", action: "Slide right" }, { gesture: "Release", action: "Snap left" }],
    tips: ["Start turning slightly before each painted apex chevron so your rear tires sweep smoothly.", "Use steady taps on 45° diagonal bridges to stay dead-center.", "Unlock Solaris GT, Phantom Zero, and Void Hyper using saved energy orbs."],
  },
  {
    id: "af-009", slug: "turbo-drift-touge", title: "Turbo Drift Touge",
    shortTagline: "Midnight mountain switchback drifting with tire smoke and glowing headlight beams",
    category: "Car & Drift", tags: ["drift", "touge", "mountain", "car"],
    featuredSize: "1x1", badge: "HOT", trending: true, rating: "4.8", plays: "204K",
    palette: { primary: "#F97316", secondary: "#DC2626", accent: "#FDE047", bgStart: "#1E1B4B", bgEnd: "#0B0D14" },
    summary: "Steer left or right to slide around endless misty mountain hairpin bends without leaving the asphalt.",
    desktop: [{ key: "← / → or A / D", action: "Carve and hold sideways drifts" }],
    mobile: [{ gesture: "Tap Left / Right", action: "Sweep through switchbacks" }],
    tips: ["Hold gentle counter-steering inputs to stay centered while racking up slide bonus points.", "Anticipate double-S hairpins as speed climbs past 400 MPH."],
  },
  {
    id: "af-013", slug: "highway-rush-nitro", title: "Highway Rush Nitro",
    shortTagline: "Sunlit coastal traffic weaver with nitro flame boosts and near-miss combos",
    category: "Car & Drift", tags: ["traffic", "nitro", "highway", "racing"],
    featuredSize: "1x1", badge: "NEW", trending: true, rating: "4.8", plays: "176K",
    palette: { primary: "#EF4444", secondary: "#3B82F6", accent: "#38BDF8", bgStart: "#0EA5E9", bgEnd: "#1E293B" },
    summary: "Weave across 4 expressway lanes, skim traffic for near-miss bonuses, and hold Space for blue nitro!",
    desktop: [{ key: "← / → or A / D", action: "Switch lanes cleanly" }, { key: "Hold SPACE / W", action: "Fire Nitro boost" }],
    mobile: [{ gesture: "Tap Left / Right", action: "Steer through traffic gaps" }],
    tips: ["Near-misses reward +50 points—skim right past slower sedans to double your pace!", "Save nitro blasts for wide open dual-lane straightaways."],
  },
  {
    id: "af-014", slug: "monster-ramp-jump", title: "Monster Ramp Jump",
    shortTagline: "Physics stunt truck hill-climber with huge jumps, mid-air flips, and coin arcs",
    category: "Car & Drift", tags: ["stunt", "monster-truck", "physics", "hills"],
    featuredSize: "1x1", badge: "HOT", trending: true, rating: "4.9", plays: "289K",
    palette: { primary: "#FACC15", secondary: "#2563EB", accent: "#F97316", bgStart: "#38BDF8", bgEnd: "#4ADE80" },
    summary: "Throttle up hills, hold brake in mid-air to pull backflips, and land wheels-down for bonus points.",
    desktop: [{ key: "→ / D / SPACE", action: "Accelerate / Lean forward" }, { key: "← / A", action: "Brake / Backflip in air" }],
    mobile: [{ gesture: "Hold Right / Left", action: "Gas or Brake / Flip" }],
    tips: ["Let off gas just before landing a big flip so your suspension catches the slope flat.", "Backflips add +150 instant bonus points!"],
  },
  {
    id: "af-015", slug: "lane-switch-racer", title: "Lane Switch Racer",
    shortTagline: "Formula 3-lane turbo switcher with boost chevrons, oil slicks, and shield orbs",
    category: "Car & Drift", tags: ["formula", "lanes", "turbo", "dodge"],
    featuredSize: "1x1", rating: "4.6", plays: "132K",
    palette: { primary: "#2563EB", secondary: "#06B6D4", accent: "#FACC15", bgStart: "#1E3A8A", bgEnd: "#0F172A" },
    summary: "Snap cleanly between 3 lanes to dodge rivals and oil slicks while collecting shields and turbo pads.",
    desktop: [{ key: "← / → or A / D", action: "Snap left or right lane" }],
    mobile: [{ gesture: "Tap Left / Right", action: "Switch lanes immediately" }],
    tips: ["Always prioritize golden shield orbs—they absorb one rival or oil impact cleanly."],
  },
  {
    id: "af-016", slug: "park-master-drift", title: "Park Master Drift",
    shortTagline: "Rooftop drift parking challenge—slide cleanly into yellow bays past orange cones",
    category: "Car & Drift", tags: ["parking", "drift", "precision", "car"],
    featuredSize: "1x1", rating: "4.7", plays: "118K",
    palette: { primary: "#10B981", secondary: "#FACC15", accent: "#F97316", bgStart: "#334155", bgEnd: "#0F172A" },
    summary: "Steer your coupe into the glowing yellow parking bay and come to a gentle stop without clipping cones.",
    desktop: [{ key: "W / S or ↑ / ↓", action: "Accelerate & Reverse" }, { key: "A / D or ← / →", action: "Steer" }],
    mobile: [{ gesture: "Use keyboard controls", action: "Best with desktop arrows" }],
    tips: ["Feather reverse gently once inside the bay so you lock in the +200 parked bonus."],
  },

  // ================= PUZZLE & MERGE (6) =================
  {
    id: "af-002", slug: "blocky-neon-blast", title: "Blocky Neon Blast",
    shortTagline: "Tactile 8x8 glowing block puzzle with cross-blast line clears and streak combos",
    category: "Puzzle & Merge", tags: ["puzzle", "blocks", "combo", "relaxing"],
    featuredSize: "2x1", badge: "NEW", trending: true, rating: "4.8", plays: "194K",
    palette: { primary: "#06B6D4", secondary: "#8B5CF6", accent: "#10B981", bgStart: "#0D2538", bgEnd: "#0E101C" },
    summary: "Select one of three neon shapes from the tray and place it onto the 8x8 grid to wipe full rows and columns.",
    desktop: [{ key: "Click Piece → Click Grid", action: "Place shape" }, { key: "1 / 2 / 3", action: "Quick-select tray piece" }],
    mobile: [{ gesture: "Tap Tray → Tap Cell", action: "Snap neon blocks in place" }],
    tips: ["Always reserve a 3x3 open zone near the center.", "Trigger row + column Cross Blasts for huge multiplier surges."],
  },
  {
    id: "af-017", slug: "juicy-fruit-merge", title: "Juicy Fruit Merge",
    shortTagline: "Adorable Suika-style physics fruit drop—fuse pairs all the way to Giant Melon!",
    category: "Puzzle & Merge", tags: ["suika", "fruit", "merge", "physics", "cute"],
    featuredSize: "2x1", badge: "HOT", trending: true, rating: "4.9", plays: "392K",
    palette: { primary: "#EC4899", secondary: "#F59E0B", accent: "#22C55E", bgStart: "#FEF3C7", bgEnd: "#FBCFE8" },
    summary: "Aim left or right above the glass jar and click/tap to drop smiling fruits. Matching pairs merge bigger!",
    desktop: [{ key: "Move Mouse", action: "Aim drop line" }, { key: "Click", action: "Drop glossy fruit" }],
    mobile: [{ gesture: "Drag & Tap", action: "Position and drop fruit" }],
    tips: ["Nest bigger fruits on one side and tuck small cherries beside them for cascading chain merges."],
  },
  {
    id: "af-007", slug: "hex-merge-pulse", title: "Hex Merge Pulse",
    shortTagline: "Tap matching clusters of glowing jewel hexes to fuse upward into higher tiers",
    category: "Puzzle & Merge", tags: ["merge", "hex", "puzzle", "jewel"],
    featuredSize: "1x1", rating: "4.7", plays: "141K",
    palette: { primary: "#F59E0B", secondary: "#F43F5E", accent: "#FDE047", bgStart: "#2B1E0E", bgEnd: "#0B0D14" },
    summary: "Click or tap any connected cluster of 2+ matching hexagons to merge them into a higher-value gem.",
    desktop: [{ key: "Click Cluster", action: "Fuse matching adjacent hexes" }],
    mobile: [{ gesture: "Tap Cluster", action: "Merge and cascade tiles" }],
    tips: ["Wait for 4+ tile clusters—scoring scales quadratically with cluster size!"],
  },
  {
    id: "af-012", slug: "quantum-brick-breaker", title: "Quantum Brick Breaker",
    shortTagline: "Shatter translucent prism glass walls with exploding multiball plasma spheres",
    category: "Puzzle & Merge", tags: ["breaker", "bricks", "multiball", "arcade"],
    featuredSize: "1x1", rating: "4.7", plays: "152K",
    palette: { primary: "#A855F7", secondary: "#06B6D4", accent: "#EC4899", bgStart: "#241238", bgEnd: "#0B0D14" },
    summary: "Slide your neon paddle to bounce plasma orbs through glowing brick rows and trigger multiball drops.",
    desktop: [{ key: "Move Mouse", action: "Steer energy paddle" }],
    mobile: [{ gesture: "Drag Horizontally", action: "Deflect orbs & catch angles" }],
    tips: ["Carve a vertical gap up one edge so your orbs bounce wildly above the upper row."],
  },
  {
    id: "af-018", slug: "bubble-pop-storm", title: "Bubble Pop Storm",
    shortTagline: "Aim glossy soap-gem bubbles to pop giant clusters with wall bank shots",
    category: "Puzzle & Merge", tags: ["bubble", "shooter", "match-3", "casual"],
    featuredSize: "1x1", badge: "NEW", trending: true, rating: "4.8", plays: "245K",
    palette: { primary: "#EC4899", secondary: "#3B82F6", accent: "#FACC15", bgStart: "#1E1B4B", bgEnd: "#312E81" },
    summary: "Aim with the dotted laser sight and click/tap to fire bubbles. Connect 3+ matching colors to burst!",
    desktop: [{ key: "Move Mouse", action: "Aim bank shot" }, { key: "Click", action: "Fire bubble" }],
    mobile: [{ gesture: "Drag & Tap", action: "Aim and pop clusters" }],
    tips: ["Bank tricky shots off the side walls to reach high matching clusters!"],
  },
  {
    id: "af-019", slug: "prism-2048-slide", title: "Prism 2048 Slide",
    shortTagline: "Ultra-glossy neon 2048 puzzle with glowing powers-of-two glass tiles",
    category: "Puzzle & Merge", tags: ["2048", "numbers", "logic", "slide"],
    featuredSize: "1x1", badge: "TOP", rating: "4.8", plays: "212K",
    palette: { primary: "#7C3AED", secondary: "#06B6D4", accent: "#FACC15", bgStart: "#0F172A", bgEnd: "#171530" },
    summary: "Slide all tiles in one direction to fuse identical numbers together until you forge the golden 2048 prism.",
    desktop: [{ key: "Arrow Keys / WASD", action: "Slide & merge tiles" }],
    mobile: [{ gesture: "On-Screen Arrow Buttons", action: "Slide grid tiles" }],
    tips: ["Anchor your highest tile in one bottom corner and avoid sliding away from that edge."],
  },

  // ================= SKILL & PLATFORM (6) =================
  {
    id: "af-003", slug: "troll-trap-dash", title: "Troll Trap Dash",
    shortTagline: "Devious neon platformer where floors collapse and the exit door runs away",
    category: "Skill & Platform", tags: ["platformer", "troll", "trap", "skill"],
    featuredSize: "2x1", badge: "HOT", trending: true, rating: "4.7", plays: "281K",
    palette: { primary: "#F43F5E", secondary: "#F59E0B", accent: "#6366F1", bgStart: "#321024", bgEnd: "#0E0D16" },
    summary: "Run and jump across 4 sneaky prank stages—watch out for fake floors, pop-up spikes, and shy portals!",
    desktop: [{ key: "A / D or ← / →", action: "Run" }, { key: "SPACE / W / ↑", action: "Jump" }, { key: "R", action: "Instant respawn" }],
    mobile: [{ gesture: "On-screen ← / → / JUMP", action: "Leap past traps" }],
    tips: ["Tap questionable platforms lightly and pull back before jumping over them."],
  },
  {
    id: "af-008", slug: "rooftop-parkour-x", title: "Rooftop Parkour X",
    shortTagline: "Double-jump across rain-slick neon skyscrapers and vault every vent at speed",
    category: "Skill & Platform", tags: ["parkour", "rooftop", "runner", "double-jump"],
    featuredSize: "1x1", badge: "HOT", trending: true, rating: "4.8", plays: "227K",
    palette: { primary: "#EC4899", secondary: "#6366F1", accent: "#22D3EE", bgStart: "#2C102E", bgEnd: "#0B0D14" },
    summary: "Tap Space or Click to jump and double-jump across neon dusk skyscrapers without hitting rooftop vents.",
    desktop: [{ key: "SPACE / W / ↑", action: "Jump (press twice for double-jump)" }],
    mobile: [{ gesture: "Tap Anywhere", action: "Vault & double-jump" }],
    tips: ["Save your second jump until you see whether a tall hazard vent sits near the landing edge."],
  },
  {
    id: "af-020", slug: "sky-stack-tower", title: "Sky Stack Tower",
    shortTagline: "Drop glossy pastel slabs into the sunset clouds and chain PERFECT! combos",
    category: "Skill & Platform", tags: ["stack", "timing", "minimal", "tower"],
    featuredSize: "1x1", badge: "TOP", trending: true, rating: "4.9", plays: "308K",
    palette: { primary: "#14B8A6", secondary: "#F472B6", accent: "#F59E0B", bgStart: "#0D9488", bgEnd: "#FDE68A" },
    summary: "Tap Space or Click right when the sliding block aligns above the tower—overhang trims off cleanly!",
    desktop: [{ key: "SPACE / Click", action: "Drop current slab" }],
    mobile: [{ gesture: "Tap Anywhere", action: "Lock slab & slice overhang" }],
    tips: ["Chain 3 PERFECT drops in a row to start widening your slab back out!"],
  },
  {
    id: "af-021", slug: "flappy-jet-rush", title: "Flappy Jet Rush",
    shortTagline: "Thread a gleaming cyan hover-jet through emerald neon cavern laser gates",
    category: "Skill & Platform", tags: ["flappy", "jet", "reflex", "gates"],
    featuredSize: "1x1", rating: "4.6", plays: "164K",
    palette: { primary: "#06B6D4", secondary: "#10B981", accent: "#FDE047", bgStart: "#082F49", bgEnd: "#0B1120" },
    summary: "Tap Space or Click rhythmically to thrust upward through vertical neon laser gate openings.",
    desktop: [{ key: "SPACE / ↑ / Click", action: "Pulse hover-jet thrust" }],
    mobile: [{ gesture: "Tap Screen", action: "Fly cleanly through gates" }],
    tips: ["Stay in a calm lower-half cadence so you never accidentally clip upper gate lips."],
  },
  {
    id: "af-022", slug: "bow-duel-master", title: "Bow Duel Master",
    shortTagline: "Pull back, aim the parabolic trajectory, and nail moving bullseye targets",
    category: "Skill & Platform", tags: ["archery", "bow", "aim", "physics"],
    featuredSize: "1x1", badge: "HOT", rating: "4.8", plays: "198K",
    palette: { primary: "#F59E0B", secondary: "#EC4899", accent: "#22D3EE", bgStart: "#38BDF8", bgEnd: "#701A75" },
    summary: "Click-and-pull back anywhere to preview your dotted arrow arc, then release to strike the target.",
    desktop: [{ key: "Click & Pull Back", action: "Aim arc & power" }, { key: "Release", action: "Fire arrow" }],
    mobile: [{ gesture: "Drag Back & Release", action: "Launch arrow across valley" }],
    tips: ["Center gold bullseyes award +150 points—aim slightly ahead of where the target is moving!"],
  },
  {
    id: "af-023", slug: "chaos-hoops-dunk", title: "Chaos Hoops Dunk",
    shortTagline: "Neon rooftop basketball trickshots with backboard banks and fiery swish streaks",
    category: "Skill & Platform", tags: ["basketball", "dunk", "hoops", "sports"],
    featuredSize: "1x1", badge: "NEW", rating: "4.8", plays: "231K",
    palette: { primary: "#F97316", secondary: "#8B5CF6", accent: "#22D3EE", bgStart: "#1E1B4B", bgEnd: "#F97316" },
    summary: "Pull back to preview the parabolic shot arc, release to sink fiery rooftop hoops with 3 lives.",
    desktop: [{ key: "Pull Back & Release", action: "Shoot basketball" }],
    mobile: [{ gesture: "Drag Back & Lift", action: "Launch high-arc swish" }],
    tips: ["High rainbow arcs drop cleanly through the rim for huge multi-swish bonus points!"],
  },

  // ================= ENDLESS RUNNER (6) =================
  {
    id: "af-005", slug: "velocity-tunnel-3d", title: "Velocity Tunnel 3D",
    shortTagline: "Hyper-speed octagonal neon tube dodging in a banking starfighter",
    category: "Endless Runner", tags: ["runner", "3d", "tunnel", "speed"],
    featuredSize: "1x1", badge: "TOP", trending: true, rating: "4.8", plays: "263K",
    palette: { primary: "#8B5CF6", secondary: "#EC4899", accent: "#06B6D4", bgStart: "#220F3E", bgEnd: "#0B0D14" },
    summary: "Spin around the 8-sided hyper-tunnel walls to thread your starfighter cleanly through cyan gate openings.",
    desktop: [{ key: "← / → or A / D", action: "Rotate tunnel walls" }],
    mobile: [{ gesture: "Tap Left / Right Side", action: "Roll to open lane" }],
    tips: ["Watch the glowing vanishing point to line up two gates ahead!"],
  },
  {
    id: "af-024", slug: "subway-dash-neon", title: "Subway Dash Neon",
    shortTagline: "Pseudo-3D 3-lane metro runner—dodge oncoming neon trains, jump barriers, grab coins",
    category: "Endless Runner", tags: ["subway", "runner", "3d", "coins", "trains"],
    featuredSize: "2x1", badge: "HOT", trending: true, rating: "4.9", plays: "452K",
    palette: { primary: "#EC4899", secondary: "#6366F1", accent: "#FDE047", bgStart: "#831843", bgEnd: "#1E1B4B" },
    summary: "Switch across 3 glowing railway lanes, jump over barriers, roll beneath low hits, and stack coin arcs.",
    desktop: [{ key: "← / → or A / D", action: "Switch lanes" }, { key: "↑ / W / SPACE", action: "Jump" }, { key: "↓ / S", action: "Roll" }],
    mobile: [{ gesture: "On-screen ← / → / ↓ / JUMP", action: "Dodge trains & grab coins" }],
    tips: ["Jump onto clear tracks proactively whenever two neighboring lanes show oncoming train headlights."],
  },
  {
    id: "af-011", slug: "gravity-flip-runner", title: "Gravity Flip Runner",
    shortTagline: "Invert ceiling and floor gravity in one tap along magnetic sci-fi rails",
    category: "Endless Runner", tags: ["gravity", "runner", "one-button", "sci-fi"],
    featuredSize: "1x1", badge: "NEW", rating: "4.7", plays: "184K",
    palette: { primary: "#14B8A6", secondary: "#6366F1", accent: "#FBBF24", bgStart: "#0C292C", bgEnd: "#0B0D14" },
    summary: "Press Space or tap anywhere to flip gravity instantaneously between the magnetic ceiling and floor.",
    desktop: [{ key: "SPACE / ↑ / ↓ / Click", action: "Invert gravity" }],
    mobile: [{ gesture: "Tap Anywhere", action: "Swap ceiling/floor rails" }],
    tips: ["Flip half a second early—your forward momentum carries you diagonally around tall crimson barriers."],
  },
  {
    id: "af-025", slug: "snowball-rush-3d", title: "Snowball Rush 3D",
    shortTagline: "Carve downhill through pine trees & ice ramps while growing a giant snowball",
    category: "Endless Runner", tags: ["snowball", "alpine", "slalom", "winter"],
    featuredSize: "1x1", rating: "4.7", plays: "172K",
    palette: { primary: "#0EA5E9", secondary: "#BAE6FD", accent: "#F59E0B", bgStart: "#BAE6FD", bgEnd: "#F8FAFC" },
    summary: "Weave left and right downhill to dodge frosted pines, hit cyan boost ramps, and collect golden stars.",
    desktop: [{ key: "← / → or A / D", action: "Steer snowball" }],
    mobile: [{ gesture: "Drag Horizontally", action: "Carve between pine trees" }],
    tips: ["Look far down the slope as your snowball expands past 40 KG—gaps tighten fast!"],
  },
  {
    id: "af-026", slug: "orbit-jump-pulse", title: "Orbit Jump Pulse",
    shortTagline: "Hop spikes and snatch stars while orbiting a spinning neon cosmic planet",
    category: "Endless Runner", tags: ["orbit", "planet", "space", "one-button"],
    featuredSize: "1x1", rating: "4.6", plays: "145K",
    palette: { primary: "#A855F7", secondary: "#22D3EE", accent: "#F43F5E", bgStart: "#3B0764", bgEnd: "#070914" },
    summary: "Tap Space or Click to leap crimson surface spikes and scoop floating orbital stars around the sphere.",
    desktop: [{ key: "SPACE / ↑ / Click", action: "Jump off planet" }],
    mobile: [{ gesture: "Tap Screen", action: "Leap spikes & catch stars" }],
    tips: ["Jump just as you pass the bright side of the planet for rhythmic full-lap star chains."],
  },
  {
    id: "af-027", slug: "star-fighter-nova", title: "Star Fighter Nova",
    shortTagline: "Vertical plasma space shooter against alien drone swarms and dreadnought bosses",
    category: "Endless Runner", tags: ["shooter", "space", "galaga", "boss"],
    featuredSize: "1x1", badge: "TOP", trending: true, rating: "4.9", plays: "294K",
    palette: { primary: "#0EA5E9", secondary: "#F59E0B", accent: "#A855F7", bgStart: "#090B1F", bgEnd: "#1B1240" },
    summary: "Guide your starfighter horizontally—twin golden plasma cannons fire automatically against alien waves!",
    desktop: [{ key: "Move Mouse", action: "Fly & auto-fire twin lasers" }],
    mobile: [{ gesture: "Drag Fighter", action: "Line up shots on boss ships" }],
    tips: ["Prioritize fast purple drones at the flanks before finishing slow armored bosses."],
  },

  // ================= .IO & ACTION (6) =================
  {
    id: "af-004", slug: "orbital-slice", title: "Orbital Slice",
    shortTagline: "Swipe plasma blades through crystal energy cores while dodging crimson mines",
    category: ".io & Action", tags: ["action", "slicer", "reflex", "swipe"],
    featuredSize: "2x1", badge: "TOP", trending: true, rating: "4.9", plays: "336K",
    palette: { primary: "#10B981", secondary: "#06B6D4", accent: "#F59E0B", bgStart: "#0B2926", bgEnd: "#0B0D14" },
    summary: "Sweep across flying neon energy cores with your mouse or finger to split combos while dodging red mines.",
    desktop: [{ key: "Sweep Mouse", action: "Slash crystal cores" }],
    mobile: [{ gesture: "Swipe Finger", action: "Chain multi-slice combos" }],
    tips: ["Slice clusters near the apex of their arc for effortless 3X and 4X sweeps!"],
  },
  {
    id: "af-028", slug: "void-hole-io", title: "Void Hole.io",
    shortTagline: "Devour cones, cars, trees, and entire skyscrapers with your growing black hole",
    category: ".io & Action", tags: ["io", "hole", "city", "destroy", "arena"],
    featuredSize: "2x1", badge: "HOT", trending: true, rating: "4.9", plays: "412K",
    palette: { primary: "#6366F1", secondary: "#22D3EE", accent: "#FACC15", bgStart: "#1E293B", bgEnd: "#020617" },
    summary: "Steer your cosmic vortex across the sunny city grid before the 60s timer ends—everything smaller falls in!",
    desktop: [{ key: "Move Mouse", action: "Steer black hole" }],
    mobile: [{ gesture: "Drag Anywhere", action: "Swallow city props & towers" }],
    tips: ["Clear clusters of orange cones and cars in the first 15 seconds to balloon straight to skyscraper size."],
  },
  {
    id: "af-029", slug: "dino-survivor-wave", title: "Dino Survivor Wave",
    shortTagline: "Auto-firing horde survival—collect XP gems and stack spinning plasma blades",
    category: ".io & Action", tags: ["survivor", "dino", "waves", "roguelike", "action"],
    featuredSize: "2x1", badge: "TOP", trending: true, rating: "4.9", plays: "368K",
    palette: { primary: "#3B82F6", secondary: "#A855F7", accent: "#10B981", bgStart: "#121024", bgEnd: "#070914" },
    summary: "Move your armored cyber-dino to kite alien swarms while auto-blasters and orbiting blades shred them!",
    desktop: [{ key: "WASD / Arrow Keys", action: "Move & kite enemy waves" }],
    mobile: [{ gesture: "On-screen movement", action: "Best with desktop WASD" }],
    tips: ["Circle tightly around dropped green XP gems so every level-up unlocks an extra orbiting blade."],
  },
  {
    id: "af-006", slug: "cyber-snake-arena", title: "Cyber Snake Arena",
    shortTagline: "Cut off rival neon serpents in a glowing grid arena and steal their orb trails",
    category: ".io & Action", tags: ["io", "snake", "arena", "boost"],
    featuredSize: "1x1", badge: "NEW", trending: true, rating: "4.7", plays: "249K",
    palette: { primary: "#06B6D4", secondary: "#10B981", accent: "#F43F5E", bgStart: "#0B2430", bgEnd: "#0B0D14" },
    summary: "Guide your glowing serpent with your cursor and hold click/touch to boost and intercept AI rivals.",
    desktop: [{ key: "Move Mouse", action: "Steer serpent" }, { key: "Hold Click", action: "Plasma boost" }],
    mobile: [{ gesture: "Drag & Hold", action: "Turn and cut off rivals" }],
    tips: ["Boost sharply across a rival's nose to shatter them into a massive trail of glowing orbs."],
  },
  {
    id: "af-010", slug: "plasma-pong-overdrive", title: "Plasma Pong Overdrive",
    shortTagline: "High-voltage curve shots and laser rallies against an adaptive neon AI",
    category: ".io & Action", tags: ["pong", "air-hockey", "versus", "arcade"],
    featuredSize: "1x1", rating: "4.6", plays: "139K",
    palette: { primary: "#38BDF8", secondary: "#6366F1", accent: "#F43F5E", bgStart: "#0D1E3A", bgEnd: "#0B0D14" },
    summary: "Slide your paddle vertically to smash curve-spin plasma balls past the rival AI. First to 7 wins!",
    desktop: [{ key: "Move Mouse Vertically", action: "Track & curve plasma ball" }],
    mobile: [{ gesture: "Drag Vertically", action: "Deflect high-speed rallies" }],
    tips: ["Catch the ball near the outer tips of your paddle to bend steep cross-court angles."],
  },
  {
    id: "af-030", slug: "territory-turf-io", title: "Territory Turf.io",
    shortTagline: "Loop outside your base to paint giant cyan zones and beat the rival cube",
    category: ".io & Action", tags: ["io", "paper", "territory", "turf"],
    featuredSize: "1x1", badge: "NEW", trending: true, rating: "4.8", plays: "274K",
    palette: { primary: "#06B6D4", secondary: "#F43F5E", accent: "#FACC15", bgStart: "#F1F5F9", bgEnd: "#E2E8F0" },
    summary: "Leave your cyan territory, loop around unclaimed tiles, and return safely to claim huge turf blocks!",
    desktop: [{ key: "WASD / Arrow Keys", action: "Steer & close loops" }],
    mobile: [{ gesture: "Keyboard arrows", action: "Loop fast back to your base" }],
    tips: ["Take bite-sized loops whenever the coral rival wanders near your side of the map."],
  },
];

export const GAMES: GameItem[] = RAW_GAMES.map(buildGame);

export function getGameBySlug(slug: string): GameItem | undefined {
  return GAMES.find((g) => g.slug === slug);
}

export function getRelatedGames(current: GameItem, count = 8): GameItem[] {
  const others = GAMES.filter((g) => g.slug !== current.slug);
  const sameCategory = others.filter((g) => g.category === current.category);
  const rest = others.filter((g) => g.category !== current.category);
  return [...sameCategory, ...rest].slice(0, count);
}

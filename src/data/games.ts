export const SITE_NAME = "Bopzi";
/** Set NEXT_PUBLIC_SITE_URL at build time once the site has its own domain. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://arcadeforge.pages.dev").replace(/\/$/, "");
/** Shown on the contact page. Leave unset until the inbox really exists. */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "";
/**
 * Google AdSense for Games. Nothing loads and nothing is shown until
 * NEXT_PUBLIC_ADSENSE_PUB_ID is set at build time and the visitor accepts ads.
 */
export const PUB_ID = process.env.NEXT_PUBLIC_ADSENSE_PUB_ID || "";
export const ADS_BUILT = PUB_ID.startsWith("ca-pub-");

export interface Skin {
  id: string;
  name: string;
  cost: number;
  colors: [string, string];
}
export interface GameItem {
  slug: string;
  title: string;
  cats: CategoryId[];
  /** One line for cards and search results. */
  tagline: string;
  about: string[];
  controls: { keys: string; does: string }[];
  touch: string;
  tips: string[];
  /** Extra words people type when they want this kind of game. */
  search: string;
  /** Number of levels, for level-based games. */
  levels?: number;
  /** Restart straight after a crash instead of showing the score card. */
  quick?: boolean;
  unit: string;
  color: string;
  skins: Skin[];
}

export type CategoryId = "3d" | "driving" | "running" | "skill" | "puzzle" | "action";
export const CATEGORIES: { id: CategoryId; name: string; blurb: string; color: string }[] = [
  { id: "3d", name: "3D", blurb: "Free 3D games that run right in the browser: trains, slopes, snow, traffic and a very hungry hole.", color: "#2fa8ff" },
  { id: "driving", name: "Driving", blurb: "Free driving games: weave through traffic, shake off the police and get a truck over hills it has no business climbing.", color: "#ff5b2e" },
  { id: "running", name: "Endless", blurb: "Free endless runners. The speed goes up, the mistakes add up, and one more go is always one tap away.", color: "#ffb31a" },
  { id: "skill", name: "Skill", blurb: "Free skill games about timing, nerve and learning from a silly number of failures.", color: "#8a5bff" },
  { id: "puzzle", name: "Puzzle", blurb: "Free puzzle games with no timers: fit the blocks, merge the fruit, chase the combo.", color: "#23b26d" },
  { id: "action", name: "Action", blurb: "Free action games: archery duels, city-eating contests and car chases.", color: "#ff3d6e" },
];

const s = (id: string, name: string, cost: number, a: string, b: string): Skin => ({ id, name, cost, colors: [a, b] });

/** Order matters: it is the order of the home page mosaic. */
export const GAMES: GameItem[] = [
  {
    slug: "metro-dash", title: "Metro Dash", cats: ["3d", "running"], color: "#2fa8ff", unit: "points",
    tagline: "Sprint down the tracks, dodge the trains, grab every coin.",
    about: ["You have been spotted on the tracks, so run. Hop between three lanes, vault the barriers, slide under the signs and race up ramps to sprint along the train roofs, where most of the coins are.", "It speeds up the longer you last. Magnets pull coins in from other lanes and shields forgive one mistake."],
    controls: [{ keys: "← →", does: "Change lane" }, { keys: "↑ / Space", does: "Jump" }, { keys: "↓", does: "Slide" }],
    touch: "Swipe left or right to change lane, up to jump, down to slide.",
    tips: ["Look at the second obstacle, not the first.", "Roofs are safer than the ground and pay better.", "Slide in mid-air to drop fast."],
    search: "subway surfers runner train surf endless run temple", skins: [s("ziggy", "Ziggy", 0, "#ff5a36", "#2f55c8"), s("nova", "Nova", 150, "#12b886", "#ff4f9a"), s("frost", "Frost", 400, "#2f8bff", "#7ce7ff"), s("gold", "Goldie", 1000, "#ffc21a", "#171320")],
  },
  {
    slug: "traffic-rush-3d", title: "Traffic Rush 3D", cats: ["3d", "driving", "running"], color: "#ff5b2e", unit: "points",
    tagline: "Full throttle through rush hour. Near misses pay.",
    about: ["The road is full and your foot is down. Slip between cars and trucks, and shave past them for near-miss bonuses that build a combo and fill the nitro tank.", "Drive from day into night as the traffic gets thicker."],
    controls: [{ keys: "← →", does: "Steer" }, { keys: "↓", does: "Brake" }, { keys: "↑ / Space", does: "Nitro" }],
    touch: "Hold the left or right side of the screen to steer. Nitro fires by itself when the tank is full.",
    tips: ["Braking for half a second beats threading a gap that is closing.", "Near misses in a row multiply.", "Trucks hide cars. Give them room."],
    search: "racing limits highway car racer traffic drive nitro speed", skins: [s("blaze", "Blaze", 0, "#ff3b2f", "#ffffff"), s("volt", "Volt", 150, "#b6f000", "#171a22"), s("ocean", "Ocean", 300, "#1f7bff", "#ffd23f"), s("beast", "Beast", 600, "#ff9f1c", "#ffffff"), s("midnight", "Midnight", 1200, "#23263a", "#ff3b6b")],
  },
  {
    slug: "oops-level", title: "Oops Level", cats: ["skill"], color: "#e8213f", unit: "level", levels: 12, quick: true,
    tagline: "Just walk to the door. What could go wrong?",
    about: ["Twelve tiny rooms, each with one door. The floor falls, spikes wait for you to relax, and sometimes the door itself leaves.", "You will fail a lot and restart instantly. Every trap plays fair the second time, so remember where it got you."],
    controls: [{ keys: "← →", does: "Walk" }, { keys: "↑ / Space", does: "Jump (hold for higher)" }, { keys: "R", does: "Restart" }],
    touch: "Use the two arrows on the left to walk and the button on the right to jump.",
    tips: ["Tap for a short hop, hold for a full jump.", "If it looks easy, stop and wait a second.", "Clear a room first try for three stars."],
    search: "level devil troll trap platformer rage", skins: [s("imp", "Imp", 0, "#e8213f", "#ffd23f"), s("ghost", "Ghost", 60, "#ffffff", "#9cc4ff"), s("slime", "Slime", 120, "#5ed13c", "#d4ff3a"), s("void", "Void", 250, "#23203a", "#ff5ac8")],
  },
  {
    slug: "hole-city", title: "Hole City", cats: ["3d", "action"], color: "#19c8ff", unit: "points",
    tagline: "You are a hole. Eat the city before the others do.",
    about: ["Start by swallowing cones and people, grow, and work your way up to cars, buses and whole buildings. You have 100 seconds against a street full of rival holes.", "Anything smaller than you is lunch, rival holes included. Anything bigger is a problem."],
    controls: [{ keys: "Mouse", does: "Move towards the pointer" }, { keys: "WASD / arrows", does: "Move" }],
    touch: "Drag anywhere to steer.",
    tips: ["Parks and pavements are full of small snacks early on.", "Follow the roads for steady growth.", "Eat a rival late for a big jump."],
    search: "hole io eat city grow black hole", skins: [s("aqua", "Aqua", 0, "#19c8ff", "#0b2c4a"), s("lava", "Lava", 150, "#ff5a1f", "#3a0d05"), s("toxic", "Toxic", 350, "#a6f000", "#1d2f00"), s("royal", "Royal", 800, "#ffc21a", "#3b1a5e")],
  },
  {
    slug: "stick-swing", title: "Stick Swing", cats: ["skill"], color: "#ff8f3b", unit: "level", levels: 20, quick: true,
    tagline: "Hook on, swing, let go, fly.",
    about: ["Grab a hook, ride the swing and let go at the right moment to fly to the next one. Bounce pads and saw blades keep the rhythm honest.", "Twenty levels, one button."],
    controls: [{ keys: "Hold click / Space", does: "Hook on and swing" }, { keys: "Release", does: "Let go" }],
    touch: "Hold anywhere to hook on. Lift your finger to fly.",
    tips: ["Let go while you are still rising.", "A shorter rope swings faster.", "Bounce pads work best when you fall onto them flat."],
    search: "stickman hook swing rope spider", skins: [s("inky", "Inky", 0, "#1d1a2b", "#ff3b5c"), s("mint", "Mint", 120, "#0e7f6b", "#ffd23f"), s("sunny", "Sunny", 260, "#ff7a1a", "#ffffff"), s("royal", "Royal", 600, "#5a2fd0", "#ffc21a")],
  },
  {
    slug: "block-pop", title: "Block Pop", cats: ["puzzle"], color: "#8a5bff", unit: "points",
    tagline: "Fit the blocks, clear the lines, keep the combo alive.",
    about: ["Drop pieces on the board and fill a row or column to pop it. Clear several at once or in a row and the combo grows.", "No timer. The only rush is seeing your last gap disappear."],
    controls: [{ keys: "Mouse", does: "Drag a piece onto the board" }],
    touch: "Drag a piece onto the board. It floats above your finger so you can see it.",
    tips: ["Keep room for a 3×3 square at all times.", "Place all three pieces in your head before the first one.", "Corners fill last. Start there."],
    search: "blocky blast block blast puzzle tetris woodoku 1010", skins: [s("candy", "Candy", 0, "#ff4f6d", "#ffd23f"), s("ocean", "Ocean", 100, "#0fa3b1", "#2f6df6"), s("sunset", "Sunset", 250, "#ff7a1a", "#b04bff"), s("jungle", "Jungle", 500, "#3da34c", "#ffc21a")],
  },
  {
    slug: "snow-sled-3d", title: "Snow Sled 3D", cats: ["3d", "running"], color: "#7cc7ff", unit: "points",
    tagline: "One sled, one mountain, no brakes.",
    about: ["Point the sled downhill and stay out of the trees. Ramps throw you clear over logs and cabins, and presents are scattered in the places you should not be steering.", "The slope never ends. You will."],
    controls: [{ keys: "← →", does: "Steer" }],
    touch: "Hold or drag to the left or right to steer.",
    tips: ["Small corrections early beat big ones late.", "Take a ramp whenever you see one.", "Presents near trees are bait."],
    search: "snow rider 3d sled ski winter christmas gifts", skins: [s("classic", "Classic", 0, "#d9412b", "#b9793f"), s("comet", "Comet", 150, "#2f8bff", "#dff4ff"), s("candy", "Candy", 350, "#ff6fae", "#ffffff"), s("gold", "Gold", 900, "#ffc21a", "#7a4a12")],
  },
  {
    slug: "hill-truck", title: "Hill Truck", cats: ["driving", "skill"], color: "#6fce3f", unit: "level", levels: 15, quick: true,
    tagline: "Big wheels, bad roads, fifteen levels.",
    about: ["Get the truck to the flag without landing on its roof. Ramps, loose planks, bridges and gaps all have opinions about your balance.", "Gas and brake also tilt the truck in the air. That is the whole trick."],
    controls: [{ keys: "→ / D", does: "Gas, tilt back in the air" }, { keys: "← / A", does: "Brake, tilt forward in the air" }],
    touch: "Hold the right side for gas and the left side to brake.",
    tips: ["Ease off before the top of a hill.", "Land with both wheels on the slope.", "Slow is allowed."],
    search: "drive mad monster truck hill climb car physics", skins: [s("rusty", "Rusty", 0, "#ff5a36", "#ffd23f"), s("bull", "Bull", 120, "#2f6df6", "#ffffff"), s("cactus", "Cactus", 280, "#2fae5a", "#ffd23f"), s("bubble", "Bubble", 600, "#ff6fae", "#ffffff")],
  },
  {
    slug: "bow-duel", title: "Bow Duel", cats: ["action", "skill"], color: "#ff7a4a", unit: "knockouts",
    tagline: "Draw, aim, release. Headshots count extra.",
    about: ["Two archers, two pillars, one winner. Pull back to set power and angle, then watch your rival fold up and tumble into the canyon.", "A new challenger rises after every win, and every fifth one wears a crown."],
    controls: [{ keys: "Drag & release", does: "Aim and shoot" }],
    touch: "Drag back anywhere to aim, let go to shoot.",
    tips: ["Aim higher than you think at long range.", "A headshot ends most duels in one arrow.", "Knockouts heal you a little."],
    search: "ragdoll archers bow arrow stickman archery duel", skins: [s("ranger", "Ranger", 0, "#2f8bff", "#ffd23f"), s("rose", "Rose", 120, "#ff4f7b", "#ffffff"), s("forest", "Forest", 280, "#2fae5a", "#ffb01f"), s("shade", "Shade", 700, "#3b3560", "#7ff0ff")],
  },
  {
    slug: "slope-rush", title: "Slope Rush", cats: ["3d", "running", "skill"], color: "#35c46b", unit: "points",
    tagline: "A ball, a neon slope and very little friction.",
    about: ["Steer a rolling ball down a floating track. It tilts, splits and leaves gaps, and the red blocks do not move for anyone.", "Runs are short. That is why you will play twenty."],
    controls: [{ keys: "← →", does: "Steer" }],
    touch: "Hold or drag to the left or right to steer.",
    tips: ["Steer with taps, not long holds.", "Look for the next platform while you are in the air.", "Ride the high side of a tilt."],
    search: "slope ball roll neon run 3 polytrack", skins: [s("lime", "Lime", 0, "#d4ff3a", "#35c46b"), s("magma", "Magma", 150, "#ffb01f", "#ff3b1f"), s("ice", "Ice", 350, "#e9fbff", "#3ab6ff"), s("royal", "Royal", 800, "#ffd23f", "#8a3ffc")],
  },
  {
    slug: "fruit-drop-merge", title: "Fruit Drop Merge", cats: ["puzzle"], color: "#ff4f6d", unit: "points",
    tagline: "Two of a kind make something bigger.",
    about: ["Drop fruit into the crate. When two of the same touch they merge into the next one up, all the way to a watermelon.", "They roll, bump and wedge themselves into the worst possible corner. Keep the pile below the line."],
    controls: [{ keys: "Mouse", does: "Move and click to drop" }, { keys: "← → + Space", does: "Move and drop" }],
    touch: "Slide to aim, lift to drop.",
    tips: ["Keep the biggest fruit in one corner.", "Order the pile from big to small.", "Wait for things to settle before the next drop."],
    search: "suika watermelon game merge fruit drop 2048", skins: [s("picnic", "Picnic", 0, "#9be0f7", "#e9a45c"), s("sunset", "Sunset", 100, "#ff9f80", "#a8583c"), s("night", "Night", 250, "#2b2f6b", "#7a5fb0"), s("mint", "Mint", 500, "#a8f0d0", "#2f9a7d")],
  },
  {
    slug: "police-getaway", title: "Police Getaway", cats: ["3d", "driving", "action"], color: "#ff3b3b", unit: "points",
    tagline: "Drift round the block until they crash into each other.",
    about: ["Every patrol car in town wants a word. You cannot outrun them for long, but you can turn tighter, and police cars that hit each other are out of the chase.", "Wanted stars rise as you survive, and so does the number of sirens in the mirror."],
    controls: [{ keys: "← →", does: "Steer" }, { keys: "Space", does: "Drift" }],
    touch: "Hold the left or right side to steer.",
    tips: ["Turn late, so they turn later.", "Circle a building to line them up.", "Cash is usually worth the detour. Usually."],
    search: "escape road police chase car getaway cops drift", skins: [s("hustler", "Hustler", 0, "#ff7a1a", "#ffffff"), s("ghost", "Ghost", 150, "#f6f7fb", "#ff3b3b"), s("viper", "Viper", 400, "#2fd36b", "#111111"), s("tank", "Tank", 1000, "#c23bff", "#ffffff")],
  },
  {
    slug: "wave-dash", title: "Wave Dash", cats: ["skill"], color: "#a04be0", unit: "level", levels: 24, quick: true,
    tagline: "Hold to climb, let go to dive. Do not touch anything.",
    about: ["Fly a zigzag line through a corridor that gets narrower and quicker. One button, 24 levels, no brakes.", "Crash and you are back at the start before you can blame the mouse."],
    controls: [{ keys: "Hold click / Space", does: "Climb" }, { keys: "Release", does: "Dive" }],
    touch: "Hold to climb, lift to dive.",
    tips: ["Tap quickly to fly almost straight.", "Watch the corridor ahead, not the arrow.", "Count the beat. The walls follow it."],
    search: "space waves geometry dash wave arrow fly", skins: [s("dart", "Dart", 0, "#ffffff", "#ffd23f"), s("ember", "Ember", 100, "#ffd23f", "#ff4a1f"), s("frost", "Frost", 250, "#e9fbff", "#3ab6ff"), s("venom", "Venom", 550, "#d4ff3a", "#2fae5a")],
  },
];

export const getGame = (slug: string) => GAMES.find((g) => g.slug === slug);
export const inCategory = (id: string) => GAMES.filter((g) => (g.cats as string[]).includes(id));
export const cover = (slug: string) => `/games/${slug}.webp`;
export const preview = (slug: string) => `/games/${slug}.mp4`;
export const wide = (slug: string) => `/games/${slug}-wide.jpg`;
/** Games that share the most categories come first. */
export function related(g: GameItem, n: number) {
  const score = (o: GameItem) => o.cats.filter((c) => g.cats.includes(c)).length;
  return GAMES.filter((o) => o !== g).sort((a, b) => score(b) - score(a)).slice(0, n);
}

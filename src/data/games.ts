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
export interface Duo {
  /** How a match works. */
  how: string;
  /** What the two buttons do, when both play at once. Without it, players take turns. */
  keys?: { move: string; a: string; b?: string };
  touch?: string;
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
  /** Two people can play on one device. */
  duo?: Duo;
  unit: string;
  color: string;
  skins: Skin[];
}

export type CategoryId = "3d" | "driving" | "running" | "skill" | "puzzle" | "action" | "sports" | "casual" | "horror" | "duo";
export const CATEGORIES: { id: CategoryId; name: string; blurb: string; color: string }[] = [
  { id: "3d", name: "3D", blurb: "Free 3D games that run right in the browser: night drifting, a block world to build in, cricket, carrom, karts, zombies and a very hungry hole.", color: "#2fa8ff" },
  { id: "driving", name: "Driving", blurb: "Free driving games: drift through a neon city, race karts, loop a dirt bike, weave through traffic, shake off the police and get a truck over hills it has no business climbing.", color: "#ff5b2e" },
  { id: "running", name: "Endless", blurb: "Free endless runners. The speed goes up, the mistakes add up, and one more go is always one tap away.", color: "#ffb31a" },
  { id: "skill", name: "Skill", blurb: "Free skill games about timing, nerve and learning from a silly number of failures.", color: "#8a5bff" },
  { id: "puzzle", name: "Puzzle", blurb: "Free puzzle games with no timers: sort the potions, fit the blocks, pop the bubbles, merge the fruit.", color: "#23b26d" },
  { id: "action", name: "Action", blurb: "Free action games: slow-motion shootouts, zombie swarms, worm arenas, bike stunts and car chases.", color: "#ff3d6e" },
  { id: "sports", name: "Sports", blurb: "Free sports games: 3D cricket, gully cricket, five-a-side football, basketball, carrom, pool, mini golf and penalty shootouts.", color: "#12a5a0" },
  { id: "casual", name: "Casual", blurb: "Free easy-going games to play while doing something else: run a shop, build an island, play ludo, snakes and ladders, potions, pool, donuts, bubbles, fruit and blocks.", color: "#e868b0" },
  { id: "horror", name: "Horror", blurb: "Free horror games that are spooky, not gory: a night watch where things move, a house with someone in it, and a forest that hates the light.", color: "#7a3ff2" },
  { id: "duo", name: "2 Player", blurb: "Free games for two people on one phone, tablet or computer: carrom, ludo, snakes and ladders, karts, football and more. Share the keyboard, split the screen or pass it back and forth.", color: "#e0453f" },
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
    slug: "midnight-drift", title: "Midnight Drift", cats: ["3d", "driving", "skill"], color: "#8a3ffc", unit: "event", levels: 9,
    tagline: "Wet streets, neon lights, sideways all the way.",
    about: ["Throw a street racer sideways through a rain-soaked city, a container port and a mountain pass lit by lanterns. The longer you slide, the bigger your multiplier, and it all goes if you meet the wall.", "Two laps, one score. Beat the first target to open the next event, and the last one for all three stars."],
    controls: [{ keys: "← →", does: "Steer" }, { keys: "Space", does: "Handbrake: start and hold a drift" }, { keys: "↓", does: "Brake" }],
    touch: "Steer with the two arrows on the left. Hold Drift on the right in the corners. The gas is always on.",
    tips: ["Tap Space as you turn in, then steer to hold the angle.", "Join corners together. You have a second and a half before the combo is banked.", "The glowing arrows on the outside of a corner are worth more than double.", "Steer out of the slide to straighten up before the wall does it for you."],
    search: "drift hunters drift boss car racing night city tokyo touge simulator", skins: [s("ember", "Ember", 0, "#ff3a24", "#ff7a2a"), s("frost", "Frost", 200, "#e9f2ff", "#35d0ff"), s("grape", "Grape", 500, "#6a22e8", "#ff3fd0"), s("gold", "Gold", 1200, "#ffb400", "#17130c")],
  },
  {
    slug: "cricket-cup", title: "Cricket Cup 3D", cats: ["3d", "sports"], color: "#1f7bff", unit: "runs", levels: 8,
    tagline: "Bat, bowl, run and review your way to the cup.",
    about: ["Eight matches stand between you and the cup, by day, at dusk and under the lights. Choose 2, 5 or 10 overs, win the toss, then play every ball: more than twenty shots, from the late cut to the helicopter.", "Call your own runs, and risk the run-out. When you bowl, pick from six deliveries, set the field and take the catches yourself. Think the umpire got it wrong? Send it upstairs."],
    controls: [{ keys: "Mouse + click", does: "Point where to hit, click to swing" }, { keys: "← → + Space", does: "Pick a side and hit" }, { keys: "G", does: "Hit in the air or along the ground" }, { keys: "Space", does: "Call for another run" }, { keys: "1 to 6", does: "Choose your delivery" }, { keys: "Click, then click again", does: "Bowl: pick the spot, then stop the pace bar" }, { keys: "V", does: "Change the field" }, { keys: "R", does: "Review the umpire" }],
    touch: "Batting: swipe the way you want to hit as the ball arrives, and tap Run for more. Bowling: choose a delivery, drag to pick a spot, let go, then tap at the line.",
    tips: ["Hit with the line: leg-side balls to the left, off-side balls to the right.", "Watch the red ring. A full ball wants to go straight.", "The Run button turns green when a run is safe and red when it is not.", "Mix up your bowling. A slower ball only works if they were expecting a fast one."],
    search: "cricket world cup t20 odi batting bowling six over stick cricket lbw drs review", skins: [s("sky", "Sky", 0, "#1f7bff", "#ffd23f"), s("coral", "Coral", 120, "#ff5a36", "#ffffff"), s("mint", "Mint", 300, "#0fae86", "#ffffff"), s("gold", "Gold", 800, "#ffc21a", "#23212e")],
  },
  {
    slug: "cube-isle", title: "Cube Isle", cats: ["3d", "casual", "skill"], color: "#4fb34a", unit: "goals",
    tagline: "One island, all blocks. Dig it, build it, last the night.",
    about: ["An island made of blocks, and every one of them is yours to move. Chop trees, dig for gold and gems, make tools and build a home before the slimes come out at night.", "Not in the mood for slimes? Pick Build, take every block for free and make whatever you like. Both islands are saved on this device."],
    controls: [{ keys: "WASD + mouse", does: "Walk and look" }, { keys: "Left / right click", does: "Dig / place" }, { keys: "Space", does: "Jump and swim up" }, { keys: "1-9, wheel", does: "Choose a block" }, { keys: "E", does: "Bag and crafting" }],
    touch: "Left thumb walks, right thumb looks. Hold Dig or Place, tap a pocket to choose a block, and tap Bag to make things.",
    tips: ["Slimes never appear near lamplight. Light up your doorstep.", "Coal is in the rock just under the grass. Look for black specks.", "Gold hides deep and gems hide deeper.", "Climb to the highest point of the island. Somebody left something there.", "Fell in a hole? Look down, jump, and place a block under your feet."],
    search: "minecraft minefun block craft voxel sandbox building survival crafting mining world creative", skins: [s("maker", "Maker", 0, "#2f9be0", "#f0b088"), s("ember", "Ember", 150, "#e8503a", "#8a5638"), s("moss", "Moss", 400, "#4fae4a", "#f6cfae"), s("star", "Star", 800, "#8a4fe0", "#5a3a28")],
  },
  {
    slug: "ludo", title: "Ludo 3D", cats: ["3d", "duo", "casual"], color: "#ff5a36", unit: "points",
    tagline: "Roll a six, run for home and send your friends back to the start.",
    about: ["The board game everyone knows, on a 3D table. Fill the four seats with friends, computers or nobody, then race your tokens round the board and up the middle to home.", "Play Quick with two tokens when you have five minutes, or Classic with all four when you have a grudge. The dice are plain random numbers, the same for you and for the computer."],
    controls: [{ keys: "Space / click", does: "Roll the dice" }, { keys: "Click a token", does: "Move it" }, { keys: "1 to 4", does: "Pick a token" }, { keys: "Hold click", does: "Hurry the computer players" }],
    touch: "Tap to roll, then tap the token you want to move. Hold your finger down to hurry the computers.",
    tips: ["A six brings a token out and gives you another roll. Three in a row ends your turn.", "Tokens on a star or a start square cannot be caught.", "Catching someone, or getting a token home, earns another roll.", "With nothing on the board you get three tries for a six.", "A red ring means that move catches someone."],
    duo: { how: "Player 1 has red, Player 2 has blue. Pass the phone or share the mouse. For three or four people, press Play and tap the seats." },
    search: "ludo king ludo club parchisi parcheesi pachisi board game dice 4 player family multiplayer offline", skins: [s("oak", "Oak", 0, "#a8683a", "#fff8ea"), s("night", "Night", 120, "#2c3358", "#e9ecff"), s("mint", "Mint", 300, "#7cc9a8", "#ffffff"), s("royal", "Royal", 700, "#7d2340", "#d9a22f")],
  },
  {
    slug: "happy-mart", title: "Happy Mart", cats: ["3d", "casual"], color: "#ff8a3c", unit: "earned",
    tagline: "Pick it, stack it, sell it, build a bigger shop.",
    about: ["Run a little shop with a farm out the back. Carry tomatoes to the shelf, serve the queue, pick up the cash and spend it on hens, cows, a kitchen and helpers who do the running for you.", "Finish one shop and the next one opens: a farm, a beach and a snowy mountain. Your shop is saved on this device, so come back any time."],
    controls: [{ keys: "WASD / arrows", does: "Walk" }, { keys: "Hold and drag", does: "Walk with the mouse" }, { keys: "Stand still", does: "Pick up, stack, serve and buy" }],
    touch: "Put a thumb anywhere and drag to walk. Everything else happens by standing in the right place.",
    tips: ["Hire the cashier early. Then you are free to carry.", "Stand on a dashed square to pay for it. You can pay a bit at a time.", "Carrying more beats walking faster.", "Hands full of the wrong thing? The green bin by the door takes anything."],
    search: "monkey mart supermarket store shop simulator idle tycoon farm market manager", skins: [s("biscuit", "Biscuit", 0, "#ffa94a", "#fff1dd"), s("rusty", "Rusty", 150, "#ff7a35", "#ffffff"), s("bao", "Bao", 400, "#ffffff", "#2a2733"), s("lily", "Lily", 800, "#63c94a", "#d8f5b0")],
  },
  {
    slug: "kart-cup", title: "Kart Cup", cats: ["3d", "driving", "sports", "duo"], color: "#ff4f5e", unit: "cup", levels: 6,
    tagline: "Eight karts, six tracks, and somebody has a rocket.",
    about: ["Three laps against seven rivals who drift, block and throw things. Slide through corners to charge a boost, and drive through the boxes to find out what you are armed with.", "Finish in the top three to open the next track. Win it for all three stars."],
    controls: [{ keys: "← →", does: "Steer" }, { keys: "↓", does: "Brake" }, { keys: "Space", does: "Drift, hold through a corner" }, { keys: "E or click", does: "Use your item" }],
    touch: "Hold the left or right side to steer. Long turns become drifts by themselves. Tap the round button to use an item.",
    tips: ["Hold the drift until the sparks turn orange, then let go.", "Keep a banana behind you when someone has a rocket.", "Tap Space or the screen right on GO for a flying start."],
    duo: { how: "Split-screen race over three laps, with six more karts to get in the way. A new track every match.", keys: { move: "Steer and brake", a: "Drift", b: "Use item" }, touch: "On a phone, each of you gets half the screen with a stick and two buttons." },
    search: "2 player two player multiplayer smash karts mario kart racing go kart race drift cup", skins: [s("ziggy", "Ziggy", 0, "#ff4f3a", "#ffd23f"), s("mint", "Minty", 150, "#12c99a", "#ffffff"), s("volt", "Volt", 400, "#2b2f45", "#d4ff3a"), s("royal", "Royal", 900, "#8a3ffc", "#ffc21a")],
  },
  {
    slug: "moto-flip", title: "Moto Flip", cats: ["3d", "driving", "skill", "action"], color: "#ff5a36", unit: "points", levels: 15,
    tagline: "Loops, saws and dynamite. Keep it upright.",
    about: ["Ride a dirt bike through canyons, jungle and a neon city full of traps. Lean in the air to land clean, and flip for time off the clock.", "Crash as often as you like: checkpoints put you straight back on the bike."],
    controls: [{ keys: "↑ / Space", does: "Gas" }, { keys: "← →", does: "Lean back and forward" }, { keys: "↓", does: "Brake" }],
    touch: "Two lean buttons on the left, gas and brake on the right.",
    tips: ["Land with both wheels at once to keep your speed.", "Every full flip takes a second off your time.", "Saws and hammers keep a steady beat. Wait for the gap."],
    search: "moto bike motorbike dirt bike stunt x3m trials motocross race", skins: [s("ember", "Ember", 0, "#ff5a36", "#ffd23f"), s("volt", "Volt", 150, "#2f6df6", "#d4ff3a"), s("jade", "Jade", 350, "#12b886", "#ffffff"), s("gold", "Gold", 900, "#ffc21a", "#23212e")],
  },
  {
    slug: "bullet-pause", title: "Bullet Pause", cats: ["3d", "action", "skill"], color: "#ff4d5e", unit: "points", levels: 12,
    tagline: "Time only moves when you do.",
    about: ["Stand still and bullets hang in the air. Take a step and they come at you. Read the room, sidestep the shots and shatter every glass gunman.", "Out of bullets? Throw the gun, then catch the next one."],
    controls: [{ keys: "WASD", does: "Move, and let time run" }, { keys: "Mouse", does: "Look around" }, { keys: "Click / Space", does: "Shoot, throw or punch" }, { keys: "← →", does: "Turn without a mouse" }],
    touch: "Left thumb walks, right thumb looks. Tap or press Fire to shoot.",
    tips: ["Stop and look before every step.", "Coloured arcs around the crosshair show where bullets are coming from.", "You can shoot a bullet out of the air."],
    search: "superhot time shooter fps slow motion gun matrix", skins: [s("steel", "Steel", 0, "#3a4256", "#4ef0ff"), s("coral", "Coral", 150, "#ff6b5a", "#ffffff"), s("mint", "Mint", 350, "#2fd3a0", "#1c2a3a"), s("gold", "Gold", 900, "#ffc21a", "#23212e")],
  },
  {
    slug: "carrom-king", title: "Carrom King", cats: ["3d", "sports", "casual", "duo"], color: "#c8402e", unit: "opponent", levels: 10,
    tagline: "Flick, click, pocket. Mind the queen.",
    about: ["The board from every living room, polished until it shines. Flick the striker, pocket your nine coins before the other side, and do not forget to cover the queen.", "Work your way past ten opponents, from Chotu, who mostly misses, to the Maharani, who mostly does not. Or pass the board to a friend."],
    controls: [{ keys: "Slider or ← →", does: "Place the striker" }, { keys: "Drag back, let go", does: "Aim and flick" }],
    touch: "Slide the handle to place the striker. Then pull back anywhere on the board and let go.",
    tips: ["You are white. Pocket one and you go again.", "The queen counts only if you pocket one of yours on the next flick.", "Pocketing the striker costs you a coin.", "Soft flicks drop coins that are already near a pocket. Save full power for the break."],
    duo: { how: "Player 1 has the white coins, Player 2 the black. The board turns round after each turn, so pass the phone or swap seats." },
    search: "carom carrom board carrom pool disc pool karrom karambol billiards 2 player india striker queen", skins: [s("pearl", "Pearl", 0, "#f7efe0", "#d23b3b"), s("tide", "Tide", 150, "#dff4ff", "#1f7ae0"), s("jade", "Jade", 400, "#e2f7e6", "#16a05a"), s("royal", "Royal", 900, "#ffe9a8", "#8a2be2")],
  },
  {
    slug: "snakes-and-ladders", title: "Snakes & Ladders 3D", cats: ["3d", "duo", "casual"], color: "#2fb457", unit: "points",
    tagline: "Climb the ladders, dodge the snakes, be first to 100.",
    about: ["Roll, climb and try not to look a snake in the eye. Two to four players race to square 100, with friends, computers or both, and the snakes and ladders move to new places every match.", "Classic is just you and the dice. Power cards adds presents to land on: a Shield that stops a snake, a Pick that lets you choose your roll, and a Swap that trades places with whoever is winning."],
    controls: [{ keys: "Space / click", does: "Roll the dice" }, { keys: "Click a card", does: "Use it before you roll" }, { keys: "C / V", does: "First card, second card" }, { keys: "1 to 6", does: "Choose a number with Pick" }, { keys: "Hold click", does: "Hurry the computer players" }],
    touch: "Tap to roll. Tap a card to use it first. Hold your finger down to hurry the computers.",
    tips: ["A six gives you another roll. Three in a row ends your turn.", "You need the exact number to finish. Roll too many and you walk back.", "Save Swap for when someone is nearly home.", "With Pick, green numbers reach a ladder and red ones meet a snake."],
    duo: { how: "Player 1 is red, Player 2 is blue. Pass the phone or share the mouse. For three or four people, press Play and tap the seats." },
    search: "snake and ladder sap sidi saanp seedhi chutes board game dice 4 player family multiplayer", skins: [s("jungle", "Jungle", 0, "#2fb457", "#ffe9a8"), s("beach", "Beach", 120, "#2b8fb0", "#ffe59a"), s("candy", "Candy", 300, "#ffb3d4", "#c9b2ff"), s("night", "Night", 600, "#39427f", "#3dff9a")],
  },
  {
    slug: "gully-cricket", title: "Gully Cricket", cats: ["3d", "sports", "casual"], color: "#ff8f2a", unit: "runs", levels: 12,
    tagline: "Street rules. On the roof is out.",
    about: ["A bat, a crate for a wicket and a narrow lane full of windows. Reach the target before you run out of balls, and hit the badges for bonus runs.", "House rules: over the roof is out, a catch after one bounce is out, and whatever you do, stay away from Uncle's window."],
    controls: [{ keys: "Mouse + click", does: "Point where to hit, click to swing" }, { keys: "← → + Space", does: "Pick a side and hit" }, { keys: "X", does: "Play it along the ground" }],
    touch: "Swipe the way you want to hit as the ball arrives. Tap to push it along the ground.",
    tips: ["Big hits need to go straight. Sideways, they end up on a roof.", "Balls bounce off the walls, so a ground shot can still go a long way.", "Smashed windows pay well. Yellow badges only."],
    search: "gully cricket street cricket galli india bat ball six window", skins: [s("rocket", "Rocket", 0, "#ff5a36", "#ffd23f"), s("teal", "Teal", 120, "#12b886", "#ffffff"), s("purple", "Purple", 300, "#8a3ffc", "#ffd23f"), s("gold", "Gold", 800, "#ffc21a", "#c0392b")],
  },
  {
    slug: "super-fives", title: "Super Fives", cats: ["3d", "sports", "duo"], color: "#2fae5a", unit: "points", levels: 8,
    tagline: "Five-a-side football. No throw-ins, no mercy.",
    about: ["A small pitch with boards all the way round, so the ball never stops. Pass, dribble, slide in and shoot against eight teams, each quicker than the last.", "Level when the clock runs out? Next goal wins."],
    controls: [{ keys: "WASD / arrows", does: "Move" }, { keys: "Space", does: "Hold and let go to shoot, or slide in" }, { keys: "X", does: "Pass, or switch player" }],
    touch: "Left thumb moves. The yellow button shoots or tackles, the white one passes or switches player.",
    tips: ["Hold up or down while shooting to pick a corner.", "Let go before the bar turns red, or the shot goes wild.", "Pass early. The ball moves faster than any player."],
    duo: { how: "A team each on the same pitch. Most goals when the clock runs out wins.", keys: { move: "Move", a: "Shoot or tackle", b: "Pass or switch" }, touch: "On a phone, each of you gets half the screen with a stick and two buttons." },
    search: "2 player two player multiplayer football soccer fifa futsal match 3d goal league world cup", skins: [s("sunrise", "Sunrise", 0, "#ff5a36", "#ffffff"), s("ocean", "Ocean", 120, "#1f7bff", "#ffd23f"), s("mint", "Mint", 300, "#12b886", "#ffffff"), s("gold", "Gold", 800, "#ffc21a", "#23212e")],
  },
  {
    slug: "potion-sort", title: "Potion Sort", cats: ["puzzle", "casual"], color: "#8b5cf6", unit: "points", levels: 50,
    tagline: "Pour, match and cork every bottle.",
    about: ["The wizard's shelf is a mess. Pour one bottle into another until each holds a single colour. Only matching colours can be poured together.", "Fifty shelves, from two colours to twelve, with mystery bottles that hide what is underneath. Every one can be solved."],
    controls: [{ keys: "Click", does: "Pick a bottle, then where to pour" }, { keys: "Arrows + Space", does: "Play with the keyboard" }, { keys: "U / E / R", does: "Undo, extra bottle, start again" }],
    touch: "Tap a bottle, then tap where to pour it.",
    tips: ["Keep one bottle empty for as long as you can.", "Uncover the colours that are buried deepest first.", "Three stars means few pours and no extra bottle."],
    search: "water sort color sort colour puzzle liquid ball sort bottle tubes", skins: [s("cork", "Cork", 0, "#c98a4a", "#8a5a2c"), s("ruby", "Ruby", 150, "#ff4f7b", "#a8204a"), s("jade", "Jade", 350, "#2fd3a0", "#12805e"), s("gold", "Gold", 900, "#ffd23f", "#c98a12")],
  },
  {
    slug: "zombie-swarm", title: "Zombie Swarm", cats: ["3d", "action", "horror"], color: "#6b4fd8", unit: "points",
    tagline: "You move. The guns take care of the rest.",
    about: ["They come from every side and they do not stop. Your weapons fire by themselves, so all you do is keep moving, scoop up the crystals and pick an upgrade every time you level up.", "Stack lightning, blades, rockets and a helper drone into something silly, then see if the bosses agree."],
    controls: [{ keys: "WASD / arrows", does: "Move" }, { keys: "1 2 3 or click", does: "Pick an upgrade" }],
    touch: "Drag anywhere to move. Tap a card to pick an upgrade.",
    tips: ["Circle the swarm instead of running from it.", "Two weapons at high level beat five at low level.", "Bosses drop a chest. It is worth the risk."],
    search: "zombie survivor io vampire survivors horde shooter roguelike", skins: [s("rookie", "Rookie", 0, "#2f8bff", "#ffd23f"), s("ranger", "Ranger", 150, "#3da34c", "#ff9f1c"), s("neon", "Neon", 400, "#ff4f9a", "#6ff7ff"), s("hazard", "Hazard", 1000, "#ffc21a", "#23212e")],
  },
  {
    slug: "last-ember", title: "Last Ember", cats: ["horror", "3d", "action"], color: "#e0641f", unit: "points", levels: 9,
    tagline: "Feed the fire. Find your friends. Mind the trees.",
    about: ["Your friends wandered off, it is getting dark, and the campfire is the only thing keeping the Long Ones away. They look exactly like trees until they start walking.", "They stop dead while your torch is on them, but the battery will not last forever. Gather logs, follow the lanterns and lead everyone back before the fire burns out."],
    controls: [{ keys: "WASD / arrows", does: "Walk" }, { keys: "Mouse", does: "Aim your torch" }],
    touch: "Left thumb walks, right thumb aims the torch. Without a right thumb it points where you walk.",
    tips: ["Hold your light on a Long One for a couple of seconds and it gives up.", "The torch only charges by the fire.", "Warm lanterns are friends. The green ones that flicker are not."],
    search: "horror scary 99 nights in the forest campfire survival woods monster slender camp dark", skins: [s("rust", "Rust", 0, "#e0562f", "#ffd98a"), s("moss", "Moss", 120, "#4f9a4a", "#ffe9b0"), s("plum", "Plum", 300, "#a04fc0", "#ffc9f0"), s("gold", "Gold", 800, "#ffc21a", "#23212e")],
  },
  {
    slug: "miss-hush", title: "Miss Hush", cats: ["horror", "3d", "action"], color: "#c2314a", unit: "points", levels: 9,
    tagline: "She hears everything. Find the keys and get out.",
    about: ["You are locked in an old house with Miss Hush, who cannot stand noise. The keys to the front door are scattered through the rooms, and every footstep tells her where you are.", "Tiptoe when she is close, hide in a wardrobe when she is closer, and drop a wind-up duck when there is no time left for either."],
    controls: [{ keys: "WASD + mouse", does: "Walk and look" }, { keys: "Shift", does: "Run (loud)" }, { keys: "C", does: "Tiptoe" }, { keys: "E", does: "Hide in a wardrobe, or climb out" }, { keys: "Q", does: "Drop a noisy toy" }],
    touch: "Left thumb walks: a little push tiptoes, a long push runs. Right thumb looks around. Buttons appear for hiding and toys.",
    tips: ["If you can hear her humming, stop running.", "A wardrobe only works if she did not see you climb in.", "Drop the duck in one room and leave through the other door."],
    search: "horror scary granny escape house hide and seek teacher haunted keys evil nun neighbor stealth", skins: [s("brass", "Brass", 0, "#d9a441", "#ffe9b8"), s("ruby", "Ruby", 120, "#c93b52", "#ffc9b0"), s("frost", "Frost", 300, "#4aa3d9", "#d4f0ff"), s("violet", "Violet", 800, "#7a4ff0", "#e6ccff")],
  },
  {
    slug: "odd-hours", title: "Odd Hours", cats: ["horror", "3d", "puzzle"], color: "#6a4bb8", unit: "points", levels: 9,
    tagline: "Watch the cameras. Something in there just moved.",
    about: ["You are the night guard, and all you have is a wall of cameras. Learn the rooms before midnight, because after that things start to change: a chair floats, a portrait stares back, a doll turns up that was never there.", "Tap whatever is wrong to put it right. Leave too much of it alone and the dread fills up, and then something comes to see you."],
    controls: [{ keys: "← → or 1 to 5", does: "Switch camera" }, { keys: "Click", does: "Report the odd thing" }, { keys: "Space", does: "Look at an old photo of the room" }],
    touch: "Swipe or tap a room name to switch camera. Tap the thing that looks wrong.",
    tips: ["Things only change in rooms you are not watching, so keep moving.", "Not sure? The old photo shows the room as it should be. You get three a night.", "A tall dark shape comes closer every few seconds. Tap it before anything else."],
    search: "horror scary anomaly observation duty cameras night guard five nights spot the difference spooky", skins: [s("slate", "Slate", 0, "#2a3040", "#7ff0a8"), s("cherry", "Cherry", 120, "#8f2f3c", "#ffd98a"), s("mint", "Mint", 300, "#3f8f80", "#ffffff"), s("gold", "Gold", 800, "#d9a441", "#2a1c10")],
  },
  {
    slug: "pool-king", title: "Pool King", cats: ["sports", "puzzle", "casual", "duo"], color: "#1f9d63", unit: "points", levels: 10,
    tagline: "Eight ball against ten sharp players.",
    about: ["Real eight ball rules on a table that plays true. Pot your seven, then sink the black before your opponent does.", "You start against Milo, who misses plenty. The King does not."],
    controls: [{ keys: "Mouse", does: "Aim, then press, pull back and let go" }, { keys: "← →", does: "Fine aim (add Shift for finer)" }, { keys: "Space", does: "Hold for power, let go to shoot" }],
    touch: "Drag to aim, then pull the power slider and let go.",
    tips: ["The white ring shows where the cue ball will be when it hits.", "Set spin on the small white ball: bottom pulls the cue ball back.", "Think one shot ahead. Softer is usually better."],
    duo: { how: "Take turns at the table with the same controls. Pot your seven, then sink the black first." },
    search: "2 player two player multiplayer pool billiards 8 ball eight ball snooker cue table", skins: [s("maple", "Maple", 0, "#e8b977", "#7a3b1d"), s("neon", "Neon", 120, "#ff4fa3", "#241b3a"), s("ocean", "Ocean", 300, "#4bb8ff", "#123c7a"), s("royal", "Royal", 800, "#ffd23f", "#5a189a")],
  },
  {
    slug: "bubble-pop", title: "Bubble Pop", cats: ["puzzle", "casual"], color: "#ff62b0", unit: "level", levels: 30,
    tagline: "Aim, bounce, pop. Drop the whole bunch at once.",
    about: ["Shoot a bubble, match three of a colour and everything hanging below comes down with it. Bank shots off the walls to reach the awkward ones.", "Thirty boards, each with a limited bag of bubbles. The more you have left, the more stars you get."],
    controls: [{ keys: "Mouse", does: "Aim and click to shoot" }, { keys: "Space", does: "Swap bubbles" }],
    touch: "Slide to aim, lift to shoot. Tap the shooter to swap bubbles.",
    tips: ["Cut high. Whatever hangs below falls for free.", "Swap instead of wasting a shot.", "A match cracks any stone it touches. Bombs do not care about colour."],
    search: "bubble shooter puzzle bobble match 3 pop balls", skins: [s("glass", "Glass", 0, "#ff4f7b", "#3fb8ff"), s("candy", "Candy", 100, "#ff9f1c", "#ffffff"), s("planet", "Planets", 300, "#7a4bff", "#ffc21a"), s("paws", "Paws", 600, "#2fcf74", "#ffffff")],
  },
  {
    slug: "sky-obby", title: "Sky Obby", cats: ["3d", "skill"], color: "#4db8ff", unit: "level", levels: 12,
    tagline: "An obstacle course with a very long way down.",
    about: ["Run, jump and bounce across floating platforms that slide, crumble and swing hammers at you. Checkpoints mean a fall costs you seconds, not the whole level.", "Twelve courses. Finish one without falling for three stars."],
    controls: [{ keys: "WASD / arrows", does: "Run" }, { keys: "Space", does: "Jump (hold for higher)" }],
    touch: "Slide your left thumb to run, tap the right side to jump.",
    tips: ["Watch your shadow. It shows where you will land.", "Cracked platforms hold you for about a second.", "Wait for the hammer to pass, then follow it."],
    search: "obby roblox parkour only up tower of hell platformer jump", skins: [s("ziggy", "Ziggy", 0, "#ff5a36", "#2f55c8"), s("ninja", "Ninja", 150, "#23212e", "#ff3b5c"), s("candy", "Candy", 350, "#ff6fae", "#7ce7ff"), s("astro", "Astro", 900, "#f4f6fa", "#ff9f1c")],
  },
  {
    slug: "hoop-heat", title: "Hoop Heat", cats: ["3d", "sports", "casual"], color: "#ff6a1f", unit: "points",
    tagline: "Three in a row and the ball catches fire.",
    about: ["Shoot from all over a rooftop court while the clock runs down. Every basket buys more time, and three in a row doubles your points.", "Later on the hoop starts to slide and a defender steps in, so watch your timing."],
    controls: [{ keys: "Drag up + release", does: "Aim and shoot" }, { keys: "Space", does: "Hold for power, let go to shoot" }, { keys: "← →", does: "Aim left and right" }],
    touch: "Swipe up from anywhere and let go when the marker is on green.",
    tips: ["Let go on green. The further out you are, the higher it sits.", "No rim, no glass: a swish is worth one more point and extra time.", "Shots from the blue are worth three."],
    search: "basketball hoop shoot dunk nba ball streetball basket", skins: [s("classic", "Classic", 0, "#f0812b", "#2b1a14"), s("ice", "Ice", 120, "#4bc7ff", "#ffffff"), s("toxic", "Toxic", 300, "#a6e22e", "#23212e"), s("gold", "Gold", 800, "#ffc93c", "#a0522d")],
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
    slug: "mini-putt", title: "Mini Putt", cats: ["3d", "sports", "puzzle", "casual", "duo"], color: "#3fb364", unit: "points", levels: 18,
    tagline: "Eighteen tiny holes, one stubborn windmill.",
    about: ["Pull back, let go and roll it home. Every hole adds something new: ramps over water, ice, pipes, spinners and traffic that will not wait.", "Match par for three stars. A hole in one gets a proper fanfare."],
    controls: [{ keys: "Drag back + release", does: "Aim and putt" }, { keys: "← →", does: "Turn (add Shift for fine aim)" }, { keys: "Space", does: "Hold for power, let go to putt" }],
    touch: "Pull back anywhere on the screen, then let go.",
    tips: ["Bank it off the cut corners to get round bends in one.", "Sand stops the ball almost at once. Go round it.", "Watch a full turn of the windmill before you putt."],
    duo: { how: "Six holes, one shot each in turn. Fewest shots in total wins." },
    search: "2 player two player multiplayer golf mini golf minigolf putt putting hole windmill crazy golf", skins: [s("white", "White", 0, "#ffffff", "#b8c4d8"), s("cherry", "Cherry", 120, "#ff4f5e", "#ffffff"), s("lemon", "Lemon", 300, "#ffe14a", "#ffffff"), s("gold", "Gold", 800, "#ffc21a", "#ffffff")],
  },
  {
    slug: "worm-arena", title: "Worm Arena", cats: ["action", "casual"], color: "#23c4a4", unit: "points",
    tagline: "Eat, grow, and never touch anyone else.",
    about: ["Start small and swallow glowing sweets until you are the longest thing in the arena. If your head touches another worm you burst. If theirs touches you, dinner is served.", "Boost to cut someone off, but it burns the length you worked for."],
    controls: [{ keys: "Mouse", does: "Steer" }, { keys: "Hold click / Space", does: "Boost" }, { keys: "← →", does: "Turn" }],
    touch: "Drag to steer. Hold a second finger anywhere to boost.",
    tips: ["Small worms can beat giants by boosting across their nose.", "Curl around a smaller worm and wait.", "Big fights leave big dinners. Arrive late."],
    search: "slither io worms zone snake game little big snake", skins: [s("mint", "Mint", 0, "#2fe0b5", "#0f9d86"), s("bee", "Bee", 150, "#ffd23f", "#2b2530"), s("coral", "Coral", 350, "#ff5f7e", "#ffe1c9"), s("galaxy", "Galaxy", 900, "#7a4bff", "#6ff7ff")],
  },
  {
    slug: "penalty-stars", title: "Penalty Stars", cats: ["3d", "sports", "duo"], color: "#2fae5a", unit: "points",
    tagline: "Take the kick. Then put the gloves on.",
    about: ["A full stadium, one ball and nobody else to blame. Flick your shot past the keeper, then swap ends and dive for theirs.", "Best of five, then sudden death. Every team you knock out is followed by a better one."],
    controls: [{ keys: "Swipe or drag from the ball", does: "Shoot to where you let go" }, { keys: "Mouse", does: "Move the gloves when saving" }, { keys: "Arrows + Space", does: "Aim and shoot, or move the gloves" }],
    touch: "Flick from the ball to where you want it. Slide your finger to move the gloves.",
    tips: ["Fast flicks give the keeper less time.", "Bend the flick to bend the ball.", "The corners are worth more points, and more trouble."],
    duo: { how: "One shoots while the other dives, then you swap. Best of five, then sudden death.", keys: { move: "Aim, or move the keeper", a: "Hold and let go to shoot" }, touch: "On a phone, the shooter swipes up from the ball while the keeper drags a finger near the goal." },
    search: "2 player two player multiplayer penalty kick football soccer shootout goalkeeper world cup", skins: [s("sunrise", "Sunrise", 0, "#ff5a36", "#ffffff"), s("ocean", "Ocean", 120, "#1f7bff", "#ffd23f"), s("forest", "Forest", 300, "#1d8f4e", "#ffffff"), s("gold", "Gold", 800, "#ffc21a", "#23212e")],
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
    slug: "road-hopper", title: "Road Hopper", cats: ["3d", "running", "casual"], color: "#8fd14a", unit: "hops",
    tagline: "Why did the chicken cross? High score.",
    about: ["Hop across roads, rivers and railway lines, one square at a time. Cars do not stop, logs do not wait, and the train only rings once.", "The further you get, the faster it all moves, and the camera is not patient."],
    controls: [{ keys: "↑ / Space", does: "Hop forward" }, { keys: "← → ↓", does: "Hop sideways or back" }],
    touch: "Tap to hop forward. Swipe to go left, right or back.",
    tips: ["Stop on the grass to plan, not on the road.", "When the rail lights flash, you have one second.", "Ride logs towards the middle."],
    search: "crossy road frogger chicken cross hop animals", skins: [s("chick", "Clucky", 0, "#ffffff", "#ff3b46"), s("frog", "Ribbit", 120, "#4fc13f", "#d8f7a0"), s("panda", "Bao", 300, "#ffffff", "#23212e"), s("robo", "Bolt", 800, "#c9d5ea", "#6ff7ff")],
  },
  {
    slug: "hole-city", title: "Hole City", cats: ["3d", "action", "casual"], color: "#19c8ff", unit: "points",
    tagline: "You are a hole. Eat the city before the others do.",
    about: ["Start by swallowing cones and people, grow, and work your way up to cars, buses and whole buildings. You have 100 seconds against a street full of rival holes.", "Anything smaller than you is lunch, rival holes included. Anything bigger is a problem."],
    controls: [{ keys: "Mouse", does: "Move towards the pointer" }, { keys: "WASD / arrows", does: "Move" }],
    touch: "Drag anywhere to steer.",
    tips: ["Parks and pavements are full of small snacks early on.", "Follow the roads for steady growth.", "Eat a rival late for a big jump."],
    search: "hole io eat city grow black hole", skins: [s("aqua", "Aqua", 0, "#19c8ff", "#0b2c4a"), s("lava", "Lava", 150, "#ff5a1f", "#3a0d05"), s("toxic", "Toxic", 350, "#a6f000", "#1d2f00"), s("royal", "Royal", 800, "#ffc21a", "#3b1a5e")],
  },
  {
    slug: "donut-clicker", title: "Donut Clicker", cats: ["casual"], color: "#f7a13d", unit: "bakery level",
    tagline: "Tap a donut. Regret nothing. Buy a donut moon.",
    about: ["It starts with one donut and one finger. Then you hire a baker, then an oven, then something that probably needs planning permission.", "Your bakery is saved on this device and keeps baking while you are away."],
    controls: [{ keys: "Click", does: "Bake donuts and buy things" }, { keys: "Space", does: "Bake" }],
    touch: "Tap the donut to bake, tap the shop to spend.",
    tips: ["Golden donuts are rare and always worth chasing.", "Every tenth helper of a kind doubles that whole crew.", "Fast tapping builds a frenzy."],
    search: "cookie clicker idle tycoon incremental tap bakery", skins: [s("berry", "Berry", 0, "#ff7ab8", "#ffd23f"), s("choco", "Choco", 100, "#6b3a22", "#ffffff"), s("matcha", "Matcha", 300, "#9ccf5a", "#ffffff"), s("cosmic", "Cosmic", 800, "#4b2fd0", "#6ff7ff")],
  },
  {
    slug: "helix-drop", title: "Helix Drop", cats: ["3d", "skill"], color: "#ff7ab0", unit: "level", levels: 30, quick: true,
    tagline: "Turn the tower, find the gap, let it fall.",
    about: ["The ball only bounces. You turn the tower underneath it so it drops through the gaps and stays off the dark slices.", "Fall through three floors in one go and it catches fire, smashing whatever it lands on. Thirty towers, each taller than the last."],
    controls: [{ keys: "Drag / ← →", does: "Turn the tower" }],
    touch: "Slide left or right to turn the tower.",
    tips: ["Line up two gaps before you let it drop.", "A burning ball breaks dark slices too.", "On moving floors, wait one bounce."],
    search: "helix jump ball tower stack fall", skins: [s("cherry", "Cherry", 0, "#ff2e4d", "#ff8a5c"), s("minty", "Minty", 100, "#12c99a", "#c8ffe9"), s("disco", "Disco", 280, "#8a3ffc", "#ffd23f"), s("gold", "Gold", 700, "#ffc21a", "#fff0b0")],
  },
  {
    slug: "fruit-drop-merge", title: "Fruit Drop Merge", cats: ["puzzle", "casual"], color: "#ff4f6d", unit: "points",
    tagline: "Two of a kind make something bigger.",
    about: ["Drop fruit into the crate. When two of the same touch they merge into the next one up, all the way to a watermelon.", "They roll, bump and wedge themselves into the worst possible corner. Keep the pile below the line."],
    controls: [{ keys: "Mouse", does: "Move and click to drop" }, { keys: "← → + Space", does: "Move and drop" }],
    touch: "Slide to aim, lift to drop.",
    tips: ["Keep the biggest fruit in one corner.", "Order the pile from big to small.", "Wait for things to settle before the next drop."],
    search: "suika watermelon game merge fruit drop 2048", skins: [s("picnic", "Picnic", 0, "#9be0f7", "#e9a45c"), s("sunset", "Sunset", 100, "#ff9f80", "#a8583c"), s("night", "Night", 250, "#2b2f6b", "#7a5fb0"), s("mint", "Mint", 500, "#a8f0d0", "#2f9a7d")],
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
    slug: "stick-swing", title: "Stick Swing", cats: ["skill"], color: "#ff8f3b", unit: "level", levels: 20, quick: true,
    tagline: "Hook on, swing, let go, fly.",
    about: ["Grab a hook, ride the swing and let go at the right moment to fly to the next one. Bounce pads and saw blades keep the rhythm honest.", "Twenty levels, one button."],
    controls: [{ keys: "Hold click / Space", does: "Hook on and swing" }, { keys: "Release", does: "Let go" }],
    touch: "Hold anywhere to hook on. Lift your finger to fly.",
    tips: ["Let go while you are still rising.", "A shorter rope swings faster.", "Bounce pads work best when you fall onto them flat."],
    search: "stickman hook swing rope spider", skins: [s("inky", "Inky", 0, "#1d1a2b", "#ff3b5c"), s("mint", "Mint", 120, "#0e7f6b", "#ffd23f"), s("sunny", "Sunny", 260, "#ff7a1a", "#ffffff"), s("royal", "Royal", 600, "#5a2fd0", "#ffc21a")],
  },
  {
    slug: "block-pop", title: "Block Pop", cats: ["puzzle", "casual"], color: "#8a5bff", unit: "points",
    tagline: "Fit the blocks, clear the lines, keep the combo alive.",
    about: ["Drop pieces on the board and fill a row or column to pop it. Clear several at once or in a row and the combo grows.", "No timer. The only rush is seeing your last gap disappear."],
    controls: [{ keys: "Mouse", does: "Drag a piece onto the board" }],
    touch: "Drag a piece onto the board. It floats above your finger so you can see it.",
    tips: ["Keep room for a 3×3 square at all times.", "Place all three pieces in your head before the first one.", "Corners fill last. Start there."],
    search: "blocky blast block blast puzzle tetris woodoku 1010", skins: [s("candy", "Candy", 0, "#ff4f6d", "#ffd23f"), s("ocean", "Ocean", 100, "#0fa3b1", "#2f6df6"), s("sunset", "Sunset", 250, "#ff7a1a", "#b04bff"), s("jungle", "Jungle", 500, "#3da34c", "#ffc21a")],
  },
  {
    slug: "snow-sled-3d", title: "Snow Sled 3D", cats: ["3d", "running", "sports"], color: "#7cc7ff", unit: "points",
    tagline: "One sled, one mountain, no brakes.",
    about: ["Point the sled downhill and stay out of the trees. Ramps throw you clear over logs and cabins, and presents are scattered in the places you should not be steering.", "The slope never ends. You will."],
    controls: [{ keys: "← →", does: "Steer" }],
    touch: "Hold or drag to the left or right to steer.",
    tips: ["Small corrections early beat big ones late.", "Take a ramp whenever you see one.", "Presents near trees are bait."],
    search: "snow rider 3d sled ski winter christmas gifts", skins: [s("classic", "Classic", 0, "#d9412b", "#b9793f"), s("comet", "Comet", 150, "#2f8bff", "#dff4ff"), s("candy", "Candy", 350, "#ff6fae", "#ffffff"), s("gold", "Gold", 900, "#ffc21a", "#7a4a12")],
  },
  {
    slug: "bow-duel", title: "Bow Duel", cats: ["action", "skill", "sports", "duo"], color: "#ff7a4a", unit: "knockouts",
    tagline: "Draw, aim, release. Headshots count extra.",
    about: ["Two archers, two pillars, one winner. Pull back to set power and angle, then watch your rival fold up and tumble into the canyon.", "A new challenger rises after every win, and every fifth one wears a crown."],
    controls: [{ keys: "Drag & release", does: "Aim and shoot" }],
    touch: "Drag back anywhere to aim, let go to shoot.",
    tips: ["Aim higher than you think at long range.", "A headshot ends most duels in one arrow.", "Knockouts heal you a little."],
    duo: { how: "Take turns to draw and shoot. Mind the wind: it changes. First to three rounds wins." },
    search: "2 player two player multiplayer ragdoll archers bow arrow stickman archery duel", skins: [s("ranger", "Ranger", 0, "#2f8bff", "#ffd23f"), s("rose", "Rose", 120, "#ff4f7b", "#ffffff"), s("forest", "Forest", 280, "#2fae5a", "#ffb01f"), s("shade", "Shade", 700, "#3b3560", "#7ff0ff")],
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
  {
    slug: "chess-royal", title: "Chess Royal", cats: ["3d", "puzzle", "casual", "duo"], color: "#8d5230", unit: "opponent", levels: 8,
    tagline: "Real 3D chess against eight opponents, or a friend beside you.",
    about: ["Full chess on a polished wooden set: castling, en passant, promotion and every kind of draw. Pick up a piece and the squares it can reach light up.", "Eight opponents wait in line. Pawnie forgets where the queen goes. The Grandmaster does not."],
    controls: [{ keys: "Click", does: "Choose a piece, then a square" }, { keys: "Drag", does: "Move a piece" }, { keys: "Hint", does: "See a strong move, three a game" }, { keys: "Undo", does: "Take a move back" }],
    touch: "Tap a piece, then tap where it should go. Dragging works too.",
    tips: ["Get knights and bishops out before the queen.", "Castle early. A king in the middle is a target.", "Before you move, ask what the last move threatened.", "Winning without Undo earns three stars."],
    duo: { how: "Player 1 has White, Player 2 has Black. The board turns round for whoever is next." },
    search: "chess 3d chess online play chess master king queen checkmate board game shatranj", skins: [s("classic", "Walnut", 0, "#ecd2a4", "#8d5230"), s("marble", "Marble", 150, "#e6e8ec", "#5b6f8a"), s("forest", "Forest", 350, "#eadfb8", "#3f7d5a"), s("royal", "Royal", 800, "#f5dfc0", "#a1385f")],
  },
  {
    slug: "checkers-club", title: "Checkers Club", cats: ["3d", "puzzle", "casual", "duo"], color: "#4f7d52", unit: "opponent", levels: 8,
    tagline: "Jump, double jump, get crowned. Eight opponents or one friend.",
    about: ["Classic checkers on a chunky wooden board. Move diagonally, jump over the other side's pieces and keep jumping while you can. Reach the far row and your piece gets a crown and learns to go backwards.", "If a jump is there, you have to take it. Good players use that against you."],
    controls: [{ keys: "Click", does: "Choose a piece, then a square" }, { keys: "Undo", does: "Take a move back" }],
    touch: "Tap a glowing piece, then tap where it should land.",
    tips: ["Keep your back row home as long as you can. It stops them getting kings.", "Offer one piece to win two.", "Stay near the middle. Pieces on the edge have half the moves."],
    duo: { how: "Player 1 has the near side, Player 2 the far side. The board turns round for whoever is next." },
    search: "checkers draughts dama board game 2 player online", skins: [s("classic", "Club", 0, "#e23b3b", "#4f7d52"), s("candy", "Candy", 120, "#ff6fae", "#5ad1e8"), s("wood", "Workshop", 300, "#f0cf98", "#94603a"), s("royal", "Royal", 700, "#ffc933", "#6d55b8")],
  },
  {
    slug: "four-drop", title: "Four Drop", cats: ["3d", "puzzle", "casual", "duo"], color: "#2463e0", unit: "opponent", levels: 8,
    tagline: "Drop the discs. First to line up four wins.",
    about: ["Seven columns, two colours and gravity. Line up four of your discs in any direction before the other side does.", "It takes ten seconds to learn. Beating Mother Board takes a little longer."],
    controls: [{ keys: "Click", does: "Drop a disc" }, { keys: "← →", does: "Choose a column" }, { keys: "Space", does: "Drop" }],
    touch: "Slide your finger over a column and let go to drop.",
    tips: ["The middle column is part of the most lines. Take it first.", "Build two threats at once. They can only block one.", "Check the space above your disc before you drop. You may be building their step."],
    duo: { how: "Take turns to drop a disc. Player 1 is red, Player 2 is yellow. First to four in a row wins." },
    search: "connect four 4 in a row four in a line drop discs 2 player", skins: [s("classic", "Classic", 0, "#ff3f4f", "#2463e0"), s("candy", "Candy", 100, "#ff70b4", "#8a5bff"), s("sunset", "Sunset", 250, "#ff7a1a", "#b12f63"), s("midnight", "Midnight", 600, "#3ee0ff", "#272a52")],
  },
  {
    slug: "solitaire", title: "Solitaire Classic", cats: ["puzzle", "casual"], color: "#1f7a4d", unit: "deal", levels: 100,
    tagline: "The card game everyone knows, and every deal here can be won.",
    about: ["Sort the deck into four piles, ace to king. Build down on the table in red and black, turn over what is hidden, and keep an empty column for a king.", "We play every deal through before you see it, so there is always a way out. Whether you find it is up to you."],
    controls: [{ keys: "Drag", does: "Move a card or a run" }, { keys: "Click a card", does: "Send it to its best place" }, { keys: "Click the deck / Space", does: "Turn the next card" }, { keys: "Z", does: "Undo" }],
    touch: "Tap a card to send it where it fits, or drag it. Tap the deck to turn a card.",
    tips: ["Turn over hidden cards before anything else.", "Do not empty a column unless a king is ready for it.", "Do not rush cards up to the piles. You may need that red six.", "Undo is free. Use it."],
    search: "solitaire klondike patience card game spider freecell online cards", skins: [s("classic", "Classic", 0, "#c8323f", "#1f7a4d"), s("ocean", "Ocean", 100, "#2176d2", "#1c5fa0"), s("forest", "Forest", 250, "#2b9a5c", "#2c6a3a"), s("royal", "Royal", 600, "#7a3fd0", "#4b2a86")],
  },
  {
    slug: "last-card", title: "Last Card", cats: ["casual", "puzzle", "duo"], color: "#e0353f", unit: "points",
    tagline: "Match the colour or the number. Get rid of the lot.",
    about: ["Seven cards each, one pile in the middle. Match it by colour or number, throw in a skip or a plus four, and be the first with empty hands.", "When you are down to one card, call it. Forget, and someone will catch you. They forget too, so watch them."],
    controls: [{ keys: "Click a card", does: "Play it" }, { keys: "Click the deck", does: "Draw" }, { keys: "Last card!", does: "Call it when you have one left" }, { keys: "Catch", does: "Catch a player who forgot" }],
    touch: "Tap a card to play it, or tap the deck to draw.",
    tips: ["Press Last card! as you play your second-to-last card.", "Save wild cards for when you are stuck, or when someone is about to go out.", "Change to the colour you hold most of.", "The player after you has one card left? That is what plus two is for."],
    duo: { how: "Two hands, one screen. Your cards stay hidden until you tap, so pass it over after each turn." },
    search: "uno card game color cards colour match four colors crazy eights multiplayer", skins: [s("classic", "Lagoon", 0, "#1f6f78", "#ffb81c"), s("sunset", "Sunset", 100, "#a8433f", "#ffb81c"), s("grape", "Grape", 250, "#4b2f8f", "#ff6fae"), s("mint", "Mint", 600, "#2c7d58", "#ffffff")],
  },
  {
    slug: "mahjong-garden", title: "Mahjong Garden", cats: ["puzzle", "casual"], color: "#2fa06a", unit: "garden", levels: 30,
    tagline: "Match free tiles, take the pile apart, breathe.",
    about: ["Find two tiles with the same picture that are free on one side and have nothing on top. Take them away and see what was underneath.", "Ten shapes to clear, from a small stepping stone to a fortress. Every pile is built so it can be cleared."],
    controls: [{ keys: "Click", does: "Choose a tile, then its twin" }, { keys: "Hint", does: "Show a pair" }, { keys: "Shuffle", does: "Mix what is left" }],
    touch: "Tap a tile, then tap its twin.",
    tips: ["Darker tiles are still locked in.", "Take from the tall stacks and the long rows first.", "Three of a kind open? Think about which two to take."],
    search: "mahjong solitaire tiles match connect majong titans", skins: [s("jade", "Jade", 0, "#2fa06a", "#fffaf0"), s("coral", "Coral", 100, "#ff7a6b", "#fffaf0"), s("sky", "Sky", 250, "#3f9be8", "#fffaf0"), s("gold", "Gold", 600, "#ffc233", "#fffaf0")],
  },
  {
    slug: "sudoku-zen", title: "Sudoku Zen", cats: ["puzzle", "casual"], color: "#e0508f", unit: "puzzle", levels: 60,
    tagline: "Nine numbers, nine squares, no guessing.",
    about: ["Fill the grid so every row, column and box has 1 to 9 once. Sixty puzzles that start friendly and end up properly hard.", "Each one has exactly one answer, and you can always reason your way to it. Make three mistakes and you start again."],
    controls: [{ keys: "Click", does: "Choose a square" }, { keys: "1 to 9", does: "Fill it in" }, { keys: "N", does: "Notes on or off" }, { keys: "Backspace", does: "Clear" }],
    touch: "Tap a square, then a number. Turn on Notes to pencil in maybes.",
    tips: ["Start with the number that appears most.", "Tap a number to light up all its twins.", "Use notes early on the hard ones."],
    search: "sudoku number puzzle brain game logic daily sudoku online free", skins: [s("dawn", "Dawn", 0, "#ff8fc4", "#e0508f"), s("sea", "Sea", 100, "#18a4ec", "#1b87d0"), s("pine", "Pine", 250, "#8ed0a0", "#2c9a5a"), s("night", "Night", 600, "#28306f", "#6a5bd8")],
  },
  {
    slug: "mole-garden", title: "Mole Garden", cats: ["puzzle", "casual"], color: "#7fca42", unit: "garden", levels: 30,
    tagline: "Dig the garden. Do not wake the moles.",
    about: ["Every number tells you how many moles are asleep next to that square. Work out where they are, plant a flower on top, and dig up everything else.", "Your first square is always safe and you never have to guess. If you wake one up, it was not bad luck."],
    controls: [{ keys: "Click", does: "Dig" }, { keys: "Hold click / F", does: "Plant a flower" }, { keys: "Click a number", does: "Dig round it once its moles are marked" }],
    touch: "Tap to dig, hold to plant a flower. Or use the button to switch.",
    tips: ["A 1 touching one closed square? That is your mole.", "Start from corners and edges.", "Two numbers side by side often give the answer together."],
    search: "minesweeper mines bomb logic puzzle flag classic windows", skins: [s("meadow", "Meadow", 0, "#8fd84f", "#e9c892"), s("beach", "Beach", 100, "#ffe08a", "#8fdcf0"), s("snow", "Snow", 250, "#eef6ff", "#a9c0de"), s("night", "Night", 600, "#3f9a7d", "#5b4f8a")],
  },
  {
    slug: "word-five", title: "Word Five", cats: ["puzzle", "casual"], color: "#22b573", unit: "points",
    tagline: "Six tries to find a five-letter word. Then another.",
    about: ["Type a word. Green letters are in the right place, orange ones belong somewhere else, grey ones are out.", "Solve it and the next word comes straight away. Your streak keeps growing until a word beats you, and there is no waiting for tomorrow."],
    controls: [{ keys: "A to Z", does: "Type" }, { keys: "Enter", does: "Try the word" }, { keys: "Backspace", does: "Delete a letter" }],
    touch: "Tap the letters, then Enter.",
    tips: ["Open with a word full of common letters, like CRANE.", "Grey letters are information too. Do not use them again.", "A letter can be in the word twice."],
    search: "wordle word game guess five letter words daily spelling vocabulary", skins: [s("classic", "Dusk", 0, "#22b573", "#ffb01f"), s("ocean", "Ocean", 100, "#19c0c9", "#ff8a4a"), s("berry", "Berry", 250, "#8a5bff", "#ff6fae"), s("forest", "Forest", 600, "#2f9a4f", "#f0a51c")],
  },
  {
    slug: "sugar-swap", title: "Sugar Swap", cats: ["puzzle", "casual"], color: "#ff3b8a", unit: "level", levels: 40,
    tagline: "Swap, match, and set off something big.",
    about: ["Swap two sweets to line up three. Line up four for a striped one that clears a whole row, or five for a chocolate ball that takes a whole colour.", "Every level asks for something different: a score, a colour, or ice to break. Save moves and they all go off at the end."],
    controls: [{ keys: "Drag", does: "Swap two sweets" }, { keys: "Click", does: "Pick one, then its neighbour" }],
    touch: "Swipe a sweet to swap it with its neighbour.",
    tips: ["Matches near the bottom shake up more of the board.", "Swap two special sweets together. Always.", "Four in a line, then an L shape, then five: that is the order of power.", "Stuck? Wait a moment and a swap will wiggle."],
    search: "candy crush match 3 three sweets saga jewels bejeweled puzzle", skins: [s("candy", "Candy land", 0, "#ff8fc4", "#a24bff"), s("beach", "Beach", 100, "#18a4ec", "#ffe0a0"), s("meadow", "Meadow", 250, "#8fd84f", "#58b6ff"), s("night", "Night", 600, "#28306f", "#6a5bd8")],
  },
  {
    slug: "cube-merge", title: "Cube Merge", cats: ["3d", "puzzle", "casual"], color: "#ff9a2e", unit: "points",
    tagline: "Shoot a cube at its twin. Watch the chain.",
    about: ["Slide a cube across the tray. When two of the same number touch, they jump together into one that is twice as big, and it looks for the next twin by itself.", "Reach 2048, then keep going. It is over when the pile crosses the red line."],
    controls: [{ keys: "Move the mouse", does: "Aim" }, { keys: "Click / Space", does: "Shoot" }, { keys: "← →", does: "Aim with keys" }],
    touch: "Drag to aim, let go to shoot.",
    tips: ["Keep big cubes at the back.", "Build neighbours: 8 next to 16 next to 32 makes a chain.", "The rainbow star cube merges with anything. Use it on your biggest."],
    search: "2048 cubes chain cube merge numbers shoot 3d join blocks", skins: [s("candy", "Candy", 0, "#ff7fb0", "#fff3e2"), s("mint", "Mint", 100, "#22b58a", "#eefcf4"), s("night", "Night", 250, "#8a6bff", "#39407a"), s("desk", "Wood", 600, "#7a4a2a", "#c98f5c")],
  },
  {
    slug: "sky-stack", title: "Sky Stack", cats: ["3d", "skill", "casual"], color: "#ff8a6a", unit: "floors", quick: true,
    tagline: "One tap. Perfect timing. How high?",
    about: ["A slab slides over your tower. Tap to drop it. Whatever hangs over the edge falls away, so the next one has less to land on.", "Land it dead centre and you lose nothing. Five perfect drops in a row and the tower starts growing back."],
    controls: [{ keys: "Click / Space", does: "Drop the slab" }],
    touch: "Tap anywhere to drop the slab.",
    tips: ["Watch the edge of the tower, not the moving slab.", "It has a rhythm. Find it, then stop thinking.", "A perfect streak is the only way to get width back."],
    search: "stack tower blocks building timing one tap build high", skins: [s("sunset", "Sunset", 0, "#ff8a6a", "#7a5cff"), s("ocean", "Ocean", 100, "#22c7b8", "#3aa8ff"), s("candy", "Candy", 250, "#ff8fd0", "#ffe27a"), s("gold", "Gold", 600, "#ffc42e", "#26306b")],
  },
  {
    slug: "parking-jam", title: "Parking Jam", cats: ["3d", "puzzle", "driving", "casual"], color: "#2f8bff", unit: "level", levels: 40,
    tagline: "Get every car out. Try not to bonk.",
    about: ["The car park is full and everyone wants to leave. Cars only go forwards and backwards, so work out who can move first.", "Clear the lot without a single bump for three stars. Forty car parks, and the last ones are packed."],
    controls: [{ keys: "Click a car", does: "Drive it out" }, { keys: "Drag a car", does: "Choose which way it goes" }],
    touch: "Tap a car to drive it out, or swipe it the way you want.",
    tips: ["Look at the edges first. Those cars block the rest.", "A swipe beats a tap when a car could go either way.", "Every level can be cleared. There is always one that is free."],
    search: "parking jam unblock car traffic puzzle car park escape 3d", skins: [s("city", "City", 0, "#ff4f5e", "#2f8bff"), s("candy", "Pastel", 100, "#ff8fc0", "#8fd8ff"), s("dark", "Midnight", 250, "#23242e", "#c9ced8"), s("gold", "Gold", 600, "#ffc42e", "#ffe08a")],
  },
  {
    slug: "blade-spin", title: "Blade Spin", cats: ["skill", "casual"], color: "#b2468c", unit: "points", quick: true,
    tagline: "Throw. Stick. Never touch steel.",
    about: ["A wheel spins and you have a handful of blades. Stick every one in the wood without hitting a blade that is already there.", "Slice apples for coins, burst the wheel to move on, and every fifth stage is a boss with tricks of its own."],
    controls: [{ keys: "Click / Space", does: "Throw" }],
    touch: "Tap to throw.",
    tips: ["Look at the gap, not at the wheel.", "Some wheels stop and turn back. Wait for it.", "You do not have to be fast. You have to be right."],
    search: "knife hit throw target log spin apple timing", skins: [s("steel", "Steel", 0, "#ffffff", "#c0392f"), s("jade", "Jade", 100, "#4fc79a", "#1f6b4a"), s("ember", "Ember", 250, "#ff6a2e", "#2b2038"), s("violet", "Violet", 600, "#a56bff", "#3a2470")],
  },
  {
    slug: "brick-burst", title: "Brick Burst", cats: ["skill", "casual"], color: "#8a5bff", unit: "level", levels: 36,
    tagline: "One paddle, one ball, a lot of bricks.",
    about: ["Keep the ball up and break every brick on the screen. Catch what falls: more balls, a fireball, lasers, a wider paddle.", "Thirty-six walls to clear, each one a different shape and a little faster than the last."],
    controls: [{ keys: "Move the mouse / ← →", does: "Move the paddle" }, { keys: "Click / Space", does: "Launch" }],
    touch: "Slide your finger to move, let go to launch.",
    tips: ["The edge of the paddle sends the ball out wide.", "Get a ball above the bricks and let it work.", "A fireball goes straight through. Aim it at the thick part."],
    search: "brick breaker breakout arkanoid ball paddle blocks bricks", skins: [s("neon", "Neon", 0, "#3ef0ff", "#8a5bff"), s("lava", "Lava", 100, "#ffb02e", "#ff3b3b"), s("mint", "Mint", 250, "#8affc4", "#12a88a"), s("gold", "Gold", 600, "#ffe9a0", "#e0981c")],
  },
  {
    slug: "cloud-hop", title: "Cloud Hop", cats: ["skill", "casual", "running"], color: "#3aa0f5", unit: "points", quick: true,
    tagline: "A round bird that cannot fly. Much.",
    about: ["Bounce from cloud to cloud, all the way from the meadow to outer space. Some clouds move, some fade, and some fall apart as you touch them.", "Grab balloons for a lift, land on storm clouds to pop them, and do not look down."],
    controls: [{ keys: "← → / A D", does: "Steer" }, { keys: "Mouse", does: "The bird follows it" }],
    touch: "Hold and move your finger. The bird follows.",
    tips: ["Leave one side of the sky and you come back on the other.", "Brown clouds break. Never trust a brown cloud.", "You can pop any enemy by landing on its head."],
    search: "doodle jump bounce platform jumping up bird sky endless", skins: [s("pip", "Pip", 0, "#ffb81c", "#fff0c2"), s("frost", "Frost", 100, "#4fb8ff", "#e6f6ff"), s("berry", "Berry", 250, "#ff6fa8", "#ffe3ee"), s("night", "Night", 600, "#5a4bd8", "#ffd23f")],
  },
  {
    slug: "deep-hook", title: "Deep Hook", cats: ["casual", "skill"], color: "#1668b8", unit: "earned",
    tagline: "Drop the line. Come up with everything.",
    about: ["Send your hook down to the dark, then steer it back up through as many fish as your line can carry. Sell the catch and go deeper.", "From sprats in the shallows to lantern fish and a whale made of stars. Your boat and your money are saved for next time."],
    controls: [{ keys: "Mouse / ← →", does: "Steer the hook" }, { keys: "Click / Space", does: "Cast" }],
    touch: "Tap to cast, slide to steer.",
    tips: ["Dodge the cheap fish on the way up. Save hooks for the good ones.", "A longer line is the best first upgrade.", "Chests are small, and worth it."],
    search: "fishing tiny fishing hook fish sea ocean idle catch upgrade", skins: [s("red", "Red boat", 0, "#e8413f", "#ffffff"), s("teal", "Teal boat", 100, "#18a89a", "#fff3d6"), s("pink", "Pink boat", 250, "#ff7ab8", "#ffffff"), s("gold", "Gold boat", 600, "#ffc42e", "#c0392f")],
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

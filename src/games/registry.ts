import type { GameModule } from "./kit/types";

/** Each game is its own chunk, fetched only when its page opens. */
export const LOADERS: Record<string, () => Promise<GameModule>> = {
  "metro-dash": () => import("./play/metro-dash"),
  "slope-rush": () => import("./play/slope-rush"),
  "snow-sled-3d": () => import("./play/snow-sled-3d"),
  "traffic-rush-3d": () => import("./play/traffic-rush-3d"),
  "police-getaway": () => import("./play/police-getaway"),
  "hole-city": () => import("./play/hole-city"),
  "block-pop": () => import("./play/block-pop"),
  "fruit-drop-merge": () => import("./play/fruit-drop-merge"),
  "wave-dash": () => import("./play/wave-dash"),
  "hill-truck": () => import("./play/hill-truck"),
  "oops-level": () => import("./play/oops-level"),
  "stick-swing": () => import("./play/stick-swing"),
  "bow-duel": () => import("./play/bow-duel"),
  "road-hopper": () => import("./play/road-hopper"),
  "helix-drop": () => import("./play/helix-drop"),
  "sky-obby": () => import("./play/sky-obby"),
  "kart-cup": () => import("./play/kart-cup"),
  "zombie-swarm": () => import("./play/zombie-swarm"),
  "penalty-stars": () => import("./play/penalty-stars"),
  "worm-arena": () => import("./play/worm-arena"),
  "bubble-pop": () => import("./play/bubble-pop"),
  "donut-clicker": () => import("./play/donut-clicker"),
};

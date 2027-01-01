import { Box, Car, Donut, Footprints, Ghost, Puzzle, Swords, Target, Trophy, Users } from "lucide-react";
import type { CategoryId } from "@/data/games";

const ICONS = { "3d": Box, driving: Car, running: Footprints, skill: Target, puzzle: Puzzle, action: Swords, sports: Trophy, casual: Donut, horror: Ghost, duo: Users };
export function CatIcon({ id, size = 24 }: { id: CategoryId; size?: number }) {
  const I = ICONS[id];
  return <I size={size} strokeWidth={2.4} aria-hidden="true" />;
}

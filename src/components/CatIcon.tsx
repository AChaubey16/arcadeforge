import { Box, Car, Footprints, Puzzle, Swords, Target } from "lucide-react";
import type { CategoryId } from "@/data/games";

const ICONS = { "3d": Box, driving: Car, running: Footprints, skill: Target, puzzle: Puzzle, action: Swords };
export function CatIcon({ id, size = 24 }: { id: CategoryId; size?: number }) {
  const I = ICONS[id];
  return <I size={size} strokeWidth={2.4} aria-hidden="true" />;
}

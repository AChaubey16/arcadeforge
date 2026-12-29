"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RotateCcw, Sparkles } from "lucide-react";
import { arcadeAudio } from "@/lib/audio";
import type { GameShellRenderProps } from "../GameShell";

const GRID = 8;

interface PieceShape {
  id: string;
  cells: [number, number][]; // [row, col]
  color: string;
  glow: string;
}

const SHAPE_POOL: Omit<PieceShape, "id">[] = [
  { cells: [[0, 0]], color: "#06B6D4", glow: "rgba(6,182,212,0.5)" },
  { cells: [[0, 0], [0, 1]], color: "#8B5CF6", glow: "rgba(139,92,246,0.5)" },
  { cells: [[0, 0], [1, 0]], color: "#8B5CF6", glow: "rgba(139,92,246,0.5)" },
  { cells: [[0, 0], [0, 1], [0, 2]], color: "#10B981", glow: "rgba(16,185,129,0.5)" },
  { cells: [[0, 0], [1, 0], [2, 0]], color: "#10B981", glow: "rgba(16,185,129,0.5)" },
  { cells: [[0, 0], [0, 1], [1, 0], [1, 1]], color: "#F59E0B", glow: "rgba(245,158,11,0.5)" },
  { cells: [[0, 0], [1, 0], [1, 1]], color: "#F43F5E", glow: "rgba(244,63,94,0.5)" },
  { cells: [[0, 0], [0, 1], [0, 2], [0, 3]], color: "#06B6D4", glow: "rgba(6,182,212,0.5)" },
  { cells: [[0, 0], [1, 0], [2, 0], [3, 0]], color: "#06B6D4", glow: "rgba(6,182,212,0.5)" },
  { cells: [[0, 0], [0, 1], [0, 2], [1, 1]], color: "#EC4899", glow: "rgba(236,72,153,0.5)" },
  { cells: [[0, 0], [0, 1], [1, 0]], color: "#38BDF8", glow: "rgba(56,189,248,0.5)" },
  {
    cells: [
      [0, 0], [0, 1], [0, 2],
      [1, 0], [1, 1], [1, 2],
      [2, 0], [2, 1], [2, 2],
    ],
    color: "#6366F1",
    glow: "rgba(99,102,241,0.55)",
  },
];

let pieceCounter = 1;

function randomTray(): (PieceShape | null)[] {
  return Array.from({ length: 3 }, () => {
    const pick = SHAPE_POOL[Math.floor(Math.random() * SHAPE_POOL.length)];
    return { ...pick, id: `p-${pieceCounter++}` };
  });
}

function emptyBoard(): (string | null)[][] {
  return Array.from({ length: GRID }, () => Array.from({ length: GRID }, () => null));
}

function canPlace(board: (string | null)[][], piece: PieceShape, r0: number, c0: number): boolean {
  for (const [dr, dc] of piece.cells) {
    const r = r0 + dr;
    const c = c0 + dc;
    if (r < 0 || r >= GRID || c < 0 || c >= GRID) return false;
    if (board[r][c] !== null) return false;
  }
  return true;
}

function hasAnyLegalMove(board: (string | null)[][], tray: (PieceShape | null)[]): boolean {
  for (const piece of tray) {
    if (!piece) continue;
    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        if (canPlace(board, piece, r, c)) return true;
      }
    }
  }
  return false;
}

export function BlockyNeonBlast({ api }: { api: GameShellRenderProps }) {
  const [board, setBoard] = useState<(string | null)[][]>(() => emptyBoard());
  const [tray, setTray] = useState<(PieceShape | null)[]>(() => randomTray());
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [hoverCell, setHoverCell] = useState<[number, number] | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [banner, setBanner] = useState<string | null>(null);
  const [gameOver, setGameOver] = useState(false);

  const resetGame = useCallback(() => {
    setBoard(emptyBoard());
    setTray(randomTray());
    setSelectedIdx(0);
    setHoverCell(null);
    setScore(0);
    setStreak(0);
    setBanner(null);
    setGameOver(false);
    api.setScore(0);
    api.setExtraStat("0X STREAK");
  }, [api]);

  useEffect(() => {
    resetGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api.restartKey]);

  // Quick-select keys 1, 2, 3
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "1" && tray[0]) setSelectedIdx(0);
      if (e.key === "2" && tray[1]) setSelectedIdx(1);
      if (e.key === "3" && tray[2]) setSelectedIdx(2);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tray]);

  const activePiece = selectedIdx >= 0 ? tray[selectedIdx] : null;
  const previewValid = Boolean(activePiece && hoverCell && canPlace(board, activePiece, hoverCell[0], hoverCell[1]));

  const previewKeys = new Set<string>();
  const clearRowsPreview = new Set<number>();
  const clearColsPreview = new Set<number>();
  if (previewValid && activePiece && hoverCell) {
    for (const [dr, dc] of activePiece.cells) {
      previewKeys.add(`${hoverCell[0] + dr},${hoverCell[1] + dc}`);
    }
    for (let r = 0; r < GRID; r++) {
      if (board[r].every((cell, c) => cell !== null || previewKeys.has(`${r},${c}`))) {
        clearRowsPreview.add(r);
      }
    }
    for (let c = 0; c < GRID; c++) {
      if (board.every((row, r) => row[c] !== null || previewKeys.has(`${r},${c}`))) {
        clearColsPreview.add(c);
      }
    }
  }

  const handlePlace = (r0: number, c0: number) => {
    if (gameOver || api.paused || !activePiece) return;
    if (!canPlace(board, activePiece, r0, c0)) return;
    arcadeAudio.unlock();

    const nextBoard = board.map((row) => [...row]);
    for (const [dr, dc] of activePiece.cells) {
      nextBoard[r0 + dr][c0 + dc] = activePiece.color;
    }

    const fullRows: number[] = [];
    const fullCols: number[] = [];
    for (let r = 0; r < GRID; r++) {
      if (nextBoard[r].every((v) => v !== null)) fullRows.push(r);
    }
    for (let c = 0; c < GRID; c++) {
      if (nextBoard.every((row) => row[c] !== null)) fullCols.push(c);
    }

    const linesCleared = fullRows.length + fullCols.length;
    for (const r of fullRows) {
      for (let c = 0; c < GRID; c++) nextBoard[r][c] = null;
    }
    for (const c of fullCols) {
      for (let r = 0; r < GRID; r++) nextBoard[r][c] = null;
    }

    const nextStreak = linesCleared > 0 ? streak + 1 : 0;
    const basePts = activePiece.cells.length * 10;
    const linePts = linesCleared > 0 ? linesCleared * linesCleared * 100 * Math.max(1, nextStreak) : 0;
    const totalPts = score + basePts + linePts;

    if (linesCleared > 0) {
      arcadeAudio.playLineClear(linesCleared);
      setBanner(linesCleared >= 2 ? `${linesCleared}X CROSS BLAST! +${linePts}` : `LINE CLEAR! +${linePts}`);
      window.setTimeout(() => setBanner(null), 950);
    } else {
      arcadeAudio.playClick();
    }

    let nextTray = tray.map((p, i) => (i === selectedIdx ? null : p));
    if (nextTray.every((p) => p === null)) {
      nextTray = randomTray();
    }
    const nextSel = nextTray.findIndex((p) => p !== null);

    setBoard(nextBoard);
    setTray(nextTray);
    setSelectedIdx(nextSel >= 0 ? nextSel : 0);
    setScore(totalPts);
    setStreak(nextStreak);
    api.setScore(totalPts);
    api.setExtraStat(`${nextStreak}X STREAK`);

    if (!hasAnyLegalMove(nextBoard, nextTray)) {
      setGameOver(true);
      arcadeAudio.playCrash();
      api.reportFinalScore(totalPts);
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center gap-3 overflow-hidden bg-gradient-to-br from-[#091827] via-[#0C1020] to-[#1A1033] p-3 select-none sm:gap-4 sm:p-5">
      {/* Banner feedback */}
      {banner && (
        <div className="pointer-events-none absolute top-4 left-1/2 z-20 -translate-x-1/2 rounded-full border border-cyan-400/50 bg-cyan-500/20 px-4 py-1 text-xs font-black tracking-wider text-cyan-200 shadow-lg backdrop-blur-md">
          <Sparkles className="mr-1 inline h-3.5 w-3.5" />
          {banner}
        </div>
      )}

      {/* 8x8 Neon Grid */}
      <div
        className="grid grid-cols-8 gap-1 rounded-2xl border border-indigo-500/30 bg-[#0F1426]/90 p-2 shadow-2xl sm:gap-1.5 sm:p-2.5"
        onMouseLeave={() => setHoverCell(null)}
      >
        {board.map((row, r) =>
          row.map((val, c) => {
            const key = `${r},${c}`;
            const isPreview = previewKeys.has(key);
            const willClear = clearRowsPreview.has(r) || clearColsPreview.has(c);
            return (
              <button
                key={key}
                type="button"
                aria-label={`Grid cell ${r + 1},${c + 1}`}
                onMouseEnter={() => setHoverCell([r, c])}
                onClick={() => handlePlace(r, c)}
                className="h-7 w-7 rounded-md border transition-all duration-100 sm:h-9 sm:w-9 sm:rounded-lg md:h-10 md:w-10"
                style={{
                  backgroundColor: val
                    ? val
                    : isPreview && activePiece
                    ? `${activePiece.color}88`
                    : willClear
                    ? "rgba(34,211,238,0.28)"
                    : "#171D35",
                  borderColor: willClear
                    ? "#22D3EE"
                    : val
                    ? "rgba(255,255,255,0.35)"
                    : isPreview
                    ? "#E0F2FE"
                    : "#232B4A",
                  boxShadow: val ? `0 0 12px ${val}66` : "none",
                }}
              />
            );
          })
        )}
      </div>

      {/* 3-Piece Tray */}
      <div className="flex items-center justify-center gap-2.5 sm:gap-4">
        {tray.map((piece, idx) => {
          const selected = idx === selectedIdx && Boolean(piece);
          return (
            <button
              key={piece ? piece.id : `empty-${idx}`}
              type="button"
              disabled={!piece}
              onClick={() => {
                arcadeAudio.playClick();
                setSelectedIdx(idx);
              }}
              className={`flex h-16 w-20 items-center justify-center rounded-xl border p-2 transition sm:h-20 sm:w-24 ${
                !piece
                  ? "border-white/5 bg-white/[0.02] opacity-30"
                  : selected
                  ? "scale-105 border-cyan-400 bg-cyan-500/15 shadow-lg shadow-cyan-500/20"
                  : "border-white/10 bg-[#141A30] hover:border-indigo-400"
              }`}
            >
              {piece && (
                <div
                  className="grid gap-0.5"
                  style={{
                    gridTemplateColumns: `repeat(${Math.max(...piece.cells.map((c) => c[1])) + 1}, 12px)`,
                    gridTemplateRows: `repeat(${Math.max(...piece.cells.map((c) => c[0])) + 1}, 12px)`,
                  }}
                >
                  {(() => {
                    const maxR = Math.max(...piece.cells.map((c) => c[0])) + 1;
                    const maxC = Math.max(...piece.cells.map((c) => c[1])) + 1;
                    const set = new Set(piece.cells.map(([r, c]) => `${r},${c}`));
                    return Array.from({ length: maxR * maxC }).map((_, i) => {
                      const rr = Math.floor(i / maxC);
                      const cc = i % maxC;
                      const filled = set.has(`${rr},${cc}`);
                      return (
                        <span
                          key={i}
                          className="h-3 w-3 rounded-[3px]"
                          style={{
                            backgroundColor: filled ? piece.color : "transparent",
                            boxShadow: filled ? `0 0 6px ${piece.glow}` : "none",
                          }}
                        />
                      );
                    });
                  })()}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Game Over Modal */}
      {gameOver && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/78 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xs rounded-2xl border border-indigo-500/40 bg-[#141828] p-6 text-center shadow-2xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-rose-400">No Moves Left</p>
            <h2 className="font-display mt-1 text-3xl font-black text-white font-mono-num">
              {score.toLocaleString()}
            </h2>
            <p className="mt-1 text-xs text-slate-400">Best: {Math.max(api.bestScore, score).toLocaleString()}</p>
            <button
              type="button"
              onClick={resetGame}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold text-white"
              style={{ background: "linear-gradient(135deg, #06B6D4, #6366F1)" }}
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Car,
  Flame,
  Gamepad2,
  Home,
  Menu,
  Moon,
  PanelLeft,
  Puzzle,
  Search,
  Sparkles,
  Sun,
  Swords,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { CATEGORIES, type SidebarFilter } from "@/data/games";
import { usePortal } from "./ThemeProvider";

const CATEGORY_META: Record<
  SidebarFilter,
  { icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; color: string; bg: string }
> = {
  all: { icon: Home, color: "#60A5FA", bg: "rgba(96,165,250,0.16)" },
  trending: { icon: Flame, color: "#FB7185", bg: "rgba(251,113,133,0.16)" },
  "Car & Drift": { icon: Car, color: "#FBBF24", bg: "rgba(251,191,36,0.16)" },
  "Skill & Platform": { icon: Sparkles, color: "#C084FC", bg: "rgba(192,132,252,0.16)" },
  "Puzzle & Merge": { icon: Puzzle, color: "#34D399", bg: "rgba(52,211,153,0.16)" },
  "Endless Runner": { icon: Zap, color: "#22D3EE", bg: "rgba(34,211,238,0.16)" },
  ".io & Action": { icon: Swords, color: "#F97316", bg: "rgba(249,115,22,0.16)" },
};

function BrandLogo() {
  return (
    <span className="inline-flex items-center gap-2">
      <svg width="32" height="32" viewBox="0 0 36 36" fill="none" aria-hidden="true" className="shrink-0 drop-shadow-md">
        <defs>
          <linearGradient id="af-logo-grad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6366F1" />
            <stop offset="55%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
        </defs>
        <rect width="36" height="36" rx="11" fill="url(#af-logo-grad)" />
        <path
          d="M10.5 25.5L18 8.5L25.5 25.5H21.2L19.8 22H16.2L14.8 25.5H10.5ZM17.1 18.7H18.9L18 15.8L17.1 18.7Z"
          fill="#FFFFFF"
        />
        <circle cx="28" cy="8.5" r="3" fill="#FDE047" />
      </svg>
      <span className="font-display text-lg font-black tracking-tight sm:text-[19px]" style={{ color: "var(--text-primary)" }}>
        ARCADE<span style={{ color: "var(--accent-cyan)" }}>FORGE</span>
      </span>
    </span>
  );
}

export function PortalShell({ children }: { children: React.ReactNode }) {
  const {
    theme,
    toggleTheme,
    muted,
    toggleMute,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    openCookieModal,
  } = usePortal();

  // Start collapsed on desktop like CrazyGames for maximum game art canvas!
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const handleCategoryClick = (id: SidebarFilter) => {
    setSelectedCategory(id);
    setMobileMenuOpen(false);
    if (pathname !== "/") {
      router.push("/");
    }
  };

  return (
    <div className="flex min-h-screen flex-col" style={{ backgroundColor: "var(--bg-page)" }}>
      {/* Single Razor-Clean 60px Top Navbar (CrazyGames Style) */}
      <header
        className="sticky top-0 z-40 border-b backdrop-blur-xl"
        style={{
          backgroundColor: "var(--nav-backdrop)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex h-[60px] items-center justify-between gap-3 px-3 sm:px-4">
          {/* Left: Hamburger / Rail Toggle + Brand Logo */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              aria-label="Open category menu"
              onClick={() => setMobileMenuOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-xl transition hover:bg-white/10 lg:hidden"
              style={{ color: "var(--text-primary)" }}
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              aria-label={sidebarExpanded ? "Collapse sidebar" : "Expand sidebar"}
              onClick={() => setSidebarExpanded((e) => !e)}
              className="hidden h-9 w-9 items-center justify-center rounded-xl transition hover:bg-white/10 lg:flex"
              style={{ color: "var(--text-secondary)" }}
            >
              <PanelLeft className="h-5 w-5" />
            </button>

            <Link
              href="/"
              onClick={() => {
                setSelectedCategory("all");
                setSearchQuery("");
              }}
              className="transition hover:opacity-90"
            >
              <BrandLogo />
            </Link>
          </div>

          {/* Center: Sleek Pill Search Bar */}
          <div className="relative hidden max-w-[440px] flex-1 md:block">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (pathname !== "/") router.push("/");
              }}
              placeholder="Search games..."
              aria-label="Search games"
              className="h-10 w-full rounded-full border pr-9 pl-10 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
              style={{
                backgroundColor: "var(--bg-surface-elevated)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-0.5 hover:bg-white/10"
                style={{ color: "var(--text-muted)" }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Right: Compact Action Pills */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/play/neon-drift-skyline/"
              prefetch={false}
              className="hidden items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-md shadow-indigo-500/30 transition hover:scale-105 xl:inline-flex"
              style={{ background: "linear-gradient(135deg, #6366F1, #06B6D4)" }}
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              Play Featured
            </Link>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? "Unmute sound effects" : "Mute sound effects"}
              className="flex h-9 w-9 items-center justify-center rounded-full border transition hover:brightness-110"
              style={{
                backgroundColor: "var(--bg-surface-elevated)",
                borderColor: "var(--border-subtle)",
                color: muted ? "var(--accent-rose)" : "var(--text-primary)",
              }}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              className="flex h-9 w-9 items-center justify-center rounded-full border transition hover:brightness-110"
              style={{
                backgroundColor: "var(--bg-surface-elevated)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              {theme === "dark" ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-500" />}
            </button>
          </div>
        </div>

        {/* Mobile-only Compact Search + Category Pills (Hidden on Desktop!) */}
        <div
          className="border-t px-3 py-2 lg:hidden"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <div className="relative w-40 shrink-0 md:hidden">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (pathname !== "/") router.push("/");
                }}
                placeholder="Search..."
                aria-label="Search games mobile"
                className="h-8 w-full rounded-full border pl-8 pr-2 text-xs outline-none"
                style={{
                  backgroundColor: "var(--bg-surface-elevated)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            {CATEGORIES.map((cat) => {
              const meta = CATEGORY_META[cat.id];
              const Icon = meta.icon;
              const active = selectedCategory === cat.id && pathname === "/";
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryClick(cat.id)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition"
                  style={{
                    backgroundColor: active ? "var(--accent-indigo)" : "var(--bg-surface)",
                    borderColor: active ? "var(--accent-indigo)" : "var(--border-subtle)",
                    color: active ? "#FFFFFF" : "var(--text-secondary)",
                  }}
                >
                  <Icon className="h-3.5 w-3.5" style={{ color: active ? "#FFFFFF" : meta.color }} />
                  {cat.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Workspace with Sleek Colorful Icon Rail */}
      <div className="flex flex-1">
        <aside
          aria-label="Game categories"
          className={`sticky top-[60px] hidden h-[calc(100vh-60px)] shrink-0 flex-col border-r py-3 transition-all duration-200 lg:flex ${
            sidebarExpanded ? "w-[216px] px-2.5" : "w-[64px] items-center px-1.5"
          }`}
          style={{
            backgroundColor: "var(--rail-bg)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <nav className="flex w-full flex-col gap-1">
            {CATEGORIES.map((cat) => {
              const meta = CATEGORY_META[cat.id];
              const Icon = meta.icon;
              const active = selectedCategory === cat.id && pathname === "/";
              return (
                <button
                  key={cat.id}
                  type="button"
                  title={cat.label}
                  onClick={() => handleCategoryClick(cat.id)}
                  className={`group flex h-10 items-center gap-3 rounded-xl transition ${
                    sidebarExpanded ? "w-full px-2.5" : "mx-auto w-10 justify-center"
                  }`}
                  style={{
                    backgroundColor: active ? meta.bg : "transparent",
                    color: active ? "var(--text-primary)" : "var(--text-secondary)",
                  }}
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition group-hover:scale-110"
                    style={{
                      backgroundColor: active ? meta.bg : "transparent",
                      color: meta.color,
                    }}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  {sidebarExpanded && (
                    <span className="truncate text-[13px] font-semibold">{cat.label}</span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Compact Divider + Trust Links when expanded */}
          {sidebarExpanded && (
            <div className="mt-auto border-t pt-3 px-2 space-y-1.5 text-xs" style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}>
              <Link href="/about/" className="block py-1 hover:text-cyan-400">About</Link>
              <Link href="/privacy-policy/" className="block py-1 hover:text-cyan-400">Privacy</Link>
              <Link href="/terms/" className="block py-1 hover:text-cyan-400">Terms</Link>
              <Link href="/contact/" className="block py-1 hover:text-cyan-400">Contact</Link>
            </div>
          )}
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
            <div
              className="relative z-10 flex w-68 max-w-[82vw] flex-col border-r p-4 shadow-2xl"
              style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-strong)" }}
            >
              <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
                <BrandLogo />
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1.5"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="mt-3 flex flex-col gap-1">
                {CATEGORIES.map((cat) => {
                  const meta = CATEGORY_META[cat.id];
                  const Icon = meta.icon;
                  const active = selectedCategory === cat.id && pathname === "/";
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleCategoryClick(cat.id)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold"
                      style={{
                        backgroundColor: active ? meta.bg : "transparent",
                        color: active ? "var(--text-primary)" : "var(--text-secondary)",
                      }}
                    >
                      <Icon className="h-4.5 w-4.5" style={{ color: meta.color }} />
                      {cat.label}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        )}

        {/* Main Content + Compact Footer */}
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="flex-1 px-3 py-3 sm:px-5 sm:py-4 lg:px-6">{children}</main>

          <footer
            className="mt-10 border-t px-4 py-6 sm:px-6"
            style={{
              backgroundColor: "var(--rail-bg)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div className="flex flex-col gap-1.5">
                <BrandLogo />
                <p className="max-w-md text-xs" style={{ color: "var(--text-muted)" }}>
                  Free, instant HTML5 browser games built for desktop &amp; mobile. Zero downloads, zero logins.
                </p>
              </div>

              <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                <Link href="/about/" prefetch={false} className="transition hover:text-cyan-400">About</Link>
                <Link href="/privacy-policy/" prefetch={false} className="transition hover:text-cyan-400">Privacy Policy</Link>
                <Link href="/terms/" prefetch={false} className="transition hover:text-cyan-400">Terms</Link>
                <Link href="/contact/" prefetch={false} className="transition hover:text-cyan-400">Contact &amp; DMCA</Link>
                <button type="button" onClick={openCookieModal} className="transition hover:text-cyan-400">
                  Cookie Settings
                </button>
              </div>
            </div>
            <p className="mt-4 border-t pt-3 text-[11px]" style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}>
              © {new Date().getFullYear()} ArcadeForge Studio · 100% original HTML5 games.
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}

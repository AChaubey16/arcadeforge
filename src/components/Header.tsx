"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Moon, Search, Sun, Volume2, VolumeX } from "lucide-react";
import { useRef, useState } from "react";
import { CATEGORIES, GAMES, SITE_NAME, cover } from "@/data/games";
import { sound } from "@/games/kit/sound";
import { K, useMounted, useStored, write } from "@/lib/store";
import { Blob } from "./Logo";

function find(q: string) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return GAMES.map((g) => {
    const title = g.title.toLowerCase();
    const all = `${title} ${g.cats.join(" ")} ${g.search} ${g.tagline.toLowerCase()}`;
    return { g, hit: words.every((w) => all.includes(w)), rank: title.startsWith(words[0] ?? "") ? 0 : title.includes(words[0] ?? "") ? 1 : 2 };
  })
    .filter((r) => r.hit)
    .sort((a, b) => a.rank - b.rank)
    .map((r) => r.g);
}

function SearchBox() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const list = find(q).slice(0, 7);
  const close = () => {
    setOpen(false);
    setQ("");
    input.current?.blur();
  };
  return (
    <div className={`search ${open ? "open" : "closed"}`} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <Search size={20} strokeWidth={2.6} aria-hidden="true" />
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-label="Search games"
        aria-expanded={open}
        aria-controls="search-results"
        placeholder="What do you want to play?"
        autoComplete="off"
        value={q}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQ(e.target.value);
          setAt(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") close();
          if (e.key === "ArrowDown") setAt((i) => Math.min(list.length - 1, i + 1));
          if (e.key === "ArrowUp") setAt((i) => Math.max(0, i - 1));
          if (e.key.startsWith("Arrow") && e.key !== "ArrowLeft" && e.key !== "ArrowRight") e.preventDefault();
          if (e.key === "Enter" && list[at]) {
            router.push(`/play/${list[at].slug}/`);
            close();
          }
        }}
      />
      {open && (
        <div className="results" id="search-results">
          {list.map((g, i) => (
            <Link key={g.slug} href={`/play/${g.slug}/`} data-on={i === at} onClick={close}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cover(g.slug)} alt="" width={52} height={52} />
              <span>
                <b className="block">{g.title}</b>
                <span className="text-sm" style={{ color: "var(--soft)" }}>
                  {g.tagline}
                </span>
              </span>
            </Link>
          ))}
          {!list.length && <p className="p-3">Nothing called “{q}” yet. Try “car”, “puzzle” or “stickman”.</p>}
        </div>
      )}
    </div>
  );
}

export function Header() {
  const path = usePathname();
  const mounted = useMounted();
  const coins = useStored(K.coins, 0);
  const muted = useStored(K.muted, false);
  const theme = useStored<string>(K.theme, "");
  const dark = mounted && (theme ? theme === "dark" : document.documentElement.dataset.theme === "dark");
  const cats = CATEGORIES.map((c) => (
    <Link key={c.id} href={`/c/${c.id}/`} className="chip" aria-current={path.startsWith(`/c/${c.id}`) ? "page" : undefined}>
      {c.name}
    </Link>
  ));
  return (
    <header className="top">
      <div className="wrap">
        <div className="top-in">
          <Link href="/" className="logo" aria-label={`${SITE_NAME} home`}>
            <Blob />
            {SITE_NAME}
          </Link>
          <nav className="nav main" aria-label="Categories">
            {cats}
          </nav>
          <SearchBox />
          <span className="wallet" title="Coins you have collected. Spend them on looks inside each game.">
            <i className="coin" />
            <span className="sr-only">Coins: </span>
            {coins.toLocaleString("en")}
          </span>
          <button className="icon-btn" aria-label={muted ? "Turn sound on" : "Mute sound"} onClick={() => sound.setMuted(!muted)}>
            {muted ? <VolumeX size={21} /> : <Volume2 size={21} />}
          </button>
          <button
            className="icon-btn theme-btn"
            aria-label={dark ? "Switch to day colours" : "Switch to night colours"}
            onClick={() => {
              const next = dark ? "light" : "dark";
              document.documentElement.dataset.theme = next;
              write(K.theme, next);
            }}
          >
            {dark ? <Sun size={21} /> : <Moon size={21} />}
          </button>
        </div>
        <nav className="cats-row" aria-label="Categories">
          {cats}
        </nav>
      </div>
    </header>
  );
}

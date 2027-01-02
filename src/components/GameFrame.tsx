"use client";
import { ChevronLeft, ChevronRight, Expand, Grid3x3, Heart, Home, Link2, Pause, Play, RotateCcw, Shrink, Users, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cover, type GameItem, type Skin } from "@/data/games";
import type { Result, Runner } from "@/games/kit/runner";
import { COL, NAME } from "@/games/kit/duo";
import { sound } from "@/games/kit/sound";
import { LOADERS } from "@/games/registry";
import { adsReady, betweenRuns, rewarded, whenLate } from "@/lib/ads";
import { K, NONE, NO_STARS, addRecent, read, toggleFav, useStored, write } from "@/lib/store";

type Screen = "loading" | "menu" | "play" | "paused" | "end" | "levels" | "duo" | "broken";

const starText = (n: number) => "★".repeat(n) + "☆".repeat(3 - n);

export function GameFrame({ game }: { game: GameItem }) {
  const { slug } = game;
  const stage = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const run = useRef<Runner | null>(null);
  const scoreEl = useRef<HTMLSpanElement>(null);
  const statEl = useRef<HTMLSpanElement>(null);
  const coinEl = useRef<HTMLSpanElement>(null);
  const [screen, setScreen] = useState<Screen>("loading");
  const [full, setFull] = useState(false);
  const [toast, setToast] = useState<{ s: string; big: boolean; n: number } | null>(null);
  const [end, setEnd] = useState<(Result & { record: boolean; level: number }) | null>(null);
  const [canRevive, setCanRevive] = useState(false);
  const [copied, setCopied] = useState(false);
  const best = useStored(K.best(slug), 0);
  const coins = useStored(K.coins, 0);
  const muted = useStored(K.muted, false);
  const owned = useStored(K.owned(slug), NONE);
  const skin = useStored(K.skin(slug), game.skins[0].id);
  const stars = useStored(K.stars(slug), NO_STARS);
  const fav = useStored(K.favs, NONE).includes(slug);
  const open = game.levels ? Math.min(game.levels, stars.length + 1) : 1;
  const [picked, setPicked] = useState(0);
  const level = picked || open;
  const banked = useRef(0);
  const revived = useRef(false);
  const busy = useRef(false);
  /** Two-player match on, and how many each has won since leaving the menu. */
  const [duo, setDuo] = useState(false);
  const [tally, setTally] = useState<[number, number]>([0, 0]);
  const match = useRef(0);

  /** Move coins from the run into the wallet, once. */
  const bank = useCallback(() => {
    const got = (run.current?.coins ?? 0) - banked.current;
    if (got > 0) {
      banked.current += got;
      write(K.coins, read(K.coins, 0) + got);
    }
  }, []);

  const begin = useCallback((lv?: number) => {
    const r = run.current;
    if (!r) return;
    bank();
    banked.current = 0;
    revived.current = false;
    if (lv) r.level = lv;
    // Two-player matches tour the levels, so rematches feel new.
    if (r.duo && game.levels) r.level = (match.current++ % game.levels) + 1;
    setDuo(r.duo);
    r.best = read(K.best(slug), 0);
    setEnd(null);
    setToast(null);
    setScreen("play");
    r.start();
  }, [bank, slug, game]);

  const onEnd = useCallback((res: Result) => {
    const r = run.current!;
    bank();
    if (res.duel !== undefined) {
      const w = res.duel;
      if (w >= 0) setTally((q) => [q[0] + (w === 0 ? 1 : 0), q[1] + (w === 1 ? 1 : 0)]);
      setEnd({ ...res, level: r.level, record: false });
      setCanRevive(false);
      setScreen("end");
      return;
    }
    const old = read(K.best(slug), 0);
    const value = game.levels ? (res.won ? r.level : 0) : res.score;
    if (value > old) write(K.best(slug), value);
    if (res.won && game.levels) {
      const st = [...read(K.stars(slug), NO_STARS)];
      st[r.level - 1] = Math.max(st[r.level - 1] ?? 0, res.stars);
      write(K.stars(slug), st);
      setPicked(Math.min(game.levels, r.level + 1));
    }
    if (!res.won && game.quick) return begin();
    setEnd({ ...res, level: r.level, record: !game.levels && value > old && old > 0 });
    setCanRevive(!res.won && r.canRevive && !revived.current && res.score > 0);
    setScreen("end");
  }, [bank, begin, game, slug]);
  const endRef = useRef(onEnd);
  useEffect(() => {
    endRef.current = onEnd;
  }, [onEnd]);

  useEffect(() => {
    let dead = false;
    let r: Runner | null = null;
    sound.init();
    // Closing the tab mid-run should not cost anyone their coins.
    window.addEventListener("pagehide", bank);
    void Promise.all([import("@/games/kit/runner"), LOADERS[slug](), document.fonts?.ready])
      .then(([{ Runner }, mod]) => {
        if (dead || !stage.current) return;
        r = new Runner(stage.current, mod, {
          onScore: (n) => scoreEl.current && (scoreEl.current.textContent = n.toLocaleString("en")),
          onStat: (s) => statEl.current && statEl.current.textContent !== s && (statEl.current.textContent = s),
          onCoins: (n) => coinEl.current && (coinEl.current.textContent = String(n)),
          onToast: (s, big) => setToast({ s, big, n: performance.now() }),
          onEnd: (e) => endRef.current(e),
        }, { skin: read(K.skin(slug), game.skins[0].id), level: game.levels ? Math.min(game.levels, read(K.stars(slug), NO_STARS).length + 1) : 1, best: read(K.best(slug), 0), quick: game.quick });
        run.current = r;
        setScreen("menu");
      })
      .catch((e) => {
        console.error(e);
        if (!dead) setScreen("broken");
      });
    return () => {
      dead = true;
      window.removeEventListener("pagehide", bank);
      bank();
      r?.destroy();
      run.current = null;
    };
  }, [slug, game, bank]);

  const goFull = useCallback((want: boolean) => {
    setFull(want);
    const el = box.current;
    if (want && el?.requestFullscreen) void el.requestFullscreen().catch(() => {});
    else if (!want && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }, []);
  useEffect(() => {
    const fs = () => {
      if (!document.fullscreenElement) setFull(false);
    };
    document.addEventListener("fullscreenchange", fs);
    return () => document.removeEventListener("fullscreenchange", fs);
  }, []);
  useEffect(() => {
    document.body.style.overflow = full ? "hidden" : "";
    return () => void (document.body.style.overflow = "");
  }, [full]);

  const play = useCallback((lv?: number, two?: boolean) => {
    if (busy.current || !run.current) return;
    if (two !== undefined) run.current.duo = two;
    sound.unlock();
    sound.click();
    addRecent(slug);
    // Phones get the whole screen; nobody enjoys a game in a letterbox.
    if (matchMedia("(pointer: coarse)").matches) goFull(true);
    begin(lv);
  }, [begin, goFull, slug]);
  const replay = useCallback(async (lv?: number) => {
    if (busy.current) return;
    busy.current = true;
    await betweenRuns(slug);
    busy.current = false;
    play(lv);
  }, [play, slug]);
  const pause = useCallback((on: boolean) => {
    if (!run.current) return;
    run.current.pause(on);
    setScreen(on ? "paused" : "play");
  }, []);
  useEffect(() => whenLate(() => pause(true)), [pause]);
  const menu = useCallback(() => {
    bank();
    if (run.current) {
      run.current.level = level;
      run.current.toMenu();
    }
    setDuo(false);
    setTally([0, 0]);
    setEnd(null);
    setToast(null);
    setScreen("menu");
  }, [bank, level]);
  const revive = async () => {
    if (busy.current) return;
    busy.current = true;
    const ok = await rewarded(`${slug}-revive`);
    busy.current = false;
    if (!ok) return setCanRevive(false);
    revived.current = true;
    setEnd(null);
    setScreen("play");
    run.current?.revive();
  };
  const pickLevel = (n: number) => {
    setPicked(n);
    const r = run.current;
    if (r && r.level !== n) {
      r.level = n;
      r.toMenu();
    }
  };
  const pickSkin = (s: Skin) => {
    const has = s.cost === 0 || owned.includes(s.id);
    if (!has) {
      if (coins < s.cost) return;
      write(K.coins, coins - s.cost);
      write(K.owned(slug), [...owned, s.id]);
    }
    sound.unlock();
    sound.click();
    write(K.skin(slug), s.id);
    const r = run.current;
    if (r) {
      r.skin = s.id;
      r.toMenu();
    }
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const onButton = !!t.closest?.("button, a, input");
      // Keys still held after a crash must not scroll the page away from the game.
      if ((screen === "play" || screen === "end") && !onButton && (e.code === "Space" || e.code.startsWith("Arrow"))) e.preventDefault();
      if (e.repeat || t.tagName === "INPUT" || e.ctrlKey || e.metaKey || e.altKey) return;
      const go = e.code === "Space" || e.code === "Enter";
      // Let a focused button or link do its own job.
      if (go && onButton) return;
      if (go && screen === "menu") play(level);
      else if (go && screen === "duo") play(undefined, true);
      // Two people hammering keys should not skip their own result.
      else if (go && screen === "end" && !(duo && e.code === "Space")) void replay(end?.won && !duo ? level : undefined);
      else if (go && screen === "paused") pause(false);
      else if (e.code === "KeyP" && (screen === "play" || screen === "paused")) pause(screen === "play");
      else if (e.code === "Escape" && screen === "play" && !document.fullscreenElement) pause(true);
      else if (e.code === "KeyM") sound.setMuted(!sound.muted);
      else return;
      e.preventDefault();
    };
    const away = () => {
      if (document.hidden && screen === "play") pause(true);
    };
    window.addEventListener("keydown", key);
    document.addEventListener("visibilitychange", away);
    return () => {
      window.removeEventListener("keydown", key);
      document.removeEventListener("visibilitychange", away);
    };
  }, [screen, play, replay, pause, level, end, duo]);

  const last = !duo && !!game.levels && end?.won && end.level === game.levels;
  return (
    <div>
      <div ref={box} className={full ? "full" : ""}>
        <div className="stage-box">
          {(screen === "loading" || screen === "broken") && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover(slug)} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-md" />
          )}
          <div ref={stage} className="stage" onPointerDown={() => (document.activeElement as HTMLElement | null)?.blur?.()} />

          {screen === "play" && toast && (
            <div key={toast.n} className={`toast ${toast.big ? "big" : ""}`}>
              {toast.s}
            </div>
          )}
          <div className="hud" hidden={screen !== "play" && screen !== "paused"} style={screen !== "play" && screen !== "paused" ? { display: "none" } : undefined}>
            <div>
              <span ref={scoreEl} className="score" style={game.levels || duo ? { display: "none" } : undefined}>
                0
              </span>
              <span className="pill" style={duo ? { display: "none" } : undefined}>
                <i className="coin" />
                <span ref={coinEl}>0</span>
              </span>
            </div>
            <span ref={statEl} className="pill" />
            <div className="justify-end">
              <button aria-label="Pause" onClick={() => pause(true)}>
                <Pause size={21} fill="currentColor" />
              </button>
            </div>
          </div>

          {screen === "loading" && (
            <div className="over">
              <p className="big">Loading…</p>
            </div>
          )}
          {screen === "broken" && (
            <div className="over">
              <p className="big">That didn’t start</p>
              <p className="max-w-md text-lg font-semibold">
                {game.cats.includes("3d") ? "This game needs 3D graphics, which seem to be turned off in this browser. Another browser or device should work." : "Check your connection and reload the page."}
              </p>
              <button className="btn go" onClick={() => window.location.reload()}>
                Reload
              </button>
            </div>
          )}
          {screen === "menu" && (
            <div className="over menu">
              <h2 className="big">{game.title}</h2>
              {game.levels ? (
                <div className="flex items-center gap-2">
                  <button className="icon-btn" aria-label="Previous level" disabled={level <= 1} onClick={() => pickLevel(level - 1)} style={{ opacity: level <= 1 ? 0.4 : 1 }}>
                    <ChevronLeft />
                  </button>
                  <button className="btn" onClick={() => setScreen("levels")}>
                    <Grid3x3 size={18} /> Level {level} of {game.levels}
                  </button>
                  <button className="icon-btn" aria-label="Next level" disabled={level >= open} onClick={() => pickLevel(level + 1)} style={{ opacity: level >= open ? 0.4 : 1 }}>
                    <ChevronRight />
                  </button>
                </div>
              ) : (
                best > 0 && (
                  <p className="pill">
                    Best: {best.toLocaleString("en")} {game.unit}
                  </p>
                )
              )}
              <button className="btn go play-btn" onClick={() => play(level)}>
                <Play fill="currentColor" size={34} /> Play
              </button>
              {game.duo && (
                <button className="btn duo-btn" onClick={() => setScreen("duo")}>
                  <Users size={21} /> 2 players
                </button>
              )}
              <div className="skins" role="group" aria-label="Looks">
                {game.skins.map((s) => {
                  const has = s.cost === 0 || owned.includes(s.id);
                  return (
                    <button key={s.id} aria-pressed={skin === s.id} className={!has && coins < s.cost ? "poor" : ""} onClick={() => pickSkin(s)} aria-label={has ? `Use ${s.name}` : `Buy ${s.name} for ${s.cost} coins`}>
                      <i style={{ background: `linear-gradient(135deg, ${s.colors[0]} 52%, ${s.colors[1]} 52%)` }} />
                      {has ? (
                        s.name
                      ) : (
                        <span className="flex items-center gap-1">
                          <span className="coin" /> {s.cost}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {screen === "duo" && game.duo && (
            <div className="over">
              <div className="sheet flex flex-col gap-4" style={{ width: "min(100%, 480px)" }}>
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl">2 players, one screen</h2>
                  <button className="icon-btn" aria-label="Close" onClick={() => setScreen("menu")}>
                    <X size={20} />
                  </button>
                </div>
                <p className="font-semibold">{game.duo.how}</p>
                {game.duo.keys && (
                  <div className="seats grid grid-cols-2 gap-3">
                    {(["WASD", "↑←↓→"] as const).map((move, i) => (
                      <div key={move} style={{ "--c": COL[i] } as React.CSSProperties}>
                        <h3>{NAME[i]}</h3>
                        <p>
                          <kbd>{move}</kbd> {game.duo!.keys!.move}
                        </p>
                        {game.duo!.keys!.a && (
                          <p>
                            <kbd>{i ? "L" : "F"}</kbd> {game.duo!.keys!.a}
                          </p>
                        )}
                        {game.duo!.keys!.b && (
                          <p>
                            <kbd>{i ? "K" : "G"}</kbd> {game.duo!.keys!.b}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {game.duo.touch && <p className="seats-touch font-semibold">{game.duo.touch}</p>}
                <button className="btn go" onClick={() => play(undefined, true)}>
                  <Play fill="currentColor" size={20} /> Start
                </button>
              </div>
            </div>
          )}
          {screen === "levels" && (
            <div className="over">
              <div className="sheet" style={{ width: "min(100%, 480px)" }}>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-2xl">Pick a level</h2>
                  <button className="icon-btn" aria-label="Close" onClick={() => setScreen("menu")}>
                    <X size={20} />
                  </button>
                </div>
                <div className="levels">
                  {Array.from({ length: game.levels! }, (_, i) => (
                    <button
                      key={i}
                      disabled={i + 1 > open}
                      aria-current={i + 1 === level}
                      aria-label={`Level ${i + 1}${stars[i] ? `, ${stars[i]} stars` : i + 1 > open ? ", locked" : ""}`}
                      onClick={() => {
                        pickLevel(i + 1);
                        play(i + 1);
                      }}
                    >
                      {i + 1}
                      <small>{stars[i] ? starText(stars[i]) : i + 1 > open ? "🔒" : "···"}</small>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
          {screen === "paused" && (
            <div className="over">
              <div className="sheet flex flex-col gap-3">
                <h2 className="text-3xl">Paused</h2>
                <button className="btn go" onClick={() => pause(false)}>
                  <Play fill="currentColor" size={20} /> Keep playing
                </button>
                <div className="grid grid-cols-2 gap-3">
                  <button className="btn" onClick={() => begin()}>
                    <RotateCcw size={19} /> Restart
                  </button>
                  <button className="btn" onClick={menu}>
                    <Home size={19} /> Menu
                  </button>
                  <button className="btn" onClick={() => sound.setMuted(!muted)}>
                    {muted ? <VolumeX size={19} /> : <Volume2 size={19} />} {muted ? "Sound off" : "Sound on"}
                  </button>
                  <button className="btn" onClick={() => goFull(!full)}>
                    {full ? <Shrink size={19} /> : <Expand size={19} />} {full ? "Exit full" : "Full screen"}
                  </button>
                </div>
              </div>
            </div>
          )}
          {screen === "end" && end && end.duel !== undefined && (
            <div className="over">
              <div className="sheet flex flex-col gap-3">
                <h2 className="text-4xl" style={end.duel !== -1 ? { color: COL[end.duel] } : undefined}>
                  {end.duel !== -1 ? `${NAME[end.duel]} wins!` : "It’s a draw!"}
                </h2>
                <p className="font-bold" style={{ color: "var(--soft)" }}>
                  {end.title}
                </p>
                <p className="title flex items-center justify-center gap-4 text-6xl tabular-nums" aria-label={`Matches won: ${NAME[0]} ${tally[0]}, ${NAME[1]} ${tally[1]}`}>
                  <span style={{ color: COL[0] }}>{tally[0]}</span>
                  <span className="text-3xl">–</span>
                  <span style={{ color: COL[1] }}>{tally[1]}</span>
                </p>
                <button className="btn go" onClick={() => replay()}>
                  <RotateCcw size={20} /> Rematch
                </button>
                <div className="grid grid-cols-2 gap-3">
                  <button className="btn" onClick={() => sound.setMuted(!muted)}>
                    {muted ? <VolumeX size={19} /> : <Volume2 size={19} />} Sound
                  </button>
                  <button className="btn" onClick={menu}>
                    <Home size={19} /> Menu
                  </button>
                </div>
              </div>
            </div>
          )}
          {screen === "end" && end && end.duel === undefined && (
            <div className="over">
              <div className="sheet flex flex-col gap-3">
                <h2 className="text-3xl">{last ? "You beat them all!" : end.title}</h2>
                {end.won && game.levels ? (
                  <p className="text-5xl" style={{ color: "#f5a800" }} aria-label={`${end.stars} of 3 stars`}>
                    {starText(end.stars)}
                  </p>
                ) : end.won && !end.score ? null : (
                  <>
                    <p className="title text-6xl tabular-nums">{end.score.toLocaleString("en")}</p>
                    <p className="font-bold" style={{ color: end.record ? "var(--hot)" : "var(--soft)" }}>
                      {end.record ? "New best!" : `Best: ${best.toLocaleString("en")} ${game.unit}`}
                    </p>
                  </>
                )}
                {end.coins > 0 && (
                  <p className="flex items-center justify-center gap-2 text-lg font-extrabold">
                    <i className="coin" /> +{end.coins}
                  </p>
                )}
                {canRevive && (
                  <button className="btn lime" onClick={revive}>
                    <Heart size={19} fill="currentColor" /> {adsReady() ? "Watch an ad to keep going" : "Keep this run going"}
                  </button>
                )}
                {end.won && game.levels ? (
                  last ? null : (
                    <button className="btn go" onClick={() => replay(level)}>
                      <Play fill="currentColor" size={20} /> Next level
                    </button>
                  )
                ) : (
                  <button className="btn go" onClick={() => replay()}>
                    <RotateCcw size={20} /> Play again
                  </button>
                )}
                <div className="grid grid-cols-2 gap-3">
                  {end.won && game.levels ? (
                    <button className="btn" onClick={() => replay()}>
                      <RotateCcw size={19} /> Again
                    </button>
                  ) : (
                    <button className="btn" onClick={() => sound.setMuted(!muted)}>
                      {muted ? <VolumeX size={19} /> : <Volume2 size={19} />} Sound
                    </button>
                  )}
                  <button className="btn" onClick={menu}>
                    <Home size={19} /> Menu
                  </button>
                </div>
              </div>
            </div>
          )}
          {full && screen !== "play" && (
            <button className="icon-btn absolute right-3 top-3 z-10" aria-label="Leave full screen" onClick={() => goFull(false)}>
              <X size={22} />
            </button>
          )}
        </div>
        <div className="bar">
          <h1 className="grow text-2xl">{game.title}</h1>
          <button className="icon-btn" aria-label={fav ? "Remove from favourites" : "Add to favourites"} aria-pressed={fav} onClick={() => toggleFav(slug)}>
            <Heart size={20} fill={fav ? "currentColor" : "none"} />
          </button>
          <button
            className="icon-btn"
            aria-label="Share this game"
            onClick={async () => {
              const url = window.location.href.split("#")[0];
              try {
                if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: game.title, url });
                else {
                  await navigator.clipboard.writeText(url);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1600);
                }
              } catch {
                // Closing the share sheet is not an error.
              }
            }}
          >
            {copied ? <span className="text-xs font-bold">Copied</span> : <Link2 size={20} />}
          </button>
          <button className="icon-btn" aria-label={muted ? "Turn sound on" : "Mute sound"} onClick={() => sound.setMuted(!muted)}>
            {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
          <button className="icon-btn" aria-label="Full screen" onClick={() => goFull(true)}>
            <Expand size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}

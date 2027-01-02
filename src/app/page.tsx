"use client";

import Blinds from "@/components/blinds";
import Footer from "@/components/footer";
import Header from "@/components/header";
import LevelProgress from "@/components/level-progress";
import PlayPauseButton from "@/components/play-pause-button";
import PrevNextButton from "@/components/prev-next-button";
import SettingsDialog from "@/components/settings-dialog";
import Timer from "@/components/timer";
import {
  advanceClock,
  deriveLevelState,
  loadGame,
  type RunningClock,
  startClock,
  saveGame,
} from "@/lib/game";
import {
  defaultSettings,
  loadSettings,
  saveSettings,
  Settings,
} from "@/lib/settings";
import { useCallback, useEffect, useRef, useState } from "react";

export default function Home() {
  const [settings, setSettings] = useState(defaultSettings);
  const [time, setTime] = useState(defaultSettings.levelMinutes * 60);
  const [level, setLevel] = useState(1);
  const [paused, setPaused] = useState(true);
  const [flashing, setFlashing] = useState(false);

  // `sb`, `nextSb`, `maxLevel` etc. are fully determined by `settings` and the
  // current level, so derive them during render instead of keeping a second
  // copy in state
  const { maxLevel, levelSeconds, sb, nextSb, progress, danger } =
    deriveLevelState(settings, level, time);

  // While running, the source of truth for the remaining time is a deadline
  // timestamp, not a decrementing counter: each tick recomputes the remaining
  // seconds from it, so the clock never drifts and stays correct even when the
  // browser throttles timers in a background tab
  const clockRef = useRef<RunningClock | null>(null);

  // Lazily created on the first play press (a user gesture, which is what
  // browser autoplay policies require to unlock audio)
  const audioCtxRef = useRef<AudioContext | null>(null);

  const settingsDialogRef = useRef<HTMLDialogElement>(null);

  // Blocks the game-state persist effect from clobbering the saved game with
  // defaults before the restore below has run
  const restoredRef = useRef(false);

  // Flash the screen to tell inaudible users that the time is up, using the
  // invert-flicker animation defined in globals.css
  const flash = useCallback(() => {
    setFlashing(true);
    setTimeout(() => setFlashing(false), 1000);
  }, []);

  const goToLevel = useCallback(
    (nextLevel: number) => {
      setLevel(nextLevel);
      setTime(levelSeconds);
      // A non-null deadline means the clock is running; checking the ref (not
      // `paused`) keeps this correct even from a stale closure
      if (clockRef.current !== null) {
        clockRef.current = startClock(nextLevel, levelSeconds, Date.now());
      }
    },
    [levelSeconds],
  );

  const syncClock = useCallback(
    (action: "tick" | "pause") => {
      if (!clockRef.current) return;

      const next = advanceClock(clockRef.current, Date.now(), levelSeconds, maxLevel, action);
      // Commit before notifying so overlapping resume events cannot replay alerts.
      clockRef.current = next.clock;
      setLevel(next.level);
      setTime(next.remaining);
      if (!next.clock) setPaused(true);

      if (next.alert) {
        beep(audioCtxRef.current);
        navigator.vibrate?.([200, 100, 200]);
        flash();
      }
    },
    [levelSeconds, maxLevel, flash],
  );

  const togglePaused = useCallback(() => {
    if (paused) {
      audioCtxRef.current ??= new AudioContext();
      if (audioCtxRef.current.state === "suspended") {
        audioCtxRef.current.resume();
      }
      clockRef.current = startClock(level, time, Date.now());
      setPaused(false);
      return;
    }

    syncClock("pause");
  }, [paused, level, time, syncClock]);

  // Restore settings and any in-progress game after mount; the server render
  // must use the defaults, so localStorage can only be read here. The one-off
  // cascading render this causes is exactly the intended hydration step.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const stored = loadSettings();
    if (stored) {
      setSettings(stored);
    }
    const active = stored ?? defaultSettings;

    const game = loadGame(active);
    if (game) {
      setLevel(game.level);
      setTime(game.remaining);
    } else {
      setTime(active.levelMinutes * 60);
    }
    restoredRef.current = true;
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Persist the game so a reload or accidental tab close resumes where the
  // game left off (always paused, never mid-countdown)
  useEffect(() => {
    if (!restoredRef.current) {
      return;
    }
    saveGame({ level, remaining: time });
  }, [level, time]);

  // Offline support: the service worker caches the app shell. Registered only
  // in production so the dev server never fights a stale cache
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js");
    }
  }, []);

  // The board usually runs on a laptop parked next to the table, so drive it
  // from the keyboard too. Elements that handle these keys themselves (buttons,
  // the settings inputs) are left alone.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, button, dialog")) {
        return;
      }

      if (event.key === " ") {
        event.preventDefault();
        togglePaused();
      } else if (event.key === "ArrowLeft" && level > 1) {
        goToLevel(level - 1);
      } else if (event.key === "ArrowRight" && level < maxLevel) {
        goToLevel(level + 1);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [togglePaused, goToLevel, level, maxLevel]);

  // Keep the screen awake while the clock is running — a timer that lets the
  // phone on the table go to sleep is not much of a timer. The browser drops
  // the lock when the tab is hidden, so re-acquire it on return
  useEffect(() => {
    if (paused || !("wakeLock" in navigator)) {
      return;
    }

    let lock: WakeLockSentinel | null = null;
    let cancelled = false;

    const acquire = async () => {
      try {
        const acquired = await navigator.wakeLock.request("screen");
        if (cancelled) {
          acquired.release();
        } else {
          lock = acquired;
        }
      } catch {
        // Denied (e.g. power saver) — the timer still works without it
      }
    };

    acquire();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        acquire();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      lock?.release().catch(() => {});
    };
  }, [paused]);

  useEffect(() => {
    if (paused) {
      return;
    }

    const tick = () => syncClock("tick");
    const onResume = () => {
      if (document.visibilityState === "visible") tick();
    };
    const timer = setInterval(tick, 250);
    document.addEventListener("visibilitychange", onResume);
    window.addEventListener("pageshow", onResume);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onResume);
      window.removeEventListener("pageshow", onResume);
    };
  }, [paused, syncClock]);

  function applySettings(next: Settings) {
    saveSettings(next);
    setSettings(next);
    // New schedule, new game
    clockRef.current = null;
    setPaused(true);
    setLevel(1);
    setTime(next.levelMinutes * 60);
  }

  return (
    <div
      className={`relative flex min-h-dvh flex-col gap-5 p-4 sm:gap-8 sm:p-8 squat:gap-3 squat:p-4 ${
        flashing ? "animate-invert-flicker" : ""
      }`}
    >
      {danger && (
        <div
          aria-hidden="true"
          className="danger-glow pointer-events-none fixed inset-0"
        />
      )}

      <Header
        level={level}
        maxLevel={maxLevel}
        onOpenSettings={() => settingsDialogRef.current?.showModal()}
      />

      <LevelProgress
        level={level}
        maxLevel={maxLevel}
        progress={progress}
        danger={danger}
      />

      <main className="flex flex-1 flex-col items-center justify-center gap-6 sm:gap-10 squat:flex-row squat:gap-8">
        <Timer time={time} danger={danger} />

        <div className="flex w-full max-w-3xl flex-col items-center gap-6 sm:gap-8 squat:max-w-xs squat:gap-4">
          <Blinds sb={sb} nextSb={nextSb} />

          <div className="flex items-center gap-3 sm:gap-4">
            <PrevNextButton
              currentLevel={level}
              maxLevel={maxLevel}
              onLevelChange={goToLevel}
              type={"prev"}
            />
            <PlayPauseButton onToggle={togglePaused} paused={paused} />
            <PrevNextButton
              currentLevel={level}
              maxLevel={maxLevel}
              onLevelChange={goToLevel}
              type={"next"}
            />
          </div>
        </div>
      </main>

      <Footer />

      <SettingsDialog
        // Remount on settings change so the dialog's draft state always
        // starts from the currently saved settings
        key={JSON.stringify(settings)}
        ref={settingsDialogRef}
        settings={settings}
        onSave={applySettings}
      />
    </div>
  );
}

// A short triple beep generated with the Web Audio API — no audio asset needed
function beep(ctx: AudioContext | null) {
  if (!ctx) {
    return;
  }

  const start = ctx.currentTime;
  for (let i = 0; i < 3; i++) {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 880;

    const t = start + i * 0.25;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.5, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(t);
    oscillator.stop(t + 0.22);
  }
}

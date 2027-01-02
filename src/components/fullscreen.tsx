import { useEffect, useSyncExternalStore } from "react";

function subscribe(update: () => void) {
  document.addEventListener("fullscreenchange", update);
  return () => document.removeEventListener("fullscreenchange", update);
}

function snapshot() {
  if (document.fullscreenElement === document.documentElement) return "active";
  if (
    document.fullscreenEnabled &&
    typeof document.documentElement.requestFullscreen === "function" &&
    typeof document.exitFullscreen === "function"
  )
    return "available";
  return null;
}

export function useFullscreen() {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}

async function toggle() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    // Permission or user activation may be denied. Only fullscreenchange
    // updates the controls, so the board stays usable in its actual mode.
  }
}

export default function FullscreenButton() {
  const mode = useFullscreen();
  const active = mode === "active";
  const label = active ? "Exit full screen" : "Full screen";

  useEffect(() => {
    if (!mode) return;
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.metaKey ||
        event.altKey ||
        event.ctrlKey ||
        event.shiftKey ||
        document.querySelector("dialog[open]") ||
        (event.target instanceof HTMLElement &&
          (event.target.isContentEditable ||
            event.target.closest("input, textarea, select")))
      )
        return;

      if (
        event.key.toLowerCase() === "f" ||
        (active && event.key === "Escape")
      ) {
        void toggle();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode, active]);

  if (!mode) return null;
  return (
    <button
      className="btn h-10 min-w-10 gap-2 px-0 md:px-3"
      aria-label={label}
      aria-keyshortcuts="F"
      title={label + " (F)"}
      onClick={(event) => {
        // Pointer clicks should leave Space available to the board.
        if (event.detail > 0) event.currentTarget.blur();
        void toggle();
      }}
    >
      <svg
        aria-hidden="true"
        className="size-5 text-accent"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d={
            active
              ? "M9 4v5H4m11-5v5h5M4 15h5v5m6 0v-5h5"
              : "M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"
          }
        />
      </svg>
      <span className="hidden text-sm md:inline">{label}</span>
    </button>
  );
}

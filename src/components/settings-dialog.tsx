import { Ref, useState } from "react";
import { duration, matches, schedules } from "@/lib/planner";
import type { Settings } from "@/lib/settings";

interface Props {
  ref: Ref<HTMLDialogElement>;
  settings: Settings;
  onSave: (settings: Settings) => void;
}

// The page remounts this component (via `key`) whenever the saved settings
// change, so the draft state below always starts from the current settings
export default function SettingsDialog({ ref, settings, onSave }: Props) {
  const [minutes, setMinutes] = useState(settings.levelMinutes);
  const [blinds, setBlinds] = useState(settings.smallBlinds);

  const valid =
    Number.isInteger(minutes) &&
    minutes >= 1 &&
    blinds.length >= 1 &&
    blinds.every((sb) => Number.isInteger(sb) && sb >= 1);

  function setBlind(index: number, value: number) {
    setBlinds(blinds.map((sb, i) => (i === index ? value : sb)));
  }

  const draft = { levelMinutes: minutes, smallBlinds: blinds };
  const active = schedules.find((s) => matches(s.settings, draft));

  function apply(schedule: (typeof schedules)[number]) {
    if (
      !window.confirm(
        `Replace the minutes and all blinds in this draft with ${schedule.name}? Your game stays unchanged until you save.`,
      )
    )
      return;
    setMinutes(schedule.settings.levelMinutes);
    setBlinds(schedule.settings.smallBlinds);
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="structure-title"
      className="m-auto w-[min(48rem,95vw)] max-h-[94dvh] overflow-hidden rounded-2xl border border-line bg-panel p-0 text-ink backdrop:bg-black/70 backdrop:backdrop-blur-sm"
      // Closing without saving discards the draft
      onClose={() => {
        setMinutes(settings.levelMinutes);
        setBlinds(settings.smallBlinds);
      }}
    >
      <form
        className="flex max-h-[93dvh] flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) {
            return;
          }
          onSave(draft);
          e.currentTarget.closest("dialog")?.close();
        }}
      >
        <header className="flex items-center justify-between border-b border-line px-5 py-4 squat:py-2">
          <h2 id="structure-title" className="text-xl font-semibold">
            Structure
          </h2>
          <output className="text-sm tabular-nums">
            {blinds.length} {blinds.length === 1 ? "level" : "levels"} ·{" "}
            <strong className="text-accent">
              {duration(minutes, blinds.length)} total
            </strong>
          </output>
        </header>

        <div className="grid min-h-0 grid-cols-1 overflow-auto overscroll-contain sm:grid-cols-[42%_58%] sm:overflow-hidden">
          <section className="space-y-4 p-4 sm:overflow-auto sm:border-r sm:border-line">
            <div className="flex items-center justify-between">
              <h3 className="label">Schedule</h3>
              <span className="text-sm text-accent">
                {active?.name ?? "Custom"}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-1">
              {schedules.map((schedule) => (
                <button
                  key={schedule.name}
                  type="button"
                  aria-pressed={schedule === active}
                  onClick={() => schedule !== active && apply(schedule)}
                  className="btn h-auto flex-col gap-1 px-1 py-3 text-sm aria-pressed:border-accent aria-pressed:bg-accent/10 aria-pressed:text-accent sm:items-start sm:px-4"
                >
                  {schedule.name}
                  <span className="text-xs font-normal text-ink">
                    {schedule.settings.smallBlinds.length} ×{" "}
                    {schedule.settings.levelMinutes}m
                    <span className="hidden sm:inline">
                      {" "}
                      ·{" "}
                      {duration(
                        schedule.settings.levelMinutes,
                        schedule.settings.smallBlinds.length,
                      )}
                    </span>
                  </span>
                </button>
              ))}
            </div>
            <label className="flex items-center justify-between gap-2 border-t border-line pt-4">
              <span className="label">Minutes per level</span>
              <input
                type="number"
                min={1}
                inputMode="numeric"
                value={Number.isNaN(minutes) ? "" : minutes}
                onChange={(e) => setMinutes(e.target.valueAsNumber)}
                className="input w-20 text-right"
              />
            </label>
            <div className="flex gap-2">
              {[5, 10, 15, 20].map((value) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={minutes === value}
                  className="btn h-11 min-w-0 flex-1 px-0 text-sm aria-pressed:border-accent aria-pressed:text-accent"
                  onClick={() => setMinutes(value)}
                >
                  {value}m
                </button>
              ))}
            </div>
          </section>
          <section className="px-4 pb-4 sm:overflow-auto sm:scroll-pt-12">
            <div className="label sticky top-0 z-10 flex items-center gap-2 bg-panel py-3 text-[10px] tracking-wider">
              <span className="w-6 text-right">LV</span>
              <span className="flex-1 text-right">Small blind</span>
              <span className="mr-12 w-20 text-right">Big blind</span>
            </div>
            <div className="flex flex-col gap-2">
              {blinds.map((sb, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-6 shrink-0 text-right font-mono text-xs tabular-nums text-dim">
                    {i + 1}
                  </span>
                  <input
                    type="number"
                    min={1}
                    inputMode="numeric"
                    aria-label={`Small blind for level ${i + 1}`}
                    value={Number.isNaN(sb) ? "" : sb}
                    onChange={(e) => setBlind(i, e.target.valueAsNumber)}
                    className="input min-w-0 flex-1 text-right"
                  />
                  <span className="w-20 shrink-0 text-right font-mono text-sm tabular-nums text-dim">
                    {Number.isInteger(sb) && sb > 0
                      ? (sb * 2).toLocaleString()
                      : "—"}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove level ${i + 1}`}
                    disabled={blinds.length === 1}
                    onClick={() => setBlinds(blinds.filter((_, j) => j !== i))}
                    className="btn btn-ghost h-11 min-w-10 px-0 text-lg"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                setBlinds([...blinds, (blinds[blinds.length - 1] || 100) * 2])
              }
              className="btn btn-ghost mt-3 !h-10 w-full border-line !border-dashed"
            >
              <span className="label">+ Add level</span>
            </button>
          </section>
        </div>
        <footer className="flex items-center justify-between gap-2 border-t border-line px-4 py-3 squat:py-1">
          <p className="text-xs text-slate-300">
            {valid ? "Saving restarts at level 1." : "Enter whole numbers ≥ 1."}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={(e) => e.currentTarget.closest("dialog")?.close()}
              className="btn h-11 px-3 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!valid}
              className="btn btn-accent h-11 px-4 text-sm"
            >
              Save
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}

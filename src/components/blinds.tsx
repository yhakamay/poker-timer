import type { CSSProperties } from "react";

interface Props {
  sb: number;
  nextSb: number | null;
}

function Panel({
  label,
  sb,
  muted = false,
}: {
  label: string;
  sb: number | null;
  muted?: boolean;
}) {
  const small = sb?.toLocaleString();
  const big = sb === null ? undefined : (sb * 2).toLocaleString();
  const chars = small && big ? small.length + big.length + 2 : 8;

  return (
    <div
      className={`blind-panel min-w-0 flex-1 rounded-2xl border border-line px-2 py-4 text-center sm:px-5 squat:flex-auto squat:py-1.5 ${muted ? "" : "blind-current"}`}
    >
      <div className={`label ${muted ? "" : "text-accent"}`}>{label}</div>
      <div
        style={{ "--chars": chars } as CSSProperties}
        className={`blind-value mt-2 font-mono leading-tight font-semibold tabular-nums whitespace-nowrap squat:mt-1 ${muted ? "text-dim" : "text-ink"}`}
      >
        {sb === null ? (
          "—"
        ) : (
          <>
            {small}
            <span className="mx-[0.2em] font-light text-dim">/</span>
            {big}
          </>
        )}
      </div>
    </div>
  );
}

export default function Blinds({ sb, nextSb }: Props) {
  return (
    <div className="flex w-full gap-3 squat:flex-col squat:gap-2">
      <Panel label="Blinds" sb={sb} />
      <Panel label={nextSb === null ? "Final level" : "Next"} sb={nextSb} muted />
    </div>
  );
}

import Link from "next/link";
import { useFullscreen } from "./fullscreen";

export default function Footer() {
  const mode = useFullscreen();
  return (
    <footer className="flex w-full items-center justify-between gap-4">
      <div className="hidden items-center gap-5 sm:flex pointer-coarse:hidden">
        <Hint keys={["Space"]} action="Play / pause" />
        <Hint keys={["←", "→"]} action="Level" />
        {mode &&
          (mode === "active" ? (
            <Hint keys={["Esc"]} action="Exit full screen" />
          ) : (
            <Hint keys={["F"]} action="Full screen" />
          ))}
      </div>

      <Link
        className="label ml-auto transition-colors hover:text-ink"
        href="https://x.com/yhakamay"
        target="_blank"
        rel="noopener noreferrer"
      >
        yhakamay
      </Link>
    </footer>
  );
}

function Hint({ keys, action }: { keys: string[]; action: string }) {
  return (
    <span className="flex items-center gap-1 text-sm text-ink/75">
      {keys.map((key) => (
        <kbd
          key={key}
          className="rounded-md border border-line bg-panel px-2 py-1 font-mono text-xs font-semibold text-ink"
        >
          {key}
        </kbd>
      ))}
      <span className="ml-1">{action}</span>
    </span>
  );
}

import { defaultSettings, type Settings } from "./settings";

export const schedules = [
  {
    name: "Quick",
    settings: {
      levelMinutes: 5,
      smallBlinds: [100, 200, 400, 800, 1600, 3200],
    },
  },
  { name: "Classic", settings: defaultSettings },
  {
    name: "Extended",
    settings: {
      levelMinutes: 15,
      smallBlinds: [
        100, 150, 200, 300, 400, 500, 750, 1000, 1500, 2000, 4000, 8000,
      ],
    },
  },
];

export function duration(minutes: number, levels: number) {
  if (!Number.isInteger(minutes) || minutes < 1) return "—";
  const total = minutes * levels;
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return [hours && `${hours}h`, rest && `${rest}m`].filter(Boolean).join(" ");
}

export function matches(a: Settings, b: Settings) {
  return (
    a.levelMinutes === b.levelMinutes &&
    a.smallBlinds.length === b.smallBlinds.length &&
    a.smallBlinds.every((value, i) => value === b.smallBlinds[i])
  );
}

import { expect, it } from "vitest";
import { defaultSettings } from "./settings";
import { duration, matches, schedules } from "./planner";

it("keeps Classic aligned with saved defaults", () => {
  expect(schedules.find((s) => s.name === "Classic")?.settings).toEqual(
    defaultSettings,
  );
  expect(
    matches(defaultSettings, { ...defaultSettings, levelMinutes: 5 }),
  ).toBe(false);
  expect(
    matches(defaultSettings, { ...defaultSettings, smallBlinds: [100] }),
  ).toBe(false);
});

it("summarizes complete schedules and incomplete edits", () => {
  expect(
    schedules.map(({ settings: s }) =>
      duration(s.levelMinutes, s.smallBlinds.length),
    ),
  ).toEqual(["30m", "1h 30m", "3h"]);
  expect(duration(NaN, 3)).toBe("—");
  expect(duration(1.5, 3)).toBe("—");
});

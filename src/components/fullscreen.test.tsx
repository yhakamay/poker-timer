import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import FullscreenButton from "./fullscreen";

const request = vi.fn();
const exit = vi.fn();

function enable() {
  Object.assign(document.documentElement, { requestFullscreen: request });
  Object.assign(document, { fullscreenEnabled: true, exitFullscreen: exit });
}

afterEach(() => {
  Reflect.deleteProperty(document.documentElement, "requestFullscreen");
  for (const name of [
    "fullscreenEnabled",
    "fullscreenElement",
    "exitFullscreen",
  ]) {
    Reflect.deleteProperty(document, name);
  }
  vi.resetAllMocks();
});

it("omits the control when unsupported", () => {
  render(<FullscreenButton />);
  expect(screen.queryByRole("button")).toBeNull();
});

it("keeps the board available after a denied request", () => {
  enable();
  request.mockRejectedValueOnce(new Error("Denied"));
  render(<FullscreenButton />);
  const button = screen.getByRole("button", { name: "Full screen" });
  button.focus();
  fireEvent.click(button, { detail: 1 });
  expect(document.activeElement).not.toBe(button);
  fireEvent.keyDown(window, { key: "f" });
  expect(request).toHaveBeenCalledTimes(2);
  expect(exit).not.toHaveBeenCalled();
});

it("tracks browser changes and supports Escape", () => {
  enable();
  render(<FullscreenButton />);
  Object.assign(document, { fullscreenElement: document.documentElement });
  fireEvent(document, new Event("fullscreenchange"));
  expect(screen.getByRole("button", { name: "Exit full screen" })).toBeTruthy();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(exit).toHaveBeenCalledOnce();
  Object.assign(document, { fullscreenElement: null });
  fireEvent(document, new Event("fullscreenchange"));
  expect(screen.getByRole("button", { name: "Full screen" })).toBeTruthy();
});

it("ignores typing, repeats, modified keys and settings", () => {
  enable();
  const { rerender } = render(
    <>
      <FullscreenButton />
      <input />
    </>,
  );
  fireEvent.keyDown(screen.getByRole("textbox"), { key: "f" });
  fireEvent.keyDown(window, { key: "f", repeat: true });
  fireEvent.keyDown(window, { key: "f", ctrlKey: true });
  rerender(
    <>
      <FullscreenButton />
      <dialog open />
    </>,
  );
  fireEvent.keyDown(window, { key: "f" });
  expect(request).not.toHaveBeenCalled();
});

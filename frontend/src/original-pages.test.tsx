// @vitest-environment jsdom
import { it, expect, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import "./test-dom";
import App from "./App";
afterEach(() => {
  cleanup();
  window.history.replaceState({}, "", "/");
  delete window.go;
});
// v1.REQ-003/007/008/009 TASK-012
it("包括 Displays 在内的六页使用原始应用外框和导航", async () => {
  window.go = {
    main: {
      App: {
        GetState: async () => ({
          screens: [],
          pictures: [],
          applied: [],
          plans: [],
          downloads: [],
          downloadDir: "",
        }),
        Search: async () => [],
      },
    },
  };
  const { container } = render(<App />);
  // v1.REQ-010-AC-001 外框直接占满根节点，避免再次引入居中卡片。
  const shell = container.querySelector(".surface-gradient");
  expect(shell?.parentElement === container).toBe(true);
  expect(shell?.classList.contains("h-full")).toBe(true);
  expect(shell?.classList.contains("w-full")).toBe(true);
  expect(shell?.className).not.toMatch(/max-w-|rounded-|(?:^|:)p-\d/);
  expect(document.querySelectorAll("main")).toHaveLength(1);
  expect(document.querySelector(".glass-bar")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Discover" })).toBeNull();
  const nav = await screen.findByRole("navigation");
  expect(nav.querySelectorAll("a")).toHaveLength(6);
  for (const [link, title] of [
    ["Sources", "Image sources"],
    ["Library", "Wallpaper library"],
    ["Auto Switch", "Auto switch"],
    ["Downloads", "Downloads"],
    ["Settings", "Settings"],
  ]) {
    fireEvent.click(screen.getByRole("link", { name: link }));
    expect(await screen.findByRole("heading", { name: title })).toBeTruthy();
    expect(document.querySelector(".glass-bar")).toBeTruthy();
  }
  fireEvent.click(screen.getByRole("link", { name: "Console" }));
  expect(
    await screen.findByRole("heading", { name: "Your displays" }),
  ).toBeTruthy();
});

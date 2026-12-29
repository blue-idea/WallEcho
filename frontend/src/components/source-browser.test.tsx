// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "../test-dom";
import App from "../App";

afterEach(() => {
  cleanup();
  delete window.go;
  window.history.replaceState({}, "", "/");
});

const makePics = (prefix: string, source: string, count: number, start = 1) =>
  Array.from({ length: count }, (_, idx) => {
    const n = start + idx;
    return {
      id: `${prefix}-${n}`,
      source,
      title: `${prefix} ${String(n).padStart(2, "0")}`,
      author: "Author",
      thumbUrl: "data:image/png;base64,AA==",
      pageUrl: "",
      width: 1920,
      height: 1080,
      available: true,
    };
  });

const baseState = {
  screens: [],
  pictures: [],
  applied: [],
  plans: [],
  downloads: [],
  downloadDir: "",
};

describe("SourceBrowser 来源、常用标签与每页 15 条分页", () => {
  it("v1.REQ-007-AC-005 展示三个来源和替换后的 10 个常用标签", async () => {
    window.go = {
      main: {
        App: {
          GetState: async () => baseState,
          SearchPage: async () => ({
            items: makePics("Bing", "bing", 2),
            page: 1,
            pageSize: 15,
            total: 2,
            totalPages: 1,
          }),
        },
      },
    };
    render(<App />);
    fireEvent.click(await screen.findByRole("link", { name: "Sources" }));
    await screen.findByRole("heading", { name: "Image sources" });

    for (const label of ["Bing highlights", "Unsplash", "Pixabay"]) {
      expect(screen.getByRole("button", { name: label })).toBeTruthy();
    }
    for (const tag of [
      "Nature",
      "City",
      "Architecture",
      "Abstract",
      "Space",
      "Ocean",
      "Mountain",
      "Minimal",
      "Wallpaper",
      "Movie",
    ]) {
      expect(screen.getByRole("button", { name: tag })).toBeTruthy();
    }
    expect(screen.queryByRole("button", { name: "Animal" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Night" })).toBeNull();
  });

  it("v1.REQ-007-AC-005 支持标签与关键词组合查询、每页 15 条分页与切换来源重置页码", async () => {
    const calls: Array<[string, string, number]> = [];
    window.go = {
      main: {
        App: {
          GetState: async () => baseState,
          SearchPage: async (source: string, query: string, page: number) => {
            calls.push([source, query, page]);
            if (source === "bing") {
              return { items: [], page: 1, pageSize: 15, total: 0, totalPages: 1 };
            }
            const items =
              page === 1
                ? makePics(`${source}-p1`, source, 15, 1)
                : makePics(`${source}-p2`, source, 5, 16);
            return { items, page, pageSize: 15, total: 20, totalPages: 2 };
          },
        },
      },
    };
    render(<App />);
    fireEvent.click(await screen.findByRole("link", { name: "Sources" }));
    await screen.findByRole("heading", { name: "Image sources" });

    // 切换到 Unsplash
    fireEvent.click(screen.getByRole("button", { name: "Unsplash" }));
    await screen.findByText("unsplash-p1 01");
    expect(screen.getByText("unsplash-p1 15")).toBeTruthy();
    expect(screen.queryByText("unsplash-p2 16")).toBeNull();

    // 翻到第 2 页
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByText("unsplash-p2 16");
    expect(calls.at(-1)).toEqual(["unsplash", "", 2]);

    // 点击 Movie 标签应重置回第 1 页并触发查询
    fireEvent.click(screen.getByRole("button", { name: "Movie" }));
    await waitFor(() => expect(calls.at(-1)).toEqual(["unsplash", "movie", 1]));

    // 输入关键词并点击 Search，应与标签组合查询
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "neon" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() => expect(calls.at(-1)).toEqual(["unsplash", "neon movie", 1]));

    // 再次点击 Movie 取消标签，保留关键词查询
    fireEvent.click(screen.getByRole("button", { name: "Movie" }));
    await waitFor(() => expect(calls.at(-1)).toEqual(["unsplash", "neon", 1]));

    // 切换到 Pixabay 同样重置到第 1 页
    fireEvent.click(screen.getByRole("button", { name: "Pixabay" }));
    await waitFor(() => expect(calls.at(-1)).toEqual(["pixabay", "neon", 1]));
  });

  it("v1.REQ-007-AC-005 选中 Bing 时按关键词与标签本地过滤并按每页 15 条分页", async () => {
    const bingItems = [
      ...makePics("Bing", "bing", 17, 1).map((item, i) => ({
        ...item,
        title: i < 16 ? `Wallpaper Scene ${i + 1}` : `Forest Trail ${i + 1}`,
      })),
    ];
    window.go = {
      main: {
        App: {
          GetState: async () => baseState,
          SearchPage: async () => ({
            items: bingItems,
            page: 1,
            pageSize: 15,
            total: bingItems.length,
            totalPages: 1,
          }),
        },
      },
    };
    render(<App />);
    fireEvent.click(await screen.findByRole("link", { name: "Sources" }));
    await screen.findByText("Wallpaper Scene 1");
    expect(screen.getByText("Wallpaper Scene 15")).toBeTruthy();
    expect(screen.queryByText("Wallpaper Scene 16")).toBeNull();

    // 点击 Wallpaper 标签过滤出 16 条，第 2 页仅 1 条
    fireEvent.click(screen.getByRole("button", { name: "Wallpaper" }));
    await screen.findByText("Wallpaper Scene 1");
    expect(screen.queryByText("Forest Trail 17")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByText("Wallpaper Scene 16");
    expect(screen.queryByText("Wallpaper Scene 1")).toBeNull();
  });
});

// @vitest-environment jsdom
import { afterEach, it, expect, vi } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor, act } from "@testing-library/react";
import "./test-dom";
import App from "./App";

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  delete window.go;
  window.history.replaceState({}, "", "/");
});

const makeScreens = () =>
  ["Left", "Right"].map((name, i) => ({
    id: name,
    name,
    width: 3840,
    height: 2160,
    left: (i - 1) * 3840,
    top: 0,
    isPrimary: i === 1,
  }));

const makePictures = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: `pic-${i + 1}`,
    title: `Pic ${String(i + 1).padStart(2, "0")}`,
    source: "local",
    width: 1920,
    height: 1080,
    author: "Author",
    pageUrl: "",
    thumbUrl: "data:image/png;base64,AA==",
    available: true,
  }));

// v1.REQ-003-AC-001 v1.REQ-005-AC-002
it("逐屏切换保留裁切草稿，缺图不能应用", async () => {
  const screens = makeScreens();
  window.go = {
    main: {
      App: {
        GetState: async () => ({
          screens,
          pictures: [],
          applied: [],
          plans: [],
          downloads: [],
          downloadDir: "",
        }),
      },
    },
  };
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: "Left" }));
  fireEvent.change(screen.getByLabelText("Fit"), { target: { value: "tile" } });
  fireEvent.click(screen.getByRole("button", { name: "Right" }));
  fireEvent.click(screen.getByRole("button", { name: "Left" }));
  expect(screen.getByDisplayValue("Tile")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: /Apply/ }).hasAttribute("disabled"),
  ).toBe(true);
});

// v1.REQ-002-AC-003 Display 图库按每页 12 条（4 列 × 3 行）分页，缩减数据后自动校正页码
it("Display 图库每页展示 12 条，支持翻页与列表缩减后自动回落", async () => {
  const screens = makeScreens();
  let pictures = makePictures(25);
  window.go = {
    main: {
      App: {
        GetState: async () => ({
          screens,
          pictures,
          applied: [],
          plans: [],
          downloads: [],
          downloadDir: "",
        }),
      },
    },
  };
  render(<App />);
  await screen.findByRole("button", { name: "Pic 01" });
  expect(screen.getByRole("button", { name: "Pic 12" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Pic 13" })).toBeNull();

  // 翻到第 2 页
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByRole("button", { name: "Pic 13" });
  expect(screen.getByRole("button", { name: "Pic 24" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Pic 01" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Pic 25" })).toBeNull();

  // 翻到第 3 页（剩余 1 条）
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByRole("button", { name: "Pic 25" });
  expect(screen.getByRole("button", { name: "Next" }).hasAttribute("disabled")).toBe(true);

  // 刷新后图片减少为 5 条，应自动校正回第 1 页且隐藏分页栏
  pictures = makePictures(5);
  fireEvent.click(screen.getByRole("button", { name: /Refresh displays/ }));
  await screen.findByRole("button", { name: "Pic 01" });
  expect(screen.getByRole("button", { name: "Pic 05" })).toBeTruthy();
  expect(screen.queryByRole("navigation", { name: "Pagination" })).toBeNull();
});

// v1.REQ-003-AC-003 Reset 按钮复原全部屏幕未应用的草稿且不提交 Apply
it("Reset 按钮无草稿时禁用，点击后复原全部屏幕草稿至已应用状态且不调用 Apply", async () => {
  const screens = makeScreens();
  const pictures = makePictures(2);
  let applyCalls = 0;
  window.go = {
    main: {
      App: {
        GetState: async () => ({
          screens,
          pictures,
          applied: [{ screenId: "Left", wallpaperId: "pic-1", fillMode: "contain" }],
          plans: [],
          downloads: [],
          downloadDir: "",
        }),
        Preview: async () => "preview-url",
        Apply: async () => {
          applyCalls += 1;
          return {
            screens,
            pictures,
            applied: [],
            plans: [],
            downloads: [],
            downloadDir: "",
          };
        },
      },
    },
  };
  render(<App />);
  const reset = await screen.findByRole("button", { name: "Reset" });
  expect(reset.hasAttribute("disabled")).toBe(true);

  // 修改左屏壁纸与适配模式
  fireEvent.click(screen.getByRole("button", { name: "Left" }));
  fireEvent.click(screen.getByRole("button", { name: "Pic 02" }));
  fireEvent.change(screen.getByLabelText("Fit"), { target: { value: "tile" } });

  // 修改右屏（原本无已应用记录）
  fireEvent.click(screen.getByRole("button", { name: "Right" }));
  fireEvent.click(screen.getByRole("button", { name: "Pic 01" }));

  expect(reset.hasAttribute("disabled")).toBe(false);
  expect(screen.getByRole("button", { name: /Apply wallpaper/ }).hasAttribute("disabled")).toBe(false);

  // 点击 Reset 复原全部屏幕
  fireEvent.click(reset);
  await screen.findByText("Selection reset");
  expect(applyCalls).toBe(0);
  expect(reset.hasAttribute("disabled")).toBe(true);
  expect(screen.getByRole("button", { name: /Apply wallpaper/ }).hasAttribute("disabled")).toBe(true);

  // 确认右屏回到未选图（图库无激活卡片）与默认 Cover
  expect(
    screen
      .getByRole("button", { name: "Pic 01" })
      .getAttribute("aria-pressed"),
  ).toBe("false");
  expect(screen.getByDisplayValue("Cover")).toBeTruthy();

  // 确认左屏回到已应用的 Pic 01 与 Contain
  fireEvent.click(screen.getByRole("button", { name: "Left" }));
  await waitFor(() => {
    expect(
      screen
        .getByRole("button", { name: "Pic 01" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(screen.getByDisplayValue("Contain")).toBeTruthy();
  });
});

it("控制台操作行紧凑展示且不显示壁纸文件名与目标提示行，图库卡片标示当前选中态", async () => {
  const screens = makeScreens();
  const fileTitle = "90b2549a994e414b86feb4e0a93d0a59.jpg";
  const pictures = [
    { ...makePictures(1)[0], id: "pic-hash", title: fileTitle },
    { ...makePictures(2)[1], id: "pic-2", title: "Mountain Lake" },
  ];
  window.go = {
    main: {
      App: {
        GetState: async () => ({
          screens,
          pictures,
          applied: [
            { screenId: "Right", wallpaperId: "pic-hash", fillMode: "stretch" },
          ],
          plans: [],
          downloads: [],
          downloadDir: "",
        }),
        Preview: async () => "preview-url",
      },
    },
  };
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: "Right" }));
  const toolbar = await screen.findByTestId("display-toolbar");
  expect(toolbar.textContent).toContain("Right");
  expect(toolbar.textContent).toContain("3840 × 2160");
  expect(toolbar.textContent).not.toContain(fileTitle);
  expect(
    screen
      .getByRole("button", { name: fileTitle })
      .getAttribute("aria-pressed"),
  ).toBe("true");

  // 为 Left 选图后，不应再渲染旧的“Apply to ...”状态条与画布底部提示文案
  expect(
    screen.queryByText("Select a display to customize its wallpaper"),
  ).toBeNull();
  const stageCanvas = screen.getByTestId("display-stage-canvas");
  expect(stageCanvas.style.width).toContain("100%");
  expect(stageCanvas.style.width).not.toContain("248");

  fireEvent.click(screen.getByRole("button", { name: "Left" }));
  fireEvent.click(screen.getByRole("button", { name: "Mountain Lake" }));
  expect(screen.queryByText(/Apply to/i)).toBeNull();
  expect(
    screen
      .getByRole("button", { name: "Mountain Lake" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
});

it("图库支持指定目录、取消选择、重扫与清除恢复全部壁纸", async () => {
  const screens = makeScreens();
  const pictures = makePictures(3);
  const chosenDir = "D:\\Wallpapers\\Nature";
  let currentLocalDir = "";
  let currentLocalDirIds: string[] = [];
  let pickedValue: string | null = null;
  const setFolderCalls: Array<[string, string]> = [];

  const makeLibrary = () => ({
    favorites: [],
    recent: [],
    localDir: currentLocalDir,
    localDirIds: currentLocalDirIds,
    windowStyle: "mac" as const,
    interval: 60,
    catalog: [],
    sizes: {},
    nextRuns: {},
  });

  window.go = {
    main: {
      App: {
        GetState: async () => ({
          screens,
          pictures,
          applied: [],
          plans: [],
          downloads: [],
          downloadDir: "",
          library: makeLibrary(),
        }),
        ChooseFolder: async () => pickedValue,
        SetFolder: async (kind: string, path: string) => {
          setFolderCalls.push([kind, path]);
          if (kind === "local") {
            currentLocalDir = path;
            currentLocalDirIds = path ? ["pic-2"] : [];
          }
        },
      },
    },
  };

  render(<App />);
  await screen.findByRole("button", { name: "Pic 01" });
  expect(screen.getByText("3 wallpapers")).toBeTruthy();

  // 取消选择时不调用 SetFolder
  fireEvent.click(screen.getByRole("button", { name: "Choose folder" }));
  await waitFor(() => expect(setFolderCalls).toEqual([]));

  // 选择目录后仅显示该目录下的壁纸，展示目录路径胶囊并更新计数
  pickedValue = chosenDir;
  fireEvent.click(screen.getByRole("button", { name: "Choose folder" }));
  await waitFor(() =>
    expect(setFolderCalls).toEqual([["local", chosenDir]]),
  );
  const badge = await screen.findByTestId("library-folder-badge");
  expect(badge.textContent).toContain(chosenDir);
  expect(screen.getByRole("button", { name: "Pic 02" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Pic 01" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Pic 03" })).toBeNull();
  expect(screen.getByText("1 wallpapers")).toBeTruthy();

  // 点击重新扫描目录会再次调用 SetFolder("local", currentLocalDir)
  fireEvent.click(screen.getByRole("button", { name: "Rescan folder" }));
  await waitFor(() =>
    expect(setFolderCalls).toEqual([
      ["local", chosenDir],
      ["local", chosenDir],
    ]),
  );

  // 点击显示全部清除目录并恢复全部壁纸
  fireEvent.click(screen.getByRole("button", { name: "Show all" }));
  await waitFor(() =>
    expect(setFolderCalls).toEqual([
      ["local", chosenDir],
      ["local", chosenDir],
      ["local", ""],
    ]),
  );
  await screen.findByRole("button", { name: "Pic 01" });
  expect(screen.getByRole("button", { name: "Pic 03" })).toBeTruthy();
  expect(screen.queryByTestId("library-folder-badge")).toBeNull();
  expect(screen.getByText("3 wallpapers")).toBeTruthy();
});

it("指定空目录时展示目录空态提示且不泄漏目录外壁纸", async () => {
  const screens = makeScreens();
  const pictures = makePictures(2);
  window.go = {
    main: {
      App: {
        GetState: async () => ({
          screens,
          pictures,
          applied: [],
          plans: [],
          downloads: [],
          downloadDir: "",
          library: {
            favorites: [],
            recent: [],
            localDir: "D:\\EmptyWalls",
            localDirIds: [],
            windowStyle: "mac",
            interval: 60,
            catalog: [],
            sizes: {},
            nextRuns: {},
          },
        }),
      },
    },
  };

  render(<App />);
  await screen.findByText(
    "No JPG or PNG images found in this folder (up to 2 levels).",
  );
  expect(screen.queryByRole("button", { name: "Pic 01" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Pic 02" })).toBeNull();
});

it("应用壁纸等提示位于刷新显示器按钮前的同一行，并在 5 秒后自动消失", async () => {
  const screens = makeScreens();
  const pictures = makePictures(2);
  window.go = {
    main: {
      App: {
        GetState: async () => ({
          screens,
          pictures,
          applied: [],
          plans: [],
          downloads: [],
          downloadDir: "",
        }),
        Preview: async () => "preview-url",
        Apply: async () => ({
          screens,
          pictures,
          applied: [{ screenId: "Left", wallpaperId: "pic-1", fillMode: "cover" }],
          plans: [],
          downloads: [],
          downloadDir: "",
        }),
      },
    },
  };

  render(<App />);
  await screen.findByRole("button", { name: "Pic 01" });

  // 先选图并点击 Apply wallpaper
  fireEvent.click(screen.getByRole("button", { name: "Left" }));
  fireEvent.click(screen.getByRole("button", { name: "Pic 01" }));

  vi.useFakeTimers();
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /Apply wallpaper/ }));
  });

  const status = screen.getByRole("status");
  expect(status.textContent).toContain("Wallpaper applied");

  const refreshBtn = screen.getByRole("button", { name: /Refresh displays/ });
  // 提示必须和刷新按钮处于同一操作行容器内，且紧邻其前
  expect(status.parentElement).toBe(refreshBtn.parentElement);
  expect(
    Boolean(
      status.compareDocumentPosition(refreshBtn) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ),
  ).toBe(true);
  expect(status.parentElement?.className).toContain("flex-nowrap");

  // 4 秒后仍存在；满 5 秒后自动消失
  await act(async () => {
    await vi.advanceTimersByTimeAsync(4000);
  });
  expect(screen.queryByRole("status")?.textContent).toContain("Wallpaper applied");

  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
  expect(screen.queryByRole("status")).toBeNull();
});

it("连续触发提示时会重置 5 秒自动消失计时器", async () => {
  const screens = makeScreens();
  const pictures = makePictures(2);
  window.go = {
    main: {
      App: {
        GetState: async () => ({
          screens,
          pictures,
          applied: [],
          plans: [],
          downloads: [],
          downloadDir: "",
        }),
        Preview: async () => "preview-url",
        Apply: async () => ({
          screens,
          pictures,
          applied: [{ screenId: "Left", wallpaperId: "pic-1", fillMode: "cover" }],
          plans: [],
          downloads: [],
          downloadDir: "",
        }),
      },
    },
  };

  render(<App />);
  await screen.findByRole("button", { name: "Pic 01" });

  fireEvent.click(screen.getByRole("button", { name: "Left" }));
  fireEvent.click(screen.getByRole("button", { name: "Pic 01" }));

  vi.useFakeTimers();
  // 第 1 次触发：Reset
  fireEvent.click(screen.getByRole("button", { name: "Reset" }));
  expect((screen.getByRole("status")).textContent).toContain("Selection reset");

  // 推进 3 秒后，重新选图并应用，触发第 2 次提示
  await act(async () => {
    await vi.advanceTimersByTimeAsync(3000);
  });
  fireEvent.click(screen.getByRole("button", { name: "Pic 02" }));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /Apply wallpaper/ }));
  });
  expect((screen.getByRole("status")).textContent).toContain("Wallpaper applied");

  // 再推进 3 秒（距第 1 次已 6 秒，距第 2 次仅 3 秒），新提示仍应保留
  await act(async () => {
    await vi.advanceTimersByTimeAsync(3000);
  });
  expect(screen.queryByRole("status")?.textContent).toContain("Wallpaper applied");

  // 再推进 2 秒（距第 2 次满 5 秒），新提示消失
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2000);
  });
  expect(screen.queryByRole("status")).toBeNull();
});

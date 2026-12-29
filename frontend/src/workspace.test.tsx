// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import App from "./App";
import "./test-dom";
afterEach(() => {
  cleanup();
  delete window.go;
  delete window.runtime;
  window.history.replaceState({}, "", "/");
});
const monitor = {
  name: "Left",
  id: "left",
  width: 3840,
  height: 2160,
  left: -3840,
  top: 0,
  isPrimary: false,
};
const pic = {
  id: "red",
  title: "Red",
  source: "local",
  width: 20,
  height: 10,
  author: "",
  pageUrl: "",
  thumbUrl: "data:image/png;base64,AA==",
  available: true,
};
const initial = {
  screens: [monitor],
  pictures: [pic],
  applied: [],
  plans: [],
  downloads: [],
  downloadDir: "",
};
function mount(api: object) {
  window.go = { main: { App: { GetState: async () => initial, ...api } } };
  render(<App />);
}
const press = async (name: string) =>
  fireEvent.click(await screen.findByRole("button", { name }));

it("v1.REQ-008-AC-003 下载与分配独立选择来源尺寸，取消不改变草稿", async () => {
  const remote = {
    ...pic, source: "bing", id: "bing-red", width: 3840, height: 2160,
    resolutions: [
      { id: "bing-red", width: 3840, height: 2160, label: "4K" },
      { id: "bing-red@1920x1080", width: 1920, height: 1080, label: "1K" },
    ],
  };
  const calls: string[] = [];
  const jobs = () => calls.map((wallpaperId) => ({
    id: wallpaperId, wallpaperId, status: "downloading", receivedBytes: 10, totalBytes: 20, error: "",
  }));
  mount({
    Search: async () => [remote],
    GetState: async () => ({ ...initial, downloads: jobs() }),
    StartDownload: async (id: string) => {
      calls.push(id);
      return jobs()[calls.length - 1];
    },
  });
  fireEvent.click(await screen.findByRole("link", { name: "Sources" }));
  await press("Download");
  await screen.findByRole("dialog", { name: "Resolution" });
  expect(screen.queryByText("2K")).toBeNull();
  await press("Close");
  expect(calls).toEqual([]);
  await press("Download");
  fireEvent.click(await screen.findByRole("button", { name: /4K/ }));
  await waitFor(() => expect(calls).toEqual(["bing-red"]));
  fireEvent.keyDown(await screen.findByRole("button", { name: /Assign Red/ }), { key: "ArrowDown" });
  fireEvent.click(await screen.findByRole("menuitem", { name: /Left/ }));
  fireEvent.click(await screen.findByRole("button", { name: /1K/ }));
  await waitFor(() => expect(calls).toEqual(["bing-red", "bing-red@1920x1080"]));
  await screen.findByText("Downloading");
  fireEvent.click(await screen.findByRole("link", { name: "Console" }));
  expect((await screen.findByAltText("Left")).getAttribute("src")).toBe(remote.thumbUrl);
});

it.each([
  ["Unsplash", "done"],
  ["Pixabay", "done"],
  ["Unsplash", "retry"],
  ["Pixabay", "reset"],
  ["Unsplash", "replace"],
  ["Bing", "done"],
])("v1.REQ-002-AC-001 %s 下载期间不能误用旧草稿，处理 %s", async (label, action) => {
  const source = label.toLowerCase();
  const remote = { ...pic, id: source + "-red", source, title: label + " Red", thumbUrl: "remote.png" };
  const requests: unknown[] = [];
  let started = false;
  let done = false;
  let failed = false;
  let changed = () => {};
  window.runtime = { EventsOn: (_, listener) => {
    changed = listener;
    return () => {};
  } };
  const job = () => ({
    id: "j", wallpaperId: remote.id, status: done ? "done" : failed ? "failed" : "downloading",
    receivedBytes: done ? 20 : 10, totalBytes: 20, error: "",
  });
  mount({
    GetState: async () => ({
      ...initial, downloads: started ? [job()] : [],
      pictures: done ? [pic, remote] : [pic],
    }),
    Search: async (s: string) => s === source ? [remote] : [],
    StartDownload: async (id: string) => {
      started = id === remote.id;
      return job();
    },
    ControlDownload: async (_: string, verb: string) => {
      if (verb === "retry") failed = false;
      return job();
    },
    Preview: async ({ wallpaperId }: { wallpaperId: string }) => wallpaperId,
    Apply: async (...args: unknown[]) => { requests.push(args); return initial; },
  });
  await press("Red");
  fireEvent.click(await screen.findByRole("link", { name: "Sources" }));
  if (source !== "bing") await press(label);
  fireEvent.keyDown(await screen.findByRole("button", { name: "Assign " + remote.title + " to a display" }), { key: "ArrowDown" });
  fireEvent.click(await screen.findByRole("menuitem", { name: /Left/ }));
  await waitFor(() => expect(started).toBe(true));
  await screen.findByText("Downloading");
  fireEvent.click(await screen.findByRole("link", { name: "Console" }));
  const apply = await screen.findByRole("button", { name: "Apply wallpaper" });
  expect(apply.hasAttribute("disabled")).toBe(true);
  await screen.findByText("Downloading");
  expect(screen.getByAltText("Left").getAttribute("src")).toBe(remote.thumbUrl);
  if (action === "retry") {
    failed = true;
    changed();
    await screen.findByText("Failed");
    fireEvent.click(await screen.findByRole("link", { name: "Downloads" }));
    await press("Retry");
    fireEvent.click(await screen.findByRole("link", { name: "Console" }));
    await screen.findByText("Downloading");
  }
  if (action === "reset") await press("Reset");
  if (action === "replace") await press("Red");
  done = true;
  changed();
  if (action === "replace") {
    await screen.findByRole("button", { name: remote.title });
    await waitFor(() => expect(screen.getByAltText("Left").getAttribute("src")).toBe(pic.id));
    return;
  }
  if (action === "reset") {
    await screen.findByRole("button", { name: remote.title });
    expect(
      screen.getByRole("button", { name: "Red" }).getAttribute("aria-pressed"),
    ).toBe("false");
    expect(apply.hasAttribute("disabled")).toBe(true);
    return;
  }
  await waitFor(() => expect(screen.getByAltText("Left").getAttribute("src")).toBe(remote.id));
  await press("Apply wallpaper");
  await waitFor(() => expect(requests).toEqual([[initial.screens, [
    { screenId: monitor.id, wallpaperId: remote.id, fillMode: "cover" },
  ]]]));
});
it("v1.REQ-002-AC-001 v1.REQ-005-AC-001 取消后重新选图并提交完整草稿", async () => {
  let picked = false;
  const requests: unknown[] = [];
  mount({
    PickImage: async () => (picked ? pic : null),
    Preview: async () => "preview",
    Apply: async (...args: unknown[]) => {
      requests.push(args);
      return initial;
    },
  });
  await press("Choose image");
  expect(
    screen.getByRole("button", { name: "Red" }).getAttribute("aria-pressed"),
  ).toBe("false");
  picked = true;
  await press("Choose image");
  await screen.findByAltText("Left");
  fireEvent.click(await screen.findByRole("link", { name: "Downloads" }));
  fireEvent.click(await screen.findByRole("link", { name: "Console" }));
  await screen.findByAltText("Left");
  await press("Apply wallpaper");
  await screen.findByText("Wallpaper applied");
  expect(requests).toEqual([
    [
      initial.screens,
      [{ screenId: "left", wallpaperId: "red", fillMode: "cover" }],
    ],
  ]);
});
it("v1.REQ-009-AC-001 编辑计划来源、目标和开关", async () => {
  let plans: unknown[] = [];
  mount({
    GetState: async () => ({ ...initial, plans }),
    SavePlan: async (p: object) => {
      const result = { ...p, id: "saved" };
      plans = [result];
      return result;
    },
    DeletePlan: async () => {
      plans = [];
    },
  });
  await screen.findByTestId("display-toolbar");
  fireEvent.click(await screen.findByRole("link", { name: "Auto Switch" }));
  fireEvent.click(
    (await screen.findAllByRole("button", { name: "Create plan" }))[0],
  );
  await screen.findByRole("dialog");
  await press("Create plan");
  await press("Edit plan");
  fireEvent.change(await screen.findByRole("spinbutton"), {
    target: { value: "15" },
  });
  await press("Save");
  await waitFor(() =>
    expect(plans[0]).toMatchObject({
      intervalMinutes: 15,
      screenIds: ["left"],
      sources: ["bing"],
    }),
  );
  const toggle = await screen.findByRole("switch");
  fireEvent.click(toggle);
  await waitFor(() => expect(plans[0]).toMatchObject({ enabled: true }));
  fireEvent.click(toggle);
  await waitFor(() => expect(plans[0]).toMatchObject({ enabled: false }));
  await press("Delete plan");
  await screen.findByRole("alertdialog");
  await press("Delete plan");
  await waitFor(() => expect(plans).toHaveLength(0));
});
it("v1.REQ-007-AC-002 v1.REQ-008-AC-002 缺密钥后切换来源并控制传输", async () => {
  let status = "downloading";
  let started = false;
  const d = () => ({
    id: "j",
    wallpaperId: "online",
    status,
    receivedBytes: 10,
    totalBytes: 20,
    error: "",
  });
  mount({
    Search: async (s: string) => {
      if (s !== "bing") throw Error("MISSING_KEY");
      return [{ ...pic, id: "online", source: "bing" }];
    },
    StartDownload: async () => {
      started = true;
      return d();
    },
    GetState: async () => ({ ...initial, downloads: started ? [d()] : [] }),
    ControlDownload: async (_: string, act: string) => {
      status =
        act === "pause"
          ? "paused"
          : act === "resume"
            ? "downloading"
            : "canceled";
      return d();
    },
  });
  fireEvent.click(await screen.findByRole("link", { name: "Sources" }));
  await press("Download");
  await waitFor(() => expect(started).toBe(true));
  await press("Unsplash");
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "red" } });
  await press("Search");
  await screen.findAllByText(/UNSPLASH_ACCESS_KEY/);
  await press("Pixabay");
  await screen.findAllByText(/PIXABAY_API_KEY/);
  fireEvent.click(screen.getByRole("link", { name: "Downloads" }));
  await press("Pause");
  await press("Resume");
  await press("Remove");
  await waitFor(() => expect(status).toBe("canceled"));
});
it("v1.REQ-001-AC-002 无桌面环境时展示连接提示", async () => {
  render(<App />);
  await screen.findByText(/Open the Wallpaper desktop app/);
});
it.each(["Left", "Right"])(
  "v1.REQ-005-AC-001 只为 %s 选图即可应用，未选屏无须图片",
  async (name) => {
    const screens = [
      monitor,
      { ...monitor, name: "Right", id: "right", left: 0, isPrimary: true },
    ];
    const requests: unknown[] = [];
    const state = { ...initial, screens };
    mount({
      GetState: async () => state,
      Preview: async () => "preview",
      Apply: async (...args: unknown[]) => {
        requests.push(args);
        return state;
      },
    });
    await press(name);
    await press("Red");
    const apply = screen.getByRole("button", { name: /Apply wallpaper/ });
    expect(apply.hasAttribute("disabled")).toBe(false);
    fireEvent.click(apply);
    await screen.findByText("Wallpaper applied");
    expect(requests).toEqual([
      [
        screens,
        [
          {
            screenId: name.toLowerCase(),
            wallpaperId: "red",
            fillMode: "cover",
          },
        ],
      ],
    ]);
  },
);
it("v1.REQ-005-AC-002 另一屏已有失效记录时只提交修改项", async () => {
  const screens = [
    monitor,
    { ...monitor, name: "Right", id: "right", left: 0, isPrimary: true },
  ];
  const requests: unknown[] = [];
  const state = {
    ...initial,
    screens,
    applied: [
      { screenId: "left", wallpaperId: "unavailable", fillMode: "tile" },
    ],
  };
  mount({
    GetState: async () => state,
    Preview: async () => "preview",
    Apply: async (...args: unknown[]) => {
      requests.push(args);
      return state;
    },
  });
  await press("Right");
  await press("Red");
  await press("Apply wallpaper");
  await screen.findByText("Wallpaper applied");
  expect(requests).toEqual([
    [screens, [{ screenId: "right", wallpaperId: "red", fillMode: "cover" }]],
  ]);
});

// v1.REQ-010-AC-001、002、003
it("读取已收藏图片、保存输入的下载目录并复用默认间隔", async () => {
  const changes: string[][] = [];
  const library = {
    favorites: ["red"],
    recent: [],
    localDir: "",
    windowStyle: "win",
    interval: 25,
    catalog: [],
    sizes: { red: 112 },
    nextRuns: {},
  };
  mount({
    GetState: async () => ({ ...initial, library }),
    SetFolder: async (...args: string[]) => {
      changes.push(args);
    },
  });
  await screen.findByTestId("display-toolbar");
  const page = async (name: string) =>
    fireEvent.click(await screen.findByRole("link", { name }));
  await page("Library");
  expect(await screen.findByText("Red")).toBeTruthy();
  await page("Settings");
  fireEvent.change(await screen.findByLabelText("Download folder"), {
    target: { value: "D:/Pictures" },
  });
  await press("Save");
  await waitFor(() => expect(changes).toEqual([["download", "D:/Pictures"]]));
  await page("Auto Switch");
  fireEvent.click(
    (await screen.findAllByRole("button", { name: "Create plan" }))[0],
  );
  expect((await screen.findByRole("spinbutton")).getAttribute("value")).toBe(
    "25",
  );
});

// v1.REQ-007-AC-003/004
it("图片源支持先测试再保存，清除后回退环境变量", async () => {
  const requests: string[][] = [];
  mount({
    SourceStatus: async () => ({
      bing: "public",
      unsplash: "environment",
      pixabay: "missing",
    }),
    TestSource: async (s: string, k: string) => {
      requests.push(["test", s, k]);
    },
    SaveSourceKey: async (s: string, k: string) => {
      requests.push(["save", s, k]);
      return "saved";
    },
    ClearSourceKey: async (s: string) => {
      requests.push(["clear", s]);
      return "environment";
    },
  });
  fireEvent.click(await screen.findByRole("link", { name: "Settings" }));
  await screen.findByText("Environment variable");
  const input = screen.getByLabelText("Unsplash Access Key");
  expect(input.getAttribute("type")).toBe("password");
  fireEvent.change(input, { target: { value: "draft-fixture" } });
  await press("Test Unsplash");
  await screen.findByText("Connected");
  expect(requests).toEqual([["test", "unsplash", "draft-fixture"]]);
  await press("Save Unsplash");
  await screen.findByText("Saved on this device");
  expect(screen.queryByDisplayValue("draft-fixture")).toBeNull();
  await press("Clear Unsplash");
  await screen.findByText("Environment variable");
  expect(requests.slice(1)).toEqual([
    ["save", "unsplash", "draft-fixture"],
    ["clear", "unsplash"],
  ]);
});

it("测试失败只显示错误类别，禁止输出异常中的凭据", async () => {
  mount({
    SourceStatus: async () => ({
      bing: "public",
      unsplash: "missing",
      pixabay: "saved",
    }),
    TestSource: async () => {
      throw Error("INVALID_KEY fixture-private-value");
    },
  });
  fireEvent.click(await screen.findByRole("link", { name: "Settings" }));
  await press("Test Pixabay");
  await screen.findByText("Key rejected or access denied");
  expect(document.body.textContent).not.toContain("fixture-private-value");
});

it("v1.REQ-011 macOS 关闭退出，Windows 关闭隐藏到托盘", async () => {
  const actions: string[] = [];
  let platform = "darwin";
  window.runtime = {
    EventsOn: () => () => {},
    Environment: async () => ({ platform }),
    Quit: () => { actions.push("quit"); },
    WindowHide: () => { actions.push("hide"); },
  };
  mount({});
  await press("Close");
  await waitFor(() => expect(actions).toEqual(["quit"]));
  platform = "windows";
  await press("Close");
  await waitFor(() => expect(actions).toEqual(["quit", "hide"]));
});

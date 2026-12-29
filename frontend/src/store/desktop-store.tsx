import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import {
  call,
  download,
  plan,
  snapshot,
  str,
  type Draft,
  type State,
} from "../contracts";
import { getWallpaperById, rememberPictures, rememberResolution, type Wallpaper, type WallpaperSource } from "../data/wallpapers";
import { ResolutionDialog, type ResolutionRequest } from "../components/resolution-dialog";
import { toast } from "../components/ui/use-toast";
import { z } from "zod";
export type FillMode = "cover" | "contain" | "stretch" | "center" | "tile";
export type ThemeMode = "light" | "dark" | "system";
export type WindowStyle = "mac" | "win";

export interface Screen {
  id: string;
  nameKey: string;
  width: number;
  height: number;
  isPrimary: boolean;
  wallpaperId: string | null;
  fillMode: FillMode;
}

export type DownloadStatus =
  | "queued"
  | "downloading"
  | "paused"
  | "done"
  | "failed";

export interface DownloadItem {
  id: string;
  wallpaperId: string;
  status: DownloadStatus;
  path?: string;
  receivedBytes: number;
  totalBytes: number;
  createdAt: string;
  errorKey?: string;
}

export interface RecentEntry {
  wallpaperId: string;
  screenId: string;
  usedAt: string;
}

export interface SchedulePlan {
  id: string;
  intervalMinutes: number;
  sources: WallpaperSource[];
  screenIds: string[];
  enabled: boolean;
  createdAt: string;
  lastError: string;
  nextRun?: string;
  lastRunAt: string | null;
}

export interface PlanInput {
  intervalMinutes: number;
  sources: WallpaperSource[];
  screenIds: string[];
}

export interface Settings {
  interval: number;
  theme: ThemeMode;
  windowStyle: WindowStyle;
  downloadDir: string;
  localDir: string | null;
}

export interface DesktopState {
  screens: Screen[];
  selectedScreenId: string | null;
  favorites: string[];
  recent: RecentEntry[];
  downloads: DownloadItem[];
  plans: SchedulePlan[];
  settings: Settings;
}

function report(error: unknown) {
  toast({ title: String(error), variant: "destructive" });
}

// 对比全部屏幕的草稿与已应用状态，判断是否存在待应用或待下载分配变更
export function hasUnappliedChanges(
  screens: State["screens"],
  draft: Record<string, Draft>,
  applied: Draft[],
  hasPending: boolean,
): boolean {
  if (hasPending) return true;
  return screens.some((d) => {
    const change = draft[d.id];
    if (!change) return false;
    const base = applied.find((u) => u.screenId === d.id) ?? {
      screenId: d.id,
      wallpaperId: "",
      fillMode: "cover",
    };
    return (
      change.wallpaperId !== base.wallpaperId ||
      change.fillMode !== base.fillMode
    );
  });
}

function useWorkspace() {
  const [resolution, chooseResolution] = useState<ResolutionRequest>();
  const [data, save] = useState<State>(),
    [error, setError] = useState(""),
    [id, select] = useState(""),
    [draft, edit] = useState<Record<string, Draft>>({}),
    [pendingByScreen, setPendingByScreen] = useState(new Map<string, string>());
  const library = data?.library;
  const favorites = library?.favorites ?? [];
  const times = useRef(new Map<string, string>());
  const pending = useRef(new Map<string, string>());
  const version = useRef(0);
  // 同一屏幕改选其他在线图片时，数量不变也需要刷新预览。
  const syncPending = useCallback(() => {
    setPendingByScreen(new Map(pending.current));
  }, []);
  const set = useCallback((s: State) => {
    version.current++;
    const sizes = new Map(
      s.downloads.map((item) => [item.wallpaperId, item.totalBytes]),
    );
    for (const [key, value] of Object.entries(s.library?.sizes ?? {}))
      sizes.set(key, value);
    rememberPictures(s.library?.catalog ?? [], sizes);
    rememberPictures(s.pictures, sizes);
    for (const item of [...s.downloads, ...s.plans])
      if (!times.current.has(item.id))
        times.current.set(item.id, new Date().toISOString());
    const latestStatus = new Map(s.downloads.map((d) => [d.wallpaperId, d.status]));
    for (const [screenId, wallpaperId] of pending.current) {
      if (s.pictures.some((p) => p.id === wallpaperId && p.available)) {
        pending.current.delete(screenId);
        edit((prev) => ({
          ...prev,
          [screenId]: {
            screenId,
            wallpaperId,
            fillMode:
              prev[screenId]?.fillMode ??
              s.applied.find((x) => x.screenId === screenId)?.fillMode ??
              "cover",
          },
        }));
      } else if (latestStatus.get(wallpaperId) === "canceled") {
        pending.current.delete(screenId);
      }
    }
    syncPending();
    save(s);
    setError("");
  }, [syncPending]);
  const refresh = useCallback(async () => {
    const seq = ++version.current;
    try {
      const result = await call(snapshot, "GetState");
      if (seq === version.current) set(result);
    } catch (e) {
      if (seq === version.current) setError(String(e));
    }
  }, [set]);
  useEffect(() => {
    void refresh();
    return window.runtime?.EventsOn?.(
      "wallpaper:changed",
      () => void refresh(),
    );
  }, [refresh]);
  const screens: Screen[] = (data?.screens ?? []).map((d) => {
    const u = draft[d.id] ?? data?.applied.find((x) => x.screenId === d.id);
    return {
      ...d,
      nameKey: d.name,
      wallpaperId: u?.wallpaperId || null,
      fillMode: u?.fillMode ?? "cover",
    };
  });
  const selectedScreen = screens.find((d) => d.id === id) ?? screens[0];
  const downloads: DownloadItem[] = [];
  for (const d of data?.downloads ?? []) {
    if (d.status === "canceled") continue;
    downloads.unshift({
      ...d,
      status: d.status,
      createdAt: d.createdAt ?? times.current.get(d.id) ?? "",
      errorKey: d.error,
    });
  }
  const plans: SchedulePlan[] = (data?.plans ?? []).map((p) => ({
    ...p,
    createdAt: times.current.get(p.id) ?? "",
    nextRun: library?.nextRuns[p.id],
    lastRunAt: p.lastRunAt || null,
  }));
  const state: DesktopState = {
    screens,
    selectedScreenId: selectedScreen?.id ?? null,
    favorites,
    recent: library?.recent ?? [],
    downloads,
    plans,
    settings: {
      theme: "dark",
      windowStyle: library?.windowStyle ?? "mac",
      interval: library?.interval ?? 60,
      localDir: library?.localDir || null,
      downloadDir: data?.downloadDir ?? "",
    },
  };
  async function perform(operation: Promise<unknown>) {
    try {
      await operation;
      await refresh();
      return true;
    } catch (e) {
      report(e);
      return false;
    }
  }
  function enqueueDownload(wallpaperId: string) {
    if (data?.pictures.some((p) => p.id === wallpaperId && p.available)) {
      void reveal(wallpaperId);
      return;
    }
    void perform(call(download, "StartDownload", wallpaperId)).then((ok) => {
      if (!ok) {
        for (const [screen, id] of pending.current)
          if (id === wallpaperId) pending.current.delete(screen);
        syncPending();
      }
    });
  }
  function assignWallpaper(screenId: string, wallpaperId: string) {
    select(screenId);
    pending.current.delete(screenId);
    if (!data?.pictures.some((p) => p.id === wallpaperId && p.available)) {
      pending.current.set(screenId, wallpaperId);
      syncPending();
      enqueueDownload(wallpaperId);
      return;
    }
    syncPending();
    edit((prev) => ({
      ...prev,
      [screenId]: {
        screenId,
        wallpaperId,
        fillMode: screens.find((d) => d.id === screenId)?.fillMode ?? "cover",
      },
    }));
  }
  // 只在用户入口询问一次，分配触发的下载直接使用选定尺寸。
  function requestPicture(id: string, screenId?: string) {
    const wallpaper = getWallpaperById(id);
    if (wallpaper?.resolutions && wallpaper.resolutions.length > 1) {
      chooseResolution({ wallpaper, screenId });
    } else handlePicture(id, screenId);
  }
  function handlePicture(id: string, screenId?: string) {
    if (screenId) assignWallpaper(screenId, id);
    else enqueueDownload(id);
  }
  function downloadStatus(id: string) {
    if (data?.pictures.some((p) => p.id === id && p.available)) return "done";
    return downloads.find((d) => d.wallpaperId === id && d.status !== "done")?.status;
  }
  function control(id: string, action: string) {
    return perform(call(download, "ControlDownload", id, action));
  }
  function removeDownload(id: string) {
    if (downloads.some((d) => d.id === id && d.status === "done"))
      return perform(call(z.unknown(), "ForgetDownload", id));
    return control(id, "cancel");
  }
  function savePlan(id: string, input: PlanInput, enabled: boolean) {
    return perform(
      call(plan, "SavePlan", {
        ...input,
        id,
        enabled,
        lastRunAt: "",
        lastError: "",
      }),
    );
  }
  async function chooseFolder() {
    try {
      return await call(str.nullable(), "ChooseFolder");
    } catch (e) {
      report(e);
      return null;
    }
  }
  async function reveal(wallpaperId: string) {
    try {
      await call(z.unknown(), "Reveal", wallpaperId);
    } catch (e) {
      report(e);
    }
  }
  return {
    pendingStatus: (wallpaperId: string) =>
      downloads.find((d) => d.wallpaperId === wallpaperId)?.status ?? "queued",
    native: {
      data,
      set,
      id,
      select,
      draft,
      edit,
      error,
      refresh,
      hasPending: pendingByScreen.size > 0,
      pendingByScreen,
      resetDrafts: () => {
        pending.current.clear();
        syncPending();
        edit({});
      },
      cancelPending: (screenId: string) => {
        pending.current.delete(screenId);
        syncPending();
      },
    },
    state,
    selectedScreen,
    resolution,
    downloadStatus,
    downloadDisabled: (wallpaper: Wallpaper) => {
      if ((wallpaper.resolutions?.length ?? 0) > 1) return false;
      const status = downloadStatus(wallpaper.id);
      return status === "downloading" || status === "paused" || status === "queued";
    },
    selectResolution: (id?: string) => {
      chooseResolution(undefined);
      if (!id || !resolution) return;
      rememberResolution(resolution.wallpaper, id);
      handlePicture(id, resolution.screenId);
    },
    assignWallpaper: (screenId: string, id: string) => requestPicture(id, screenId),
    selectScreen: select,
    clearAssignment: (screenId: string) =>
      edit((prev) => ({
        ...prev,
        [screenId]: { screenId, wallpaperId: "", fillMode: "cover" },
      })),
    setFillMode: (screenId: string, fillMode: FillMode) =>
      edit((prev) => ({
        ...prev,
        [screenId]: {
          screenId,
          wallpaperId:
            screens.find((d) => d.id === screenId)?.wallpaperId ?? "",
          fillMode,
        },
      })),
    toggleFavorite: (id: string) =>
      perform(call(z.unknown(), "ToggleFavorite", id)),
    isFavorite: (id: string) => favorites.includes(id),
    enqueueDownload: (id: string) => requestPicture(id),
    pauseDownload: (id: string) => control(id, "pause"),
    resumeDownload: (id: string) => control(id, "resume"),
    retryDownload: (id: string) => control(id, "retry"),
    removeDownload,
    createPlan: (input: PlanInput) => savePlan("", input, false),
    updatePlan: (id: string, input: PlanInput) =>
      savePlan(id, input, plans.find((p) => p.id === id)?.enabled ?? false),
    togglePlan: (id: string) => {
      const p = plans.find((p) => p.id === id);
      if (p) void savePlan(id, p, !p.enabled);
    },
    deletePlan: (id: string) => perform(call(z.unknown(), "DeletePlan", id)),
    setWindowStyle: (style: WindowStyle) =>
      perform(call(z.unknown(), "SetPreference", "windowStyle", style)),
    setIntervalMinutes: (minutes: number) =>
      perform(call(z.unknown(), "SetPreference", "interval", String(minutes))),
    setFolder: (kind: "local" | "download", path: string) =>
      perform(call(z.unknown(), "SetFolder", kind, path)),
    openDownloadDir: () => perform(call(z.unknown(), "OpenDownloadDir")),
    chooseFolder,
    reveal,
  };
}
const DesktopContext = createContext<ReturnType<typeof useWorkspace> | null>(
  null,
);
export function DesktopProvider({ children }: { children: ReactNode }) {
  const value = useWorkspace();
  return (
    <DesktopContext.Provider value={value}>
      {children}
      {value.resolution && (
        <ResolutionDialog request={value.resolution} onSelect={value.selectResolution} status={value.downloadStatus} />
      )}
    </DesktopContext.Provider>
  );
}
export function useDesktop() {
  const value = useContext(DesktopContext);
  if (!value) throw Error("DesktopProvider is required");
  return value;
}

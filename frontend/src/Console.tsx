import { useState, useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Monitor,
  RefreshCw,
  ImagePlus,
  Check,
  Images,
  RotateCcw,
  FolderOpen,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "./i18n/runtime";
import { hasUnappliedChanges, useDesktop } from "./store/desktop-store";
import {
  type Screen,
  type Draft,
  call,
  snapshot,
  str,
  picture,
} from "./contracts";
import {
  DISPLAY_LIBRARY_PAGE_SIZE,
  DISPLAY_MESSAGE_DURATION_MS,
  paginateItems,
} from "./config/gallery";
import { getWallpaperById } from "./data/wallpapers";
import { PaginationBar } from "./components/pagination-bar";
import { Button } from "./components/ui/button";
import "./console.css";

// 下载期间只显示来源缩略图，入库后再请求桌面尺寸的真实预览。
function PendingPreview({ id, name }: { id: string; name: string }) {
  const { t } = useI18n();
  const { pendingStatus } = useDesktop();
  const thumbnail = getWallpaperById(id)?.thumbUrl;
  return (
    <>
      {thumbnail && <img src={thumbnail} alt={name} className="h-full w-full object-cover" />}
      <span className="absolute bottom-3 left-3 rounded-md border border-white/15 bg-black/75 px-2 py-0.5 text-xs backdrop-blur-sm">
        {t("downloads.status." + pendingStatus(id))}
      </span>
    </>
  );
}

function Preview({ d, u }: { d: Screen; u: Draft }) {
  const { t } = useI18n();
  const { native: { pendingByScreen } } = useDesktop();
  const incomingId = pendingByScreen.get(d.id);
  const [url, set] = useState("");
  useEffect(() => {
    let alive = true;
    set("");
    if (!incomingId && u.wallpaperId)
      void call(str, "Preview", u, d)
        .then((v) => {
          if (alive) set(v);
        })
        .catch(() => {
          if (alive) set("error");
        });
    return () => {
      alive = false;
    };
  }, [d.id, d.width, d.height, d.left, d.top, u.wallpaperId, u.fillMode, incomingId]);
  if (incomingId) return <PendingPreview id={incomingId} name={d.name} />;
  return url && url !== "error" ? (
    <img src={url} className="h-full w-full object-cover" alt={d.name} />
  ) : (
    <span className="absolute inset-0 grid place-items-center text-sm font-medium text-white">
      {url
        ? t("display.invalid")
        : u.wallpaperId
          ? t("display.preparing")
          : d.name}
    </span>
  );
}

const modes: Draft["fillMode"][] = [
  "cover",
  "contain",
  "stretch",
  "center",
  "tile",
];

export function Console() {
  const { t } = useI18n();
  const {
    chooseFolder,
    setFolder,
    native: {
      data,
      set,
      id,
      select,
      draft,
      edit,
      refresh,
      error,
      hasPending,
      pendingByScreen,
      resetDrafts,
      cancelPending,
    },
  } = useDesktop();
  const [busy, lock] = useState(false),
    [notice, setNotice] = useState({ text: "", seq: 0 }),
    [page, setPage] = useState(1);
  // 使用递增序号，确保连续触发相同文案时也能重置自动消失计时器
  const notify = useCallback((text: string) => {
    setNotice((prev) => ({ text, seq: prev.seq + 1 }));
  }, []);
  const message = notice.text;

  // 操作反馈消息在设定时长后自动消失
  useEffect(() => {
    if (!notice.text) return;
    const timer = window.setTimeout(() => {
      setNotice((prev) => (prev.seq === notice.seq ? { text: "", seq: prev.seq } : prev));
    }, DISPLAY_MESSAGE_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const screens = data?.screens ?? [],
    current = screens.find((d) => d.id === id) ?? screens[0];

  function value(d: Screen) {
    return (
      draft[d.id] ??
      data?.applied.find((u) => u.screenId === d.id) ?? {
        screenId: d.id,
        wallpaperId: "",
        fillMode: "cover",
      }
    );
  }

  function update(change: Partial<Draft>) {
    if (!current) return;
    notify("");
    if (change.wallpaperId) cancelPending(current.id);
    edit((prev) => ({
      ...prev,
      [current.id]: { ...value(current), ...change },
    }));
  }

  async function run(fn: () => Promise<void>) {
    lock(true);
    notify("");
    try {
      await fn();
    } catch (e) {
      notify(String(e));
    } finally {
      lock(false);
    }
  }

  const minX = Math.min(0, ...screens.map((d) => d.left)),
    minY = Math.min(0, ...screens.map((d) => d.top));
  const w = Math.max(1, ...screens.map((d) => d.left + d.width - minX)),
    h = Math.max(1, ...screens.map((d) => d.top + d.height - minY));
  const items = useMemo(() => data?.pictures ?? [], [data?.pictures]);
  const localDir = data?.library?.localDir ?? "";
  const localDirIds = data?.library?.localDirIds;
  // 指定目录后仅展示该目录（最多 2 级）内命中的图片，未指定时显示全部壁纸；Apply 校验仍使用完整 items。
  const galleryItems = useMemo(() => {
    if (!localDir) return items;
    if (!localDirIds || localDirIds.length === 0) return [];
    const allowed = new Set(localDirIds);
    return items.filter((p) => allowed.has(p.id));
  }, [items, localDir, localDirIds]);
  const activeWallpaperId =
    current && !pendingByScreen.has(current.id) ? value(current).wallpaperId : "";
  const pagedLibrary = paginateItems(
    galleryItems,
    page,
    DISPLAY_LIBRARY_PAGE_SIZE,
  );

  // 切换或清除图库目录时回到第 1 页，避免停留在无效页码
  useEffect(() => {
    setPage(1);
  }, [localDir]);

  // 数据刷新或删除导致总页数变少时自动校正页码，避免停留在空白页
  useEffect(() => {
    if (page !== pagedLibrary.page) setPage(pagedLibrary.page);
  }, [page, pagedLibrary.page]);

  const hasChanges = hasUnappliedChanges(
    screens,
    draft,
    data?.applied ?? [],
    hasPending,
  );
  // 只提交本次已选图的草稿，其他屏即使没有应用记录也保持原状。
  const pending = screens.flatMap((d) => {
    const change = draft[d.id];
    return change?.wallpaperId ? [change] : [];
  });
  const ready =
    !busy &&
    !hasPending &&
    pending.length > 0 &&
    pending.every((change) =>
      items.some((p) => p.id === change.wallpaperId && p.available),
    );
  const showFeedback = Boolean(error || hasPending || message);
  const feedbackText = error || message;

  return (
    <div className="studio mx-auto flex w-full max-w-[1440px] flex-col gap-3.5 px-4 pb-6 pt-4 sm:px-6">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0 shrink-0">
          <h1 className="text-xl font-semibold tracking-tight">
            {t("display.title")}
          </h1>
          <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
            {current ? (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                <span className="font-mono-nums">
                  {screens.length + t("display.connected") + w + " × " + h + " px"}
                </span>
              </>
            ) : (
              t("display.noDisplay")
            )}
          </p>
        </div>

        <div className="flex min-w-0 flex-nowrap items-center gap-2">
          {/* 提示消息紧邻刷新按钮前同排展示，不另起一行；操作消息 5 秒后自动消失 */}
          {showFeedback && (
            <p
              role="status"
              aria-live="polite"
              title={hasPending ? undefined : feedbackText}
              className={cn(
                "flex min-w-0 max-w-[260px] items-center gap-1.5 truncate whitespace-nowrap rounded-full border px-2.5 py-1 text-xs",
                error
                  ? "border-destructive/40 bg-destructive/10 text-destructive"
                  : "border-primary/30 bg-primary/10 text-primary",
              )}
            >
              {error ? (
                <span className="truncate">{error}</span>
              ) : hasPending ? (
                <Link to="/downloads" className="truncate underline underline-offset-2">
                  {t("nav.downloads")} ·{" "}
                  {screens
                    .filter((d) => pendingByScreen.has(d.id))
                    .map((d) => d.name)
                    .join(", ")}
                </Link>
              ) : (
                <>
                  <Check size={12} className="shrink-0" aria-hidden="true" />
                  <span className="truncate">{message}</span>
                </>
              )}
            </p>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0"
            disabled={busy}
            onClick={() => void run(refresh)}
          >
            <RefreshCw size={15} /> {t("display.refresh")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0"
            disabled={busy || !hasChanges}
            onClick={() => {
              resetDrafts();
              notify(t("display.resetDone"));
            }}
          >
            <RotateCcw size={15} />
            {t("display.reset")}
          </Button>
          <Button
            size="sm"
            className={cn("shrink-0", ready && "shadow-glow-sm")}
            disabled={!ready}
            onClick={() =>
              void run(async () => {
                set(await call(snapshot, "Apply", screens, pending));
                edit({});
                notify(t("display.applied"));
              })
            }
          >
            <Check size={16} />
            {t("display.apply")}
          </Button>
        </div>
      </header>

      <section
        className={cn(
          "stage flex flex-col items-center justify-center rounded-2xl border border-border/60",
          current ? "p-2.5 sm:p-3" : "min-h-[200px] gap-3 p-6",
        )}
      >
        {current ? (
          <div
            data-testid="display-stage-canvas"
            className="relative"
            style={{
              width: "min(100%, " + (400 * w) / h + "px)",
              aspectRatio: w + "/" + h,
            }}
          >
            {screens.map((d, i) => (
              <button
                key={d.id}
                type="button"
                aria-label={d.name}
                aria-pressed={current.id === d.id}
                onClick={() => {
                  select(d.id);
                  notify("");
                }}
                className="panel absolute p-1"
                style={{
                  left: ((d.left - minX) * 100) / w + "%",
                  top: ((d.top - minY) * 100) / h + "%",
                  width: (d.width * 100) / w + "%",
                  height: (d.height * 100) / h + "%",
                }}
              >
                <span className="art relative block h-full overflow-hidden rounded-xl border border-white/10 text-white shadow-lg transition-all duration-200">
                  <Preview d={d} u={value(d)} />
                  <span className="absolute left-2.5 top-2.5 rounded-md border border-white/15 bg-black/60 px-2 py-0.5 text-[11px] font-medium backdrop-blur-md">
                    {i + 1}
                    {d.isPrimary ? t("display.primary") : ""}
                  </span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <>
            <Monitor size={44} className="text-slate-500" />
            <p className="text-xs text-muted-foreground/80">
              {t("display.detect")}
            </p>
          </>
        )}
      </section>

      {current && (
        <div
          data-testid="display-toolbar"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-surface-raised/65 px-3.5 py-2 backdrop-blur-sm"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
              <Monitor size={15} />
            </span>
            <span className="truncate text-sm font-semibold tracking-tight">
              {current.name}
            </span>
            <span className="shrink-0 rounded-md border border-border/60 bg-secondary/60 px-2 py-0.5 font-mono-nums text-[11px] text-muted-foreground">
              {current.width} × {current.height}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>{t("display.fit")}</span>
              <select
                className="console-select h-8 rounded-lg px-2.5 text-xs text-foreground"
                disabled={busy}
                value={value(current).fillMode}
                onChange={(e) =>
                  update({
                    fillMode: modes.find((m) => m === e.target.value),
                  })
                }
              >
                {modes.map((m) => (
                  <option key={m} value={m}>
                    {t(`display.${m}`)}
                  </option>
                ))}
              </select>
            </label>
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const p = await call(picture.nullable(), "PickImage");
                  if (p) {
                    await refresh();
                    update({ wallpaperId: p.id });
                  }
                })
              }
            >
              <ImagePlus size={14} />
              {t("display.choose")}
            </Button>
          </div>
        </div>
      )}

      <section className="rounded-2xl border border-border/50 bg-surface-raised/40 p-4 backdrop-blur-sm">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <h2 className="flex shrink-0 items-center gap-2 text-sm font-semibold tracking-tight">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary/12 text-primary">
                <Images size={14} />
              </span>
              {t("display.library")}
            </h2>
            {localDir && (
              <span
                data-testid="library-folder-badge"
                title={localDir}
                className="flex min-w-0 max-w-[320px] items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] font-mono-nums text-primary"
              >
                <FolderOpen size={12} className="shrink-0" aria-hidden="true" />
                <span className="truncate">{localDir}</span>
              </span>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {galleryItems.length > 0 && (
              <span className="rounded-full border border-border/60 bg-secondary/50 px-2.5 py-0.5 font-mono-nums text-[11px] text-muted-foreground">
                {t("library.count", { count: galleryItems.length })}
              </span>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 gap-1.5 px-2.5 text-xs"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const picked = await chooseFolder();
                  if (picked) {
                    const ok = await setFolder("local", picked);
                    if (ok) setPage(1);
                  }
                })
              }
            >
              <FolderOpen size={13} />
              {localDir
                ? t("display.folder.change")
                : t("display.folder.choose")}
            </Button>
            {localDir && (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={t("display.folder.rescan")}
                  title={t("display.folder.rescan")}
                  className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await setFolder("local", localDir);
                    })
                  }
                >
                  <RefreshCw size={13} />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      const ok = await setFolder("local", "");
                      if (ok) setPage(1);
                    })
                  }
                >
                  <X size={13} />
                  {t("display.folder.clear")}
                </Button>
              </>
            )}
          </div>
        </div>

        {galleryItems.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {pagedLibrary.items.map((p) => {
              const selected = activeWallpaperId === p.id;
              return (
                <button
                  type="button"
                  key={p.id}
                  aria-label={p.title}
                  aria-pressed={selected}
                  title={p.title}
                  disabled={busy || !p.available}
                  onClick={() => update({ wallpaperId: p.id })}
                  className={cn(
                    "group relative overflow-hidden rounded-xl border bg-card/90 text-left transition-all duration-200 hover-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 disabled:cursor-not-allowed disabled:opacity-40",
                    selected
                      ? "border-primary/80 ring-glow"
                      : "border-border/60 hover:border-primary/45",
                  )}
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-secondary/40">
                    <img
                      className="thumb-zoom h-full w-full object-cover"
                      src={p.thumbUrl}
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent opacity-85 transition-opacity duration-200 group-hover:opacity-95" />
                    {selected && (
                      <span
                        aria-hidden="true"
                        className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md"
                      >
                        <Check size={12} strokeWidth={3} />
                      </span>
                    )}
                    <div className="absolute inset-x-2.5 bottom-2 flex items-end justify-between gap-2">
                      <span className="truncate text-xs font-medium text-white/95 drop-shadow-sm">
                        {p.title}
                      </span>
                      {p.width > 0 && p.height > 0 && (
                        <span
                          aria-hidden="true"
                          className="shrink-0 rounded bg-black/50 px-1.5 py-0.5 font-mono-nums text-[10px] text-white/75 backdrop-blur-sm"
                        >
                          {p.width}×{p.height}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center justify-center rounded-xl border border-dashed border-border/60 bg-secondary/20 py-10 text-xs text-muted-foreground">
            {localDir ? t("display.folder.empty") : t("display.import")}
          </div>
        )}

        <PaginationBar
          page={pagedLibrary.page}
          totalPages={pagedLibrary.totalPages}
          disabled={busy}
          onPageChange={setPage}
          className="mt-4 border-t border-border/40 pt-3"
        />
      </section>
    </div>
  );
}

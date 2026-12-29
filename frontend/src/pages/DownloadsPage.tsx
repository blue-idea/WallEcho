import { useMemo } from "react";
import {
  CheckCircle2,
  Download,
  FolderOpen,
  HardDriveDownload,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n/runtime";
import { getWallpaperById, type Wallpaper } from "../data/wallpapers";
import { useDesktop, type DownloadItem, type DownloadStatus } from "../store/desktop-store";
import { sourceLabelKey, wallpaperTitle } from "../components/wallpaper-card";
import {
  downloadProgress,
  formatBytes,
  formatDateTime,
  formatResolution,
  progressPercent,
} from "../lib/format";
import { Progress } from "../components/ui/progress";
import { toast } from "../components/ui/use-toast";

const statusStyles: Record<DownloadStatus, string> = {
  queued: "border-border/70 bg-secondary/40 text-muted-foreground",
  downloading: "border-primary/60 bg-primary/12 text-primary",
  paused: "border-amber-400/50 bg-amber-400/10 text-amber-300",
  done: "border-primary/40 bg-primary/10 text-primary",
  failed: "border-destructive/60 bg-destructive/10 text-destructive",
};

const statusLabelKeys: Record<DownloadStatus, string> = {
  queued: "downloads.status.queued",
  downloading: "downloads.status.downloading",
  paused: "downloads.status.paused",
  done: "downloads.status.done",
  failed: "downloads.status.failed",
};

function StatusBadge({ status }: { status: DownloadStatus }) {
  const { t } = useI18n();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-2xs font-medium uppercase tracking-[0.1em]",
        statusStyles[status],
      )}
    >
      {status === "done" ? <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" /> : null}
      {status === "failed" ? <XCircle className="h-2.5 w-2.5" aria-hidden="true" /> : null}
      {status === "downloading" ? (
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" aria-hidden="true" />
      ) : null}
      {t(statusLabelKeys[status])}
    </span>
  );
}

function EmptyQueueIllustration() {
  return (
    <svg
      viewBox="0 0 120 96"
      role="img"
      aria-hidden="true"
      className="h-24 w-30 text-primary/70"
      fill="none"
    >
      <rect x="18" y="20" width="84" height="52" rx="6" stroke="currentColor" strokeWidth="1.5" opacity="0.55" />
      <rect x="28" y="30" width="64" height="32" rx="4" stroke="currentColor" strokeWidth="1.5" opacity="0.35" />
      <path d="M60 44v14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M54 52l6 6 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M40 80h40" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.4" />
    </svg>
  );
}

interface QueueRowProps {
  item: DownloadItem;
  wallpaper: Wallpaper;
}

function QueueRow({ item, wallpaper }: QueueRowProps) {
  const { t, locale } = useI18n();
  const { pauseDownload, resumeDownload, retryDownload, removeDownload, reveal, openDownloadDir } = useDesktop();
  const title = wallpaperTitle(wallpaper, t);
  const progress = downloadProgress(item.receivedBytes, item.totalBytes);
  const percent = progressPercent(progress);
  const isActive = item.status === "downloading";
  const canPause = isActive;
  const canResume = item.status === "paused" || item.status === "queued";
  const canRetry = item.status === "failed";

  const handleOpenFolder = () => {
    if (item.status === "done") void reveal(item.wallpaperId);
    else void openDownloadDir();
  };

  const handleRemove = async () => {
    if (!await removeDownload(item.id)) return;
    toast({
      title: t("downloads.toast.removed.title"),
      description: t("downloads.toast.removed.description", { name: title }),
    });
  };

  const handlePause = async () => {
    if (!await pauseDownload(item.id)) return;
    toast({
      title: t("downloads.toast.paused.title"),
      description: t("downloads.toast.paused.description", { name: title }),
    });
  };

  const handleResume = async () => {
    if (!await resumeDownload(item.id)) return;
    toast({
      title: t("downloads.toast.resumed.title"),
      description: t("downloads.toast.resumed.description", { name: title }),
    });
  };

  const handleRetry = async () => {
    if (!await retryDownload(item.id)) return;
    toast({
      title: t("downloads.toast.retried.title"),
      description: t("downloads.toast.retried.description", { name: title }),
    });
  };

  return (
    <li className="group relative overflow-hidden rounded-lg border border-border/60 bg-surface-raised/40 p-3 transition duration-300 ease-gallery hover:border-primary/40 hover:shadow-glow-sm">
      <div className="flex items-start gap-3">
        <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-md border border-border/50 bg-black">
          <img
            src={wallpaper.thumbUrl}
            alt={title}
            loading="lazy"
            className="thumb-zoom h-full w-full object-cover"
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{title}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-2xs text-muted-foreground">
                <span className="uppercase tracking-[0.1em]">{t(sourceLabelKey(wallpaper.source))}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-nums">
                  {formatResolution(wallpaper.width, wallpaper.height, locale)}
                </span>
              </p>
            </div>
            <span title={item.errorKey || undefined}><StatusBadge status={item.status} /></span>
          </div>

          <div className="mt-2 flex items-center gap-2">
            <Progress
              value={percent}
              aria-label={t("downloads.progressAria", { name: title })}
              className="h-1.5 flex-1 bg-secondary/70"
            />
            <span className="w-10 shrink-0 text-right font-mono-nums text-2xs text-muted-foreground">
              {t("downloads.progress", { percent })}
            </span>
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-2">
            <span className="font-mono-nums text-2xs text-muted-foreground">
              {t("downloads.sizeOf", {
                received: formatBytes(item.receivedBytes, locale),
                total: formatBytes(item.totalBytes, locale),
              })}
            </span>
            <span className="font-mono-nums text-2xs text-muted-foreground/70">
              {formatDateTime(item.createdAt, locale)}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-border/40 pt-2.5">
        {canPause ? (
          <button
            type="button"
            onClick={handlePause}
            className="flex items-center gap-1 rounded-md border border-border/60 bg-secondary/40 px-2 py-1 text-2xs font-medium text-foreground transition hover:border-primary/50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
          >
            <Pause className="h-3 w-3" aria-hidden="true" />
            {t("downloads.pause")}
          </button>
        ) : null}
        {canResume ? (
          <button
            type="button"
            onClick={handleResume}
            className="flex items-center gap-1 rounded-md border border-border/60 bg-secondary/40 px-2 py-1 text-2xs font-medium text-foreground transition hover:border-primary/50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
          >
            <Play className="h-3 w-3" aria-hidden="true" />
            {t("downloads.resume")}
          </button>
        ) : null}
        {canRetry ? (
          <button
            type="button"
            onClick={handleRetry}
            className="flex items-center gap-1 rounded-md border border-border/60 bg-secondary/40 px-2 py-1 text-2xs font-medium text-foreground transition hover:border-primary/50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            {t("downloads.retry")}
          </button>
        ) : null}
        <button
          type="button"
          onClick={handleOpenFolder}
          className="flex items-center gap-1 rounded-md border border-border/60 bg-secondary/40 px-2 py-1 text-2xs font-medium text-foreground transition hover:border-primary/50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
        >
          <FolderOpen className="h-3 w-3" aria-hidden="true" />
          {t("downloads.openFolder")}
        </button>
        <button
          type="button"
          onClick={handleRemove}
          className="ml-auto flex items-center gap-1 rounded-md border border-transparent px-2 py-1 text-2xs font-medium text-muted-foreground transition hover:border-destructive/50 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
        >
          <Trash2 className="h-3 w-3" aria-hidden="true" />
          {t("downloads.remove")}
        </button>
      </div>
    </li>
  );
}

interface LocalFileRow {
  id: string;
  wallpaper: Wallpaper;
  fileName: string;
  path: string;
}

export function DownloadsPage() {
  const { t, locale } = useI18n();
  const { state, reveal, openDownloadDir } = useDesktop();
  const now = Date.now();

  const activeItems = useMemo(
    () => state.downloads.filter((item) => item.status === "downloading"),
    [state.downloads],
  );

  const queue = useMemo(
    () =>
      state.downloads
        .map((item) => ({ item, wallpaper: getWallpaperById(item.wallpaperId) }))
        .filter((entry): entry is { item: DownloadItem; wallpaper: Wallpaper } =>
          Boolean(entry.wallpaper),
        ),
    [state.downloads],
  );

  const localFiles = useMemo<LocalFileRow[]>(
    () =>
      state.downloads
        .filter((item) => item.status === "done")
        .map((item) => {
          const wallpaper = getWallpaperById(item.wallpaperId);
          if (!wallpaper) return null;
          const fileName = `Wallpaper-${item.id}.jpg`;
          return {
            id: item.id,
            wallpaper,
            fileName,
            path: item.path || `${state.settings.downloadDir}/${fileName}`,
          };
        })
        .filter((row): row is LocalFileRow => row !== null),
    [state.downloads, state.settings.downloadDir],
  );

  const activeCount = activeItems.length;
  const doneCount = queue.filter((entry) => entry.item.status === "done").length;

  const handleOpenDir = () => void openDownloadDir();

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex flex-wrap items-end justify-between gap-3 px-4 pb-3 pt-5 sm:px-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{t("downloads.title")}</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">{t("downloads.subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 rounded-md border border-border/60 bg-secondary/30 px-3 py-1.5 text-2xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Download className="h-3 w-3 text-primary" aria-hidden="true" />
              <span className="font-mono-nums">{activeCount}</span>
              {t("downloads.status.downloading")}
            </span>
            <span className="h-3 w-px bg-border/60" aria-hidden="true" />
            <span className="flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3 text-primary" aria-hidden="true" />
              <span className="font-mono-nums">{doneCount}</span>
              {t("downloads.status.done")}
            </span>
          </div>
          <button
            type="button"
            onClick={handleOpenDir}
            className="flex items-center gap-1.5 rounded-md border border-border/60 bg-secondary/40 px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-primary/50 hover:text-primary hover:shadow-glow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
          >
            <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
            {t("downloads.openFolder")}
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 sm:px-6">
        <section aria-labelledby="downloads-queue-heading" className="mb-6">
          <div className="mb-2 flex items-center justify-between">
            <h2
              id="downloads-queue-heading"
              className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground"
            >
              <HardDriveDownload className="h-3.5 w-3.5" aria-hidden="true" />
              {t("downloads.queue")}
            </h2>
            <span className="font-mono-nums text-2xs text-muted-foreground/70">
              {t("downloads.queueCount", { count: queue.length })}
            </span>
          </div>

          {queue.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border/60 bg-surface-raised/20 px-6 py-12 text-center">
              <EmptyQueueIllustration />
              <div>
                <p className="text-sm font-medium">{t("downloads.queue.empty")}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("downloads.queue.empty.hint")}
                </p>
              </div>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {queue.map((entry) => (
                <QueueRow key={entry.item.id} item={entry.item} wallpaper={entry.wallpaper} />
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="downloads-files-heading">
          <div className="mb-2 flex items-center justify-between">
            <h2
              id="downloads-files-heading"
              className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground"
            >
              <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
              {t("downloads.files")}
            </h2>
            <span className="font-mono-nums text-2xs text-muted-foreground/70">
              {t("downloads.filesCount", { count: localFiles.length })}
            </span>
          </div>

          {localFiles.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 bg-surface-raised/20 px-6 py-8 text-center text-xs text-muted-foreground">
              {t("downloads.files.empty")}
            </div>
          ) : (
            <ul className="overflow-hidden rounded-xl border border-border/60">
              {localFiles.map((row, index) => (
                <li
                  key={row.id}
                  className={cn(
                    "flex items-center gap-3 bg-surface-raised/30 px-3 py-2.5 transition hover:bg-secondary/40",
                    index > 0 && "border-t border-border/40",
                  )}
                >
                  <div className="h-9 w-14 shrink-0 overflow-hidden rounded border border-border/50 bg-black">
                    <img
                      src={row.wallpaper.thumbUrl}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono-nums text-xs text-foreground">{row.fileName}</p>
                    <p className="truncate font-mono-nums text-2xs text-muted-foreground/70">
                      {row.path}
                    </p>
                  </div>
                  <div className="hidden shrink-0 text-right sm:block">
                    <p className="font-mono-nums text-2xs text-muted-foreground">
                      {formatResolution(row.wallpaper.width, row.wallpaper.height, locale)}
                    </p>
                    <p className="font-mono-nums text-2xs text-muted-foreground/70">
                      {formatBytes(row.wallpaper.bytes, locale)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void reveal(row.wallpaper.id)}
                    aria-label={t("downloads.openFolderAria", { name: row.fileName })}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border/60 text-muted-foreground transition hover:border-primary/50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                  >
                    <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="mt-4 text-center font-mono-nums text-2xs text-muted-foreground/50">
          {t("downloads.tick", { time: formatDateTime(new Date(now).toISOString(), locale) })}
        </p>
      </div>
    </div>
  );
}

export default DownloadsPage;

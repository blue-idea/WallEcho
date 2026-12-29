import { Download, Heart, MonitorUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n/runtime";
import { getWallpaperById, type Wallpaper, type WallpaperSource } from "../data/wallpapers";
import { useDesktop } from "../store/desktop-store";

export function wallpaperTitle(
  wallpaper: Wallpaper,
  t: (key: string, values?: Record<string, string | number>) => string,
): string {
  return wallpaper.customTitle ?? (wallpaper.titleKey ? t(wallpaper.titleKey) : wallpaper.id);
}

export function sourceLabelKey(source: WallpaperSource): string {
  switch (source) {
    case "bing":
      return "sources.bing";
    case "unsplash":
      return "sources.provider.unsplash";
    case "pixabay":
      return "sources.provider.pixabay";
    case "local":
      return "settings.localDir";
  }
}

export function formatBytes(bytes: number, locale: string): string {
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  const formatted = new Intl.NumberFormat(locale, {
    maximumFractionDigits: unitIndex === 0 ? 0 : 1,
  }).format(value);
  return `${formatted} ${units[unitIndex]}`;
}

interface WallpaperCardProps {
  wallpaperId: string;
  /** 是否处于选中/当前状态 */
  active?: boolean;
  /** 是否显示指派按钮 */
  showAssign?: boolean;
  /** 是否显示下载按钮 */
  showDownload?: boolean;
  /** 指派目标屏幕（默认使用当前选中屏幕） */
  targetScreenId?: string | null;
  onAssign?: (wallpaperId: string) => void;
  onPreview?: (wallpaperId: string) => void;
  className?: string;
  compact?: boolean;
}

export function WallpaperCard({
  wallpaperId,
  active = false,
  showAssign = true,
  showDownload = false,
  targetScreenId,
  onAssign,
  onPreview,
  className,
  compact = false,
}: WallpaperCardProps) {
  const { t, locale } = useI18n();
  const { state, toggleFavorite, isFavorite, enqueueDownload, downloadDisabled, assignWallpaper } = useDesktop();
  const wallpaper = getWallpaperById(wallpaperId);

  if (!wallpaper) return null;

  const title = wallpaperTitle(wallpaper, t);
  const favorite = isFavorite(wallpaper.id);
  const screenId = targetScreenId ?? state.selectedScreenId;

  const handleAssign = () => {
    if (onAssign) {
      onAssign(wallpaper.id);
      return;
    }
    if (screenId) assignWallpaper(screenId, wallpaper.id);
  };

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-lg border bg-card transition duration-300 ease-gallery hover-glow",
        active ? "border-primary/70 ring-glow" : "border-border/60",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => onPreview?.(wallpaper.id)}
        aria-label={t("actions.aria.preview", { name: title })}
        className="relative block w-full overflow-hidden focus-visible:outline-none"
      >
        <div className={cn("relative w-full overflow-hidden", compact ? "aspect-[16/10]" : "aspect-[16/9]")}>
          <img
            src={wallpaper.thumbUrl}
            alt={title}
            loading="lazy"
            className="thumb-zoom h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent opacity-80" />
          <span className="absolute left-2 top-2 rounded-sm border border-white/20 bg-black/55 px-1.5 py-0.5 text-2xs font-medium uppercase tracking-[0.12em] text-white/85 backdrop-blur-sm">
            {t(sourceLabelKey(wallpaper.source))}
          </span>
          {active ? (
            <span className="absolute right-2 top-2 flex items-center gap-1 rounded-sm bg-primary/90 px-1.5 py-0.5 text-2xs font-semibold text-primary-foreground">
              <span className="h-1 w-1 rounded-full bg-primary-foreground" />
              {t("console.assigned")}
            </span>
          ) : null}
          <div className="absolute inset-x-2 bottom-2 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{title}</p>
              <p className="truncate text-2xs text-white/60">
                {t("common.by", { author: wallpaper.author })}
              </p>
            </div>
            <span className="shrink-0 font-mono-nums text-2xs text-white/55">
              {wallpaper.width}×{wallpaper.height}
            </span>
          </div>
        </div>
      </button>

      <div className="flex items-center justify-between gap-1 border-t border-border/50 bg-surface-raised/60 px-2 py-1.5">
        <span className="font-mono-nums text-2xs text-muted-foreground">
          {formatBytes(wallpaper.bytes, locale)}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => toggleFavorite(wallpaper.id)}
            aria-label={t("actions.aria.favorite", { name: title })}
            aria-pressed={favorite}
            className={cn(
              "flex h-6 w-6 items-center justify-center rounded-sm transition",
              favorite
                ? "text-primary hover:bg-primary/10"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            <Heart className={cn("h-3.5 w-3.5", favorite && "fill-current")} aria-hidden="true" />
          </button>
          {showDownload ? (
            <button
              type="button"
              onClick={() => enqueueDownload(wallpaper.id)}
              disabled={downloadDisabled(wallpaper)}
              aria-label={t("actions.download")}
              className="flex h-6 w-6 items-center justify-center rounded-sm text-muted-foreground transition hover:bg-secondary hover:text-foreground disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
          {showAssign ? (
            <button
              type="button"
              onClick={handleAssign}
              disabled={!screenId}
              aria-label={t("actions.aria.assign", { name: title })}
              className="flex h-6 w-6 items-center justify-center rounded-sm text-muted-foreground transition hover:bg-primary/15 hover:text-primary disabled:opacity-40"
            >
              <MonitorUp className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default WallpaperCard;

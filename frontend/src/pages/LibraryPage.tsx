import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  Download,
  Heart,
  Images,
  MonitorUp,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n/runtime";
import {
  getWallpaperById,
  wallpaperSources,
  wallpaperTagKeys,
  type Wallpaper,
  type WallpaperSource,
  type WallpaperTagKey,
} from "../data/wallpapers";
import { useDesktop } from "../store/desktop-store";
import { formatBytes, sourceLabelKey, wallpaperTitle } from "../components/wallpaper-card";
import { formatDateTime, formatResolution, relativeTime } from "../lib/format";
import { FilterChip } from "../components/filter-chip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";

type LibraryTab = "favorites" | "recent";

interface LibraryEntry {
  wallpaper: Wallpaper;
  /** 最近使用时间（仅 recent 标签页有值） */
  usedAt: string | null;
  screenId: string | null;
}

interface LibraryCardProps {
  entry: LibraryEntry;
  onPreview(wallpaper: Wallpaper): void;
}

function LibraryCard({ entry, onPreview }: LibraryCardProps) {
  const { t, locale } = useI18n();
  const { state, toggleFavorite, isFavorite, enqueueDownload, downloadDisabled, assignWallpaper } = useDesktop();
  const { wallpaper, usedAt, screenId } = entry;

  const title = wallpaperTitle(wallpaper, t);
  const favorite = isFavorite(wallpaper.id);
  const assigned = state.screens.some((screen) => screen.wallpaperId === wallpaper.id);
  const usedScreen = screenId ? state.screens.find((screen) => screen.id === screenId) : undefined;

  return (
    <div
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-lg border bg-card transition duration-300 ease-gallery hover-glow",
        assigned ? "border-primary/60 ring-glow" : "border-border/60",
      )}
    >
      <button
        type="button"
        onClick={() => onPreview(wallpaper)}
        aria-label={t("actions.aria.preview", { name: title })}
        className="relative block w-full overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
      >
        <div className="relative aspect-[16/10] w-full overflow-hidden">
          <img
            src={wallpaper.thumbUrl}
            alt={title}
            loading="lazy"
            className="thumb-zoom h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent opacity-80" />
          <span className="absolute left-2 top-2 rounded-sm border border-white/20 bg-black/55 px-1.5 py-0.5 text-2xs font-medium uppercase tracking-[0.12em] text-white/85 backdrop-blur-sm">
            {t(sourceLabelKey(wallpaper.source))}
          </span>
          {assigned ? (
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
              {formatResolution(wallpaper.width, wallpaper.height, locale)}
            </span>
          </div>
        </div>
      </button>

      <div className="flex flex-col gap-1 border-t border-border/50 bg-surface-raised/60 px-2 py-1.5">
        <div className="flex items-center justify-between gap-2">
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
                "flex h-6 w-6 items-center justify-center rounded-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                favorite
                  ? "text-primary hover:bg-primary/10"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
            >
              <Heart className={cn("h-3.5 w-3.5", favorite && "fill-current")} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => enqueueDownload(wallpaper.id)}
              disabled={downloadDisabled(wallpaper)}
              aria-label={t("library.download")}
              className="flex h-6 w-6 items-center justify-center rounded-sm text-muted-foreground transition hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={t("actions.aria.assign", { name: title })}
                  className="flex h-6 w-6 items-center justify-center rounded-sm text-muted-foreground transition hover:bg-primary/15 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                >
                  <MonitorUp className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="text-2xs uppercase tracking-[0.14em] text-muted-foreground">
                  {t("library.reassign")}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {state.screens.length === 0 ? (
                  <DropdownMenuItem disabled>{t("sources.assignDialog.empty")}</DropdownMenuItem>
                ) : (
                  state.screens.map((screen) => {
                    const isCurrent = screen.wallpaperId === wallpaper.id;
                    return (
                      <DropdownMenuItem
                        key={screen.id}
                        onSelect={() => assignWallpaper(screen.id, wallpaper.id)}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate text-xs font-medium">{t(screen.nameKey)}</span>
                          <span className="font-mono-nums text-2xs text-muted-foreground">
                            {formatResolution(screen.width, screen.height, locale)}
                          </span>
                        </span>
                        {isCurrent ? (
                          <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                        ) : null}
                      </DropdownMenuItem>
                    );
                  })
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {usedAt ? (
          <p className="truncate text-2xs text-muted-foreground">
            {t("library.usedAt", { date: relativeTime(usedAt, locale) })}
            {usedScreen ? (
              <span className="text-muted-foreground/70"> · {t(usedScreen.nameKey)}</span>
            ) : null}
            <span className="sr-only"> {formatDateTime(usedAt, locale)}</span>
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function LibraryPage() {
  const { t } = useI18n();
  const { state } = useDesktop();

  const [tab, setTab] = useState<LibraryTab>("favorites");
  const [source, setSource] = useState<WallpaperSource | "all">("all");
  const [tag, setTag] = useState<WallpaperTagKey | "all">("all");
  const [preview, setPreview] = useState<Wallpaper | null>(null);

  const entries = useMemo<LibraryEntry[]>(() => {
    if (tab === "favorites") {
      return state.favorites
        .map((id) => getWallpaperById(id))
        .filter((wallpaper): wallpaper is Wallpaper => Boolean(wallpaper))
        .map((wallpaper) => ({ wallpaper, usedAt: null, screenId: null }));
    }
    const sorted = [...state.recent].sort(
      (a, b) => new Date(b.usedAt).getTime() - new Date(a.usedAt).getTime(),
    );
    const seen = new Set<string>();
    const result: LibraryEntry[] = [];
    for (const item of sorted) {
      if (seen.has(item.wallpaperId)) continue;
      const wallpaper = getWallpaperById(item.wallpaperId);
      if (!wallpaper) continue;
      seen.add(item.wallpaperId);
      result.push({ wallpaper, usedAt: item.usedAt, screenId: item.screenId });
    }
    return result;
  }, [tab, state.favorites, state.recent]);

  const filtered = useMemo(
    () =>
      entries.filter((entry) => {
        if (source !== "all" && entry.wallpaper.source !== source) return false;
        if (tag !== "all" && !entry.wallpaper.tagKeys.includes(tag)) return false;
        return true;
      }),
    [entries, source, tag],
  );

  const hasFilters = source !== "all" || tag !== "all";
  const emptyTitle = tab === "favorites" ? t("library.empty.favorites") : t("library.empty.recent");

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex flex-col gap-3 px-4 pb-3 pt-5 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{t("library.title")}</h1>
            <p className="mt-0.5 text-xs text-muted-foreground">{t("library.subtitle")}</p>
          </div>
          <span className="font-mono-nums text-2xs text-muted-foreground">
            {t("library.count", { count: filtered.length })}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label={t("library.title")}
            className="flex items-center gap-1 rounded-md border border-border/60 bg-secondary/30 p-1"
          >
            {(["favorites", "recent"] as LibraryTab[]).map((item) => {
              const active = item === tab;
              return (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item)}
                  className={cn(
                    "rounded-sm px-2.5 py-1 text-xs transition duration-200 ease-gallery focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                    active
                      ? "bg-primary/15 text-primary shadow-glow-sm"
                      : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
                  )}
                >
                  {item === "favorites" ? t("library.tab.favorites") : t("library.tab.recent")}
                </button>
              );
            })}
          </div>

          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setSource("all");
                setTag("all");
              }}
              className="flex items-center gap-1 rounded-full border border-border/60 px-2.5 py-1 text-2xs text-muted-foreground transition hover:border-primary/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              {t("common.all")}
            </button>
          ) : null}
        </div>

        <div
          role="group"
          aria-label={t("library.filter.aria")}
          className="flex flex-col gap-2 rounded-lg border border-border/50 bg-surface-raised/40 px-3 py-2"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="flex items-center gap-1 pr-1 text-2xs uppercase tracking-[0.14em] text-muted-foreground">
              <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
              {t("library.filter.source")}
            </span>
            <FilterChip
              active={source === "all"}
              label={t("library.filter.source.all")}
              onClick={() => setSource("all")}
            />
            {wallpaperSources.map((item) => (
              <FilterChip
                key={item}
                active={source === item}
                label={t(sourceLabelKey(item))}
                onClick={() => setSource(item)}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="pr-1 text-2xs uppercase tracking-[0.14em] text-muted-foreground">
              {t("library.filter.tag")}
            </span>
            <FilterChip
              active={tag === "all"}
              label={t("library.filter.tag.all")}
              onClick={() => setTag("all")}
            />
            {wallpaperTagKeys.map((item) => (
              <FilterChip
                key={item}
                active={tag === item}
                label={t(item)}
                onClick={() => setTag(item)}
              />
            ))}
          </div>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 sm:px-6">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-dashed border-border/70 bg-surface-raised/30 px-6 py-16 text-center">
            <div className="relative h-16 w-20" aria-hidden="true">
              <div className="absolute left-0 top-0 h-10 w-14 rounded-md border border-primary/30 bg-primary/5" />
              <div className="absolute bottom-0 right-0 h-10 w-14 rounded-md border border-primary/60 bg-primary/10" />
            </div>
            <div>
              <p className="text-sm font-medium">
                {hasFilters ? t("library.empty.filtered") : emptyTitle}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {hasFilters ? t("library.empty.filtered.hint") : t("library.empty.hint")}
              </p>
            </div>
            <Link
              to="/sources"
              className="flex items-center gap-1.5 rounded-md border border-primary/50 px-3 py-1.5 text-xs font-medium text-primary transition hover:bg-primary/10 hover:shadow-glow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
            >
              <Images className="h-3.5 w-3.5" aria-hidden="true" />
              {t("nav.sources")}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((entry) => (
              <LibraryCard key={entry.wallpaper.id} entry={entry} onPreview={setPreview} />
            ))}
          </div>
        )}
      </div>

      {preview ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={wallpaperTitle(preview, t)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setPreview(null)}
        >
          <div
            className="glass-panel fade-rise flex w-full max-w-3xl flex-col overflow-hidden rounded-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="relative max-h-[60vh] w-full overflow-hidden bg-black">
              <img
                src={preview.fullUrl}
                alt={wallpaperTitle(preview, t)}
                className="max-h-[60vh] w-full object-contain"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{wallpaperTitle(preview, t)}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {t("common.by", { author: preview.author })} ·{" "}
                  <span className="font-mono-nums">
                    {preview.width}×{preview.height}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreview(null)}
                aria-label={t("actions.close")}
                className="flex h-7 w-7 items-center justify-center rounded-sm text-muted-foreground transition hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default LibraryPage;

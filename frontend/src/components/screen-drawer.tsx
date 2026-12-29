import { useMemo } from "react";
import { Check, Download, Heart, MonitorUp, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n/runtime";
import {
  getWallpaperById,
  wallpapersBySource,
  wallpaperSources,
  type WallpaperSource,
} from "../data/wallpapers";
import { useDesktop, type FillMode } from "../store/desktop-store";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "./ui/sheet";
import { formatBytes, sourceLabelKey, wallpaperTitle } from "./wallpaper-card";

const fillModes: Array<{ mode: FillMode; labelKey: string }> = [
  { mode: "cover", labelKey: "fit.cover" },
  { mode: "contain", labelKey: "fit.auto" },
  { mode: "stretch", labelKey: "fit.stretch" },
  { mode: "center", labelKey: "fit.center" },
  { mode: "tile", labelKey: "fit.tile" },
];

interface ScreenDrawerProps {
  open: boolean;
  onOpenChange(open: boolean): void;
}

export function ScreenDrawer({ open, onOpenChange }: ScreenDrawerProps) {
  const { t, locale } = useI18n();
  const {
    downloadDisabled,
    selectedScreen,
    assignWallpaper,
    clearAssignment,
    setFillMode,
    toggleFavorite,
    isFavorite,
    enqueueDownload,
  } = useDesktop();

  const screen = selectedScreen;
  const current = getWallpaperById(screen?.wallpaperId);
  const currentTitle = current ? wallpaperTitle(current, t) : null;

  const recommendations = useMemo(() => {
    const pool = wallpapersBySource("bing");
    const others = wallpapersBySource("unsplash");
    return [...pool, ...others].slice(0, 6);
  }, []);

  const sourceCounts = useMemo(() => {
    const counts = new Map<WallpaperSource, number>();
    for (const source of wallpaperSources) {
      counts.set(source, wallpapersBySource(source).length);
    }
    return counts;
  }, []);

  const currentFavorite = current ? isFavorite(current.id) : false;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="glass-panel drawer-slide w-full border-l border-glass-border/60 bg-glass/80 p-0 sm:max-w-[380px]"
      >
        <div className="flex h-full flex-col">
          <SheetHeader className="space-y-1 border-b border-border/50 px-4 py-4 text-left">
            <SheetTitle className="text-sm font-semibold">{t("console.drawer.title")}</SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              {screen
                ? t("console.drawer.subtitle", { name: t(screen.nameKey) })
                : t("console.empty.title")}
            </SheetDescription>
          </SheetHeader>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            {screen ? (
              <div className="flex flex-col gap-6">
                <section className="flex flex-col gap-2">
                  <h3 className="text-2xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                    {t("console.drawer.current")}
                  </h3>
                  {current ? (
                    <div className="overflow-hidden rounded-lg border border-border/60 bg-surface-raised/50">
                      <div className="relative aspect-[16/9] w-full overflow-hidden">
                        <img
                          src={current.thumbUrl}
                          alt={currentTitle ?? ""}
                          className="h-full w-full object-cover"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                        <div className="absolute inset-x-3 bottom-2">
                          <p className="truncate text-sm font-medium text-white">{currentTitle}</p>
                          <p className="truncate text-2xs text-white/60">
                            {t("common.by", { author: current.author })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 px-3 py-2">
                        <span className="font-mono-nums text-2xs text-muted-foreground">
                          {current.width}×{current.height} · {formatBytes(current.bytes, locale)}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => toggleFavorite(current.id)}
                            aria-label={t("actions.aria.favorite", { name: currentTitle ?? "" })}
                            aria-pressed={currentFavorite}
                            className={cn(
                              "flex h-7 w-7 items-center justify-center rounded-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                              currentFavorite
                                ? "text-primary hover:bg-primary/10"
                                : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                            )}
                          >
                            <Heart
                              className={cn("h-3.5 w-3.5", currentFavorite && "fill-current")}
                              aria-hidden="true"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => enqueueDownload(current.id)}
                            disabled={downloadDisabled(current)}
                            aria-label={t("actions.download")}
                            className="flex h-7 w-7 items-center justify-center rounded-sm text-muted-foreground transition hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 disabled:opacity-40"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => clearAssignment(screen.id)}
                            aria-label={t("console.drawer.clear")}
                            className="flex h-7 w-7 items-center justify-center rounded-sm text-muted-foreground transition hover:bg-destructive/15 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-border/70 bg-surface-raised/30 px-4 py-6 text-center">
                      <p className="text-sm font-medium">{t("console.drawer.noWallpaper")}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t("console.drawer.pickHint")}
                      </p>
                    </div>
                  )}
                </section>

                <section className="flex flex-col gap-2">
                  <h3 className="text-2xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                    {t("console.drawer.fill")}
                  </h3>
                  <div
                    role="group"
                    aria-label={t("fit.label")}
                    className="grid grid-cols-3 gap-1 rounded-md border border-border/60 bg-secondary/30 p-1"
                  >
                    {fillModes.map((item) => {
                      const active = screen.fillMode === item.mode;
                      return (
                        <button
                          key={item.mode}
                          type="button"
                          onClick={() => setFillMode(screen.id, item.mode)}
                          aria-pressed={active}
                          className={cn(
                            "rounded-sm px-2 py-1.5 text-xs transition duration-200 ease-gallery focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                            active
                              ? "bg-primary/15 text-primary shadow-glow-sm"
                              : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
                          )}
                        >
                          {t(item.labelKey)}
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="flex flex-col gap-2">
                  <h3 className="text-2xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                    {t("console.drawer.source")}
                  </h3>
                  <div className="flex flex-col gap-1">
                    {wallpaperSources.map((source) => (
                      <div
                        key={source}
                        className="flex items-center justify-between rounded-md border border-border/50 bg-surface-raised/40 px-3 py-2"
                      >
                        <span className="text-xs font-medium">{t(sourceLabelKey(source))}</span>
                        <span className="font-mono-nums text-2xs text-muted-foreground">
                          {sourceCounts.get(source) ?? 0}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="flex flex-col gap-2">
                  <h3 className="text-2xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                    {t("console.drawer.change")}
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {recommendations.map((wallpaper) => {
                      const active = wallpaper.id === screen.wallpaperId;
                      const title = wallpaperTitle(wallpaper, t);
                      return (
                        <div
                          key={wallpaper.id}
                          className={cn(
                            "group relative overflow-hidden rounded-md border transition duration-300 ease-gallery hover-glow",
                            active ? "border-primary/70 ring-glow" : "border-border/60",
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => assignWallpaper(screen.id, wallpaper.id)}
                            aria-label={t("actions.aria.assign", { name: title })}
                            aria-pressed={active}
                            className="block w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                          >
                            <div className="relative aspect-[16/10] w-full overflow-hidden">
                              <img
                                src={wallpaper.thumbUrl}
                                alt={title}
                                loading="lazy"
                                className="thumb-zoom h-full w-full object-cover"
                              />
                              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                              <span className="absolute left-1.5 top-1.5 rounded-sm border border-white/20 bg-black/55 px-1 py-0.5 text-2xs uppercase tracking-[0.1em] text-white/80">
                                {t(sourceLabelKey(wallpaper.source))}
                              </span>
                              {active ? (
                                <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                  <Check className="h-2.5 w-2.5" aria-hidden="true" />
                                </span>
                              ) : null}
                              <span className="absolute inset-x-1.5 bottom-1 truncate text-2xs font-medium text-white">
                                {title}
                              </span>
                            </div>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">{t("console.empty.description")}</p>
            )}
          </div>

          <div className="border-t border-border/50 px-4 py-3">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-xs font-medium text-primary transition hover:bg-primary/15 hover:shadow-glow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
            >
              <MonitorUp className="h-3.5 w-3.5" aria-hidden="true" />
              {t("actions.close")}
            </button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export default ScreenDrawer;

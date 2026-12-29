import { useState } from "react";
import { Monitor, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n/runtime";
import { getWallpaperById } from "../data/wallpapers";
import { useDesktop, type FillMode } from "../store/desktop-store";
import { DisplayWall, EmptyDisplaysIllustration } from "../components/display-wall";
import { ScreenDrawer } from "../components/screen-drawer";
import { wallpaperTitle } from "../components/wallpaper-card";

const fillClass: Record<FillMode, string> = {
  cover: "object-cover",
  contain: "object-contain",
  stretch: "object-fill",
  center: "object-none",
  tile: "object-none",
};

function PreviewSurface() {
  const { t } = useI18n();
  const { selectedScreen } = useDesktop();
  const wallpaper = getWallpaperById(selectedScreen?.wallpaperId);

  if (!selectedScreen) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
        <EmptyDisplaysIllustration />
        <div>
          <p className="text-sm font-medium">{t("console.empty.title")}</p>
          <p className="mt-1 text-xs text-muted-foreground">{t("console.empty.description")}</p>
        </div>
      </div>
    );
  }

  const name = t(selectedScreen.nameKey);

  if (!wallpaper) {
    return (
      <div
        role="img"
        aria-label={t("console.preview.aria", { name })}
        className="flex h-full flex-col items-center justify-center gap-4 text-center"
      >
        <EmptyDisplaysIllustration />
        <div>
          <p className="text-sm font-medium">{t("console.preview.empty")}</p>
          <p className="mt-1 text-xs text-muted-foreground">{t("console.drawer.pickHint")}</p>
        </div>
      </div>
    );
  }

  const title = wallpaperTitle(wallpaper, t);

  return (
    <div
      role="img"
      aria-label={t("console.preview.aria", { name })}
      className="relative h-full w-full overflow-hidden rounded-lg bg-black"
    >
      {selectedScreen.fillMode === "tile" ? (
        <div
          className="h-full w-full"
          style={{
            backgroundImage: `url(${wallpaper.fullUrl})`,
            backgroundSize: "auto",
            backgroundRepeat: "repeat",
          }}
        />
      ) : (
        <img
          src={wallpaper.fullUrl}
          alt={title}
          className={cn("h-full w-full", fillClass[selectedScreen.fillMode])}
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
      <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate text-lg font-medium text-white">{title}</p>
          <p className="truncate text-xs text-white/60">
            {t("common.by", { author: wallpaper.author })}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-xs font-medium text-white/85">{name}</p>
          <p className="font-mono-nums text-2xs text-white/55">
            {selectedScreen.width}×{selectedScreen.height}
          </p>
        </div>
      </div>
    </div>
  );
}

const Index = () => {
  const { t } = useI18n();
  const { state, selectedScreen } = useDesktop();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-5 sm:px-6">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight">{t("console.title")}</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">{t("console.subtitle")}</p>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          disabled={!selectedScreen}
          aria-label={t("console.drawer.open")}
          className="flex items-center gap-2 rounded-md border border-border/60 bg-secondary/40 px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-primary/50 hover:text-primary hover:shadow-glow-sm disabled:opacity-40"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          {t("console.drawer.title")}
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4 px-4 pb-6 sm:px-6">
        <div className="relative min-h-[200px] flex-1 overflow-hidden rounded-xl border border-border/60 bg-surface-raised/30 p-2 shadow-window">
          <PreviewSurface />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-mono-nums">
              {t("console.displayCount", { count: state.screens.length })}
            </span>
          </div>
          {selectedScreen ? (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="text-xs font-medium text-primary transition hover:text-glow"
            >
              {t("console.drawer.change")}
            </button>
          ) : null}
        </div>

        <DisplayWall />
      </div>

      <ScreenDrawer open={drawerOpen} onOpenChange={setDrawerOpen} />
    </div>
  );
};

export default Index;

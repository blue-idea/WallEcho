import { Monitor, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n/runtime";
import { getWallpaperById } from "../data/wallpapers";
import { useDesktop, type Screen } from "../store/desktop-store";
import { wallpaperTitle } from "./wallpaper-card";

export function EmptyDisplaysIllustration({ className }: { className?: string }) {
  const { t } = useI18n();
  return (
    <div
      role="img"
      aria-label={t("console.empty.aria")}
      className={cn("relative flex items-center justify-center", className)}
    >
      <div className="relative h-24 w-32">
        <div className="absolute left-0 top-0 h-16 w-24 rounded-md border border-primary/35 bg-primary/5" />
        <div className="absolute bottom-0 right-0 h-16 w-24 rounded-md border border-primary/70 bg-primary/10 shadow-glow-sm" />
        <div className="absolute bottom-1.5 right-1.5 h-1 w-6 rounded-full bg-primary/60" />
      </div>
    </div>
  );
}

function ScreenThumb({ screen, selected }: { screen: Screen; selected: boolean }) {
  const { t } = useI18n();
  const { selectScreen } = useDesktop();
  const wallpaper = getWallpaperById(screen.wallpaperId);
  const name = t(screen.nameKey);
  const isPortrait = screen.height > screen.width;

  return (
    <button
      type="button"
      onClick={() => selectScreen(screen.id)}
      aria-label={t("console.selectDisplay", { name })}
      aria-pressed={selected}
      className={cn(
        "group relative flex w-full flex-col gap-2 rounded-lg border p-2 text-left transition duration-300 ease-gallery hover-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
        selected
          ? "border-primary/70 bg-primary/[0.06] ring-glow"
          : "border-border/60 bg-surface-raised/40 hover:border-primary/40",
      )}
    >
      <div
        className={cn(
          "relative w-full overflow-hidden rounded-md border border-border/50 bg-black/60",
          isPortrait ? "aspect-[3/4]" : "aspect-[16/10]",
        )}
      >
        {wallpaper ? (
          <img
            src={wallpaper.thumbUrl}
            alt={wallpaperTitle(wallpaper, t)}
            loading="lazy"
            className="thumb-zoom h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-muted-foreground">
            <Monitor className="h-5 w-5" aria-hidden="true" />
            <span className="text-2xs">{t("console.unassigned")}</span>
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-70" />
        {screen.isPrimary ? (
          <span className="absolute left-1.5 top-1.5 rounded-sm bg-primary/90 px-1 py-0.5 text-2xs font-semibold text-primary-foreground">
            {t("console.primary")}
          </span>
        ) : null}
        {selected ? (
          <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-primary shadow-glow-sm" />
        ) : null}
      </div>
      <div className="flex items-center justify-between gap-2 px-0.5">
        <span
          className={cn(
            "truncate text-xs font-medium",
            selected ? "text-primary" : "text-foreground/85",
          )}
        >
          {name}
        </span>
        <span className="shrink-0 font-mono-nums text-2xs text-muted-foreground">
          {screen.width}×{screen.height}
        </span>
      </div>
    </button>
  );
}

export function DisplayWall() {
  const { t } = useI18n();
  const { state } = useDesktop();

  if (state.screens.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border/70 bg-surface-raised/30 px-6 py-10 text-center">
        <EmptyDisplaysIllustration />
        <div>
          <p className="text-sm font-medium">{t("console.empty.title")}</p>
          <p className="mt-1 text-xs text-muted-foreground">{t("console.empty.description")}</p>
        </div>
      </div>
    );
  }

  return (
    <section aria-label={t("console.displays")} className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <h2 className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
          {t("console.displays")}
        </h2>
        <span className="font-mono-nums text-2xs text-muted-foreground">
          {t("console.displayCount", { count: state.screens.length })}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {state.screens.map((screen) => (
          <ScreenThumb
            key={screen.id}
            screen={screen}
            selected={screen.id === state.selectedScreenId}
          />
        ))}
        <div className="flex min-h-[104px] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border/50 bg-surface-raised/20 text-muted-foreground">
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span className="text-2xs">{t("console.empty.title")}</span>
        </div>
      </div>
    </section>
  );
}

export default DisplayWall;

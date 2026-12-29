import { Check, Download, MonitorUp } from "lucide-react";
import type { Wallpaper } from "../data/wallpapers";
import { useI18n } from "../i18n/runtime";
import { formatResolution } from "../lib/format";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

export interface ResolutionRequest {
  wallpaper: Wallpaper;
  screenId?: string;
}

export function ResolutionDialog({ request, onSelect, status }: {
  request: ResolutionRequest;
  onSelect: (id?: string) => void;
  status: (id: string) => string | undefined;
}) {
  const { t, locale } = useI18n();
  const { wallpaper, screenId } = request;
  const Action = screenId ? MonitorUp : Download;
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onSelect(); }}>
      <DialogContent className="max-w-sm gap-4 p-5">
        <div className="flex min-w-0 items-center gap-3 pr-6">
          <img className="h-12 w-16 rounded-md object-cover" src={wallpaper.thumbUrl} alt="" />
          <div className="min-w-0">
            <DialogTitle>{t("console.resolution")}</DialogTitle>
            <DialogDescription className="mt-1 truncate text-xs">
              {t(screenId ? "actions.assign" : "actions.download")} · {wallpaper.customTitle}
            </DialogDescription>
          </div>
        </div>
        <div className="grid gap-1.5">
          {wallpaper.resolutions?.map((option) => {
            const state = status(option.id);
            const Icon = state === "done" ? Check : Action;
            return (
              <button
                key={option.id}
                type="button"
                disabled={!screenId && (state === "downloading" || state === "paused")}
                onClick={() => onSelect(option.id)}
                className="flex items-center gap-3 rounded-md border border-border bg-secondary/30 px-3 py-3 text-sm transition hover:border-primary hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
              >
                <span className="w-9 text-left font-semibold text-primary">{option.label}</span>
                <span className="font-mono-nums">{formatResolution(option.width, option.height, locale)}</span>
                <span className="ml-auto text-xs text-muted-foreground">
                  {state && t("downloads.status." + state)}
                </span>
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

import { useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  Check,
  Clock3,
  Monitor,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n/runtime";
import {
  wallpaperSources,
  type WallpaperSource,
} from "../data/wallpapers";
import { useDesktop, type SchedulePlan } from "../store/desktop-store";
import { sourceLabelKey } from "../components/wallpaper-card";
import { formatDateTime, formatNumber, formatResolution, relativeTime } from "../lib/format";
import { Switch } from "../components/ui/switch";
import { Slider } from "../components/ui/slider";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../components/ui/alert-dialog";

const MIN_INTERVAL = 5;
const MAX_INTERVAL = 720;
const INTERVAL_STEP = 5;

interface PlanDraft {
  intervalMinutes: number;
  sources: WallpaperSource[];
  screenIds: string[];
}

const emptyDraft: PlanDraft = {
  intervalMinutes: 60,
  sources: ["bing"],
  screenIds: [],
};

function clampInterval(value: number): number {
  if (!Number.isFinite(value)) return MIN_INTERVAL;
  return Math.min(MAX_INTERVAL, Math.max(MIN_INTERVAL, Math.round(value)));
}

function intervalLabel(
  minutes: number,
  t: (key: string, values?: Record<string, string | number>) => string,
  locale: string,
): string {
  if (minutes >= 60 && minutes % 60 === 0) {
    return t("schedule.interval.hours", { count: formatNumber(minutes / 60, locale) });
  }
  return t("schedule.interval.minutes", { count: formatNumber(minutes, locale) });
}

function nextRunAt(plan: SchedulePlan): string | null {
  if (!plan.enabled) return null;
  if (plan.nextRun) return plan.nextRun;
  const base = plan.lastRunAt ? new Date(plan.lastRunAt) : new Date(plan.createdAt);
  if (Number.isNaN(base.getTime())) return null;
  return new Date(base.getTime() + plan.intervalMinutes * 60_000).toISOString();
}

function planProgress(plan: SchedulePlan, now: number): number {
  const base = plan.lastRunAt ? new Date(plan.lastRunAt) : new Date(plan.createdAt);
  if (Number.isNaN(base.getTime())) return 0;
  const elapsed = now - (plan.nextRun ? Date.parse(plan.nextRun) - plan.intervalMinutes * 60_000 : base.getTime());
  const total = plan.intervalMinutes * 60_000;
  if (total <= 0) return 0;
  return Math.min(1, Math.max(0, elapsed / total));
}

function SourceChip({
  source,
  active,
  onToggle,
}: {
  source: WallpaperSource;
  active: boolean;
  onToggle(): void;
}) {
  const { t, locale } = useI18n();
  const { native } = useDesktop();
  const count = native.data?.pictures.filter((item) => item.source === source && item.available).length ?? 0;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      className={cn(
        "flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium transition duration-200 ease-gallery focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
        active
          ? "border-primary/70 bg-primary/12 text-primary shadow-glow-sm"
          : "border-border/60 bg-secondary/30 text-muted-foreground hover:border-primary/40 hover:text-foreground",
      )}
    >
      <span className="flex items-center gap-1.5">
        <span
          className={cn(
            "flex h-3 w-3 items-center justify-center rounded-[3px] border",
            active ? "border-primary bg-primary/25" : "border-border",
          )}
          aria-hidden="true"
        >
          {active ? <Check className="h-2 w-2" /> : null}
        </span>
        {t(sourceLabelKey(source))}
      </span>
      <span className="font-mono-nums text-2xs opacity-70">{formatNumber(count, locale)}</span>
    </button>
  );
}

function ScreenChip({
  screenId,
  active,
  onToggle,
}: {
  screenId: string;
  active: boolean;
  onToggle(): void;
}) {
  const { t, locale } = useI18n();
  const { state } = useDesktop();
  const screen = state.screens.find((item) => item.id === screenId);
  if (!screen) return null;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      className={cn(
        "flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium transition duration-200 ease-gallery focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
        active
          ? "border-primary/70 bg-primary/12 text-primary shadow-glow-sm"
          : "border-border/60 bg-secondary/30 text-muted-foreground hover:border-primary/40 hover:text-foreground",
      )}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <Monitor className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span className="truncate">{t(screen.nameKey)}</span>
      </span>
      <span className="shrink-0 font-mono-nums text-2xs opacity-70">
        {formatResolution(screen.width, screen.height, locale)}
      </span>
    </button>
  );
}

interface PlanCardProps {
  plan: SchedulePlan;
  now: number;
  onEdit(plan: SchedulePlan): void;
  onDelete(plan: SchedulePlan): void;
}

function PlanCard({ plan, now, onEdit, onDelete }: PlanCardProps) {
  const { t, locale } = useI18n();
  const { state, togglePlan } = useDesktop();
  const next = nextRunAt(plan);
  const progress = planProgress(plan, now);
  const boundScreens = state.screens.filter((screen) => plan.screenIds.includes(screen.id));

  return (
    <article
      className={cn(
        "flex flex-col gap-3 rounded-lg border bg-card p-3 transition duration-300 ease-gallery hover-glow",
        plan.enabled ? "border-primary/50 ring-glow" : "border-border/60",
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border",
              plan.enabled
                ? "border-primary/60 bg-primary/12 text-primary"
                : "border-border/60 bg-secondary/40 text-muted-foreground",
            )}
          >
            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">
              {intervalLabel(plan.intervalMinutes, t, locale)}
            </p>
            <p className="truncate text-2xs text-muted-foreground">
              {t(sourceLabelKey(plan.sources[0] ?? "bing"))}
              {plan.sources.length > 1
                ? ` +${formatNumber(plan.sources.length - 1, locale)}`
                : ""}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span
            className={cn(
              "rounded-full border px-2 py-0.5 text-2xs font-medium",
              plan.enabled
                ? "border-primary/60 bg-primary/12 text-primary"
                : "border-border/60 bg-secondary/40 text-muted-foreground",
            )}
          >
            {plan.enabled ? t("schedule.status.active") : t("schedule.status.paused")}
          </span>
          <Switch
            checked={plan.enabled}
            onCheckedChange={() => togglePlan(plan.id)}
            aria-label={t("schedule.enable.aria")}
            className="ml-1"
          />
        </div>
      </header>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2 text-2xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Clock3 className="h-3 w-3" aria-hidden="true" />
            {next
              ? t("schedule.plan.next", { time: formatDateTime(next, locale) })
              : t("schedule.status.paused")}
          </span>
          <span className="font-mono-nums">
            {t("schedule.plan.displays", { count: formatNumber(boundScreens.length, locale) })}
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          aria-label={t("schedule.plan.progress", {
            time: next ? formatDateTime(next, locale) : "",
          })}
          className="h-1 w-full overflow-hidden rounded-full bg-secondary/70"
        >
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-500 ease-gallery",
              plan.enabled ? "bg-primary shadow-glow-sm" : "bg-muted-foreground/40",
            )}
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {boundScreens.length === 0 ? (
          <span className="text-2xs text-muted-foreground">{t("schedule.bindings.empty")}</span>
        ) : (
          boundScreens.map((screen) => (
            <span
              key={screen.id}
              className={cn(
                "flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-2xs",
                plan.enabled
                  ? "border-primary/40 bg-primary/[0.08] text-primary"
                  : "border-border/60 bg-secondary/30 text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "h-1 w-1 rounded-full",
                  plan.enabled ? "bg-primary pulse-dot" : "bg-muted-foreground/60",
                )}
                aria-hidden="true"
              />
              {t(screen.nameKey)}
            </span>
          ))
        )}
      </div>

      <footer className="flex items-center justify-between gap-2 border-t border-border/50 pt-2">
        <span className="font-mono-nums text-2xs text-muted-foreground">
          {plan.lastError || (plan.lastRunAt
            ? t("schedule.plan.lastRun", { time: relativeTime(plan.lastRunAt, locale) })
            : t("schedule.plan.neverRun"))}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(plan)}
            aria-label={t("schedule.plan.edit")}
            className="flex h-6 w-6 items-center justify-center rounded-sm text-muted-foreground transition hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(plan)}
            aria-label={t("schedule.plan.delete")}
            className="flex h-6 w-6 items-center justify-center rounded-sm text-muted-foreground transition hover:bg-destructive/15 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </footer>
    </article>
  );
}

interface PlanDialogProps {
  open: boolean;
  plan: SchedulePlan | null;
  onOpenChange(open: boolean): void;
}

function PlanDialog({ open, plan, onOpenChange }: PlanDialogProps) {
  const { t, locale } = useI18n();
  const { state, createPlan, updatePlan } = useDesktop();
  const [draft, setDraft] = useState<PlanDraft>(emptyDraft);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (plan) {
      setDraft({
        intervalMinutes: plan.intervalMinutes,
        sources: plan.sources,
        screenIds: plan.screenIds,
      });
    } else {
      setDraft({
        ...emptyDraft,
        intervalMinutes: state.settings.interval,
        screenIds: state.selectedScreenId ? [state.selectedScreenId] : [],
      });
    }
  }, [open, plan, state.selectedScreenId, state.settings.interval]);

  const toggleSource = (source: WallpaperSource) => {
    setDraft((current) => ({
      ...current,
      sources: current.sources.includes(source)
        ? current.sources.filter((item) => item !== source)
        : [...current.sources, source],
    }));
  };

  const toggleScreen = (screenId: string) => {
    setDraft((current) => ({
      ...current,
      screenIds: current.screenIds.includes(screenId)
        ? current.screenIds.filter((item) => item !== screenId)
        : [...current.screenIds, screenId],
    }));
  };

  const submit = async () => {
    const interval = clampInterval(draft.intervalMinutes);
    if (interval < MIN_INTERVAL || interval > MAX_INTERVAL) {
      setError(
        t("schedule.error.interval", {
          min: formatNumber(MIN_INTERVAL, locale),
          max: formatNumber(MAX_INTERVAL, locale),
        }),
      );
      return;
    }
    if (draft.sources.length === 0) {
      setError(t("schedule.error.sources"));
      return;
    }
    if (draft.screenIds.length === 0) {
      setError(t("schedule.error.screens"));
      return;
    }
    const input = { ...draft, intervalMinutes: interval };
    const saved = plan ? await updatePlan(plan.id, input) : await createPlan(input);
    if (saved) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-panel max-h-[90vh] max-w-md overflow-y-auto border-glass-border/60 bg-glass/85">
        <DialogHeader>
          <DialogTitle className="text-sm font-semibold">
            {plan ? t("schedule.edit.title") : t("schedule.create")}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t("schedule.dialog.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="plan-interval" className="text-xs font-medium">
                {t("schedule.interval")}
              </Label>
              <span className="font-mono-nums text-xs text-primary">
                {intervalLabel(clampInterval(draft.intervalMinutes), t, locale)}
              </span>
            </div>
            <Slider
              id="plan-interval"
              aria-label={t("schedule.interval.aria")}
              min={MIN_INTERVAL}
              max={MAX_INTERVAL}
              step={INTERVAL_STEP}
              value={[clampInterval(draft.intervalMinutes)]}
              onValueChange={(values) =>
                setDraft((current) => ({ ...current, intervalMinutes: values[0] ?? MIN_INTERVAL }))
              }
            />
            <div className="flex items-center gap-2">
              <Input
                type="number"
                inputMode="numeric"
                min={MIN_INTERVAL}
                max={MAX_INTERVAL}
                step={INTERVAL_STEP}
                value={draft.intervalMinutes}
                aria-label={t("schedule.interval.aria")}
                onChange={(event) => {
                  const parsed = Number(event.target.value);
                  setDraft((current) => ({
                    ...current,
                    intervalMinutes: Number.isFinite(parsed) ? parsed : MIN_INTERVAL,
                  }));
                }}
                className="h-8 w-24 font-mono-nums text-xs"
              />
              <span className="text-2xs text-muted-foreground">
                {t("schedule.interval.range", {
                  min: formatNumber(MIN_INTERVAL, locale),
                  max: formatNumber(MAX_INTERVAL, locale),
                })}
              </span>
            </div>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-xs font-medium">{t("schedule.source")}</legend>
            <div className="grid grid-cols-2 gap-2" aria-label={t("schedule.source.aria")}>
              {wallpaperSources.map((source) => (
                <SourceChip
                  key={source}
                  source={source}
                  active={draft.sources.includes(source)}
                  onToggle={() => toggleSource(source)}
                />
              ))}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-xs font-medium">{t("schedule.bindings")}</legend>
            <div className="flex flex-col gap-2" aria-label={t("schedule.bindings.aria")}>
              {state.screens.map((screen) => (
                <ScreenChip
                  key={screen.id}
                  screenId={screen.id}
                  active={draft.screenIds.includes(screen.id)}
                  onToggle={() => toggleScreen(screen.id)}
                />
              ))}
            </div>
          </fieldset>

          <p aria-live="polite" role="status" className="min-h-[16px] text-2xs text-destructive">
            {error ?? ""}
          </p>
        </div>

        <DialogFooter className="gap-2">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-md border border-border/60 bg-secondary/40 px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            onClick={submit}
            className="rounded-md border border-primary/60 bg-primary/15 px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/25 hover:shadow-glow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
          >
            {plan ? t("common.save") : t("schedule.create")}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function SchedulePage() {
  const { t, locale } = useI18n();
  const { state, deletePlan } = useDesktop();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SchedulePlan | null>(null);
  const [pendingDelete, setPendingDelete] = useState<SchedulePlan | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const activeCount = useMemo(
    () => state.plans.filter((plan) => plan.enabled).length,
    [state.plans],
  );

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (plan: SchedulePlan) => {
    setEditing(plan);
    setDialogOpen(true);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-5 sm:px-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{t("schedule.title")}</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">{t("schedule.subtitle")}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono-nums text-2xs text-muted-foreground">
            {t("schedule.activeCount", {
              active: formatNumber(activeCount, locale),
              total: formatNumber(state.plans.length, locale),
            })}
          </span>
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-2 rounded-md border border-primary/60 bg-primary/15 px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/25 hover:shadow-glow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t("schedule.create")}
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 sm:px-6">
        {state.plans.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border/70 bg-surface-raised/30 px-6 py-16 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-lg border border-primary/40 bg-primary/10 text-primary">
              <CalendarClock className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-medium">{t("schedule.plans.empty")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t("schedule.plans.empty.hint")}</p>
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="mt-1 rounded-md border border-primary/60 bg-primary/15 px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/25 hover:shadow-glow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
            >
              {t("schedule.create")}
            </button>
          </div>
        ) : (
          <section aria-label={t("schedule.plans")} className="flex flex-col gap-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {state.plans.map((plan) => (
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  now={now}
                  onEdit={openEdit}
                  onDelete={setPendingDelete}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      <PlanDialog open={dialogOpen} plan={editing} onOpenChange={setDialogOpen} />

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <AlertDialogContent className="glass-panel border-glass-border/60 bg-glass/85">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-sm font-semibold">
              {t("schedule.delete.title")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              {pendingDelete
                ? t("schedule.delete.description", {
                    interval: intervalLabel(pendingDelete.intervalMinutes, t, locale),
                  })
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="text-xs">{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingDelete) deletePlan(pendingDelete.id);
                setPendingDelete(null);
              }}
              className="bg-destructive text-destructive-foreground text-xs hover:bg-destructive/90"
            >
              {t("schedule.plan.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default SchedulePage;

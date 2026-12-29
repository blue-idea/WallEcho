import { useEffect, useMemo, useState } from "react";
import {
  Check,
  FolderOpen,
  Info,
  Link2,
  KeyRound,
  Monitor,
  Moon,
  Palette,
  Sun,
  Timer,
  Unlink,
} from "lucide-react";
import { SourceSettings } from "../components/source-settings";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n/runtime";
import { LanguagePicker } from "../i18n/web";
import { useDesktop, type ThemeMode, type WindowStyle } from "../store/desktop-store";
import { useTheme } from "../components/theme-provider";
import { formatNumber } from "../lib/format";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Slider } from "../components/ui/slider";
import { toast } from "../components/ui/use-toast";

const MIN_INTERVAL = 5;
const MAX_INTERVAL = 720;
const INTERVAL_STEP = 5;

const themeOptions: Array<{ value: ThemeMode; labelKey: string; icon: typeof Sun }> = [
  { value: "dark", labelKey: "theme.dark", icon: Moon },
  { value: "light", labelKey: "theme.light", icon: Sun },
  { value: "system", labelKey: "theme.system", icon: Monitor },
];

const windowStyleOptions: Array<{ value: WindowStyle; labelKey: string }> = [
  { value: "mac", labelKey: "shell.macStyle" },
  { value: "win", labelKey: "shell.winStyle" },
];

/** 主题预览色卡：用固定色值呈现各主题的真实观感 */
const themeSwatches: Record<ThemeMode, { surface: string; raised: string; line: string; text: string }> = {
  dark: { surface: "#050506", raised: "#0d0d10", line: "#26262b", text: "#eef2f1" },
  light: { surface: "#f4f6f6", raised: "#ffffff", line: "#d8dedd", text: "#141a1b" },
  system: { surface: "linear-gradient(135deg,#050506 0 50%,#f4f6f6 50% 100%)", raised: "#0d0d10", line: "#8a9391", text: "#eef2f1" },
};

function SectionCard({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description: string;
  icon: typeof Palette;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border/60 bg-surface-raised/40 p-4 transition duration-300 ease-gallery hover:border-primary/30">
      <header className="mb-3 flex items-start gap-2.5">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-primary/35 bg-primary/10 text-primary">
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-medium tracking-tight">{title}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

function ThemePreview({ mode }: { mode: ThemeMode }) {
  const swatch = themeSwatches[mode];
  return (
    <span
      aria-hidden="true"
      className="relative block h-12 w-full overflow-hidden rounded-md border border-border/60"
      style={{ background: swatch.surface }}
    >
      <span
        className="absolute inset-x-1.5 top-1.5 block h-2 rounded-[2px]"
        style={{ background: swatch.raised, border: `1px solid ${swatch.line}` }}
      />
      <span
        className="absolute inset-x-1.5 top-5 block h-1 rounded-full"
        style={{ background: swatch.line }}
      />
      <span
        className="absolute inset-x-1.5 top-7 block h-1 w-2/3 rounded-full"
        style={{ background: swatch.line, opacity: 0.6 }}
      />
      <span
        className="absolute bottom-1.5 right-1.5 block h-2 w-2 rounded-full"
        style={{ background: "#00F5B0" }}
      />
    </span>
  );
}

function isValidPath(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 2) return false;
  if (trimmed.startsWith("~")) return trimmed.length > 2;
  return /^[A-Za-z]:[\\/]/.test(trimmed) || trimmed.startsWith("/");
}

export function SettingsPage() {
  const { t, locale } = useI18n();
  const { state, chooseFolder, setFolder, setIntervalMinutes, native, setWindowStyle } = useDesktop();
  const { preference, setPreference } = useTheme();

  const [downloadDraft, setDownloadDraft] = useState(state.settings.downloadDir);
  const [localDraft, setLocalDraft] = useState(state.settings.localDir ?? "");
  const [intervalDraft, setIntervalDraft] = useState(state.settings.interval);
  useEffect(() => setIntervalDraft(state.settings.interval), [state.settings.interval]);

  useEffect(() => {
    setDownloadDraft(state.settings.downloadDir);
  }, [state.settings.downloadDir]);

  useEffect(() => {
    setLocalDraft(state.settings.localDir ?? "");
  }, [state.settings.localDir]);

  const downloadDirty = downloadDraft.trim() !== state.settings.downloadDir;
  const localBound = state.settings.localDir;
  const localDirty = localDraft.trim() !== (localBound ?? "");

  const intervalLabel = useMemo(() => {
    if (intervalDraft >= 60 && intervalDraft % 60 === 0) {
      return t("schedule.interval.hours", { count: formatNumber(intervalDraft / 60, locale) });
    }
    return t("schedule.interval.minutes", { count: formatNumber(intervalDraft, locale) });
  }, [intervalDraft, locale, t]);

  const handleTheme = (mode: ThemeMode) => {
    setPreference(mode);
    toast({
      title: t("settings.saved"),
      description: t("settings.toast.theme.description", { theme: t(`theme.${mode}`) }),
    });
  };

  const handleSaveDownloadDir = async () => {
    if (await setFolder("download", downloadDraft.trim())) toast({ title: t("settings.saved") });
  };

  const handleBindLocalDir = async () => {
    const next = localDraft.trim();
    if (!isValidPath(next)) {
      toast({
        title: t("settings.toast.invalidPath.title"),
        description: t("settings.toast.invalidPath.description"),
        variant: "destructive",
      });
      return;
    }
    if (!await setFolder("local", next)) return;
    toast({
      title: t("settings.saved"),
      description: t("settings.localDir.bound", { path: next }),
    });
  };

  const handleUnbindLocalDir = async () => {
    if (!await setFolder("local", "")) return;
    setLocalDraft("");
    toast({
      title: t("settings.saved"),
      description: t("settings.localDir.unbound"),
    });
  };

  const handleBrowse = async (target: "download" | "local") => {
    const path = await chooseFolder();
    if (path) (target === "download" ? setDownloadDraft : setLocalDraft)(path);
  };

  const handleWindowStyle = async (style: WindowStyle) => {
    if (!await setWindowStyle(style)) return;
    toast({
      title: t("settings.saved"),
      description: t("settings.toast.windowStyle.description", {
        style: t(style === "mac" ? "shell.macStyle" : "shell.winStyle"),
      }),
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="px-4 pb-3 pt-5 sm:px-6">
        <h1 className="text-xl font-semibold tracking-tight">{t("settings.title")}</h1>
        <p className="mt-0.5 text-xs text-muted-foreground">{t("settings.subtitle")}</p>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 sm:px-6">
        <div className="grid gap-4 lg:grid-cols-2">
          <SectionCard
            title={t("settings.appearance")}
            description={t("settings.appearance.description")}
            icon={Palette}
          >
            <div
              role="radiogroup"
              aria-label={t("theme.aria")}
              className="grid grid-cols-3 gap-2"
            >
              {themeOptions.map((option) => {
                const Icon = option.icon;
                const active = preference === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleTheme(option.value)}
                    className={cn(
                      "group flex flex-col gap-2 rounded-lg border p-2 text-left transition duration-200 ease-gallery focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                      active
                        ? "border-primary/70 bg-primary/10 shadow-glow-sm"
                        : "border-border/60 bg-secondary/25 hover:border-primary/40 hover:shadow-glow-sm",
                    )}
                  >
                    <ThemePreview mode={option.value} />
                    <span className="flex items-center gap-1.5 text-xs font-medium">
                      <Icon
                        className={cn("h-3 w-3", active ? "text-primary" : "text-muted-foreground")}
                        aria-hidden="true"
                      />
                      <span className={active ? "text-primary" : undefined}>{t(option.labelKey)}</span>
                      {active ? <Check className="ml-auto h-3 w-3 text-primary" aria-hidden="true" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4">
              <p className="mb-2 text-2xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                {t("settings.windowStyle")}
              </p>
              <div
                role="radiogroup"
                aria-label={t("shell.styleLabel")}
                className="flex gap-2"
              >
                {windowStyleOptions.map((option) => {
                  const active = state.settings.windowStyle === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => handleWindowStyle(option.value)}
                      className={cn(
                        "flex-1 rounded-md border px-2.5 py-1.5 text-xs font-medium transition duration-200 ease-gallery focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                        active
                          ? "border-primary/70 bg-primary/12 text-primary shadow-glow-sm"
                          : "border-border/60 bg-secondary/25 text-muted-foreground hover:border-primary/40 hover:text-foreground",
                      )}
                    >
                      {t(option.labelKey)}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-2xs text-muted-foreground">
                {t("settings.windowStyle.description")}
              </p>
            </div>
          </SectionCard>

          <SectionCard
            title={t("settings.language")}
            description={t("settings.language.description")}
            icon={Info}
          >
            <div className="rounded-md border border-border/60 bg-secondary/25 px-3 py-2.5 text-sm">
              <LanguagePicker />
            </div>
            <p className="mt-2 text-2xs text-muted-foreground">{t("settings.language.hint")}</p>
          </SectionCard>

          <div className="lg:col-span-2">
            <SectionCard title={t("sourceKeys.title")} description={t("sourceKeys.description")} icon={KeyRound}>
              <SourceSettings />
            </SectionCard>
          </div>

          <SectionCard
            title={t("settings.downloadDir")}
            description={t("settings.downloadDir.description")}
            icon={FolderOpen}
          >
            <Label htmlFor="settings-download-dir" className="text-2xs uppercase tracking-[0.14em] text-muted-foreground">
              {t("settings.downloadDir")}
            </Label>
            <div className="mt-1.5 flex gap-2">
              <Input
                id="settings-download-dir"
                value={downloadDraft}
                onChange={(event) => setDownloadDraft(event.currentTarget.value)}
                spellCheck={false}
                className="font-mono-nums text-xs"
                aria-describedby="settings-download-dir-hint"
              />
              <button
                type="button"
                onClick={() => handleBrowse("download")}
                className="shrink-0 rounded-md border border-border/60 bg-secondary/40 px-2.5 text-xs font-medium text-muted-foreground transition hover:border-primary/50 hover:text-primary hover:shadow-glow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
              >
                {t("settings.browse")}
              </button>
            </div>
            <p id="settings-download-dir-hint" className="mt-1.5 text-2xs text-muted-foreground">
              {t("settings.downloadDir.current", { path: state.settings.downloadDir })}
            </p>
            <button
              type="button"
              onClick={handleSaveDownloadDir}
              disabled={!downloadDirty}
              className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-primary/60 bg-primary/12 px-3 py-1.5 text-xs font-medium text-primary transition hover:shadow-glow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Check className="h-3 w-3" aria-hidden="true" />
              {t("actions.save")}
            </button>
          </SectionCard>

          <SectionCard
            title={t("settings.localDir")}
            description={t("settings.localDir.description")}
            icon={Link2}
          >
            <Label htmlFor="settings-local-dir" className="text-2xs uppercase tracking-[0.14em] text-muted-foreground">
              {t("settings.localDir")}
            </Label>
            <div className="mt-1.5 flex gap-2">
              <Input
                id="settings-local-dir"
                value={localDraft}
                onChange={(event) => setLocalDraft(event.currentTarget.value)}
                placeholder={t("settings.localDir.placeholder")}
                spellCheck={false}
                className="font-mono-nums text-xs"
                aria-describedby="settings-local-dir-hint"
              />
              <button
                type="button"
                onClick={() => handleBrowse("local")}
                className="shrink-0 rounded-md border border-border/60 bg-secondary/40 px-2.5 text-xs font-medium text-muted-foreground transition hover:border-primary/50 hover:text-primary hover:shadow-glow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
              >
                {t("settings.browse")}
              </button>
            </div>
            <p id="settings-local-dir-hint" className="mt-1.5 text-2xs text-muted-foreground">
              {localBound
                ? t("settings.localDir.bound", { path: localBound })
                : t("settings.localDir.unbound")}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleBindLocalDir}
                disabled={!localDirty}
                className="inline-flex items-center gap-1.5 rounded-md border border-primary/60 bg-primary/12 px-3 py-1.5 text-xs font-medium text-primary transition hover:shadow-glow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Link2 className="h-3 w-3" aria-hidden="true" />
                {t("settings.localDir.bind")}
              </button>
              <button
                type="button"
                onClick={handleUnbindLocalDir}
                disabled={!localBound}
                className="inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-secondary/30 px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:border-destructive/50 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Unlink className="h-3 w-3" aria-hidden="true" />
                {t("settings.localDir.unbind")}
              </button>
            </div>
          </SectionCard>

          <SectionCard
            title={t("settings.rotation")}
            description={t("settings.rotation.description")}
            icon={Timer}
          >
            <div className="flex items-center justify-between">
              <Label htmlFor="settings-rotation" className="text-2xs uppercase tracking-[0.14em] text-muted-foreground">
                {t("settings.rotation")}
              </Label>
              <span className="font-mono-nums text-xs text-primary">{intervalLabel}</span>
            </div>
            <Slider
              id="settings-rotation"
              aria-label={t("schedule.interval.aria")}
              min={MIN_INTERVAL}
              max={MAX_INTERVAL}
              step={INTERVAL_STEP}
              value={[intervalDraft]}
              onValueCommit={async ([minutes]) => {
                if (!await setIntervalMinutes(minutes)) setIntervalDraft(state.settings.interval);
              }}
              onValueChange={(values) => setIntervalDraft(values[0] ?? MIN_INTERVAL)}
              className="mt-2"
            />
            <p className="mt-1.5 text-2xs text-muted-foreground">
              {t("settings.rotation.hint", {
                min: formatNumber(MIN_INTERVAL, locale),
                max: formatNumber(MAX_INTERVAL, locale),
              })}
            </p>
          </SectionCard>

          <SectionCard
            title={t("settings.about")}
            description={t("settings.about.description")}
            icon={Info}
          >
            <dl className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-md border border-border/50 bg-secondary/20 px-2.5 py-1.5">
                <dt className="text-2xs uppercase tracking-[0.12em] text-muted-foreground">
                  {t("settings.about.version")}
                </dt>
                <dd className="font-mono-nums text-foreground">{native.data?.library?.version ?? "—"}</dd>
              </div>
              <div className="rounded-md border border-border/50 bg-secondary/20 px-2.5 py-1.5">
                <dt className="text-2xs uppercase tracking-[0.12em] text-muted-foreground">
                  {t("settings.about.build")}
                </dt>
                <dd className="font-mono-nums text-foreground">{native.data?.library?.build ?? "—"}</dd>
              </div>
              <div className="rounded-md border border-border/50 bg-secondary/20 px-2.5 py-1.5">
                <dt className="text-2xs uppercase tracking-[0.12em] text-muted-foreground">
                  {t("settings.about.displays")}
                </dt>
                <dd className="font-mono-nums text-foreground">{formatNumber(state.screens.length, locale)}</dd>
              </div>
              <div className="rounded-md border border-border/50 bg-secondary/20 px-2.5 py-1.5">
                <dt className="text-2xs uppercase tracking-[0.12em] text-muted-foreground">
                  {t("settings.about.wallpapers")}
                </dt>
                <dd className="font-mono-nums text-foreground">
                  {formatNumber(native.data?.pictures.length ?? 0, locale)}
                </dd>
              </div>
            </dl>
            <p className="mt-2 text-2xs leading-relaxed text-muted-foreground">
              {t("settings.about.legal")}
            </p>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

export default SettingsPage;

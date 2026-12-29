import { useEffect, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  CalendarClock,
  Download,
  Images,
  LayoutGrid,
  Minus,
  Moon,
  Settings as SettingsIcon,
  Square,
  Sun,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n/runtime";
import { LanguagePicker } from "../i18n/web";
import { useDesktop } from "../store/desktop-store";
import { useTheme } from "./theme-provider";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";

interface NavItem {
  to: string;
  labelKey: string;
  icon: typeof LayoutGrid;
  end?: boolean;
}

const navItems: NavItem[] = [
  { to: "/", labelKey: "nav.console", icon: LayoutGrid, end: true },
  { to: "/sources", labelKey: "nav.sources", icon: Images },
  { to: "/library", labelKey: "nav.library", icon: LayoutGrid },
  { to: "/schedule", labelKey: "nav.schedule", icon: CalendarClock },
  { to: "/downloads", labelKey: "nav.downloads", icon: Download },
  { to: "/settings", labelKey: "nav.settings", icon: SettingsIcon },
];

// 标题栏样式可以手动切换，关闭行为始终由实际系统决定。
async function closeWindow() {
  const runtime = window.runtime;
  const environment = await runtime?.Environment?.();
  if (environment?.platform === "darwin") runtime?.Quit?.();
  else runtime?.WindowHide?.();
}

function WindowControls({ style }: { style: "mac" | "win" }) {
  const { t } = useI18n();
  const [maximized, setMaximized] = useState(false);

  if (style === "mac") {
    return (
      <div className="flex items-center gap-2" role="group" aria-label={t("shell.windowControls")}>
        <button
          type="button"
          aria-label={t("shell.close")}
          onClick={closeWindow}
          className="group/dot flex h-3 w-3 items-center justify-center rounded-full bg-[#ff5f57] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
        >
          <X className="h-2 w-2 text-black/50 opacity-0 transition group-hover/dot:opacity-100" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={t("shell.minimize")}
          onClick={() => window.runtime?.WindowMinimise?.()}
          className="group/dot flex h-3 w-3 items-center justify-center rounded-full bg-[#febc2e] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
        >
          <Minus className="h-2 w-2 text-black/50 opacity-0 transition group-hover/dot:opacity-100" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={maximized ? t("shell.restore") : t("shell.maximize")}
          aria-pressed={maximized}
          onClick={() => { window.runtime?.WindowToggleMaximise?.(); setMaximized((value) => !value) }}
          className="group/dot flex h-3 w-3 items-center justify-center rounded-full bg-[#28c840] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
        >
          <Square className="h-1.5 w-1.5 text-black/50 opacity-0 transition group-hover/dot:opacity-100" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center" role="group" aria-label={t("shell.windowControls")}>
      <button
        type="button"
        aria-label={t("shell.minimize")}
        onClick={() => window.runtime?.WindowMinimise?.()}
        className="flex h-8 w-11 items-center justify-center text-muted-foreground transition hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/70"
      >
        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label={maximized ? t("shell.restore") : t("shell.maximize")}
        aria-pressed={maximized}
        onClick={() => { window.runtime?.WindowToggleMaximise?.(); setMaximized((value) => !value) }}
        className="flex h-8 w-11 items-center justify-center text-muted-foreground transition hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/70"
      >
        <Square className="h-3 w-3" aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label={t("shell.close")}
        onClick={closeWindow}
        className="flex h-8 w-11 items-center justify-center text-muted-foreground transition hover:bg-destructive hover:text-destructive-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/70"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

function ThemeToggle() {
  const { t } = useI18n();
  const { resolved, toggle } = useTheme();
  const isDark = resolved === "dark";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={toggle}
          aria-label={t("theme.aria")}
          aria-pressed={isDark}
          className="flex h-8 w-8 items-center justify-center rounded-md border border-border/60 bg-secondary/40 text-muted-foreground transition hover:border-primary/50 hover:text-primary hover:shadow-glow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
        >
          {isDark ? <Moon className="h-4 w-4" aria-hidden="true" /> : <Sun className="h-4 w-4" aria-hidden="true" />}
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{t("theme.label")}</TooltipContent>
    </Tooltip>
  );
}

function SideNav() {
  const { t } = useI18n();
  return (
    <nav
      aria-label={t("nav.aria")}
      className="flex w-14 shrink-0 flex-col items-center gap-1 border-r border-border/60 bg-surface/60 py-3"
    >
      <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-md border border-primary/40 bg-primary/10">
        <span className="block h-3 w-3 rounded-[2px] border border-primary" aria-hidden="true" />
      </div>
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <Tooltip key={item.to}>
            <TooltipTrigger asChild>
              <NavLink
                to={item.to}
                end={item.end}
                aria-label={t(item.labelKey)}
                className={({ isActive }) =>
                  cn(
                    "group relative flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground transition duration-200 ease-gallery",
                    "hover:bg-secondary/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                    isActive &&
                      "bg-primary/12 text-primary shadow-glow-sm before:absolute before:-left-3 before:top-1/2 before:h-5 before:w-[2px] before:-translate-y-1/2 before:rounded-full before:bg-primary",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    <span className="sr-only">{t(item.labelKey)}</span>
                    {isActive ? (
                      <span className="sr-only" aria-current="page">
                        {t("console.selected")}
                      </span>
                    ) : null}
                  </>
                )}
              </NavLink>
            </TooltipTrigger>
            <TooltipContent side="right">{t(item.labelKey)}</TooltipContent>
          </Tooltip>
        );
      })}
    </nav>
  );
}

function ShellFrame({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { state } = useDesktop();
  const location = useLocation();
  const windowStyle = state.settings.windowStyle;

  useEffect(() => {
    const active = navItems.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
    );
    const label = active ? t(active.labelKey) : t("app.name");
    document.title = `${label} · ${t("shell.title")}`;
  }, [location.pathname, t]);

  return (
    <div className="surface-gradient flex h-full w-full flex-col overflow-hidden bg-background">
      <header
        className={cn(
          "glass-bar flex h-11 shrink-0 items-center gap-3 px-3",
          windowStyle === "win" && "justify-between",
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          {windowStyle === "mac" ? <WindowControls style="mac" /> : null}
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="truncate text-sm font-semibold tracking-tight">{t("shell.title")}</span>
            <span className="hidden text-2xs uppercase tracking-[0.18em] text-muted-foreground lg:inline">
              {t("shell.subtitle")}
            </span>
          </div>
        </div>

        <div className="hidden flex-1 items-center justify-center md:flex">
          <div className="h-5 w-full max-w-[220px] rounded-full border border-border/40 bg-secondary/30" />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden items-center gap-2 rounded-md border border-border/60 bg-secondary/30 px-2 py-1 text-xs text-muted-foreground md:flex">
            <LanguagePicker />
          </div>
          <ThemeToggle />
          {windowStyle === "win" ? <WindowControls style="win" /> : null}
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <SideNav />
        <main className="relative min-h-0 flex-1 overflow-y-auto">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_-20%,hsl(var(--primary)/0.08),transparent_60%)]" />
          <div className="relative h-full">{children}</div>
        </main>
      </div>
    </div>
  );
}

export function AppShell() {
  return (
    <ShellFrame>
      <Outlet />
    </ShellFrame>
  );
}

export default AppShell;

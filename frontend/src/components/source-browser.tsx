import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Download,
  Heart,
  Images,
  MonitorUp,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { sourceVariable } from "../config/storage";
import { cn } from "@/lib/utils";
import { translate, useI18n } from "../i18n/runtime";
import {
  rememberPictures,
  matchesWallpaper,
  wallpaperTagKeys,
  type Wallpaper,
  type WallpaperSource,
  type WallpaperTagKey,
} from "../data/wallpapers";
import {
  ONLINE_SOURCES,
  SOURCE_SEARCH_PAGE_SIZE,
  SOURCE_TAG_KEYWORDS,
  buildSourceQuery,
  paginateItems,
} from "../config/gallery";
import { useDesktop } from "../store/desktop-store";
import { formatBytes, sourceLabelKey, wallpaperTitle } from "./wallpaper-card";
import { formatResolution } from "../lib/format";
import { FilterChip } from "./filter-chip";
import { PaginationBar } from "./pagination-bar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { call, hasMethod, picture, searchResult } from "../contracts";
import { toast } from "./ui/use-toast";

interface SourcePageState {
  items: Wallpaper[];
  total: number;
  totalPages: number;
  hasNext?: boolean;
  status: string;
}

// 统一调用 SearchPage（优先）或旧版 Search（兼容降级），按每页 15 条返回分页结果
async function fetchSourcePage(
  source: WallpaperSource,
  query: string,
  page: number,
): Promise<{
  items: Wallpaper[];
  total: number;
  totalPages: number;
  hasNext?: boolean;
}> {
  if (hasMethod("SearchPage")) {
    const res = await call(searchResult, "SearchPage", source, query, page);
    return {
      items: rememberPictures(res.items),
      total: res.total,
      totalPages: Math.max(res.totalPages, res.items.length > 0 ? 1 : 0),
    };
  }
  const rows = await call(picture.array(), "Search", source, query, page);
  const remembered = rememberPictures(rows);
  if (remembered.length > SOURCE_SEARCH_PAGE_SIZE) {
    const sliced = paginateItems(remembered, page, SOURCE_SEARCH_PAGE_SIZE);
    return {
      items: sliced.items,
      total: remembered.length,
      totalPages: sliced.totalPages,
    };
  }
  return {
    items: remembered,
    total: remembered.length,
    totalPages: 0,
    hasNext: remembered.length >= SOURCE_SEARCH_PAGE_SIZE,
  };
}

function useSourcePage(
  source: WallpaperSource,
  query: string,
  page: number,
  enabled: boolean,
  attempt = 0,
): SourcePageState {
  const { locale } = useI18n();
  const [state, setState] = useState<SourcePageState>({
    items: [],
    total: 0,
    totalPages: 0,
    status: "",
  });

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    setState({ items: [], total: 0, totalPages: 0, status: "sources.loading" });
    void fetchSourcePage(source, query, page)
      .then((res) => {
        if (!alive) return;
        setState({ ...res, status: "" });
      })
      .catch((error: unknown) => {
        if (!alive) return;
        const key = sourceVariable(source);
        const message = String(error).includes("MISSING_KEY")
          ? translate(locale, "sourceKeys.configure", { key })
          : String(error);
        setState({ items: [], total: 0, totalPages: 0, status: message });
        toast({ title: message, variant: "destructive" });
      });
    return () => {
      alive = false;
    };
  }, [source, query, page, enabled, attempt, locale]);

  return state;
}

// Bing 每日列表本地过滤：同时支持关键词和常用标签匹配
function filterBingFeed(
  items: Wallpaper[],
  keyword: string,
  tag: WallpaperTagKey | "all",
): Wallpaper[] {
  const normalizedKeyword = keyword.trim().toLowerCase();
  const tagWord = tag === "all" ? "" : SOURCE_TAG_KEYWORDS[tag].toLowerCase();
  return items.filter((item) => {
    const haystack = `${item.customTitle ?? ""} ${item.author}`.toLowerCase();
    if (normalizedKeyword && !haystack.includes(normalizedKeyword)) {
      return false;
    }
    if (tag !== "all") {
      return item.tagKeys.includes(tag) || haystack.includes(tagWord);
    }
    return true;
  });
}

interface SourceCardProps {
  wallpaper: Wallpaper;
  onPreview(wallpaper: Wallpaper): void;
}

function SourceCard({ wallpaper, onPreview }: SourceCardProps) {
  const { t, locale } = useI18n();
  const {
    state,
    toggleFavorite,
    isFavorite,
    enqueueDownload,
    downloadDisabled,
    assignWallpaper,
    native: { pendingByScreen },
    pendingStatus,
  } = useDesktop();
  const title = wallpaperTitle(wallpaper, t);
  const favorite = isFavorite(wallpaper.id);
  const assigned = state.screens.some(
    (screen) => matchesWallpaper(wallpaper, screen.wallpaperId),
  );
  const waiting = [...pendingByScreen.values()].find((id) => matchesWallpaper(wallpaper, id));

  return (
    <article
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
          {waiting || assigned ? (
            <span className="absolute right-2 top-2 flex items-center gap-1 rounded-sm bg-primary/90 px-1.5 py-0.5 text-2xs font-semibold text-primary-foreground">
              <span className="h-1 w-1 rounded-full bg-primary-foreground" />
              {t(waiting ? "downloads.status." + pendingStatus(waiting) : "console.assigned")}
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

      <div className="flex items-center justify-between gap-2 border-t border-border/50 bg-surface-raised/60 px-2 py-1.5">
        <span className="font-mono-nums text-2xs text-muted-foreground">
          {wallpaper.bytes ? formatBytes(wallpaper.bytes, locale) : "—"}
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
            <Heart
              className={cn("h-3.5 w-3.5", favorite && "fill-current")}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            onClick={() => enqueueDownload(wallpaper.id)}
            disabled={downloadDisabled(wallpaper)}
            aria-label={t("actions.download")}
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
                {t("sources.assignDialog.title")}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {state.screens.length === 0 ? (
                <DropdownMenuItem disabled>
                  {t("sources.assignDialog.empty")}
                </DropdownMenuItem>
              ) : (
                state.screens.map((screen) => {
                  const isCurrent = matchesWallpaper(wallpaper, screen.wallpaperId);
                  return (
                    <DropdownMenuItem
                      key={screen.id}
                      onSelect={() => assignWallpaper(screen.id, wallpaper.id)}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-xs font-medium">
                          {t(screen.nameKey)}
                        </span>
                        <span className="font-mono-nums text-2xs text-muted-foreground">
                          {formatResolution(screen.width, screen.height, locale)}
                        </span>
                      </span>
                      {isCurrent ? (
                        <Check
                          className="h-3.5 w-3.5 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                      ) : null}
                    </DropdownMenuItem>
                  );
                })
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </article>
  );
}

export function SourceBrowser() {
  const { t, locale } = useI18n();
  const { state, assignWallpaper } = useDesktop();
  const [source, setSource] = useState<WallpaperSource>("bing");
  const [selectedTag, setSelectedTag] = useState<WallpaperTagKey | "all">("all");
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [reload, setReload] = useState(0);
  const [preview, setPreview] = useState<Wallpaper | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const isBing = source === "bing";
  const combinedQuery = buildSourceQuery(submittedQuery, selectedTag);

  const bingState = useSourcePage("bing", "", 1, true, reload);
  const remoteState = useSourcePage(source, combinedQuery, page, !isBing, attempt);

  const filteredBing = useMemo(
    () => filterBingFeed(bingState.items, submittedQuery, selectedTag),
    [bingState.items, submittedQuery, selectedTag],
  );
  const pagedBing = useMemo(
    () => paginateItems(filteredBing, page, SOURCE_SEARCH_PAGE_SIZE),
    [filteredBing, page],
  );

  // 本地过滤导致页数缩减时自动校正页码
  useEffect(() => {
    if (isBing && page !== pagedBing.page) {
      setPage(pagedBing.page);
    }
  }, [isBing, page, pagedBing.page]);

  const scrollToTop = () => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  };

  const changePage = (nextPage: number) => {
    setPage(nextPage);
    scrollToTop();
  };

  const changeSource = (nextSource: WallpaperSource) => {
    setSource(nextSource);
    setPage(1);
    scrollToTop();
    if (nextSource === "bing" && bingState.status && bingState.status !== "sources.loading") {
      setReload((value) => value + 1);
    }
  };

  const toggleTag = (tag: WallpaperTagKey | "all") => {
    const nextTag = tag === "all" || tag === selectedTag ? "all" : tag;
    setSelectedTag(nextTag);
    setSubmittedQuery(query.trim());
    setPage(1);
    if (!isBing) setAttempt((value) => value + 1);
    scrollToTop();
  };

  const submitSearch = () => {
    setSubmittedQuery(query.trim());
    setPage(1);
    if (!isBing) {
      setAttempt((value) => value + 1);
    } else if (bingState.status && bingState.status !== "sources.loading") {
      setReload((value) => value + 1);
    }
    scrollToTop();
  };

  const clearSearch = () => {
    setQuery("");
    setSubmittedQuery("");
    setPage(1);
    if (isBing && bingState.status && bingState.status !== "sources.loading") {
      setReload((value) => value + 1);
    }
    scrollToTop();
  };

  const visibleItems = isBing ? pagedBing.items : remoteState.items;
  const activeStatus = isBing ? bingState.status : remoteState.status;
  const totalCount = isBing ? filteredBing.length : remoteState.total;
  const currentPage = isBing ? pagedBing.page : page;
  const totalPages = isBing ? pagedBing.totalPages : remoteState.totalPages;
  const hasNext = isBing ? undefined : remoteState.hasNext;
  const hasBingFilters = Boolean(submittedQuery.trim()) || selectedTag !== "all";
  const previewTitle = preview ? wallpaperTitle(preview, t) : "";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex flex-col gap-3 px-4 pb-3 pt-5 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              {t("sources.title")}
            </h1>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t("sources.subtitle")}
            </p>
          </div>
          <span className="font-mono-nums text-2xs text-muted-foreground">
            {t("sources.results.count", {
              count: totalCount || visibleItems.length,
            })}
          </span>
        </div>

        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            submitSearch();
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("sources.search.placeholder")}
              aria-label={t("sources.search.aria")}
              className="h-9 w-full rounded-md border border-border/60 bg-secondary/30 pl-8 pr-8 text-xs text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-primary/60 focus:shadow-glow-sm"
            />
            {query ? (
              <button
                type="button"
                onClick={clearSearch}
                aria-label={t("sources.search.clear")}
                className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground transition hover:bg-secondary hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <button
            type="submit"
            className="flex h-9 items-center gap-1.5 rounded-md border border-primary/60 bg-primary/15 px-3 text-xs font-semibold text-primary transition hover:bg-primary/25 hover:shadow-glow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            {t("sources.search.submit")}
          </button>
        </form>

        <div
          role="group"
          aria-label={t("sources.filter.aria")}
          className="flex flex-col gap-2 rounded-lg border border-border/50 bg-surface-raised/40 px-3 py-2"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="flex items-center gap-1 pr-1 text-2xs uppercase tracking-[0.14em] text-muted-foreground">
              <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
              {t("sources.filter.source")}
            </span>
            {ONLINE_SOURCES.map((item) => (
              <FilterChip
                key={item}
                active={source === item}
                label={t(sourceLabelKey(item))}
                onClick={() => changeSource(item)}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="pr-1 text-2xs uppercase tracking-[0.14em] text-muted-foreground">
              {t("sources.filter.tag")}
            </span>
            <FilterChip
              active={selectedTag === "all"}
              label={t("sources.filter.tag.all")}
              onClick={() => toggleTag("all")}
            />
            {wallpaperTagKeys.map((item) => (
              <FilterChip
                key={item}
                active={selectedTag === item}
                label={t(item)}
                onClick={() => toggleTag(item)}
              />
            ))}
          </div>
        </div>
      </header>

      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 sm:px-6"
      >
        <section
          aria-label={
            isBing
              ? t("sources.bing.aria")
              : t("sources.results.aria", { query: combinedQuery || source })
          }
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {isBing ? (
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {isBing ? t("sources.bing.heading") : t(sourceLabelKey(source))}
            </h2>
            <span className="font-mono-nums text-2xs text-muted-foreground/70">
              {activeStatus
                ? t(activeStatus)
                : isBing
                  ? t("sources.bing.updated", { date: t("common.today") })
                  : t("sources.results.count", {
                      count: totalCount || visibleItems.length,
                    })}
            </span>
          </div>

          {visibleItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border/70 bg-surface-raised/30 px-6 py-16 text-center">
              <Images className="h-6 w-6 text-primary/70" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium">
                  {activeStatus
                    ? t(activeStatus)
                    : isBing && hasBingFilters
                      ? t("sources.bing.emptyFiltered")
                      : t("sources.results.empty")}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {isBing && hasBingFilters
                    ? t("sources.bing.emptyFiltered.hint")
                    : t("sources.results.empty.hint")}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {visibleItems.map((wallpaper) => (
                <SourceCard
                  key={wallpaper.id}
                  wallpaper={wallpaper}
                  onPreview={setPreview}
                />
              ))}
            </div>
          )}

          <PaginationBar
            page={currentPage}
            totalPages={totalPages}
            hasNext={hasNext}
            disabled={activeStatus === "sources.loading"}
            onPageChange={changePage}
          />
        </section>
      </div>

      {preview ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewTitle}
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
                alt={previewTitle}
                className="max-h-[60vh] w-full object-contain"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{previewTitle}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {preview.pageUrl?.startsWith("https://") ? (
                    <a
                      href={preview.pageUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(event) => {
                        if (window.runtime?.BrowserOpenURL) {
                          event.preventDefault();
                          window.runtime.BrowserOpenURL(
                            event.currentTarget.href,
                          );
                        }
                      }}
                    >
                      {t("common.by", { author: preview.author })}
                    </a>
                  ) : (
                    t("common.by", { author: preview.author })
                  )}{" "}
                  ·{" "}
                  <span className="font-mono-nums">
                    {formatResolution(preview.width, preview.height, locale)}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-1">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="flex items-center gap-1.5 rounded-md border border-primary/60 bg-primary/15 px-2.5 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/25 hover:shadow-glow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                    >
                      <MonitorUp className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("actions.assign")}
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel className="text-2xs uppercase tracking-[0.14em] text-muted-foreground">
                      {t("sources.assignDialog.title")}
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {state.screens.length === 0 ? (
                      <DropdownMenuItem disabled>
                        {t("sources.assignDialog.empty")}
                      </DropdownMenuItem>
                    ) : (
                      state.screens.map((screen) => (
                        <DropdownMenuItem
                          key={screen.id}
                          onSelect={() => {
                            assignWallpaper(screen.id, preview.id);
                            setPreview(null);
                          }}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="truncate text-xs font-medium">
                            {t(screen.nameKey)}
                          </span>
                          <span className="font-mono-nums text-2xs text-muted-foreground">
                            {formatResolution(
                              screen.width,
                              screen.height,
                              locale,
                            )}
                          </span>
                        </DropdownMenuItem>
                      ))
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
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
        </div>
      ) : null}
    </div>
  );
}

export default SourceBrowser;

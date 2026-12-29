import type { WallpaperSource, WallpaperTagKey } from "../data/wallpapers";

// 集中管理前端分页、消息停留时长与在线来源常量
export const DISPLAY_LIBRARY_PAGE_SIZE = 12;
export const DISPLAY_MESSAGE_DURATION_MS = 5000;
export const SOURCE_SEARCH_PAGE_SIZE = 15;
export const SOURCE_SEARCH_MAX_PAGE = 100;

export const ONLINE_SOURCES: WallpaperSource[] = ["bing", "unsplash", "pixabay"];

// 常用标签对应的在线搜索英文关键词映射
export const SOURCE_TAG_KEYWORDS: Record<WallpaperTagKey, string> = {
  "tag.nature": "nature",
  "tag.city": "city",
  "tag.architecture": "architecture",
  "tag.abstract": "abstract",
  "tag.space": "space",
  "tag.ocean": "ocean",
  "tag.mountain": "mountain",
  "tag.minimal": "minimal",
  "tag.wallpaper": "wallpaper",
  "tag.movie": "movie",
};

// 组合用户输入的关键词与选中标签，避免重复词与多余空白
export function buildSourceQuery(
  keyword: string,
  tag: WallpaperTagKey | "all",
): string {
  const trimmed = keyword.trim();
  if (tag === "all") return trimmed;
  const tagWord = SOURCE_TAG_KEYWORDS[tag];
  if (!trimmed) return tagWord;
  const exists = trimmed
    .toLowerCase()
    .split(/\s+/)
    .includes(tagWord.toLowerCase());
  return exists ? trimmed : `${trimmed} ${tagWord}`;
}

export interface PaginatedSlice<T> {
  items: T[];
  page: number;
  totalPages: number;
}

// 按指定页大小切片，并确保返回页码始终处于 [1, totalPages] 区间
export function paginateItems<T>(
  items: T[],
  page: number,
  pageSize: number,
): PaginatedSlice<T> {
  const safeSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(items.length / safeSize));
  const safePage = Math.min(Math.max(1, Math.floor(page) || 1), totalPages);
  const start = (safePage - 1) * safeSize;
  return {
    items: items.slice(start, start + safeSize),
    page: safePage,
    totalPages,
  };
}

// 生成带省略号的页码序列，控制导航按钮数量保持紧凑
export function buildPageNumbers(
  page: number,
  totalPages: number,
): (number | "ellipsis")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  const pages: (number | "ellipsis")[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);
  if (start > 2) pages.push("ellipsis");
  for (let current = start; current <= end; current += 1) {
    pages.push(current);
  }
  if (end < totalPages - 1) pages.push("ellipsis");
  pages.push(totalPages);
  return pages;
}

export type WallpaperSource = "bing" | "unsplash" | "pixabay" | "local";

export type WallpaperTagKey =
  | "tag.nature"
  | "tag.city"
  | "tag.architecture"
  | "tag.abstract"
  | "tag.space"
  | "tag.ocean"
  | "tag.mountain"
  | "tag.minimal"
  | "tag.wallpaper"
  | "tag.movie";

export interface Wallpaper {
  resolutions?: import("../contracts").State["pictures"][number]["resolutions"];
  /** 稳定 id，用于分配、收藏与历史记录 */
  id: string;
  source: WallpaperSource;
  /** 内置内容使用翻译键；用户导入内容使用 customTitle 原文 */
  titleKey?: string;
  customTitle?: string;
  author: string;
  tagKeys: WallpaperTagKey[];
  thumbUrl: string;
  fullUrl: string;
  pageUrl?: string;
  width: number;
  height: number;
  /** 文件体积（字节），用于下载队列展示 */
  bytes: number;
  /** Bing 每日热点日期（ISO 字符串），其他来源为空 */
  date?: string;
}

export interface WallpaperQuery {
  source: WallpaperSource;
  keyword?: string;
}

const wallpaperIndex = new Map<string, Wallpaper>();
export function rememberPictures(
  pictures: import("../contracts").State["pictures"],
  sizes = new Map<string, number>(),
) {
  return pictures.map((p) => {
    const w: Wallpaper = {
      resolutions: p.resolutions,
      id: p.id,
      source: p.source,
      customTitle: p.title || p.author || p.id,
      author: p.author,
      tagKeys: wallpaperTagKeys.filter((key) =>
        tagPatterns[key].test(p.title + " " + p.author),
      ),
      thumbUrl: p.thumbUrl,
      fullUrl: p.thumbUrl,
      width: p.width,
      height: p.height,
      bytes: sizes.get(p.id) ?? wallpaperIndex.get(p.id)?.bytes ?? 0,
      pageUrl: p.pageUrl,
    };
    wallpaperIndex.set(w.id, w);
    return w;
  });
}
// 仅登记实际选择的版本，避免未下载的尺寸重复出现在推荐列表中。
export function rememberResolution(w: Wallpaper, id: string) {
  const option = w.resolutions?.find((item) => item.id === id);
  if (!option || wallpaperIndex.has(id)) return;
  wallpaperIndex.set(id, {
    ...w, id, width: option.width, height: option.height,
    resolutions: undefined, bytes: 0,
  });
}
export function matchesWallpaper(w: Wallpaper, id?: string | null) {
  return w.id === id || !!w.resolutions?.some((option) => option.id === id);
}
export function getWallpaperById(
  id: string | null | undefined,
): Wallpaper | undefined {
  if (!id) return undefined;
  return wallpaperIndex.get(id);
}

export const wallpaperSources: WallpaperSource[] = [
  "bing",
  "unsplash",
  "pixabay",
  "local",
];

export const wallpaperTagKeys: WallpaperTagKey[] = [
  "tag.nature",
  "tag.city",
  "tag.architecture",
  "tag.abstract",
  "tag.space",
  "tag.ocean",
  "tag.mountain",
  "tag.minimal",
  "tag.wallpaper",
  "tag.movie",
];

export function wallpapersBySource(source: WallpaperSource): Wallpaper[] {
  return Array.from(wallpaperIndex.values()).filter((w) => w.source === source);
}

// 供应商提供的标题、关键词和署名是现有分类筛选的可用依据。
const tagPatterns: Record<WallpaperTagKey, RegExp> = {
  "tag.nature":
    /nature|forest|landscape|tree|flower|自然|森林|山|花|湖|草原|海|瀑布/i,
  "tag.city": /city|urban|skyline|城市|都市|市区/i,
  "tag.architecture": /architect|building|bridge|castle|建筑|桥|城堡|教堂/i,
  "tag.abstract": /abstract|抽象/i,
  "tag.space": /space|galaxy|nebula|planet|星空|太空|银河|星云/i,
  "tag.ocean": /ocean|beach|coast|\bsea\b|海|沙滩/i,
  "tag.mountain": /mountain|peak|alp[s]?\b|山|峰/i,
  "tag.minimal": /minimal|极简/i,
  "tag.wallpaper": /wallpaper|background|desktop|4k|uhd|壁纸|桌面/i,
  "tag.movie": /movie|cinema|film|theater|scene|电影|影视|剧照/i,
};

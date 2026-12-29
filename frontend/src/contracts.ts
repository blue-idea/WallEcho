import { z } from "zod";
import { desktop } from "./bridge";
const source = z.enum(["bing", "unsplash", "pixabay", "local"]);
export const plan = z.object({
  id: z.string(),
  intervalMinutes: z.number(),
  sources: source.array(),
  screenIds: z.string().array(),
  enabled: z.boolean(),
  lastRunAt: z.string(),
  lastError: z.string(),
});
export const download = z.object({
  id: z.string(),
  wallpaperId: z.string(),
  status: z.enum([
    "downloading",
    "queued",
    "paused",
    "done",
    "failed",
    "canceled",
  ]),
  path: z.string().optional(),
  createdAt: z.string().optional(),
  receivedBytes: z.number(),
  totalBytes: z.number(),
  error: z.string(),
});
declare global {
  interface Window {
    runtime?: {
      WindowMinimise?: () => void;
      WindowToggleMaximise?: () => void;
      Environment?: () => Promise<{ platform: string }>;
      Quit?: () => void;
      WindowHide?: () => void;
      BrowserOpenURL?: (url: string) => void;
      EventsOn: (name: string, listener: () => void) => () => void;
    };
  }
}
export const str = z.string(),
  num = z.number();
const display = z.object({
  id: str,
  name: str,
  width: num.positive(),
  height: num.positive(),
  left: num,
  top: num,
  isPrimary: z.boolean(),
});
export const picture = z.object({
  id: str,
  source,
  title: str,
  author: str,
  thumbUrl: str,
  pageUrl: str,
  width: num,
  height: num,
  available: z.boolean(),
  resolutions: z.array(z.object({
    id: str,
    width: num.positive(),
    height: num.positive(),
    label: str,
  })).optional(),
});
export const searchResult = z.object({
  items: picture.array(),
  page: num,
  pageSize: num,
  total: num,
  totalPages: num,
});
export type SearchResult = z.infer<typeof searchResult>;
const assignment = z.object({
  screenId: str,
  wallpaperId: str,
  fillMode: z.enum(["cover", "contain", "stretch", "center", "tile"]),
});
export const snapshot = z.object({
  library: z
    .object({
      version: str.optional(),
      build: str.optional(),
      favorites: str.array(),
      recent: z
        .object({ screenId: str, wallpaperId: str, usedAt: str })
        .array(),
      localDir: str,
      localDirIds: str.array().optional(),
      windowStyle: z.enum(["win", "mac"]),
      interval: num,
      catalog: picture.array(),
      sizes: z.record(str, num),
      nextRuns: z.record(str, str),
    })
    .optional(),
  screens: display.array(),
  pictures: picture.array(),
  applied: assignment.array(),
  downloadDir: str,
  downloads: download.array(),
  plans: plan.array(),
});
export type State = z.infer<typeof snapshot>;
export type Screen = z.infer<typeof display>;
export type Draft = z.infer<typeof assignment>;
export function hasMethod(method: string): boolean {
  const app = desktop();
  return Boolean(
    app && typeof app === "object" && typeof Reflect.get(app, method) === "function",
  );
}
export async function call<T>(
  schema: z.ZodType<T>,
  method: string,
  ...args: unknown[]
) {
  const app = desktop();
  if (!app || typeof app !== "object")
    throw Error("Open the Wallpaper desktop app to connect your displays.");
  const fn: unknown = Reflect.get(app, method);
  if (typeof fn !== "function") throw Error("Desktop service unavailable");
  return schema.parse(await fn(...args));
}

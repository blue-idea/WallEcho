import { expect, it } from "vitest";
import { preferenceKey, sourceVariable } from "./storage";

it.each(["bing.app.theme", "liorui.app.locale"])("隔离偏好 %s", (key) => {
  expect(preferenceKey(key, false)).toBe(key);
  expect(preferenceKey(key, true)).toBe("production." + key);
});

it("正式版提示使用独立的图库变量", () => {
  expect(sourceVariable("unsplash", true)).toBe("WALLPAPER_PROD_UNSPLASH_ACCESS_KEY");
  expect(sourceVariable("pixabay", false)).toBe("PIXABAY_API_KEY");
});
